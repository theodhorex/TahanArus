import { creation, receipt97, mandates } from './prepare-deploy.js';
import { artifact } from './artifact.js';
import { meshPlan } from './test-mesh-testnet.js';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeFunctionData,
  toHex,
  createPublicClient,
  custom,
  encodeAbiParameters,
  zeroAddress,
  zeroHash,
} from 'viem';
import { readiness } from './check-wallets.js';
import { expectRevert, roles, accounts, read97 } from './public-97.js';
import { inspectToken } from './probe-cusdc.js';
import { normal, concentrated, crash, fourBots, wave, signal } from './scenarios.js';

const env = Object.fromEntries(roles.map((name, i) => [name, '0x' + String(i + 1).padStart(40, '0')]));
function mock(chainId = 97, code = '0x1234', unfunded = false) {
  const calls: string[] = [];
  const client = createPublicClient({
    transport: custom(
      {
        async request({ method, params }: { method: string; params: unknown[] }) {
          calls.push(method);
          switch (method) {
            case 'eth_chainId':
              return '0x' + chainId.toString(16);
            case 'eth_blockNumber':
              return '0x123';
            case 'eth_getBalance':
              assert.equal(params[1], '0x123');
              return unfunded && params[0] === env.BOT_4_ADDRESS ? '0x0' : '0x1';
            case 'eth_getCode':
              return code;
            case 'eth_call':
              return calls.filter((x) => x === 'eth_call').length === 1
                ? encodeAbiParameters([{ type: 'bool' }], [true])
                : zeroHash;
            default:
              throw Error('Unexpected RPC method');
          }
        },
      },
      { retryCount: 0 },
    ),
  });
  return { client, calls };
}

it('T01 offline validates five distinct public addresses without asserting balances', async () => {
  assert.deepEqual(await readiness(env), { mode: 'Lokal', valid: 5, funded: null });
  for (const value of [undefined, '', zeroAddress, env.BOT_2_ADDRESS, '0x' + 'a'.repeat(64), 'abc']) {
    assert.throws(() => accounts({ ...env, OWNER_ADDRESS: value }), /alamat/);
  }
  assert.throws(() => accounts({ ...env, BSC_TESTNET_CHAIN_ID: '56' }), /97/);
  await assert.rejects(
    read97({ BSC_TESTNET_CHAIN_ID: '97', BSC_TESTNET_RPC_URL: 'http://example.invalid' }),
    /HTTPS/,
  );
});
it('T01 and T05 reject wrong RPC chain before querying addresses', async () => {
  const { client, calls } = mock(56);
  await assert.rejects(readiness(env, client), /97/);
  await assert.rejects(inspectToken(env, client), /97/);
  assert.deepEqual(calls, ['eth_chainId', 'eth_chainId']);
});
it('T01 checks all five balances at a single block and flags zero funds', async () => {
  for (const empty of [false, true]) {
    const { client, calls } = mock(97, '0x12', empty);
    const result = await readiness(env, client);
    assert.equal(result.funded?.filter((x) => x.positive).length, empty ? 4 : 5);
    assert.equal(calls.filter((x) => x === 'eth_getBalance').length, 5);
  }
});
it('T05 queries code and two views only, never infers transfer success', async () => {
  const { client, calls } = mock();
  const state = await inspectToken(env, client);
  assert.equal(state.operator, true);
  assert.equal(state.transferVerified, false);
  assert.deepEqual(calls, ['eth_chainId', 'eth_getCode', 'eth_call', 'eth_call']);
  await assert.rejects(inspectToken(env, mock(97, '0x').client), /Kode/);
});
it('oracle signals cover normal, reference wave, three sells, four bots and flash crash', () => {
  assert.deepEqual([normal, wave, concentrated, fourBots.yellow, crash].map(signal), [0, 1, 1, 1, 2]);
});

const meshEnv = { ...env, EPOCH_ID: '1', MESH_ADDRESS: '0x' + '6'.padStart(40, '0') };
function mockMesh(registered: number, submitted: number, pending = false) {
  const { abi } = artifact('TahanArusMesh');
  return createPublicClient({
    transport: custom(
      {
        async request({ method, params }: { method: string; params: [{ data: `0x${string}` }] }) {
          if (method === 'eth_chainId') return '0x61';
          if (method === 'eth_getBlockByNumber') return { timestamp: '0x12' };
          assert.equal(method, 'eth_call');
          const fn = decodeFunctionData({ abi, data: params[0].data });
          const word = (value: number) => toHex(value, { size: 32 });
          switch (fn.functionName) {
            case 'currentEpochId':
            case 'epochStartedAt':
            case 'admin':
              return word(1);
            case 'intentCount':
              return word(submitted);
            case 'effectiveSignal':
              return word(0);
            case 'EPOCH_DURATION':
              return word(60);
            case 'signalHandle':
              return pending ? word(100) : zeroHash;
            case 'registeredAgents':
              return word(Number(fn.args[0]) <= registered + 1 ? 1 : 0);
            case 'hasSubmitted':
              return word(Number(fn.args[1]) <= submitted + 1 ? 1 : 0);
            default:
              throw Error('Unexpected contract read');
          }
        },
      },
      { retryCount: 0 },
    ),
  });
}

it('T09 registers only missing agents using the compiled ABI, without broadcasting', async () => {
  const result = await meshPlan(meshEnv, mockMesh(1, 0), true);
  assert('requests' in result && result.step === 'registerAgent');
  const { abi } = artifact('TahanArusMesh');
  assert.deepEqual(
    result.requests.map((tx) => decodeFunctionData({ abi, data: tx.data }).args),
    accounts(env)
      .bots.slice(1)
      .map((bot) => [bot]),
  );
  assert(
    result.requests.every(
      (tx) => tx.chainId === 97 && tx.from === env.OWNER_ADDRESS && tx.to === meshEnv.MESH_ADDRESS,
    ),
  );
});
it('T10 closes only once, inspects pending proof offline with RPC doubles, and fails on missing scenario', async () => {
  const result = await meshPlan(meshEnv, mockMesh(4, 4), true);
  assert('requests' in result && result.step === 'closeEpoch');
  assert.equal(
    decodeFunctionData({ abi: artifact('TahanArusMesh').abi, data: result.requests[0].data }).functionName,
    'closeEpoch',
  );
  const status = await meshPlan(meshEnv, mockMesh(4, 4, true), false);
  assert(status.pendingProof && !('requests' in status));
  await assert.rejects(meshPlan(meshEnv, mockMesh(4, 4, true), true), /SCENARIO/);
  await assert.rejects(meshPlan(meshEnv, mockMesh(4, 5), true), /peserta/);
  await assert.rejects(meshPlan({ ...meshEnv, EPOCH_ID: '2' }, mockMesh(4, 4), true), /EPOCH_ID/);
});

it('T10/T15 reject ambiguous simulation results', async () => {
  await assert.rejects(expectRevert(Promise.reject(Error('timeout')), 'CircuitBreakerRed'), /timeout/);
  await assert.rejects(expectRevert(Promise.resolve(), 'CircuitBreakerRed'), /lolos/);
});

it('T09 accepts only matching successful constructor receipts, never asserts source verification', async () => {
  const input = {
    ...env,
    CONTRACT: 'TahanArusMesh',
    BSC_TESTNET_CHAIN_ID: '97',
    DEPLOY_TX: toHex(101, { size: 32 }),
  };
  const { request } = creation(input);
  assert.equal(request.data, artifact('TahanArusMesh').bytecode);
  assert.throws(() => creation({ ...input, CONTRACT: 'FHECounter' }), /CONTRACT/);
  assert.throws(() => creation({ ...input, BSC_TESTNET_CHAIN_ID: '56' }), /97/);
  function provider(data: string, status: string) {
    return createPublicClient({
      transport: custom(
        {
          async request({ method }: { method: string }) {
            switch (method) {
              case 'eth_chainId':
                return '0x61';
              case 'eth_getTransactionByHash':
                return {
                  from: env.OWNER_ADDRESS,
                  to: null,
                  input: data,
                  value: '0x0',
                  hash: input.DEPLOY_TX,
                };
              case 'eth_getTransactionReceipt':
                return {
                  status,
                  contractAddress: meshEnv.MESH_ADDRESS,
                  transactionHash: input.DEPLOY_TX,
                  logs: [],
                  blockNumber: '0x10',
                };
              case 'eth_getCode':
                return '0x0123';
              default:
                throw Error('Unexpected RPC method');
            }
          },
        },
        { retryCount: 0 },
      ),
    });
  }
  const record = await receipt97(input, provider(request.data, '0x1'));
  assert.equal(record.address, meshEnv.MESH_ADDRESS);
  assert.equal(record.sourceVerification, 'pending');
  await assert.rejects(receipt97(input, provider('0x01', '0x1')), /konstruktor/);
  await assert.rejects(receipt97(input, provider(request.data, '0x0')), /konstruktor/);
});
it('T14 constructor and four mandates require an explicit token decision', () => {
  const config = {
    ...meshEnv,
    CONTRACT: 'MockLiquidityPool',
    BSC_TESTNET_CHAIN_ID: '97',
    TOKEN_MODE: 'MockUSDC',
    TOKEN_ADDRESS: toHex(7, { size: 20 }),
    POOL_ADDRESS: toHex(8, { size: 20 }),
    VAULT_ADDRESS: toHex(9, { size: 20 }),
    MANDATE_EXPIRY: String(Math.floor(Date.now() / 1000) + 3600),
  };
  assert.throws(() => creation({ ...config, TOKEN_MODE: undefined }), /T05/);
  assert.throws(
    () => creation({ ...config, TOKEN_ADDRESS: '0xbD875FBC6048461f703691793049Da082CeF9e78' }),
    /ERC-20/,
  );
  assert(creation(config).request.data.startsWith(artifact('MockLiquidityPool').bytecode));
  assert(
    creation({ ...config, CONTRACT: 'TahanArusVault' }).request.data.startsWith(
      artifact('TahanArusVault').bytecode,
    ),
  );
  assert.throws(() => mandates({ ...config, MANDATE_EXPIRY: '0' }), /EXPIRY/);
  const requests = mandates(config);
  const { abi } = artifact('TahanArusVault');
  assert.equal(requests.length, 4);
  for (const [i, tx] of requests.entries()) {
    const fn = decodeFunctionData({ abi, data: tx.data });
    assert.equal(fn.functionName, 'setMandate');
    assert.deepEqual(fn.args, [
      accounts(env).bots[i],
      50_000_000n,
      100_000_000n,
      BigInt(config.MANDATE_EXPIRY),
      config.POOL_ADDRESS,
    ]);
    assert.equal(tx.to, config.VAULT_ADDRESS);
  }
});
