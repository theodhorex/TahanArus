export type SignalCode = 0 | 1 | 2;
export type SignalLabel = 'GREEN' | 'YELLOW' | 'RED';
export type BucketIndex = 0 | 1 | 2 | 3;
export type AppMode = 'local' | 'testnet';
export type EpochPhase = 'open' | 'closed_pending_kms' | 'verified';

export interface AgentIntent {
  agentId: string;
  agentName: string;
  role: string;
  address: `0x${string}`;
  sizeUsd: number;
  isSell: boolean;
  bucket: BucketIndex;
  submittedInEpoch: boolean;
  ciphertextPreview: `0x${string}`;
}

export interface RiskEvaluation {
  signal: SignalCode;
  label: SignalLabel;
  allowPct: number;
  n: number;
  distinctAgents: number;
  scoreBps: number;
  totalVol: number;
  volPartBps: number;
  concPartBps: number;
  sellPartBps: number;
  velPartBps: number;
}

export interface MandateState {
  perTxCap: number;
  dailyCap: number;
  spentToday: number;
  expirySec: number;
  allowedPool: `0x${string}`;
  revoked: boolean;
}

export interface PoolReserve {
  market: BucketIndex;
  symbol: string;
  base: number;
  cash: number;
}

export interface VaultBalances {
  usdc: number;
  assets: [number, number, number, number];
}

export interface EpochRecord {
  epochId: number;
  phase: EpochPhase;
  startedAtSec: number;
  closedAtSec: number | null;
  verifiedAtSec: number | null;
  expiresAtSec: number | null;
  participantCount: number;
  signal: SignalCode;
  label: SignalLabel;
  signalHandle: `0x${string}`;
  kmsProof: `0x${string}` | null;
  relayerWaitMs: number | null;
  closeTxHash: `0x${string}` | null;
  verifyTxHash: `0x${string}` | null;
}

export interface ActionLogEntry {
  id: string;
  timestampIso: string;
  mode: AppMode;
  kind: 'intent' | 'epoch' | 'vault' | 'privacy';
  status: 'ok' | 'blocked' | 'warn';
  title: string;
  detail: string;
  txHash?: `0x${string}`;
}

export interface WalletSessionState {
  address: `0x${string}` | null;
  chainId: number | null;
  isConnected: boolean;
  isCorrectNetwork: boolean;
}
