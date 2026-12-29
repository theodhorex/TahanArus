export interface DeploymentAddresses {
  chainId: number;
  mesh: `0x${string}` | null;
  vault: `0x${string}` | null;
  pool: `0x${string}` | null;
  mockUsdc: `0x${string}` | null;
  probeSignal: `0x${string}` | null;
  cUsdcMock: `0x${string}`;
  relayerUrl: string;
}

const env = typeof import.meta !== 'undefined' && (import.meta as unknown as { env?: Record<string, string | undefined> }).env
  ? (import.meta as unknown as { env: Record<string, string | undefined> }).env
  : {};

function optionalAddress(val: string | undefined): `0x${string}` | null {
  if (!val || !/^0x[a-fA-F0-9]{40}$/.test(val)) return null;
  return val as `0x${string}`;
}

export const CHAIN_97_DEPLOYMENT: DeploymentAddresses = {
  chainId: 97,
  mesh: optionalAddress(env.VITE_MESH_ADDRESS),
  vault: optionalAddress(env.VITE_VAULT_ADDRESS),
  pool: optionalAddress(env.VITE_POOL_ADDRESS),
  mockUsdc: optionalAddress(env.VITE_MOCK_USDC_ADDRESS),
  probeSignal: optionalAddress(env.VITE_PROBE_SIGNAL_ADDRESS),
  cUsdcMock: '0xbD875FBC6048461f703691793049Da082CeF9e78',
  relayerUrl: 'https://relayer.testnet.zama.org',
};

export function hasLiveTestnetContracts(config: DeploymentAddresses = CHAIN_97_DEPLOYMENT): boolean {
  return Boolean(config.mesh && config.vault && config.pool);
}
