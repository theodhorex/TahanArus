import { pathToFileURL } from 'node:url';
import type { PublicClient } from 'viem';
import { accounts, checkChain, cli, mode, read97, roles, type Env } from './public-97.js';

export async function readiness(
  env: Env,
  client?: Pick<PublicClient, 'getChainId' | 'getBalance' | 'getBlockNumber'>,
) {
  const { owner, bots } = accounts(env);
  if (!client) return { mode: 'Lokal', valid: roles.length, funded: null };
  await checkChain(client);
  const blockNumber = await client.getBlockNumber();
  const funded = await Promise.all(
    [owner, ...bots].map(async (address, i) => ({
      role: roles[i],
      positive: (await client.getBalance({ address, blockNumber })) > 0n,
    })),
  );
  return { mode: 'BSC Testnet, hanya baca', block: String(blockNumber), funded };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await cli(async () => {
    const option = mode('--read-97');
    accounts(process.env);
    const result = await readiness(
      process.env,
      option === '--read-97' ? await read97(process.env) : undefined,
    );
    console.log(JSON.stringify(result));
    if (result.funded?.some((x) => !x.positive)) process.exitCode = 2;
  });
