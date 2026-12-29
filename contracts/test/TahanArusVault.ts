import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { network } from 'hardhat';
import { getAddress, zeroAddress } from 'viem';
import { publicDecrypt } from '../scripts/probe-proof.js';

const unit = 1_000_000n;
const day = 86400n;

describe('TahanArusVault + MockLiquidityPool (local)', async () => {
  const { viem, fhevm, networkHelpers, networkConfig } = await network.create('hardhatMainnet');
  assert(networkConfig.type === 'edr-simulated' && fhevm.isDevelopment);
  const { time } = networkHelpers;
  const [owner, agent, peer, outsider] = await viem.getWalletClients();
  const who = agent.account.address;
  const asAgent = { account: agent.account };
  const reject = viem.assertions.revertWithCustomError;

  async function fixture() {
    // Make the day boundary independent of wall clock and test order.
    const tomorrow = (BigInt(await time.latest()) / day + 1n) * day;
    await time.increaseTo(tomorrow);
    const cash = await viem.deployContract('MockUSDC');
    const pool = await viem.deployContract('MockLiquidityPool', [cash.address]);
    const assets = await Promise.all(
      [0n, 1n, 2n, 3n].map(async (i) => viem.getContractAt('MockAsset', await pool.read.assets([i]))),
    );
    const liquidity = 10000n * unit;
    await cash.write.approve([pool.address, 4n * liquidity]);
    for (const [market, asset] of assets.entries()) {
      await asset.write.approve([pool.address, liquidity]);
      await pool.write.seed([market, liquidity]);
    }
    const mesh = await viem.deployContract('TahanArusMesh');
    const vault = await viem.deployContract('TahanArusVault', [mesh.address, pool.address]);
    await cash.write.approve([vault.address, 500n * unit]);
    await vault.write.deposit([500n * unit]);
    for (const [market, asset] of assets.entries()) {
      await asset.write.approve([vault.address, 500n * unit]);
      await vault.write.depositAsset([market, 500n * unit]);
    }
    const expiry = tomorrow + 2n * day;
    for (const account of [agent.account, peer.account]) {
      await mesh.write.registerAgent([account.address]);
      await vault.write.setMandate([account.address, 50n * unit, 100n * unit, expiry, pool.address]);
    }

    async function activate(expected: 1 | 2) {
      const id = await mesh.read.currentEpochId();
      for (const account of [agent.account, peer.account]) {
        const {
          encryptedValues: [a, b, c],
          inputProof,
        } = await fhevm.client.encryptValues({
          contractAddress: mesh.address,
          userAddress: account.address,
          values: [
            { type: 'euint64', value: expected === 2 ? 500000n : 50000n },
            { type: 'ebool', value: true },
            { type: 'euint8', value: 0 },
          ],
        });
        await mesh.write.submitIntent([a, b, c, inputProof], { account });
      }
      await mesh.write.closeEpoch();
      const { signal, proof } = await publicDecrypt(fhevm.client, await mesh.read.signalHandle([id]));
      assert.equal(signal, expected);
      await mesh.write.verifySignal([id, signal, proof]);
      assert.equal(await mesh.read.effectiveSignal(), expected);
    }
    const trade = (amount: bigint, sell = true) =>
      vault.write.executeSwapOrGuard([pool.address, amount, sell], asAgent);
    return { cash, assets, pool, vault, mesh, activate, trade, expiry, midnight: tomorrow + day, liquidity };
  }
  const setup = () => networkHelpers.loadFixture(fixture);

  it('A07 enforces RED on every market, with buys subject to both limits', async () => {
    const { vault, pool, assets, cash, activate, trade } = await setup();
    await activate(2);
    await reject(trade(unit), vault, 'CircuitBreakerRed');
    for (const [i, asset] of assets.entries()) {
      const before = await asset.read.balanceOf([vault.address]);
      await reject(
        vault.write.executeForMarket([pool.address, unit, true, i, 1n], asAgent),
        vault,
        'CircuitBreakerRed',
      );
      const [expected] = await pool.read.quote([i, 25n * unit, false]);
      await vault.write.executeForMarket([pool.address, 25n * unit, false, i, expected], asAgent);
      assert.equal(await asset.read.balanceOf([vault.address]), before + expected);
      assert.equal(await asset.read.balanceOf([who]), 0n);
      assert.equal(await cash.read.allowance([vault.address, pool.address]), 0n);
    }
    assert.equal(await cash.read.balanceOf([vault.address]), 400n * unit);
    await reject(trade(unit, false), vault, 'ExceedsCap');
    await reject(
      vault.write.executeSwapOrGuard([pool.address, 50n * unit + 1n, false], { account: peer.account }),
      vault,
      'ExceedsCap',
    );
  });

  it('A08 revokes under RED and returns all five balances exclusively to owner', async () => {
    const { cash, assets, mesh, vault, activate, trade } = await setup();
    await activate(2);
    await trade(20n * unit, false);
    await reject(vault.write.withdrawAll(asAgent), vault, 'NotOwner');
    await reject(vault.write.revokeAgent([who], asAgent), vault, 'NotOwner');
    await vault.write.revokeAgent([who]);
    await reject(trade(unit, false), vault, 'InactiveAgent');
    const tokens = [cash, ...assets];
    const totals = await Promise.all(
      tokens.map(
        async (t) =>
          (await t.read.balanceOf([owner.account.address])) + (await t.read.balanceOf([vault.address])),
      ),
    );
    await vault.write.withdrawAll();
    for (const [i, t] of tokens.entries()) {
      assert.equal(await t.read.balanceOf([vault.address]), 0n);
      assert.equal(await t.read.balanceOf([owner.account.address]), totals[i]);
      assert.equal(await t.read.balanceOf([who]), 0n);
    }
    assert.equal(await mesh.read.effectiveSignal(), 2);
  });

  it('A09 reads effectiveSignal at the exact TTL boundary without another epoch', async () => {
    const { mesh, vault, activate, trade } = await setup();
    await activate(2);
    const until = await mesh.read.signalExpiresAt();
    await time.setNextBlockTimestamp(until - 1n);
    await reject(trade(50n * unit), vault, 'CircuitBreakerRed');
    await time.setNextBlockTimestamp(until);
    await trade(50n * unit);
    assert.equal(BigInt(await time.latest()), until);
    assert.equal(await mesh.read.activeSignal(), 2);
    assert.equal(await mesh.read.effectiveSignal(), 0);
    assert.equal(await vault.read.spentToday([who]), 50n * unit);
  });

  it('A12 accumulates both directions per agent and resets exactly at UTC midnight', async () => {
    const { vault, trade, midnight, pool } = await setup();
    for (let n = 0; n < 2; n++) await reject(trade(60n * unit), vault, 'ExceedsCap');
    await reject(
      vault.write.executeSwapOrGuard([outsider.account.address, unit, true], asAgent),
      vault,
      'PoolNotAllowed',
    );
    await trade(50n * unit);
    await trade(40n * unit, false);
    await reject(trade(10n * unit + 1n), vault, 'ExceedsCap');
    await vault.write.executeForMarket([pool.address, 10n * unit, true, 2, 1n], asAgent);
    await reject(trade(unit, false), vault, 'ExceedsCap');
    await vault.write.executeSwapOrGuard([pool.address, unit, true], { account: peer.account });
    assert.equal(await vault.read.spentToday([peer.account.address]), unit);
    await time.increaseTo(midnight - 1n);
    assert.equal(await vault.read.remainingDailyCap([who]), 0n);
    await time.setNextBlockTimestamp(midnight);
    await trade(50n * unit);
    assert.equal(BigInt(await time.latest()), midnight);
    assert.equal(await vault.read.spentToday([who]), 50n * unit);
    assert.equal(await vault.read.spentToday([peer.account.address]), 0n);
  });

  it('A05 floors half the smaller of per-tx cap and daily remainder', async () => {
    const { vault, pool, expiry, trade, activate } = await setup();
    await vault.write.setMandate([who, 50n * unit + 1n, 60n * unit + 1n, expiry, pool.address]);
    await activate(1);
    await reject(trade(40n * unit), vault, 'ExceedsYellowThrottle');
    await reject(trade(25n * unit + 1n), vault, 'ExceedsYellowThrottle');
    await trade(20n * unit);
    await reject(trade(20n * unit + 1n), vault, 'ExceedsYellowThrottle');
    await trade(20n * unit);
    await trade(20n * unit + 1n, false);
    assert.equal(await vault.read.remainingDailyCap([who]), 0n);
  });

  it('preserves usage through revocation, reduced caps and renewal', async () => {
    const { vault, pool, expiry, trade } = await setup();
    await trade(40n * unit);
    await vault.write.revokeAgent([who]);
    await reject(trade(unit), vault, 'InactiveAgent');
    await vault.write.setMandate([who, 50n * unit, 30n * unit, expiry, pool.address]);
    assert.equal(await vault.read.remainingDailyCap([who]), 0n);
    await reject(trade(unit, false), vault, 'ExceedsCap');
    await vault.write.setMandate([who, 50n * unit, 45n * unit, expiry, pool.address]);
    await trade(5n * unit, false);
    assert.equal(await vault.read.spentToday([who]), 45n * unit);
  });

  it('accepts expiry itself and rejects both directions one second later', async () => {
    const { vault, trade, expiry } = await setup();
    await time.setNextBlockTimestamp(expiry);
    await trade(unit);
    assert.equal(BigInt(await time.latest()), expiry);
    await reject(trade(unit), vault, 'MandateExpired');
    await reject(trade(unit, false), vault, 'MandateExpired');
    await vault.write.withdrawAll();
  });

  it('rejects unauthorized deposits, grants, inactive agents and incompatible pools', async () => {
    const { vault, pool, cash, expiry, trade } = await setup();
    assert.equal(await vault.read.owner(), getAddress(owner.account.address));
    await reject(vault.write.deposit([unit], asAgent), vault, 'NotOwner');
    await reject(vault.write.depositAsset([0, unit], asAgent), vault, 'NotOwner');
    await reject(vault.write.setMandate([who, unit, unit, expiry, pool.address], asAgent), vault, 'NotOwner');
    await reject(
      vault.write.executeSwapOrGuard([pool.address, unit, false], { account: outsider.account }),
      vault,
      'InactiveAgent',
    );
    for (const addr of [zeroAddress, owner.account.address])
      await reject(vault.write.setMandate([addr, unit, unit, expiry, pool.address]), vault, 'InvalidMandate');
    await reject(vault.write.setMandate([who, unit, unit, 0n, pool.address]), vault, 'InvalidMandate');
    const other = await viem.deployContract('MockLiquidityPool', [cash.address]);
    await reject(vault.write.setMandate([who, unit, unit, expiry, other.address]), vault, 'PoolNotAllowed');
    await reject(trade(0n), vault, 'InvalidAmount');
    await reject(vault.write.depositAsset([4, unit]), vault, 'InvalidMarket');
    await reject(vault.write.deposit([0n]), vault, 'InvalidAmount');
  });

  it('T11 quotes decreasing proceeds, preserves the product and isolates reserves', async () => {
    const { pool, assets, cash, vault, trade, liquidity } = await setup();
    const amount = 25n * unit;
    let last = amount;
    for (let i = 0; i < 4; i++) {
      const [x, y] = await pool.read.reserves([0n]);
      const [out, bps] = await pool.read.quote([0, amount, true]);
      assert.equal(out, (amount * y) / (x + amount));
      assert.equal(bps, ((amount * y - out * x) * 10000n) / (amount * y));
      assert(out < last && bps > 0n);
      last = out;
      const before = await cash.read.balanceOf([vault.address]);
      await trade(amount);
      const [a, b] = await pool.read.reserves([0n]);
      assert.deepEqual([a, b], [x + amount, y - out]);
      assert(a * b >= x * y);
      assert.equal(await cash.read.balanceOf([vault.address]), before + out);
      assert.equal(await cash.read.balanceOf([pool.address]), b + 3n * liquidity);
      assert.equal(await assets[0].read.balanceOf([pool.address]), a);
      assert.equal(await assets[0].read.allowance([vault.address, pool.address]), 0n);
    }
    for (const market of [1n, 2n, 3n])
      assert.deepEqual(await pool.read.reserves([market]), [liquidity, liquidity]);
  });

  it('T11 reverts atomically on minimum output, dust, invalid market or reseed', async () => {
    const { pool, assets, vault, trade, liquidity } = await setup();
    const [expected] = await pool.read.quote([0, unit, true]);
    await reject(
      vault.write.executeForMarket([pool.address, unit, true, 0, expected + 1n], asAgent),
      pool,
      'InsufficientOutput',
    );
    await reject(trade(1n), pool, 'InsufficientOutput');
    await reject(
      vault.write.executeForMarket([pool.address, unit, false, 4, 1n], asAgent),
      vault,
      'InvalidMarket',
    );
    await reject(pool.write.seed([0, unit], asAgent), pool, 'NotProvider');
    await reject(pool.write.seed([0, unit]), pool, 'InvalidLiquidity');
    assert.equal(await vault.read.spentToday([who]), 0n);
    assert.equal(await assets[0].read.allowance([vault.address, pool.address]), 0n);
    assert.deepEqual(await pool.read.reserves([0n]), [liquidity, liquidity]);
  });
});
