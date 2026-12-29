# Bukti TahanArus

## Lokal · 29 Desember 2026

Perintah dari direktori proyek:

```sh
node tests/reference/uji-tahan-arus.mjs
```

Lulus 7.320 iterasi pada 1.830 kombinasi unik (3.668 hijau, 3.336 kuning, 316 merah). Contoh normal 1.816 bps, kuning 5.002 bps, merah 8.026 bps. Cakupan pengujian ini hanya model matematika Node.

### Kontrak, integrasi dan simulasi bot

Dari salinan bersih, instalasi, build, pemeriksaan tipe, 35 tes Hardhat dan 10 tes skrip lulus. Sembilan dari 35 tes memeriksa integrasi A01–A12. Sepuluh tes khusus brankas dan pool mencakup pergantian hari UTC, masa berlaku mandat, pengembalian aset dan pemisahan cadangan.

```sh
cd contracts
npm ci --ignore-scripts
npm run build
npm run typecheck
npm test
node --import tsx --test scripts/tooling.test.ts
node --import tsx scripts/run-bots.ts
```

Pada simulasi empat bot, harga spot turun 3,88% saat Hijau, 1,58% saat Kuning dan 0% saat Merah sebelum pembelian penyeimbang. [Matriks integrasi dan cara memeriksa skrip](../contracts/scripts/README.md).

## BSC Testnet

Belum ada transaksi proyek atau bukti dekripsi di chain 97 pada pemeriksaan ini.
