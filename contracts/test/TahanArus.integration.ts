import { expectRevert } from '../scripts/public-97.js';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { local } from '../scripts/local.js';
import { getAddress, parseAbi, parseEventLogs, zeroHash, type Hex } from 'viem';
import { normal, crash, wave, concentrated, intent, signal, encryptIntent } from '../scripts/scenarios.js';

describe('T13 | Lokal Hardhat + FHEVM', async () => {
  const {
    market,
    unit,
    networkHelpers,
    fhevm,
    publicClient,
    owner,
    bots,
    outsider,
    reject,
    meshFixture,
    submit,
    close,
    finalize,
  } = await local();

  it('A01, A02 | one encrypted submission, duplicate and outsider rejected', async () => {
    const mesh = await meshFixture();
    assert.equal(await mesh.read.currentEpochId(), 1n);
    const { args, hash } = await submit(mesh, normal[0]);
    const receipt = await publicClient.getTransactionReceipt({ hash });
    const events = parseEventLogs({ abi: mesh.abi, logs: receipt.logs, eventName: 'IntentSubmitted' });
    assert.deepEqual(
      events.map((e) => e.args),
      [{ epochId: 1n, agent: getAddress(bots[0].account.address), count: 1n }],
    );
    assert(await mesh.read.hasSubmitted([1n, bots[0].account.address]));
    await reject(mesh.write.submitIntent(args, { account: bots[0].account }), mesh, 'AlreadySubmitted');
    const foreign = await encryptIntent(fhevm.client, mesh.address, outsider.address, normal[1]);
    await reject(mesh.write.submitIntent(foreign, { account: outsider }), mesh, 'NotRegisteredAgent');
    assert.equal(await mesh.read.intentCount([1n]), 1n);
  });

  it('A03 | single agent ends green after the window, with no public handle', async () => {
    const mesh = await meshFixture();
    await submit(mesh, crash[0]);
    await reject(mesh.write.closeEpoch(), mesh, 'EpochStillOpen');
    await networkHelpers.time.increaseTo(
      (await mesh.read.epochStartedAt()) + (await mesh.read.EPOCH_DURATION()),
    );
    await mesh.write.closeEpoch();
    assert.equal(await mesh.read.epochSignal([1n]), signal(crash.slice(0, 1)));
    assert.equal(await mesh.read.signalHandle([1n]), zeroHash);
    assert.equal(await mesh.read.currentEpochId(), 2n);
    await submit(mesh, normal[0]);
  });

  it('A10 | invalid proofs, tampered signal, wrong epoch and replay leave state intact', async () => {
    const mesh = await meshFixture();
    const first = await finalize(mesh, normal, 0);
    const { id, proof } = await close(mesh, crash);
    const expiry = await mesh.read.signalExpiresAt();
    const attempt = (epoch: bigint, value: number, p: Hex) =>
      reject(
        mesh.write.verifySignal([epoch, value, p], { account: outsider }),
        mesh,
        'InvalidDecryptionProof',
      );
    await attempt(id, 2, '0x1234');
    await attempt(id, 1, proof);
    await expectRevert(
      mesh.simulate.verifySignal([id, 1, proof], { account: outsider.address }),
      'InvalidDecryptionProof',
    );
    await attempt(id + 1n, 2, proof);
    await attempt(id, first.signal, first.proof);
    assert.equal(await mesh.read.signalExpiresAt(), expiry);
    assert.equal(await mesh.read.currentEpochId(), id);
    assert.equal(await mesh.read.effectiveSignal(), 0);
    await mesh.write.verifySignal([id, 2, proof]);
    await attempt(id, 2, proof);
    assert.equal(await mesh.read.effectiveSignal(), 2);
  });

  it('A11 | mock ACL denies public and outsider reads for individual size and all six accumulators', async () => {
    const mesh = await meshFixture();
    const { submissions, handle, closeHash } = await finalize(mesh, normal, 0);
    const { ACLAddress } = await fhevm.getCoprocessorConfig(mesh.address);
    const acl = parseAbi([
      'event Allowed(address indexed caller,address indexed account,bytes32 handle)',
      'event AllowedForDecryption(address indexed caller,bytes32[] handlesList)',
    ]);
    async function aclEvents(hash: Hex) {
      const { logs } = await publicClient.getTransactionReceipt({ hash });
      return parseEventLogs({
        abi: acl,
        logs: logs.filter((l) => l.address.toLowerCase() === ACLAddress.toLowerCase()),
      });
    }
    const released = (await aclEvents(closeHash)).flatMap((e) =>
      e.eventName === 'AllowedForDecryption' ? e.args.handlesList : [],
    );
    assert.deepEqual(released, [handle]);
    for (const { hash, args } of submissions) {
      const events = await aclEvents(hash);
      assert(!events.some((e) => e.eventName === 'AllowedForDecryption'));
      for (const encryptedValue of args.slice(0, 3))
        await assert.rejects(
          fhevm.client.decryptPublicValue({ encryptedValue }),
          /allowed|publicly decryptable|authorized|ACL/i,
        );
    }
    const latest = submissions.at(-1)!;
    const totals = (await aclEvents(latest.hash)).flatMap((e) =>
      e.eventName === 'Allowed' && e.args.account === getAddress(mesh.address) ? [e.args.handle] : [],
    );
    assert.equal(totals.length, 6);
    for (const euint64 of [...submissions.map((x) => x.args[0]), ...totals]) {
      assert.notEqual(euint64, zeroHash);
      await assert.rejects(
        fhevm.helpers.decryptPublicUint64({ euint64 }),
        /allowed|publicly decryptable|authorized|ACL/i,
      );
      await assert.rejects(
        fhevm.helpers.decryptUint64({
          euint64,
          contractAddress: mesh.address,
          userAddress: outsider.address,
        }),
        /allowed|permission|authorized|ACL/i,
      );
    }
  });

  it('Oracle | exact transition points and reference wave in consecutive epochs', async () => {
    const mesh = await meshFixture();
    await finalize(mesh, wave, 1);
    // With two agents, velocity adds 13 bps. One USD crosses each threshold.
    for (const delta of [0, 1]) {
      await finalize(mesh, [intent(1, 331_167, true, 0), intent(2, 331_166 + delta, false, 1)], delta);
      await finalize(mesh, [intent(1, 331_167, true, 0), intent(2, 331_166 + delta, true, 0)], 1 + delta);
    }
  });
  const main = bots[3].account;
  it('A04–A07 | verified green, yellow, red and recovery drive the same vault and pool', async () => {
    const { mesh, vault, pool, token, base, swap } = await market();
    const reserves = () => pool.read.reserves([0n]);
    const spent = () => vault.read.spentToday([main.address]);
    const before = await reserves();
    await finalize(mesh, normal, 0);
    await swap(50n, true);
    assert.equal((await reserves())[0] - before[0], 50n * unit);
    assert.equal(await spent(), 50n * unit);

    await finalize(mesh, concentrated, 1);
    const green = await reserves();
    await reject(swap(40n, true), vault, 'ExceedsYellowThrottle');
    assert.deepEqual(await reserves(), green);
    assert.equal(await spent(), 50n * unit);
    await swap(20n, true);
    const yellow = await reserves();
    assert.equal(yellow[0] - green[0], 20n * unit);
    assert.equal(await spent(), 70n * unit);
    // Only 30 remain. Half of that daily remainder is smaller than half the per-tx limit.
    await reject(swap(16n, true), vault, 'ExceedsYellowThrottle');
    await swap(15n, true);

    await finalize(mesh, crash, 2);
    const red = await reserves();
    await reject(swap(1n, true), vault, 'CircuitBreakerRed');
    assert.deepEqual(await reserves(), red);
    assert.equal(await spent(), 85n * unit);
    await reject(swap(16n, false), vault, 'ExceedsCap');
    await swap(10n, false);
    const rescued = await reserves();
    assert.equal(rescued[1] - red[1], 10n * unit);
    assert(rescued[0] < red[0]);
    assert.equal(await spent(), 95n * unit);

    await finalize(mesh, normal, 0);
    await swap(5n, true);
    assert.equal(await spent(), 100n * unit);
    for (const asset of [token, base])
      assert.equal(await asset.read.allowance([vault.address, pool.address]), 0n);
  });

  it('A08 | revoke and recover both assets as owner under red', async () => {
    const { mesh, vault, token, base, swap } = await market();
    await finalize(mesh, crash, 2);
    await reject(vault.write.withdrawAll({ account: outsider }), vault, 'NotOwner');
    await reject(vault.write.revokeAgent([main.address], { account: outsider }), vault, 'NotOwner');
    await vault.write.revokeAgent([main.address]);
    await reject(swap(1n, false), vault, 'InactiveAgent');
    const assets = [token, base];
    const expected = await Promise.all(
      assets.map(
        async (a) =>
          (await a.read.balanceOf([owner.account.address])) + (await a.read.balanceOf([vault.address])),
      ),
    );
    await vault.write.withdrawAll();
    for (const [i, asset] of assets.entries()) {
      assert.equal(await asset.read.balanceOf([vault.address]), 0n);
      assert.equal(await asset.read.balanceOf([owner.account.address]), expected[i]);
    }
    assert.equal(await mesh.read.effectiveSignal(), 2);
  });

  it('A09 | red blocks until TTL then full sale without keeper', async () => {
    const { mesh, vault, pool, swap } = await market();
    await finalize(mesh, crash, 2);
    const expiry = await mesh.read.signalExpiresAt();
    assert.equal(expiry - (await mesh.read.epochStartedAt()), 180n);
    await networkHelpers.time.increaseTo(expiry - 1n);
    await expectRevert(
      vault.simulate.executeSwapOrGuard([pool.address, unit, true], { account: main.address }),
      'CircuitBreakerRed',
    );
    await networkHelpers.time.increaseTo(expiry);
    assert.equal(await mesh.read.effectiveSignal(), 0);
    await swap(50n, true);
    assert.equal(await vault.read.spentToday([main.address]), 50n * unit);
  });

  it('A12 | wrong pool, oversized attempts and daily overrun cannot move balances', async () => {
    const { mesh, vault, swap, pool } = await market();
    await finalize(mesh, normal, 0);
    const initial = await pool.read.reserves([0n]);
    for (let i = 0; i < 2; i++) await reject(swap(60n, true), vault, 'ExceedsCap');
    await reject(
      vault.write.executeSwapOrGuard([mesh.address, unit, true], { account: main }),
      vault,
      'PoolNotAllowed',
    );
    assert.deepEqual(await pool.read.reserves([0n]), initial);
    await swap(50n, true);
    await swap(50n, true);
    const exhausted = await pool.read.reserves([0n]);
    await reject(swap(1n, true), vault, 'ExceedsCap');
    await reject(swap(1n, false), vault, 'ExceedsCap');
    assert.deepEqual(await pool.read.reserves([0n]), exhausted);
    assert.equal(await vault.read.remainingDailyCap([main.address]), 0n);
  });
});
