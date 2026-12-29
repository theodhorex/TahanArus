import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { network } from 'hardhat';
import { zeroAddress, zeroHash } from 'viem';
import { publicDecrypt } from '../scripts/probe-proof.js';
import { evaluateEpochRisk } from './fixtures/risk.js';

type Intent = readonly [bigint, boolean, number];
const normal: Intent[] = [
  [50000n, false, 0],
  [40000n, true, 1],
  [60000n, false, 2],
  [30000n, false, 3],
];
const wave: Intent[] = [
  [250000n, true, 0],
  [200000n, true, 0],
  [100000n, false, 1],
];
const crash: Intent[] = [
  [350000n, true, 0],
  [300000n, true, 0],
  [250000n, true, 0],
  [200000n, true, 0],
];

describe('TahanArusMesh', async () => {
  const {
    viem,
    fhevm,
    networkHelpers: { time },
  } = await network.create('hardhatMainnet');
  assert(fhevm.isDevelopment);
  const [, outsider, ...agents] = await viem.getWalletClients();
  const reject = viem.assertions.revertWithCustomError;

  async function setup() {
    const mesh = await viem.deployContract('TahanArusMesh');
    for (const agent of agents.slice(0, 4)) await mesh.write.registerAgent([agent.account.address]);

    async function encrypt([size, sell, asset]: Intent, i: number) {
      const {
        encryptedValues: [a, b, c],
        inputProof,
      } = await fhevm.client.encryptValues({
        contractAddress: mesh.address,
        userAddress: agents[i].account.address,
        values: [
          { type: 'euint64', value: size },
          { type: 'ebool', value: sell },
          { type: 'euint8', value: asset },
        ],
      });
      return [a, b, c, inputProof] as const;
    }
    async function close(rows: Intent[]) {
      const id = await mesh.read.currentEpochId();
      for (const [i, row] of rows.entries()) {
        await mesh.write.submitIntent(await encrypt(row, i), { account: agents[i].account });
      }
      assert.equal(await mesh.read.intentCount([id]), BigInt(rows.length));
      await mesh.write.closeEpoch({ account: outsider.account });
      const handle = await mesh.read.signalHandle([id]);
      const { signal, proof } = await publicDecrypt(fhevm.client, handle);
      const reference = evaluateEpochRisk(
        rows.map(([sizeUsd, isSell, bucket], i) => ({
          agentId: String(i),
          sizeUsd,
          isSell,
          bucket: bucket > 3 ? 0 : bucket,
        })),
      );
      assert.equal(signal, reference.signal);
      return { id, signal, proof, reference };
    }
    async function finish(rows: Intent[]) {
      const { id, signal, proof, reference } = await close(rows);
      await mesh.write.verifySignal([id, signal, proof], { account: outsider.account });
      assert.equal(await mesh.read.currentEpochId(), id + 1n);
      assert.equal(await mesh.read.epochSignal([id]), signal);
      assert.equal(await mesh.read.effectiveSignal(), signal);
      assert.equal(await mesh.read.signalExpiresAt(), (await mesh.read.epochStartedAt()) + 180n);
      return reference;
    }
    return { mesh, encrypt, close, finish };
  }

  it('A01/A02 enforces admin, registration, input binding and one submission', async () => {
    const { mesh, encrypt } = await setup();
    const { account } = agents[0];
    const args = await encrypt(normal[0], 0);
    await reject(mesh.write.registerAgent([outsider.account.address], { account }), mesh, 'NotAdmin');
    await reject(mesh.write.registerAgent([zeroAddress]), mesh, 'InvalidAgent');
    await reject(mesh.write.submitIntent(args, { account: outsider.account }), mesh, 'NotRegisteredAgent');
    await reject(
      mesh.write.submitIntent([zeroHash, zeroHash, zeroHash, '0x'], { account }),
      mesh,
      'MissingInputProof',
    );
    await assert.rejects(mesh.write.submitIntent(args, { account: agents[1].account }), /InvalidSigner/);
    await mesh.write.submitIntent(args, { account });
    assert(await mesh.read.hasSubmitted([1n, account.address]));
    await reject(mesh.write.submitIntent(args, { account }), mesh, 'AlreadySubmitted');
    assert.equal(await mesh.read.intentCount([1n]), 1n);
  });

  it('A03 only closes under quorum after 60s, advances without proof and forbids late inputs', async () => {
    const { mesh, encrypt } = await setup();
    const args = await encrypt(crash[0], 0);
    await mesh.write.submitIntent(args, { account: agents[0].account });
    await reject(mesh.write.closeEpoch(), mesh, 'EpochStillOpen');
    await time.increaseTo((await mesh.read.epochStartedAt()) + 60n);
    await reject(
      mesh.write.submitIntent(await encrypt(crash[1], 1), { account: agents[1].account }),
      mesh,
      'EpochExpired',
    );
    await mesh.write.closeEpoch();
    assert.equal(await mesh.read.signalHandle([1n]), zeroHash);
    assert.equal(await mesh.read.epochSignal([1n]), 0);
    assert.equal(await mesh.read.currentEpochId(), 2n);
    await time.increase(60);
    await mesh.write.closeEpoch();
    assert.equal(await mesh.read.currentEpochId(), 3n);
  });

  it('A04–A06 verifies normal, wave, crash and recovery in consecutive epochs', async () => {
    const { finish } = await setup();
    for (const [rows, expected] of [
      [normal, 1816n],
      [wave, 5002n],
      [crash, 8026n],
      [normal, 1816n],
    ] as const) {
      assert.equal((await finish(rows)).scoreBps, expected);
    }
  });

  it('matches reference immediately below and at each inclusive threshold', async () => {
    const { finish } = await setup();
    for (const [total, secondSells, bps] of [
      [245666n, false, 4499n],
      [245667n, false, 4500n],
      [662333n, true, 6999n],
      [662334n, true, 7000n],
    ] as const) {
      const ref = await finish([
        [total, true, 3],
        [0n, secondSells, 3],
      ]);
      assert.equal(ref.scoreBps, bps);
    }
  });

  it('floors each 2/3 component before summing, with a one-dollar boundary', async () => {
    const { finish } = await setup();
    for (const total of [382666n, 382667n]) {
      const reference = await finish([
        [total, true, 2],
        [0n, true, 2],
        [0n, false, 3],
      ]);
      assert.equal(reference.scoreBps, total === 382666n ? 4499n : 4500n);
    }
  });

  it('clamps invalid buckets to zero and prevents uint64 wrap', async () => {
    const { finish } = await setup();
    assert.equal(
      (
        await finish([
          [(1n << 64n) - 1n, true, 255],
          [5n, true, 0],
        ])
      ).signal,
      2,
    );
    assert.equal(
      (
        await finish([
          [1000000n, true, 1],
          [1n, true, 4],
        ])
      ).signal,
      1,
    );
  });

  it('A09 reports GREEN at TTL even with a pending proof', async () => {
    const { mesh, finish, close } = await setup();
    await finish(crash);
    const expiry = await mesh.read.signalExpiresAt();
    await close(normal);
    await time.increaseTo(expiry - 1n);
    assert.equal(await mesh.read.effectiveSignal(), 2);
    await time.increaseTo(expiry);
    assert.equal(await mesh.read.effectiveSignal(), 0);
    assert.equal(await mesh.read.activeSignal(), 2);
  });

  it('A10 rejects malformed, altered, wrong-epoch and replayed proofs without losing retry', async () => {
    const { mesh, close, encrypt } = await setup();
    const { id, signal, proof } = await close(wave);
    await reject(mesh.write.closeEpoch(), mesh, 'EpochClosed');
    await reject(
      mesh.write.submitIntent(await encrypt(normal[3], 3), { account: agents[3].account }),
      mesh,
      'EpochClosed',
    );
    for (const args of [
      [id, signal, '0x1234'],
      [id, 2, proof],
      [id, 3, proof],
      [id + 1n, signal, proof],
    ] as const) {
      await reject(mesh.write.verifySignal(args), mesh, 'InvalidDecryptionProof');
    }
    assert.equal(await mesh.read.currentEpochId(), id);
    await mesh.write.verifySignal([id, signal, proof]);
    await reject(mesh.write.verifySignal([id, signal, proof]), mesh, 'InvalidDecryptionProof');
    const next = await close(wave);
    await reject(mesh.write.verifySignal([next.id, signal, proof]), mesh, 'InvalidDecryptionProof');
    await mesh.write.verifySignal([next.id, next.signal, next.proof]);
  });
});
