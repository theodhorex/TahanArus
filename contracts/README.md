# TahanArus · kontrak Probe dan Mesh

## Lokal · 29 Desember 2026

Basis [template resmi Zama](https://github.com/zama-ai/fhevm-hardhat-template/tree/6243e615c4d7a82b1ef55c7b6d08bec065902778) dengan contoh FHECounter, tes dan konfigurasi TypeScript. Lihat LICENSE untuk template. Konfigurasi disesuaikan untuk Hardhat 3, Solidity 0.8.27, viem, @fhevm/solidity 0.14.9 dan plugin FHEVM v3. Node yang diuji 26.15.0. Gunakan npm dari direktori ini. Pemasangan awal mengunduh dependensi dan Hardhat mengambil kompilator bila belum tersimpan.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run typecheck
npm run test:mesh
PROBE_MODE=local npx hardhat run scripts/probe-decrypt.ts
```

Hasil pemasangan ulang dari lockfile memakai cache npm dengan opsi tambahan `--offline`. Empat berkas Solidity berhasil dikompilasi, TypeScript lulus, tes FHECounter 3/3, Probe 5/5 dan Mesh 8/8. Skrip lokal menguji alur masukan, izin baca, simulasi dan konfirmasi sinyal Kuning pada jaringan sementara 31337. Plugin memakai data simulasi terbuka di mesin lokal. Gunakan hanya masukan sintetis. Hasil ini tidak mengukur waktu relayer atau jaminan kerahasiaan BSC.

Pada proyek lengkap saat pengujian, `npm test` juga menjalankan lima tes integrasi Mesh, total 21 lulus. A01–A06 mencakup sisi Mesh. A09 menguji waktu kedaluwarsa. A10 menguji bukti palsu, nilai salah, epoch salah dan pengulangan. A11 lokal menguji penolakan izin baca masukan dan enam agregat. Bukti brankas, browser dan transaksi BSC terpisah.

Acuan eksternal `node /home/theo/OpenBot/Shared/TahanArus/uji-tahan-arus.mjs` lulus 7.320 iterasi, empat pengulangan atas 1.830 kombinasi parameter. Fungsi acuan di `test/fixtures/risk.ts` menghasilkan keluaran identik saat dibandingkan pada 1.830 kombinasi tersebut. Kontrak diuji dengan skenario terpilih termasuk 4.499/4.500 dan 6.999/7.000 bps, serta pembulatan per komponen. Skor mentah hanya dihitung terbuka pada model acuan. Tes membandingkan warna hasil kontrak dan tidak membuka skor FHE.

## Integrasi

`TahanArusMesh()` memakai pengirim transaksi pembuatan sebagai admin. ABI hasil build tersedia di `artifacts/contracts/TahanArusMesh.sol/TahanArusMesh.json`.

1. Admin memanggil `registerAgent(address)`. Baca `currentEpochId()` mulai 1, `epochStartedAt()`, `intentCount(id)` dan `hasSubmitted(id,agent)`.
2. Agen mengirim `submitIntent(bytes32,bytes32,bytes32,bytes)` dari satu batch SDK berurutan euint64, ebool, euint8 dan satu inputProof yang terikat pada alamat Mesh dan pengirim. Nilai maksimum per niat 10 juta USD bulat. Indeks di luar 0–3 diarahkan ke 0.
3. Siapa pun dapat memanggil `closeEpoch()` sejak dua agen berbeda mengirim. Dengan kurang dari dua agen, tunggu 60 detik sejak awal epoch, lalu tutup untuk langsung mengesahkan Hijau. Setelah 60 detik, kiriman baru ditolak hingga epoch maju. Tutup dini dapat mengecualikan kiriman yang terlambat.
4. Untuk dua agen atau lebih, baca `signalHandle(id)`. Panggil `publicDecrypt` dari `scripts/probe-proof.ts`, lalu `verifySignal(uint256,uint8,bytes)`. Sinyal 0/1/2 memakai euint8. Hanya handle ini diberi izin dekripsi publik. Bila relayer gagal, ulangi permintaan bukti untuk handle yang sama. Epoch menunggu bukti valid sebelum maju. Sinyal sebelumnya tetap kedaluwarsa.
5. Vault memakai `effectiveSignal() external view returns (uint8)`. Saat `block.timestamp >= signalExpiresAt()`, hasilnya 0 walaupun `activeSignal()` masih menyimpan warna terakhir. TTL 180 detik sejak pengesahan atau sampai sinyal baru disahkan. Baca `epochSignal(id)` untuk id di bawah `currentEpochId()` saja karena nilai awal juga 0.

Batas privasi demo mencakup kemungkinan inferensi pada kelompok kecil, jumlah transaksi pool yang tampak setelah eksekusi, serta niat palsu hingga batas maksimum dari agen terdaftar. Contoh FHECounter terpisah dari Mesh dan memberi izin baca penghitung kepada pemanggil.

## Probe BSC Testnet · belum dijalankan

Setelah persetujuan Theo, siapkan ProbeSignal terpasang dengan operator OWNER_ADDRESS. Operator mengirim satu `submit(bytes32,bytes32,bytes)` berisi dua kontribusi bps euint64 dalam satu bukti. Skrip hanya menangani tahap setelah submit terkonfirmasi. Skrip tidak memasang kontrak, mengirim masukan BSC atau menyimpan kunci.

Atur variabel publik `BSC_TESTNET_CHAIN_ID=97`, `BSC_TESTNET_RPC_URL`, `PROBE_ADDRESS`, `PROBE_SUBMIT_TX`, `OWNER_ADDRESS` dan `BOT_1_ADDRESS` sebagai alamat luar yang berbeda dari operator. Gunakan perintah `npx hardhat run scripts/probe-decrypt.ts` dengan mode yang sesuai.

- Tanpa `PROBE_MODE`, skrip keluar tanpa koneksi BSC.
- `simulate-97` memeriksa transaksi, izin baca dan respons relayer menggunakan preset resmi bscTestnet. Verifikasi dijalankan sebagai simulasi tanpa mengirim transaksi.
- `verify-97` memerlukan persetujuan untuk transaksi dan RPC yang terhubung ke penandatangan eksternal tepercaya untuk operator. Skrip memeriksa ulang chain ID, mengirim verifySignal sekali, mencetak hash dan memeriksa konfirmasi. Bila konfirmasi tertunda, periksa hash sebelum menjalankan ulang.

Catat durasi relayer dan hash terkonfirmasi secara terpisah. Pemeriksaan izin akun luar lewat SDK adalah pemeriksaan ACL. Bukti permintaan dekripsi bertanda tangan dari akun luar di BSC dan pengujian browser masih diperlukan.
