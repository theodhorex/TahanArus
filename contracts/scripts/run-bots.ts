import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { fourBots, signal } from './scenarios.js';
import { getContract, isAddressEqual, type PublicClient } from 'viem';
import { artifact } from './artifact.js';
import { scenario } from './test-mesh-testnet.js';
import { accounts, address, expectRevert, cli, mode, read97, SetupError, type Env } from './public-97.js';

// Three background bots, then the primary bot. Every pool starts at the same price.
async function replay() {
  const { local } = await import('./local.js');
  const { market, finalize, bots, reject, publicClient, owner } = await local();
  const impacts: bigint[] = [];
  for (const [name, rows] of Object.entries(fourBots)) {
    const { mesh, pool, vault, swap } = await market();
    const round = await finalize(mesh, rows, signal(rows));
    const simulation = await preview(
      {
        SCENARIO: name,
        EPOCH_ID: String(round.id),
        MESH_ADDRESS: mesh.address,
        POOL_ADDRESS: pool.address,
        VAULT_ADDRESS: vault.address,
        OWNER_ADDRESS: owner.account.address,
        ...Object.fromEntries(bots.map((bot, i) => ['BOT_' + (i + 1) + '_ADDRESS', bot.account.address])),
      },
      publicClient,
    );
    assert.equal(simulation.signal, round.signal);
    const [base0, cash0] = await pool.read.reserves([0n]);
    for (const bot of bots) {
      if (round.signal === 2) await reject(swap(50n, true, bot.account), vault, 'CircuitBreakerRed');
      else if (round.signal === 1) {
        await reject(swap(40n, true, bot.account), vault, 'ExceedsYellowThrottle');
        await swap(20n, true, bot.account);
      } else await swap(50n, true, bot.account);
    }
    const [base1, cash1] = await pool.read.reserves([0n]);
    const impactBps = ((base1 * cash0 - base0 * cash1) * 10_000n) / (base1 * cash0);
    impacts.push(impactBps);
    if (round.signal === 2) {
      await swap(20n, false, bots[3].account);
      assert((await pool.read.reserves([0n]))[1] > cash1);
    }
    console.log({
      mode: 'Lokal Hardhat',
      agents: bots.length,
      signal: round.signal,
      impactBps: Number(impactBps),
    });
  }
  assert(impacts[0] > impacts[1] && impacts[1] > impacts[2] && impacts[2] === 0n);
}

// eth_call only. Calls use the same pre-trade state, so this cannot measure cumulative impact.
export async function preview(env: Env, client: PublicClient) {
  const { owner, bots } = accounts(env);
  const pool = address(env, 'POOL_ADDRESS');
  const mesh = getContract({
    address: address(env, 'MESH_ADDRESS'),
    abi: artifact('TahanArusMesh').abi,
    client,
  });
  const vault = getContract({
    address: address(env, 'VAULT_ADDRESS'),
    abi: artifact('TahanArusVault').abi,
    client,
  });
  const id = (await mesh.read.currentEpochId()) - 1n;
  const expected = signal(scenario(env));
  if (
    !isAddressEqual(await vault.read.owner(), owner) ||
    !isAddressEqual(await vault.read.mesh(), mesh.address)
  )
    throw new SetupError('Periksa pemilik dan Mesh brankas.');
  if (
    id < 1n ||
    env.EPOCH_ID !== String(id) ||
    (await mesh.read.intentCount([id])) !== 4n ||
    (await mesh.read.epochSignal([id])) !== expected ||
    (await mesh.read.effectiveSignal()) !== expected
  )
    throw new SetupError('Sinyal aktif atau epoch tidak cocok.');
  const expiry = await mesh.read.signalExpiresAt();
  for (const account of bots) {
    if (!(await mesh.read.hasSubmitted([id, account]))) throw new SetupError('Peserta tidak cocok.');
    const [cap, , , allowed, revoked] = await vault.read.mandates([account]);
    if (
      cap !== 50_000_000n ||
      !isAddressEqual(pool, allowed) ||
      revoked ||
      (await vault.read.remainingDailyCap([account])) < (expected === 2 ? (cap * 2n) / 5n : cap)
    )
      throw new SetupError('Periksa mandat dan kuota bot.');
    const attempt = (amount: bigint, sell: boolean) =>
      vault.simulate.executeSwapOrGuard([pool, amount, sell], { account });
    if (expected === 2) {
      await expectRevert(attempt(cap, true), 'CircuitBreakerRed');
      await attempt((cap * 2n) / 5n, false);
    } else if (expected === 1) {
      await expectRevert(attempt((cap * 4n) / 5n, true), 'ExceedsYellowThrottle');
      await attempt((cap * 2n) / 5n, true);
    } else await attempt(cap, true);
  }
  if (
    (await client.getBlock()).timestamp >= expiry ||
    (await mesh.read.currentEpochId()) !== id + 1n ||
    (await mesh.read.effectiveSignal()) !== expected
  )
    throw new SetupError('Sinyal berubah selama simulasi.');
  return { epoch: String(id), signal: expected, agents: bots.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await cli(async () => {
    if (mode('--simulate-97') === 'offline') return replay();
    accounts(process.env);
    scenario(process.env);
    const result = await preview(process.env, await read97(process.env));
    console.log({ mode: 'Simulasi eth_call, tanpa transaksi', ...result });
  });
