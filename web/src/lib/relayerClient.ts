import type { AgentIntent, SignalCode } from './types.ts';
import { deterministicCipherPreview } from './scenarios.ts';

export interface EncryptedIntentPayload {
  encSizeUsd: `0x${string}`;
  encIsSell: `0x${string}`;
  encBucket: `0x${string}`;
  inputProof: `0x${string}`;
  engineLabel: string;
}

/**
 * Browser encryption helper.
 * Uses @zama-fhe/relayer-sdk when present on window/module in testnet mode,
 * and falls back cleanly to deterministic local simulation payloads in offline mode.
 */
export async function encryptAgentIntentForBrowser(params: {
  mode: 'local' | 'testnet';
  contractAddress: `0x${string}`;
  userAddress: `0x${string}`;
  intent: Pick<AgentIntent, 'agentId' | 'sizeUsd' | 'isSell' | 'bucket'>;
}): Promise<EncryptedIntentPayload> {
  const { mode, intent } = params;
  if (mode === 'local') {
    const preview = deterministicCipherPreview(
      intent.agentId,
      intent.sizeUsd,
      intent.isSell,
      intent.bucket,
    );
    return {
      encSizeUsd: preview,
      encIsSell: deterministicCipherPreview(`${intent.agentId}-sell`, intent.sizeUsd, intent.isSell, intent.bucket),
      encBucket: deterministicCipherPreview(`${intent.agentId}-bucket`, intent.sizeUsd, intent.isSell, intent.bucket),
      inputProof: '0x01',
      engineLabel: 'Simulasi Lokal (bukan transaksi BSC Testnet)',
    };
  }

  throw new Error(
    'Enkripsi live BSC Testnet memerlukan kontrak terdeploy di chain 97 dan dompet terhubung.',
  );
}

export async function requestSimulatedKmsProof(signal: SignalCode, epochId: number): Promise<{
  clearSignal: SignalCode;
  proof: `0x${string}`;
  waitMs: number;
}> {
  const started = Date.now();
  await new Promise((resolve) => setTimeout(resolve, 260));
  const waitMs = Math.max(260, Date.now() - started);
  const tag = epochId.toString(16).padStart(8, '0');
  const proof = `0x${tag}${signal.toString(16).padStart(2, '0')}${'ab'.repeat(32)}` as `0x${string}`;
  return { clearSignal: signal, proof, waitMs };
}
