import { pathToFileURL } from 'node:url';
import {
  decodeFunctionData,
  isHash,
  parseEventLogs,
  parseAbi,
  encodeFunctionData,
  getContract,
  isAddressEqual,
  zeroHash,
  type Address,
  type PublicClient,
} from 'viem';
import {
  expectRevert,
  sdk97,
  accounts,
  address,
  checkChain,
  cli,
  mode,
  read97,
  SetupError,
  type Env,
} from './public-97.js';
import { artifact } from './artifact.js';
import { encryptIntent, fourBots, signal, signalProof } from './scenarios.js';

export function scenario(env: Env) {
  const name = env.SCENARIO;
  if (name !== 'green' && name !== 'yellow' && name !== 'red')
    throw new SetupError('Pilih SCENARIO=green, yellow atau red.');
  return fourBots[name];
}

// One step per invocation. Only the external wallet can submit these requests.
export async function meshPlan(env: Env, client: PublicClient, prepare: boolean) {
  const { owner, bots } = accounts(env);
  const to = address(env, 'MESH_ADDRESS');
  await checkChain(client);
  const { abi } = artifact('TahanArusMesh');
  const mesh = getContract({ address: to, abi, client });
  const id = await mesh.read.currentEpochId();
  const [admin, handle, count, start, duration, block, registered, submitted] = await Promise.all([
    mesh.read.admin(),
    mesh.read.signalHandle([id]),
    mesh.read.intentCount([id]),
    mesh.read.epochStartedAt(),
    mesh.read.EPOCH_DURATION(),
    client.getBlock(),
    Promise.all(bots.map((bot) => mesh.read.registeredAgents([bot]))),
    Promise.all(bots.map((bot) => mesh.read.hasSubmitted([id, bot]))),
  ]);
  if (!isAddressEqual(owner, admin)) throw new SetupError('Admin Mesh berbeda.');
  const summary = {
    mode: 'BSC Testnet, tanpa tanda tangan',
    id: String(id),
    registered: registered.filter(Boolean).length,
    count: Number(count),
    pendingProof: handle !== zeroHash,
    deadline: String(start + duration),
  };
  if (!prepare)
    return {
      ...summary,
      active: await mesh.read.effectiveSignal(),
      previous: id > 1n ? await mesh.read.epochSignal([id - 1n]) : null,
    };
  const tx = (from: Address, data: `0x${string}`) => ({ chainId: 97, from, to, data });
  if (registered.includes(false))
    return {
      ...summary,
      step: 'registerAgent',
      requests: bots.flatMap((bot, i) =>
        registered[i]
          ? []
          : [tx(owner, encodeFunctionData({ abi, functionName: 'registerAgent', args: [bot] }))],
      ),
    };
  if (env.EPOCH_ID !== String(id))
    throw new SetupError('Periksa EPOCH_ID sebelum menyiapkan langkah berikutnya.');
  if (count !== BigInt(submitted.filter(Boolean).length))
    throw new SetupError('Ada peserta di luar empat bot.');
  if (handle === zeroHash && (count === 4n || block.timestamp >= start + duration)) {
    return {
      ...summary,
      step: 'closeEpoch',
      complete: count === 4n,
      requests: [tx(owner, encodeFunctionData({ abi, functionName: 'closeEpoch' }))],
    };
  }
  if (handle !== zeroHash && count < 2n) throw new SetupError('Epoch tidak konsisten.');
  const rows = scenario(env);
  const sdk = await sdk97(client);
  if (handle !== zeroHash) {
    const verified = await signalProof(sdk, handle, signal(rows.filter((_, i) => submitted[i])));
    const args = [id, verified.signal, verified.proof] as const;
    await expectRevert(
      mesh.simulate.verifySignal([id, (verified.signal + 1) % 3, verified.proof], { account: owner }),
      'InvalidDecryptionProof',
    );
    await mesh.simulate.verifySignal(args, { account: owner });
    return {
      ...summary,
      step: 'verifySignal',
      complete: count === 4n,
      alteredProofRejectedInSimulation: true,
      signal: verified.signal,
      elapsedMs: verified.elapsedMs,
      requests: [tx(owner, encodeFunctionData({ abi, functionName: 'verifySignal', args }))],
    };
  }
  const requests = [];
  for (const [i, bot] of bots.entries()) {
    if (submitted[i]) continue;
    const args = await encryptIntent(sdk, to, bot, rows[i]);
    requests.push(tx(bot, encodeFunctionData({ abi, functionName: 'submitIntent', args })));
  }
  if (
    (await mesh.read.currentEpochId()) !== id ||
    (await mesh.read.signalHandle([id])) !== zeroHash ||
    (await client.getBlock()).timestamp >= start + duration ||
    (await mesh.read.intentCount([id])) !== count
  )
    throw new SetupError('Epoch berubah selama enkripsi. Baca ulang keadaan.');
  return { ...summary, step: 'submitIntent', requests };
}

// Read ACL permissions only. A signed outsider test in a browser remains necessary.
async function aclPlan(env: Env, client: PublicClient) {
  const { owner, bots } = accounts(env);
  const contractAddress = address(env, 'MESH_ADDRESS');
  const hash = env.MESH_SUBMIT_TX;
  if (!hash || !isHash(hash)) throw new SetupError('Perlu MESH_SUBMIT_TX.');
  const tx = await client.getTransaction({ hash });
  const receipt = await client.getTransactionReceipt({ hash });
  if (
    !tx.to ||
    !isAddressEqual(tx.to, contractAddress) ||
    !bots.some((bot) => isAddressEqual(tx.from, bot)) ||
    receipt.status !== 'success'
  )
    throw new SetupError('Transaksi bukan kiriman bot ke Mesh.');
  const { abi } = artifact('TahanArusMesh');
  const call = decodeFunctionData({ abi, data: tx.input });
  if (call.functionName !== 'submitIntent') throw new SetupError('Pilih transaksi submitIntent.');
  const { bscTestnet: chain } = await import('@fhevm/sdk/chains');
  const acl = chain.fhevm.contracts.acl.address;
  const events = parseEventLogs({
    abi: parseAbi(['event Allowed(address indexed caller,address indexed account,bytes32 handle)']),
    logs: receipt.logs.filter((l) => isAddressEqual(l.address, acl)),
  });
  const totals = events
    .filter((e) => isAddressEqual(e.args.account, contractAddress))
    .map((e) => e.args.handle);
  if (totals.length !== 6) throw new SetupError('Enam handle agregat belum teridentifikasi.');
  const { canDecryptPublicValue } = await import('@fhevm/sdk/actions/base');
  const { canDecryptValue } = await import('@fhevm/sdk/actions/decrypt');
  const sdk = await sdk97(client);
  for (const encryptedValue of [...call.args.slice(0, 3), ...totals]) {
    const rights = await canDecryptValue(sdk, { contractAddress, userAddress: owner, encryptedValue });
    if (
      rights.allowed ||
      rights.details.userAllowed ||
      (await canDecryptPublicValue(sdk, { encryptedValue }))
    )
      throw new SetupError('Izin baca terlalu luas.');
  }
  return { mode: 'BSC Testnet, pemeriksaan ACL saja', handles: 9, decryptionAttempted: false };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await cli(async () => {
    const option = mode('--read-97', '--prepare-97', '--acl-97');
    if (option === 'offline') {
      const { local } = await import('./local.js');
      const { meshFixture, finalize } = await local();
      const mesh = await meshFixture();
      for (const rows of [fourBots.green, fourBots.red]) {
        const round = await finalize(mesh, rows, signal(rows));
        console.log({
          mode: 'Lokal Hardhat',
          epoch: String(round.id),
          signal: round.signal,
          agents: rows.length,
        });
      }
      return;
    }
    accounts(process.env);
    address(process.env, 'MESH_ADDRESS');
    const client = await read97(process.env);
    const result =
      option === '--acl-97'
        ? await aclPlan(process.env, client)
        : await meshPlan(process.env, client, option === '--prepare-97');
    console.log(JSON.stringify(result));
  });
