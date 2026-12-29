import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  getAddress,
  http,
  isAddress,
  zeroAddress,
  type Address,
  type PublicClient,
} from 'viem';
import { bscTestnet } from 'viem/chains';

export const roles = [
  'OWNER_ADDRESS',
  'BOT_1_ADDRESS',
  'BOT_2_ADDRESS',
  'BOT_3_ADDRESS',
  'BOT_4_ADDRESS',
] as const;
export type Env = Readonly<Record<string, string | undefined>>;
export class SetupError extends Error {}

export function address(env: Env, key: string): Address {
  const value = env[key];
  if (!value || !isAddress(value) || value === zeroAddress) {
    throw new SetupError(`Periksa alamat publik ${key}.`);
  }
  return getAddress(value);
}

export function accounts(env: Env) {
  if ((env.BSC_TESTNET_CHAIN_ID ?? '97') !== '97') throw new SetupError('Hanya chain 97.');
  const [owner, ...bots] = roles.map((key) => address(env, key));
  if (new Set([owner, ...bots]).size !== roles.length) throw new SetupError('Kelima alamat harus berbeda.');
  return { owner, bots };
}

// Do not use a chain's default public RPC or inspect any signer configuration.
export async function read97(env: Env): Promise<PublicClient> {
  if (env.BSC_TESTNET_CHAIN_ID !== '97') throw new SetupError('Tetapkan BSC_TESTNET_CHAIN_ID=97.');
  const raw = env.BSC_TESTNET_RPC_URL;
  const url = raw && URL.canParse(raw) ? new URL(raw) : undefined;
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.hash)
    throw new SetupError('Gunakan BSC_TESTNET_RPC_URL HTTPS publik.');
  const client = createPublicClient({
    chain: bscTestnet,
    transport: http(url.href, {
      retryCount: 0,
      timeout: 12_000,
      fetchOptions: { redirect: 'error' },
    }),
  });
  await checkChain(client);
  return client;
}

export async function checkChain(client: Pick<PublicClient, 'getChainId'>) {
  if ((await client.getChainId()) !== 97) throw new SetupError('RPC di luar chain 97.');
}

export function mode(...allowed: string[]) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && !allowed.includes(args[0]))) {
    throw new SetupError(`Opsi tersedia: ${allowed.join(', ')}.`);
  }
  return args[0] ?? 'offline';
}

// Never echo provider errors, URLs, raw arguments or decrypted data.
export async function cli(run: () => Promise<void>) {
  try {
    await run();
  } catch (error) {
    console.error(
      error instanceof SetupError
        ? error.message
        : 'Pemeriksaan gagal. Periksa build, RPC, ABI, dan status kontrak.',
    );
    process.exitCode = 1;
  }
}

export async function sdk97(publicClient: PublicClient) {
  await checkChain(publicClient);
  const { bscTestnet: chain } = await import('@fhevm/sdk/chains');
  const { setFhevmRuntimeConfig, createFhevmClient } = await import('@fhevm/sdk/viem');
  if (chain.id !== 97) throw new SetupError('Preset FHEVM salah.');
  setFhevmRuntimeConfig({});
  const sdk = createFhevmClient({ publicClient, chain });
  await sdk.ready;
  return sdk;
}

// A provider timeout, empty return or an unrelated revert cannot count as a brake.
export async function expectRevert(call: Promise<unknown>, name: string) {
  try {
    await call;
  } catch (error) {
    const revert =
      error instanceof BaseError && error.walk((x) => x instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError && revert.data?.errorName === name) return;
    throw error;
  }
  throw new SetupError('Simulasi yang semestinya ditolak justru lolos.');
}
