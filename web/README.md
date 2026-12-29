# TahanArus · Aplikasi Web

Antarmuka React + TypeScript + Vite untuk demonstrasi **TahanArus** (BNB Privacy Hackathon, track Zama).

## Perintah Lokal

```sh
npm install --no-audit --no-fund
npm run typecheck
npm test
npm run build
npm run dev
```

## Mode Operasi

- **Mode Simulasi Lokal:** berjalan penuh tanpa dompet atau RPC eksternal, memakai rumus integer tetap (`src/lib/riskEngine.ts`) dan matematika pool (`src/lib/poolMath.ts`) yang diuji cocok dengan kontrak Solidity.
- **Mode Demo Testnet BSC (chain ID 97):** membaca alamat kontrak dari variabel lingkungan `VITE_MESH_ADDRESS`, `VITE_VAULT_ADDRESS`, `VITE_POOL_ADDRESS`, `VITE_MOCK_USDC_ADDRESS`, dan `VITE_PROBE_SIGNAL_ADDRESS` setelah deployment testnet selesai.
