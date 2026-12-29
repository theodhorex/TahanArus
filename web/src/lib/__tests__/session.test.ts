import test from 'node:test';
import assert from 'node:assert/strict';
import { createCleanMandate, reconcileWalletSwitch, type PersistedDemoSnapshot } from '../sessionState.ts';
import { createInitialReserves, createInitialVaultBalances } from '../poolMath.ts';

test('reconcileWalletSwitch clears old account state and preserves public epoch history (A14/F12)', () => {
  const nowSec = 1_767_000_000;
  const initial: PersistedDemoSnapshot = {
    accountScope: '0x1111111111111111111111111111111111111001',
    epochHistory: [
      {
        epochId: 1,
        phase: 'verified',
        startedAtSec: nowSec - 120,
        closedAtSec: nowSec - 60,
        verifiedAtSec: nowSec - 45,
        expiresAtSec: nowSec + 135,
        participantCount: 4,
        signal: 2,
        label: 'RED',
        signalHandle: '0x0000000000000000000000000000000000000000000000000000000000000001',
        kmsProof: '0x1234',
        relayerWaitMs: 1240,
        closeTxHash: '0xaaaa',
        verifyTxHash: '0xbbbb',
      },
    ],
    mandate: { ...createCleanMandate(nowSec), spentToday: 80, revoked: true },
    reserves: createInitialReserves(),
    balances: createInitialVaultBalances(),
    logs: [
      {
        id: '1',
        timestampIso: '2026-12-29T14:00:00Z',
        mode: 'local',
        kind: 'vault',
        status: 'blocked',
        title: 'Ditolak',
        detail: 'Contoh log akun lama',
      },
    ],
  };

  const switched = reconcileWalletSwitch(
    initial,
    '0x2222222222222222222222222222222222222002',
    nowSec + 10,
  );

  assert.equal(switched.accountScope, '0x2222222222222222222222222222222222222002');
  assert.equal(switched.logs.length, 0);
  assert.equal(switched.mandate.spentToday, 0);
  assert.equal(switched.mandate.revoked, false);
  assert.equal(switched.epochHistory.length, 1);
  assert.equal(switched.epochHistory[0].label, 'RED');
});
