import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateEpochRisk } from '../riskEngine.ts';
import { createInitialReserves, createInitialVaultBalances, simulateVaultTrade } from '../poolMath.ts';
import { buildPresetIntents, DEMO_POOL_ADDRESS } from '../scenarios.ts';
import type { MandateState } from '../types.ts';

test('evaluateEpochRisk matches GREEN, YELLOW, and RED preset boundaries', () => {
  const normal = evaluateEpochRisk(buildPresetIntents('normal'));
  assert.equal(normal.signal, 0);
  assert.equal(normal.label, 'GREEN');
  assert.equal(normal.scoreBps, 1816);

  const yellow = evaluateEpochRisk(buildPresetIntents('yellow'));
  assert.equal(yellow.signal, 1);
  assert.equal(yellow.label, 'YELLOW');
  assert.equal(yellow.scoreBps, 5626);

  const red = evaluateEpochRisk(buildPresetIntents('red'));
  assert.equal(red.signal, 2);
  assert.equal(red.label, 'RED');
  assert.equal(red.scoreBps, 8026);
});

test('evaluateEpochRisk stays GREEN under minDistinctAgents and clamps invalid buckets', () => {
  const single = evaluateEpochRisk([
    { agentId: '1', sizeUsd: 1_000_000, bucket: 0, isSell: true },
  ]);
  assert.equal(single.signal, 0);

  const clamped = evaluateEpochRisk([
    { agentId: '1', sizeUsd: 350_000, bucket: 99, isSell: true },
    { agentId: '2', sizeUsd: 300_000, bucket: -1, isSell: true },
    { agentId: '3', sizeUsd: 250_000, bucket: 0, isSell: true },
    { agentId: '4', sizeUsd: 200_000, bucket: 0, isSell: true },
  ]);
  assert.equal(clamped.signal, 2);
  assert.equal(clamped.concPartBps, 2500);
});

test('simulateVaultTrade enforces YELLOW 50% throttle, RED sell halt, and rescue buy allowance', () => {
  const nowSec = 1_767_000_000;
  const mandate: MandateState = {
    perTxCap: 50,
    dailyCap: 100,
    spentToday: 0,
    expirySec: nowSec + 3600,
    allowedPool: DEMO_POOL_ADDRESS,
    revoked: false,
  };
  const reserves = createInitialReserves();
  const balances = createInitialVaultBalances();

  // YELLOW cuts 50 -> 25: selling 40 fails, selling 20 succeeds
  const yellowReject = simulateVaultTrade({
    mandate,
    reserves,
    balances,
    poolAddress: DEMO_POOL_ADDRESS,
    market: 0,
    amountUnits: 40,
    isSell: true,
    effectiveSignal: 1,
    nowSec,
  });
  assert.equal(yellowReject.ok, false);
  assert.equal(yellowReject.reasonCode, 'ExceedsYellowThrottle');

  const yellowOk = simulateVaultTrade({
    mandate,
    reserves,
    balances,
    poolAddress: DEMO_POOL_ADDRESS,
    market: 0,
    amountUnits: 20,
    isSell: true,
    effectiveSignal: 1,
    nowSec,
  });
  assert.equal(yellowOk.ok, true);
  assert.equal(yellowOk.nextMandate.spentToday, 20);

  // RED blocks sells but allows rescue buys
  const redSell = simulateVaultTrade({
    mandate,
    reserves,
    balances,
    poolAddress: DEMO_POOL_ADDRESS,
    market: 0,
    amountUnits: 10,
    isSell: true,
    effectiveSignal: 2,
    nowSec,
  });
  assert.equal(redSell.ok, false);
  assert.equal(redSell.reasonCode, 'CircuitBreakerRed');

  const redBuy = simulateVaultTrade({
    mandate,
    reserves,
    balances,
    poolAddress: DEMO_POOL_ADDRESS,
    market: 0,
    amountUnits: 40,
    isSell: false,
    effectiveSignal: 2,
    nowSec,
  });
  assert.equal(redBuy.ok, true);
  assert.ok(redBuy.outputUnits > 0);
});
