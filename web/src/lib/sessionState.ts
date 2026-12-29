import type { ActionLogEntry, EpochRecord, MandateState, PoolReserve, VaultBalances } from './types.ts';
import { createInitialReserves, createInitialVaultBalances } from './poolMath.ts';
import { DEMO_POOL_ADDRESS } from './scenarios.ts';

export interface PersistedDemoSnapshot {
  accountScope: string;
  epochHistory: EpochRecord[];
  mandate: MandateState;
  reserves: PoolReserve[];
  balances: VaultBalances;
  logs: ActionLogEntry[];
}

export function normalizeAccountScope(address: string | null | undefined): string {
  return address && /^0x[a-fA-F0-9]{40}$/.test(address) ? address.toLowerCase() : 'public-readonly';
}

export function createCleanMandate(nowSec: number): MandateState {
  return {
    perTxCap: 50,
    dailyCap: 100,
    spentToday: 0,
    expirySec: nowSec + 86_400,
    allowedPool: DEMO_POOL_ADDRESS,
    revoked: false,
  };
}

/**
 * Clears account-scoped mandate, logs, and transient balances whenever the connected
 * wallet address changes (acceptance requirement A14 / F12), while keeping public chain
 * epoch history intact.
 */
export function reconcileWalletSwitch(
  prevSnapshot: PersistedDemoSnapshot,
  nextAddress: string | null | undefined,
  nowSec: number,
): PersistedDemoSnapshot {
  const nextScope = normalizeAccountScope(nextAddress);
  if (prevSnapshot.accountScope === nextScope) {
    return prevSnapshot;
  }

  return {
    accountScope: nextScope,
    epochHistory: prevSnapshot.epochHistory,
    mandate: createCleanMandate(nowSec),
    reserves: createInitialReserves(),
    balances: createInitialVaultBalances(),
    logs: [],
  };
}
