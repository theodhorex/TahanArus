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

### Aplikasi web lokal (`T16–T21` lokal)

Dari `web/`, seluruh pengujian unit (`7/7` mencakup mesin risiko, simulasi brankas/pool, penjaga chain `97`, serta pembersihan state saat ganti dompet `A14`/`F12`), pemeriksaan tipe (`npm run typecheck`), dan `npm run build` (`vite build`) lulus.

```sh
cd web
npm test
npm run typecheck
npm run build
```

Pemeriksaan peramban lokal (`1280x800` desktop dan `360x780` seluler) memverifikasi alur `Flash Crash (Merah)` -> tutup epoch -> bukti KMS simulasi -> verifikasi sinyal `MERAH` -> penolakan jual `CircuitBreakerRed` di brankas -> pembelian penyelamatan `A07` lolos -> penolakan dekripsi akun luar `A11` -> layar bukti publik tanpa login dompet serta persistensi muat ulang `A14`, tanpa gulir horizontal (`overflowX: false`).

### Halaman beranda / landing page (`web/`)

Halaman beranda TahanArus (`LandingPage.tsx`, `IsometricCipherCube.tsx`, `landing.css`) menggunakan pulau `rounded-[30px]` bergantian terang dan malam deep-teal, tipografi variabel `Archivo`, serta klaster 27 kubus isometrik interaktif. Lulus pengujian unit `7/7`, pemeriksaan tipe, `vite build`, dan verifikasi peramban headless pada `1440x900` desktop serta `360x780` seluler (`overflowX: false`), termasuk alur 5 tahap interaktif, pratinjau matriks 4 bot `Hijau / Kuning / Merah`, serta navigasi dua arah `Beranda` ↔ `Arena & Epoch` tanpa galat konsol.

## BSC Testnet

Belum ada transaksi proyek atau bukti dekripsi di chain 97 pada pemeriksaan ini. Transaksi dompet nyata di mode Testnet BSC dan deployment hosting HTTPS publik (`T22`) menunggu dompet uji `T01` serta persetujuan Theo.
