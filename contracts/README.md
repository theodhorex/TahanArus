# TahanArus · Probe, Mesh, Vault dan pool lokal

## Lokal · 29 Desember 2026

Basis [template resmi Zama](https://github.com/zama-ai/fhevm-hardhat-template/tree/6243e615c4d7a82b1ef55c7b6d08bec065902778) dengan contoh FHECounter, tes dan konfigurasi TypeScript. Lihat LICENSE untuk template. Konfigurasi disesuaikan untuk Hardhat 3, Solidity 0.8.27, viem, @fhevm/solidity 0.14.9 dan plugin FHEVM v3. Node yang diuji 26.15.0. Gunakan npm dari direktori ini. Pemasangan awal mengunduh dependensi dan Hardhat mengambil kompilator bila belum tersimpan.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run typecheck
npm test
node --import tsx --test scripts/tooling.test.ts
node --import tsx scripts/run-bots.ts
PROBE_MODE=local npx hardhat run scripts/probe-decrypt.ts
```

Pemasangan ulang dari lockfile pada salinan bersih menggunakan cache npm dengan opsi tambahan `--offline`. Tujuh berkas Solidity berhasil dikompilasi dan pemeriksaan tipe lulus. Seluruh 35 tes Hardhat lulus, meliputi 3 FHECounter, 5 Probe, 8 Mesh, 10 Vault dan pool, serta 9 integrasi A01–A12. Sepuluh tes skrip Node terpisah juga lulus.

Skrip empat bot mengukur penurunan harga spot sebelum pembelian penyeimbang sebesar 3,88% saat Hijau, 1,58% saat Kuning dan 0% saat Merah pada skenario sintetis. Skrip Probe lokal menguji masukan, izin baca, simulasi dan konfirmasi sinyal Kuning. Plugin FHEVM memakai data simulasi terbuka pada jaringan lokal 31337. Bukti dekripsi KMS, pemeriksaan A11 di browser dan transaksi nyata chain 97 tetap memerlukan uji terpisah.

Acuan `node ../tests/reference/uji-tahan-arus.mjs` lulus 7.320 iterasi, empat pengulangan atas 1.830 kombinasi parameter. Fungsi acuan di `test/fixtures/risk.ts` menghasilkan keluaran identik saat dibandingkan pada 1.830 kombinasi tersebut. Kontrak diuji dengan skenario terpilih termasuk 4.499/4.500 dan 6.999/7.000 bps, serta pembulatan per komponen. Skor mentah hanya dihitung terbuka pada model acuan. Tes membandingkan warna hasil kontrak dan tidak membuka skor FHE.

## Vault dan pool lokal

Jalankan `npm test -- nodejs test/TahanArusVault.ts` untuk menguji Vault dan empat pasar. [Tes integrasi dan simulasi empat bot](scripts/README.md) memakai API yang sama.

1. Buat `MockUSDC()`, `MockLiquidityPool(token)`, lalu `TahanArusVault(mesh, pool)`. Pool menyediakan mBNB, mBTCB, mETH dan mCAKE pada indeks 0–3. Pembuat menerima 10 juta unit tiap token lokal. Semuanya memakai enam desimal, jadi 50 unit ditulis `50_000_000n`.
2. Penyedia menyetujui jumlah yang sama untuk MockUSDC dan aset pasar, lalu memanggil `seed(market, liquidity)` sekali per pasar. Likuiditas demo ini permanen. Gunakan token uji saja. Pool tanpa biaya memakai rumus hasil `floor(amount × reserveOut / (reserveIn + amount))`. Fungsi `quote(market, amount, isSell)` mengembalikan hasil dan selisih terhadap harga spot sebelum transaksi dalam basis poin.
3. Pemilik menyetujui setoran ke Vault, lalu memanggil `deposit(amount)` untuk MockUSDC dan `depositAsset(market, amount)` untuk aset jual. Pemilik menetapkan `setMandate(agent, perTxCap, dailyCap, expiry, allowedPool)` dengan waktu Unix dalam detik. Mandat berlaku hingga detik expiry, termasuk detik itu sendiri.
4. Agen memanggil `executeSwapOrGuard(pool, amount, isSell)` untuk mBNB atau `executeForMarket(pool, amount, isSell, market, minOut)` untuk memilih pasar dan hasil minimum. Jual memakai aset sebagai masukan, beli memakai MockUSDC. Hasil tetap di Vault. Jumlah eksekusi terlihat di transaksi token. Niat terenkripsi tidak diteruskan oleh Mesh.
5. Kuota per agen menjumlahkan unit masukan kedua arah di semua pasar, tanpa konversi harga ke USD. Penggantian mandat tidak menghapus pemakaian. Hari baru dimulai pukul 00.00 UTC atau 07.00 WIB. Kuning membagi dua batas terkecil antara sisa harian dan batas transaksi, dibulatkan ke bawah. Merah memblokir jual selama sinyal efektif masih aktif.
6. Pemilik dapat memanggil `revokeAgent(agent)` dan `withdrawAll()` tanpa pemeriksaan sinyal. Penarikan memindahkan kelima saldo ke pemilik. Penarikan sendiri tidak mencabut mandat. Cabut mandat yang tidak diinginkan sebelum mengisi ulang.

MockUSDC hanya dipakai untuk pengujian ERC-20 lokal. Keputusan token BSC menunggu T05. Kontrak ini belum mendukung transfer rahasia ERC-7984.

## Integrasi Mesh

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
