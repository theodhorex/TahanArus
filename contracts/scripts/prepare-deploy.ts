import { pathToFileURL } from 'node:url';
import {
  encodeFunctionData,
  encodeDeployData,
  isAddressEqual,
  isHash,
  keccak256,
  type Hex,
  type PublicClient,
} from 'viem';
import { artifact } from './artifact.js';
import { accounts, address, checkChain, cli, mode, read97, SetupError, type Env } from './public-97.js';

export function creation(env: Env) {
  const { owner: from } = accounts(env);
  if (env.BSC_TESTNET_CHAIN_ID !== '97') throw new SetupError('Tetapkan BSC_TESTNET_CHAIN_ID=97.');
  const name = env.CONTRACT;
  let data: Hex;
  if (name === 'TahanArusMesh') data = encodeDeployData(artifact('TahanArusMesh'));
  else if (name === 'MockUSDC' || name === 'MockLiquidityPool' || name === 'TahanArusVault') {
    if (env.TOKEN_MODE !== 'MockUSDC') throw new SetupError('Tunggu keputusan T05 sebelum T14.');
    if (name === 'MockUSDC') data = encodeDeployData(artifact('MockUSDC'));
    else if (name === 'MockLiquidityPool') {
      const token = address(env, 'TOKEN_ADDRESS');
      if (isAddressEqual(token, '0xbD875FBC6048461f703691793049Da082CeF9e78'))
        throw new SetupError('Pool ini memerlukan ERC-20.');
      data = encodeDeployData({ ...artifact('MockLiquidityPool'), args: [token] });
    } else {
      const mesh = address(env, 'MESH_ADDRESS');
      const pool = address(env, 'POOL_ADDRESS');
      if (isAddressEqual(mesh, pool)) throw new SetupError('Pool dan Mesh harus berbeda.');
      data = encodeDeployData({ ...artifact('TahanArusVault'), args: [mesh, pool] });
    }
  } else throw new SetupError('Periksa pilihan CONTRACT.');
  return { name, request: { chainId: 97, from, data } };
}

// An external wallet must have submitted exactly this constructor transaction.
export async function receipt97(env: Env, client: PublicClient) {
  const { name, request } = creation(env);
  const hash = env.DEPLOY_TX;
  if (!hash || !isHash(hash)) throw new SetupError('Gunakan DEPLOY_TX terkonfirmasi.');
  await checkChain(client);
  const tx = await client.getTransaction({ hash });
  const receipt = await client.getTransactionReceipt({ hash });
  const to = receipt.contractAddress;
  if (
    tx.to !== null ||
    !to ||
    receipt.status !== 'success' ||
    !isAddressEqual(tx.from, request.from) ||
    tx.input.toLowerCase() !== request.data.toLowerCase() ||
    tx.value !== 0n
  )
    throw new SetupError('Transaksi tidak cocok dengan konstruktor lokal.');
  const code = await client.getCode({ address: to });
  if (!code || code === '0x') throw new SetupError('Kode kontrak tidak ditemukan.');
  return {
    chainId: 97,
    name,
    address: to,
    hash,
    block: String(receipt.blockNumber),
    runtimeHash: keccak256(code),
    sourceVerification: 'pending',
  };
}

export function mandates(env: Env) {
  const { owner: from, bots } = accounts(env);
  if (env.TOKEN_MODE !== 'MockUSDC' || env.BSC_TESTNET_CHAIN_ID !== '97')
    throw new SetupError('Periksa TOKEN_MODE dan chain 97.');
  const to = address(env, 'VAULT_ADDRESS');
  const pool = address(env, 'POOL_ADDRESS');
  const expiry = BigInt(env.MANDATE_EXPIRY ?? '0');
  if (expiry <= BigInt(Math.floor(Date.now() / 1000)) || expiry >= 1n << 64n)
    throw new SetupError('Periksa MANDATE_EXPIRY dalam detik Unix.');
  const { abi } = artifact('TahanArusVault');
  return bots.map((bot) => ({
    chainId: 97,
    from,
    to,
    data: encodeFunctionData({
      abi,
      functionName: 'setMandate',
      args: [bot, 50_000_000n, 100_000_000n, expiry, pool],
    }),
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await cli(async () => {
    const option = mode('--prepare-97', '--receipt-97', '--mandates-97');
    if (option === 'offline') {
      const names = ['TahanArusMesh', 'MockUSDC', 'MockLiquidityPool', 'TahanArusVault'] as const;
      for (const name of names)
        console.log({ mode: 'Lokal', name, bytecodeHash: keccak256(artifact(name).bytecode) });
      return;
    }
    if (option === '--mandates-97')
      return console.log(
        JSON.stringify({ mode: 'Lokal, belum ditandatangani', requests: mandates(process.env) }),
      );
    const prepared = creation(process.env);
    if (option === '--prepare-97')
      return console.log(JSON.stringify({ mode: 'Lokal, belum ditandatangani', ...prepared }));
    console.log(JSON.stringify(await receipt97(process.env, await read97(process.env))));
  });
