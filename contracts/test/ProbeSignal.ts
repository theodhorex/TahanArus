import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { network } from 'hardhat';
import { zeroHash } from 'viem';
import { publicDecrypt, checkPrivateInputs } from '../scripts/probe-proof.js';

describe('ProbeSignal', async () => {
  const { viem, fhevm } = await network.create('hardhatMainnet');
  assert(fhevm.isDevelopment);
  const [operator, outsider] = await viem.getWalletClients();

  async function prepare(a: bigint, b: bigint) {
    const probe = await viem.deployContract('ProbeSignal');
    await fhevm.assertCoprocessorInitialized(probe.address);
    const {
      encryptedValues: [x, y],
      inputProof,
    } = await fhevm.client.encryptValues({
      values: [
        { type: 'euint64', value: a },
        { type: 'euint64', value: b },
      ],
      contractAddress: probe.address,
      userAddress: operator.account.address,
    });
    return { probe, args: [x, y, inputProof] as const };
  }

  for (const [a, b, expected] of [
    [4498n, 1n, 0],
    [4000n, 500n, 1],
    [3000n, 4000n, 2],
    [(1n << 64n) - 1n, 1n, 2],
  ] as const) {
    it('verifies threshold case ' + expected + (a > 10000n ? ' capped' : ''), async () => {
      const { probe, args } = await prepare(a, b);
      await probe.write.submit(args);
      const handle = await probe.read.signalHandle();
      assert.notEqual(handle, zeroHash);
      const { signal, proof } = await publicDecrypt(fhevm.client, handle);
      assert.equal(signal, expected);
      await probe.write.verifySignal([signal, proof], { account: outsider.account });
      assert(await probe.read.verified());
      assert.equal(await probe.read.signal(), signal);
      await viem.assertions.revertWithCustomError(
        probe.write.verifySignal([signal, proof]),
        probe,
        'AlreadyVerified',
      );
    });
  }

  it('rejects unauthorized submission, replacement, bad proofs and outsider reads', async () => {
    const { probe, args } = await prepare(20n, 10n);
    const reject = viem.assertions.revertWithCustomError;
    await reject(probe.write.submit(args, { account: outsider.account }), probe, 'NotOperator');
    await reject(probe.write.submit([zeroHash, zeroHash, '0x']), probe, 'MissingInputProof');
    await probe.write.submit(args);
    await reject(probe.write.submit(args), probe, 'AlreadySubmitted');
    await reject(probe.write.verifySignal([0, '0x1234']), probe, 'InvalidDecryptionProof');
    assert.equal(await probe.read.verified(), false);
    await checkPrivateInputs(fhevm.client, probe.address, outsider.account.address, [args[0], args[1]]);
    for (const euint64 of [args[0], args[1]]) {
      await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64 }), /allowed|public|authorized|ACL/i);
      await assert.rejects(
        fhevm.helpers.decryptUint64({
          euint64,
          contractAddress: probe.address,
          userAddress: outsider.account.address,
        }),
        /allowed|permission|authorized|ACL/i,
      );
    }
  });
});
