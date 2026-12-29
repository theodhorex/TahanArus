import { readFileSync } from 'node:fs';
import type { ArtifactMap } from 'hardhat/types/artifacts';
import { isHex } from 'viem';
import { SetupError } from './public-97.js';

// Read only the compiler products. No remote ABI, wallet, or Hardhat network initialization.
export function artifact<T extends keyof ArtifactMap & string>(name: T): ArtifactMap[T] {
  const url = new URL(`../artifacts/contracts/${name}.sol/${name}.json`, import.meta.url);
  const item = JSON.parse(readFileSync(url, 'utf8'));
  if (
    item.contractName !== name ||
    !Array.isArray(item.abi) ||
    !isHex(item.bytecode) ||
    item.bytecode === '0x'
  )
    throw new SetupError('Artefak tidak lengkap. Jalankan npm run build.');
  return item;
}
