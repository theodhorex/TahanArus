import type {
  ActionLogEntry,
  AgentIntent,
  AppMode,
  BucketIndex,
  EpochRecord,
  MandateState,
  PoolReserve,
  RiskEvaluation,
  SignalCode,
  VaultBalances,
  WalletSessionState,
} from './types.ts';
import type { ScenarioPresetKey } from './scenarios.ts';

export interface NetworkBarProps {
  mode: AppMode;
  onModeChange: (nextMode: AppMode) => void;
  wallet: WalletSessionState;
  hasLiveContracts: boolean;
  onConnectWallet: () => void;
  onDisconnectWallet: () => void;
  onSwitchToBscTestnet: () => void;
}

export interface ArenaCascadeProps {
  mode: AppMode;
  activePreset: ScenarioPresetKey | 'custom';
  onSelectPreset: (preset: ScenarioPresetKey) => void;
  intents: AgentIntent[];
  onUpdateIntent: (agentId: string, patch: Partial<Pick<AgentIntent, 'sizeUsd' | 'isSell' | 'bucket'>>) => void;
  onSubmitIntentsToEpoch: () => void;
  evaluation: RiskEvaluation;
  currentEpoch: EpochRecord;
  isWalletReady: boolean;
}

export interface EpochWorkflowProps {
  mode: AppMode;
  currentEpoch: EpochRecord;
  evaluation: RiskEvaluation;
  nowSec: number;
  isRelayerWaiting: boolean;
  onCloseEpoch: () => void;
  onFetchKmsProof: () => void;
  onVerifySignal: () => void;
  onAdvanceEpoch: () => void;
  onFastForwardTtl: () => void;
}

export interface MandatePanelProps {
  mode: AppMode;
  effectiveSignal: SignalCode;
  mandate: MandateState;
  reserves: PoolReserve[];
  balances: VaultBalances;
  logs: ActionLogEntry[];
  onUpdateMandate: (patch: Partial<Pick<MandateState, 'perTxCap' | 'dailyCap'>>) => void;
  onExecuteTrade: (market: BucketIndex, amountUnits: number, isSell: boolean) => void;
  onRevokeAgent: () => void;
  onRestoreMandate: () => void;
  onWithdrawAll: () => void;
}

export interface PrivacyInspectorProps {
  mode: AppMode;
  intents: AgentIntent[];
  currentEpoch: EpochRecord;
  outsiderAttempted: boolean;
  outsiderResultMessage: string | null;
  onTestOutsiderDecrypt: (targetField: 'encSizeUsd' | 'totalVol' | 'sellCount') => void;
}

export interface PublicProofViewProps {
  epochHistory: EpochRecord[];
  activeSignal: SignalCode;
  signalExpiresAtSec: number | null;
  nowSec: number;
}
