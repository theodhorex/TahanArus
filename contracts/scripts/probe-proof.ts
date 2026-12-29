import { canDecryptValue } from '@fhevm/sdk/actions/decrypt';
import { canDecryptPublicValue } from '@fhevm/sdk/actions/base';
import type { FhevmDecryptClient } from '@fhevm/sdk/types';
import { decodeAbiParameters, type Hex, zeroHash } from 'viem';

export async function publicDecrypt(
  client: Pick<FhevmDecryptClient, 'decryptPublicValuesWithSignatures'>,
  handle: Hex,
) {
  if (handle === zeroHash) throw new Error('Probe belum menerima input.');
  const start = performance.now();
  const { checkSignaturesArgs: result } = await client.decryptPublicValuesWithSignatures({
    encryptedValues: [handle],
  });
  const [signal] = decodeAbiParameters([{ type: 'uint8' }], result.abiEncodedCleartexts);
  if (signal > 2 || result.handlesList.length !== 1 || result.handlesList[0] !== handle)
    throw new Error('Respons relayer tidak sesuai.');
  return { signal, proof: result.decryptionProof, elapsedMs: Math.round(performance.now() - start) };
}

export async function checkPrivateInputs(
  client: FhevmDecryptClient,
  contractAddress: Hex,
  userAddress: Hex,
  inputs: readonly [Hex, Hex],
) {
  for (const encryptedValue of inputs) {
    const access = await canDecryptValue(client, { contractAddress, userAddress, encryptedValue });
    if (
      access.allowed ||
      access.details.userAllowed ||
      (await canDecryptPublicValue(client, { encryptedValue }))
    )
      throw new Error('Izin baca tidak sesuai.');
  }
}
