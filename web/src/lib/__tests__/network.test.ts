import test from 'node:test';
import assert from 'node:assert/strict';
import { isExpectedChain } from '../wagmi.ts';
import { hasLiveTestnetContracts, CHAIN_97_DEPLOYMENT } from '../../contracts/addresses.ts';
import { createCleanMandate, reconcileWalletSwitch, type PersistedDemoSnapshot } from '../sessionState.ts';
import { createInitialReserves, createInitialVaultBalances } from '../poolMath.ts';

test('isExpectedChain accepts only BSC Testnet chain 97 (F12)', () => {
  assert.equal(isExpectedChain(97), true);
  assert.equal(isExpectedChain(56), false);
  assert.equal(isExpectedChain(1), false);
  assert.equal(isExpectedChain(31337), false);
  assert.equal(isExpectedChain(null), false);
  assert.equal(isExpectedChain(undefined), false);
});

test('hasLiveTestnetContracts distinguishes empty vs complete deployment config', () => {
  assert.equal(
    hasLiveTestnetContracts({
      ...CHAIN_97_DEPLOYMENT,
      mesh: null,
      vault: null,
      pool: null,
    }),
    false,
  );

  assert.equal(
    hasLiveTestnetContracts({
      ...CHAIN_97_DEPLOYMENT,
      mesh: '0x1111111111111111111111111111111111111111',
      vault: '0x2222222222222222222222222222222222222222',
      pool: '0x3333333333333333333333333333333333333333',
    }),
    true,
  );
});

test('reconcileWalletSwitch resets account state on wallet switch and disconnect (null)', () => {
  const nowSec = 1_767_000_000;
  const snapshot: PersistedDemoSnapshot = {
    accountScope: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    epochHistory: [],
    mandate: { ...createCleanMandate(nowSec), spentToday: 60, revoked: true },
    reserves: createInitialReserves(),
    balances: createInitialVaultBalances(),
    logs: [
      {
        id: 'log-1',
        timestampIso: '2026-12-29T14:40:00Z',
        mode: 'testnet',
        kind: 'vault',
        status: 'ok',
        title: 'Lama',
        detail: 'Sesi sebelumnya',
      },
    ],
  };

  const switched = reconcileWalletSwitch(
    snapshot,
    '0xBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
    nowSec + 20,
  );
  assert.equal(switched.accountScope, '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
  assert.equal(switched.mandate.spentToday, 0);
  assert.equal(switched.mandate.revoked, false);
  assert.equal(switched.logs.length, 0);

  const disconnected = reconcileWalletSwitch(switched, null, nowSec + 40);
  assert.equal(disconnected.accountScope, 'public-readonly');
  assert.equal(disconnected.logs.length, 0);
});
