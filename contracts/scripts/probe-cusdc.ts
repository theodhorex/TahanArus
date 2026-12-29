import { pathToFileURL } from 'node:url';
import { encodeFunctionData, parseAbi, type PublicClient } from 'viem';
import { accounts, sdk97, checkChain, cli, mode, read97, SetupError, type Env } from './public-97.js';

export const token = '0xbD875FBC6048461f703691793049Da082CeF9e78';
const abi = parseAbi([
  'function isOperator(address holder,address spender) view returns (bool)',
  'function confidentialBalanceOf(address holder) view returns (bytes32)',
  'function confidentialTransfer(address to,bytes32 amount,bytes inputProof) returns (bytes32)',
  'function setOperator(address operator,uint48 until)',
]);

// Probe the candidate interface by eth_call. A successful call does not prove transfer support.
export async function inspectToken(
  env: Env,
  client: Pick<PublicClient, 'getChainId' | 'getCode' | 'readContract'>,
) {
  const { owner, bots } = accounts(env);
  await checkChain(client);
  const code = await client.getCode({ address: token });
  if (!code || code === '0x') throw new SetupError('Kode cUSDCMock tidak ditemukan.');
  const [operator, handle] = await Promise.all([
    client.readContract({ address: token, abi, functionName: 'isOperator', args: [owner, bots[0]] }),
    client.readContract({ address: token, abi, functionName: 'confidentialBalanceOf', args: [owner] }),
  ]);
  if (typeof operator !== 'boolean' || typeof handle !== 'string' || !/^0x[\da-f]{64}$/i.test(handle))
    throw new SetupError('Respons antarmuka token tidak sesuai.');
  return { mode: 'BSC Testnet, hanya baca', operator, balanceHandleReadable: true, transferVerified: false };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await cli(async () => {
    const option = mode('--read-97', '--simulate-97');
    if (option === 'offline') {
      const revokeSelector = encodeFunctionData({ abi, functionName: 'setOperator', args: [token, 0] }).slice(
        0,
        10,
      );
      console.log({ mode: 'Lokal', token, revokeSelector, transferVerified: false });
      return;
    }
    const { owner, bots } = accounts(process.env);
    const client = await read97(process.env);
    const state = await inspectToken(process.env, client);
    if (option === '--read-97') return console.log(state);
    // Independent eth_call simulations. No operator rights persist.
    await client.simulateContract({
      address: token,
      account: owner,
      abi,
      functionName: 'setOperator',
      args: [bots[0], Number((await client.getBlock()).timestamp) + 300],
    });
    const sdk = await sdk97(client);
    const { encryptedValues, inputProof } = await sdk.encryptValues({
      contractAddress: token,
      userAddress: owner,
      values: [{ type: 'euint64', value: 1n }],
    });
    await client.simulateContract({
      address: token,
      account: owner,
      abi,
      functionName: 'confidentialTransfer',
      args: [bots[0], encryptedValues[0], inputProof],
    });
    console.log({ ...state, simulation: 'setOperator + confidentialTransfer', depositVerified: false });
  });
