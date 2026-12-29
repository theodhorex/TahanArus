import { http, createConfig } from 'wagmi';
import { bscTestnet } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';

export const EXPECTED_CHAIN_ID = 97; // BNB Smart Chain Testnet

export const wagmiConfig = createConfig({
  chains: [bscTestnet],
  connectors: [injected()],
  transports: {
    [bscTestnet.id]: http('https://data-seed-prebsc-1-s1.bnbchain.org:8545'),
  },
});

export function isExpectedChain(chainId: number | undefined | null): boolean {
  return chainId === EXPECTED_CHAIN_ID;
}

export function bscScanTxUrl(txHash: string): string {
  return `https://testnet.bscscan.com/tx/${txHash}`;
}

export function bscScanAddressUrl(address: string): string {
  return `https://testnet.bscscan.com/address/${address}`;
}
