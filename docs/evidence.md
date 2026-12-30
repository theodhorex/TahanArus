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

Halaman beranda TahanArus (`web/index.html`, `EnergyFibresCanvas.tsx`, `LandingPage.tsx`, `landing.css`, `tokens.css`, `NetworkBar.tsx`, menggantikan `IsometricCipherCube.tsx`) mengusung tema Energy Fibres (`#0e0904` obsidian dengan aksen emas `#f7e6c4` / `#e7bd64` / `#a56e36`, tipografi `Geist` dan `Geist Mono`), kanvas WebGL2 multi-pass bloom yang bereaksi terhadap scroll dan kursor serta memudar bersih di bagian tengah sebelum tampil kembali sebagai penutup di footer, tanda merek split-gate kustom TahanArus, ikon terpadu `lucide-react` tanpa kotak gradasi dekoratif, jendela dasbor 3D interaktif (`Pasar Normal / Tekanan Jual / Flash Crash`, grafik batang 3D terkalibrasi, status 4 bot semantik, dan uji ACL akun luar `A11`), rel epoch 4 tahap dengan indikator geser, buku mandat 4 bot + batas privasi jujur, serta footer berlatar panggung WebGL2 serat emas dengan navigasi seksi, pintasan langsung 4 modul simulator, daftar peran kontrak, dan tombol salin perintah verifikasi mandiri. Lulus pengujian unit `7/7`, pemeriksaan tipe (`tsc -b`), `vite build`, serta verifikasi peramban headless pada `1440x900` desktop, `1280x800` (`prefers-reduced-motion: reduce`), dan `360x780` seluler (`overflowX: false`), navigasi dua arah `Beranda` ↔ `Arena & Epoch`, dan nol galat konsol.

## BSC Testnet

Belum ada transaksi proyek atau bukti dekripsi di chain 97 pada pemeriksaan ini. Transaksi dompet nyata di mode Testnet BSC dan deployment hosting HTTPS publik (`T22`) menunggu dompet uji `T01` serta persetujuan Theo.
