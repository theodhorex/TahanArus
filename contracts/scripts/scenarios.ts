import type { FhevmEncryptClient, FhevmDecryptClient } from '@fhevm/sdk/types';
import { type Address, type Hex, zeroHash } from 'viem';
import { publicDecrypt } from './probe-proof.js';
import { SetupError } from './public-97.js';
import { evaluateEpochRisk } from '../test/fixtures/risk.js';

export function intent(agentId: number, sizeUsd: number, isSell: boolean, bucket: number) {
  return { agentId: String(agentId), sizeUsd: BigInt(sizeUsd), isSell, bucket };
}
export type Intent = ReturnType<typeof intent>;

// Synthetic fixtures only. No values from users or from the network.
export const normal = [
  intent(1, 50_000, false, 0),
  intent(2, 40_000, true, 1),
  intent(3, 60_000, false, 2),
  intent(4, 30_000, false, 3),
];
export const wave = [intent(1, 250_000, true, 0), intent(2, 200_000, true, 0), intent(3, 100_000, false, 1)];
export const crash = [350_000, 300_000, 250_000, 200_000].map((n, i) => intent(i + 1, n, true, 0));
export const concentrated = [50_000, 50_000, 50_000].map((n, i) => intent(i + 1, n, true, 0));
export const fourBots = { green: normal, yellow: [...concentrated, intent(4, 50_000, true, 0)], red: crash };

export function signal(rows: readonly Intent[]) {
  return evaluateEpochRisk([...rows]).signal;
}

export async function encryptIntent(
  client: Pick<FhevmEncryptClient, 'encryptValues'>,
  contractAddress: Address,
  userAddress: Address,
  row: Intent,
) {
  const { encryptedValues, inputProof } = await client.encryptValues({
    contractAddress,
    userAddress,
    values: [
      { type: 'euint64', value: row.sizeUsd },
      { type: 'ebool', value: row.isSell },
      { type: 'euint8', value: row.bucket },
    ],
  });
  if (
    encryptedValues.length !== 3 ||
    encryptedValues.some((h) => h.toLowerCase() === zeroHash) ||
    inputProof.length <= 2
  )
    throw new SetupError('Input terenkripsi tidak lengkap.');
  return [encryptedValues[0], encryptedValues[1], encryptedValues[2], inputProof] as const;
}

// Only the signal returned by the closed epoch belongs here.
export async function signalProof(
  client: Pick<FhevmDecryptClient, 'decryptPublicValuesWithSignatures'>,
  handle: Hex,
  expected: number,
) {
  const result = await publicDecrypt(client, handle);
  if (result.signal !== expected || result.proof.length <= 2)
    throw new SetupError('Bukti sinyal berbeda dari acuan.');
  return result;
}
