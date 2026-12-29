import assert from 'node:assert/strict';
import { network } from 'hardhat';
import { encryptIntent, signal, signalProof, type Intent } from './scenarios.js';

// Explicit local-only chain. A remote Hardhat profile must never receive test writes.
export async function local() {
  const { viem, networkHelpers, fhevm, networkConfig } = await network.create('hardhatMainnet');
  assert(networkConfig.type === 'edr-simulated' && fhevm.isDevelopment);
  const publicClient = await viem.getPublicClient();
  assert.equal(await publicClient.getChainId(), 31337);
  const [owner, ...others] = await viem.getWalletClients();
  const bots = others.slice(0, 4);
  const outsider = others[4].account;
  const reject = viem.assertions.revertWithCustomError;

  async function meshFixture() {
    const mesh = await viem.deployContract('TahanArusMesh', [], { client: { wallet: owner } });
    await fhevm.assertCoprocessorInitialized(mesh.address);
    for (const bot of bots) await mesh.write.registerAgent([bot.account.address]);
    return mesh;
  }
  type Mesh = Awaited<ReturnType<typeof meshFixture>>;

  async function submit(mesh: Mesh, row: Intent, account = bots[Number(row.agentId) - 1].account) {
    const args = await encryptIntent(fhevm.client, mesh.address, account.address, row);
    const hash = await mesh.write.submitIntent(args, { account });
    return { hash, args };
  }

  async function close(mesh: Mesh, rows: Intent[]) {
    const id = await mesh.read.currentEpochId();
    const submissions: Awaited<ReturnType<typeof submit>>[] = [];
    for (const row of rows) submissions.push(await submit(mesh, row));
    assert.equal(await mesh.read.intentCount([id]), BigInt(rows.length));
    const closeHash = await mesh.write.closeEpoch({ account: outsider });
    const handle = await mesh.read.signalHandle([id]);
    const result = await signalProof(fhevm.client, handle, signal(rows));
    return { ...result, id, submissions, handle, closeHash };
  }

  async function finalize(mesh: Mesh, rows: Intent[], expected: number) {
    const round = await close(mesh, rows);
    assert.equal(round.signal, expected);
    await mesh.write.verifySignal([round.id, round.signal, round.proof], { account: outsider });
    assert.equal(await mesh.read.epochSignal([round.id]), expected);
    assert.equal(await mesh.read.currentEpochId(), round.id + 1n);
    assert.equal(await mesh.read.effectiveSignal(), expected);
    return round;
  }

  const unit = 1_000_000n;
  async function market() {
    const now = await networkHelpers.time.latest();
    await networkHelpers.time.increaseTo((Math.floor(now / 86400) + 1) * 86400);
    const mesh = await meshFixture();
    const token = await viem.deployContract('MockUSDC');
    const pool = await viem.deployContract('MockLiquidityPool', [token.address]);
    const base = await viem.getContractAt('MockAsset', await pool.read.assets([0n]));
    const liquidity = 10_000n * unit;
    await token.write.approve([pool.address, liquidity]);
    await base.write.approve([pool.address, liquidity]);
    await pool.write.seed([0, liquidity]);
    const vault = await viem.deployContract('TahanArusVault', [mesh.address, pool.address]);
    const deposit = 500n * unit;
    await token.write.approve([vault.address, deposit]);
    await vault.write.deposit([deposit]);
    await base.write.approve([vault.address, deposit]);
    await vault.write.depositAsset([0, deposit]);
    const expiry = BigInt(await networkHelpers.time.latest()) + 3600n;
    for (const bot of bots)
      await vault.write.setMandate([bot.account.address, 50n * unit, 100n * unit, expiry, pool.address]);
    function swap(amount: bigint, isSell: boolean, account = bots[3].account) {
      return vault.write.executeSwapOrGuard([pool.address, amount * unit, isSell], { account });
    }
    return { mesh, pool, base, vault, token, swap };
  }

  return {
    market,
    unit,
    viem,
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
  };
}
