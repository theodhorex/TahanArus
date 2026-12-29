// BSC modes require approval and a confirmed ProbeSignal.submit transaction.
// The signer is managed externally. Never accept key material or echo RPC errors.
import { bscTestnet as zama97 } from '@fhevm/sdk/chains';
import { createFhevmDecryptClient, setFhevmRuntimeConfig } from '@fhevm/sdk/viem';
import { network } from 'hardhat';
import type { FhevmDecryptClient } from '@fhevm/sdk/types';
import { type Address, type Hex, decodeFunctionData, getAddress, isAddress, isHash, zeroAddress } from 'viem';
import { checkPrivateInputs, publicDecrypt } from './probe-proof.js';

function address(name: string) {
  const value = process.env[name];
  if (!value || !isAddress(value) || value === zeroAddress) throw new Error();
  return getAddress(value);
}

let stage = 'konfigurasi';
async function run() {
  const mode = process.env.PROBE_MODE;
  const local = mode === 'local';
  if (!local && mode !== 'simulate-97' && mode !== 'verify-97') {
    console.log('Offline. Tanpa persetujuan, jangan aktifkan PROBE_MODE.');
    return;
  }
  if (!local && process.env.BSC_TESTNET_CHAIN_ID !== '97') throw new Error();
  stage = 'jaringan atau kontrak';
  const connection = await network.create(local ? 'hardhatMainnet' : 'bscTestnet');
  const { viem, networkName } = connection;
  const chain = await viem.getPublicClient();
  const chainId = local ? 31337 : 97;
  if ((await chain.getChainId()) !== chainId) throw new Error();
  let contract: Address, owner: Address, outsider: Address, hash: Hex;
  let client: FhevmDecryptClient;
  if (local) {
    if (networkName !== 'hardhatMainnet' || !connection.fhevm.isDevelopment) throw new Error();
    const [admin, other] = await viem.getWalletClients();
    owner = getAddress(admin.account.address);
    outsider = getAddress(other.account.address);
    const fixture = await viem.deployContract('ProbeSignal');
    contract = getAddress(fixture.address);
    client = connection.fhevm.client;
    const {
      encryptedValues: [x, y],
      inputProof,
    } = await connection.fhevm.client.encryptValues({
      contractAddress: contract,
      userAddress: owner,
      values: [
        { type: 'euint64', value: 4000n },
        { type: 'euint64', value: 500n },
      ],
    });
    hash = await fixture.write.submit([x, y, inputProof]);
  } else {
    if (networkName !== 'bscTestnet' || zama97.id !== 97) throw new Error();
    contract = address('PROBE_ADDRESS');
    owner = address('OWNER_ADDRESS');
    outsider = address('BOT_1_ADDRESS');
    const txHash = process.env.PROBE_SUBMIT_TX;
    if (!txHash || !isHash(txHash) || outsider === owner) throw new Error();
    hash = txHash;
    setFhevmRuntimeConfig({});
    client = createFhevmDecryptClient({ publicClient: chain, chain: zama97 });
  }
  const probe = await viem.getContractAt('ProbeSignal', contract, { client: { public: chain } });
  if ((await probe.read.operator()) !== owner) throw new Error();
  if (await probe.read.verified()) {
    console.log('Probe sudah disahkan. Tidak ada transaksi baru.');
    return;
  }
  stage = 'transaksi masukan';
  const tx = await chain.getTransaction({ hash });
  const receipt = await chain.getTransactionReceipt({ hash });
  if (
    !tx.to ||
    getAddress(tx.to) !== contract ||
    getAddress(tx.from) !== owner ||
    receipt.status !== 'success'
  )
    throw new Error();
  const call = decodeFunctionData({ abi: probe.abi, data: tx.input });
  if (call.functionName !== 'submit') throw new Error();

  stage = 'izin dekripsi';
  await client.ready;
  await checkPrivateInputs(client, contract, outsider, [call.args[0], call.args[1]]);
  console.log('ACL kedua input menolak akses publik dan akun luar.');
  stage = 'relayer';
  const handle = await probe.read.signalHandle();
  const { signal, proof, elapsedMs } = await publicDecrypt(client, handle);
  stage = 'simulasi bukti';
  const { request } = await chain.simulateContract({
    address: contract,
    abi: probe.abi,
    functionName: 'verifySignal',
    args: [signal, proof],
    account: owner,
  });
  console.log({ mode, signal, elapsedMs, submitTx: hash });
  if (mode === 'simulate-97') return;

  stage = 'penandatangan eksternal';
  const wallet = (await viem.getWalletClients()).find((w) => getAddress(w.account.address) === owner);
  if (!wallet || (await wallet.getChainId()) !== chainId || (await probe.read.verified())) throw new Error();
  stage = 'pengiriman verifikasi';
  const verifyTx = await wallet.writeContract(request);
  console.log({ verifyTx });
  stage = 'konfirmasi, periksa hash sebelum mencoba ulang';
  const confirmed = await chain.waitForTransactionReceipt({ hash: verifyTx });
  if (
    confirmed.status !== 'success' ||
    !(await probe.read.verified()) ||
    (await probe.read.signal()) !== signal
  )
    throw new Error();
  console.log(local ? 'Lokal, verifikasi mock lulus.' : 'Verifikasi terkonfirmasi pada BSC Testnet.');
}

try {
  await run();
} catch {
  console.error('Probe berhenti pada tahap ' + stage + '.');
  process.exitCode = 1;
}
