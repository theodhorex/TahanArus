# TahanArus | Uji integrasi dan persiapan demo

Jalankan dari `contracts/` setelah memasang dependensi dengan `npm ci --ignore-scripts --no-audit --no-fund`. Gunakan Node sesuai `package.json`. Semua perintah di blok ini lokal. Hardhat membuat kontrak sementara dalam proses di chain 31337. Tidak diperlukan dompet, RPC publik, atau berkas rahasia.

```sh
npm run build
npm run typecheck
node --import tsx --test scripts/tooling.test.ts
npx --no-install hardhat test nodejs test/TahanArus.integration.ts
node --import tsx scripts/prepare-deploy.ts
node --import tsx scripts/probe-cusdc.ts
node --import tsx scripts/test-mesh-testnet.ts
node --import tsx scripts/run-bots.ts
```

## Matriks T13

| PRD | Pemeriksaan lokal | Batas bukti |
|---|---|---|
| A01–A02 | Empat bot terdaftar. Satu kiriman sah dihitung sekali. Duplikat dan akun luar mendapat galat yang sesuai. | Mesh menyimpan handle agregat dan status pengirim. Handle individu berada di data transaksi. |
| A03 | Setelah 60 detik, satu pengirim menghasilkan Hijau tanpa handle publik. Pengirim dapat segera ikut lagi. | Penutupan terlalu dini ditolak. |
| A04 | Empat bot berbeda, bukti sinyal Hijau dan eksekusi penuh. | Perubahan saldo pool diperiksa. |
| A05 | Tiga penjual terkonsentrasi, Kuning, 80% ditolak dan 40% lolos. | Sampel Kuning acuan yang terdiri atas dua penjual dan satu pembeli juga diperiksa terpisah. |
| A06–A07 | Empat penjual, Merah, penjualan tertahan, aksi penyeimbang lolos. | Transaksi uji perubahan pool berjalan sesudah verifikasi sinyal. |
| A08 | Pemilik mencabut mandat dan menarik seluruh sisa saat Merah. | Periksa saldo dan penolakan sesudah pencabutan. |
| A09 | Setelah waktu berlaku habis, sinyal efektif Hijau dan penjualan berhasil. | Waktu blockchain lokal dimajukan. |
| A10 | Bukti cacat, nilai salah, epoch salah dan bukti lama ditolak. Bukti benar tetap diterima. | Tanda tangan KMS simulasi. |
| A11 | Hanya satu handle sinyal dirilis. SDK menolak baca publik dan akun luar untuk ukuran serta enam agregat. | Masih perlu BSC dan browser. Simulasi FHEVM tidak membuktikan kerahasiaan di jaringan publik. |
| A12 | Batas 50 per transaksi dan 100 per hari, akumulasi serta pool tujuan. | Menggunakan token uji lokal. |

Acuan `test/fixtures/risk.ts` memuat fungsi `evaluateEpochRisk` dari `uji-tahan-arus.mjs`. Hanya sinyal dibandingkan dengan hasil kontrak. Pengujian ambang memakai dua baris di sisi batas tiap warna. Uji 7.320 iterasi (1.830 kombinasi parameter yang diulang empat kali) milik model Node terpisah dari jumlah uji kontrak. Skrip ini tidak mencetak niat atau skor. Semua skenario demo sintetis dan datanya diketahui dari kode. Aksi di pool publik dapat terlihat sesudah verifikasi.

## Persiapan BSC Testnet

Hanya sesudah persetujuan Theo. Opsi jaringan menggunakan RPC HTTPS dan memeriksa chain 97. Semua skrip dalam panduan ini tidak menandatangani atau menyiarkan transaksi. Langkah bertanda `--prepare-97` dapat menghubungi relayer Zama dan menghasilkan permintaan untuk ditinjau di dompet eksternal. Jangan unggah data permintaan mentah ke log publik. Periksa jaringan, alamat, biaya, status epoch dan transaksi tertunda sebelum menandatangani. Bukti BSC memerlukan hash dan hasil terkonfirmasi.

1. **T01.** Isi variabel publik dari `../.env.example` di lingkungan proses. Skrip tidak membaca berkas .env otomatis. `node --import tsx scripts/check-wallets.ts` memeriksa format, checksum, alamat nol dan keunikan satu pemilik serta empat bot. Tambahkan `--read-97` untuk memeriksa saldo positif pada satu blok. Kode keluar 2 berarti ada saldo nol, 1 berarti konfigurasi atau pemeriksaan gagal. Saldo positif belum menjamin biaya cukup. Faucet dan pendaftaran tetap manual.
2. **T05.** Sesudah T04, jalankan `node --import tsx scripts/probe-cusdc.ts --read-97` untuk memeriksa kode token, izin bot pertama dan bentuk handle saldo milik pemilik. Opsi `--simulate-97` menambah dua simulasi mandiri, `setOperator` dan transfer terenkripsi satu unit terkecil. Izin simulasi tidak menetap. A13 tetap memerlukan setoran ke brankas kompatibel, transfer oleh operator, pemeriksaan perubahan saldo oleh pemilik, pencabutan izin dan bukti terkonfirmasi. Jangan hubungkan token rahasia ke brankas ERC-20.
3. **T09–T10.** Setelah ada deployment dan verifikasi sumber, isi `MESH_ADDRESS`. Gunakan `node --import tsx scripts/test-mesh-testnet.ts --read-97`. Isi `EPOCH_ID` sesuai nomor epoch aktif. Pilih `SCENARIO=green` lalu `red` untuk dua putaran, tetap gunakan skenario sama sampai setiap putaran selesai. Ganti opsi dengan `--prepare-97` untuk satu tahap. Urutannya pendaftaran bot yang belum ada, kiriman bot yang belum tercatat, penutupan, lalu verifikasi. Tunggu konfirmasi tiap tahap. Bila relayer terlambat, ulangi hanya tahap bukti. Skrip menyimulasikan nilai salah sebelum memeriksa bukti benar. Putaran yang kedaluwarsa dengan kurang dari empat peserta ditandai tidak lengkap. Jangan hitung sebagai demo empat bot. Hentikan setelah verifikasi dan periksa `--read-97` sebelum skenario berikutnya.
4. **A11.** Isi `MESH_SUBMIT_TX` dari kiriman bot terkonfirmasi. Opsi `--acl-97` pada skrip Mesh memeriksa izin publik dan alamat pemilik sebagai pihak di luar bot pada tiga input serta enam agregat. Ini hanya pemeriksaan izin. Simpan bukti penolakan dekripsi lewat akun luar di browser secara terpisah.
5. **T14.** Ikuti petunjuk konstruktor di bawah hanya bila keputusan T05 mengizinkan MockUSDC. Pemilik harus menyetujui dan mendanai kedua sisi pool lewat `seed`, lalu mengisi brankas lewat `deposit` dan `depositAsset` sesuai saldo uji. Pasar contoh 0 menggunakan mBNB dan MockUSDC dengan enam desimal. Likuiditas yang dimasukkan ke pool demo tidak bisa ditarik. Gunakan hanya token uji. Untuk empat mandat, isi `VAULT_ADDRESS`, `POOL_ADDRESS` dan `MANDATE_EXPIRY` berupa waktu kedaluwarsa Unix dalam detik. Opsi `--mandates-97` pada skrip konstruktor menyiapkan empat permintaan batas 50 per transaksi dan 100 per hari. Periksa penerima dan masa berlaku masing-masing.
6. **T15.** Gunakan T10 untuk `green`, `yellow`, `red`, lalu pulihkan dengan `green`. Seusai tiap verifikasi, pertahankan `EPOCH_ID` yang baru disahkan dan jalankan `node --import tsx scripts/run-bots.ts --simulate-97`. Pemeriksaan memakai `eth_call` terpisah, sehingga tidak mengubah saldo atau menghasilkan hash. Untuk bukti transaksi sesungguhnya, pemilik dompet perlu menyetujui tindakan terpisah di `executeSwapOrGuard`. Uji jual 100% saat Hijau, penolakan 80% dan keberhasilan 40% saat Kuning, lalu penolakan jual dan aksi penyeimbang 40% saat Merah. Jika kuota tersisa kurang dari 50, gunakan sisa yang diizinkan untuk pemulihan atau tunggu hari berikutnya untuk mengulang tes penuh. Jangan mengirim transaksi yang diperkirakan gagal tanpa persetujuan khusus biaya.

### Penyusunan permintaan T09 dan T14

- `node --import tsx scripts/prepare-deploy.ts` menampilkan sidik bytecode lokal. Pilih `CONTRACT=TahanArusMesh` untuk T09. Opsi `--prepare-97` menyusun data pembuatan kontrak tanpa mengirimnya. Pemilik menjadi admin melalui alamat pengirim.
- T14 khusus jalur ERC-20 memerlukan `TOKEN_MODE=MockUSDC`. Siapkan berurutan `CONTRACT=MockUSDC`, `CONTRACT=MockLiquidityPool` dengan `TOKEN_ADDRESS`, dan `CONTRACT=TahanArusVault` dengan `MESH_ADDRESS` dan `POOL_ADDRESS`. Hindari penggunaan alamat token ERC-7984. Kode brankas saat ini memerlukan ERC-20.
- Setelah pembuatan kontrak oleh dompet eksternal disetujui dan terkonfirmasi, isi `DEPLOY_TX` dan gunakan `--receipt-97` dengan konfigurasi konstruktor yang sama. Skrip mencocokkan pengirim, bytecode, argumen, nilai nol, status transaksi dan keberadaan kode. Verifikasi sumber BscScan dilakukan terpisah. Catat alamat dan hash terkonfirmasi di `deployments/97.json` serta hasil dan waktu tunggu di `docs/evidence.md` pada akar proyek. Skrip tidak menulis kedua berkas.

## Cara membaca hasil empat bot

Mode lokal memulai setiap warna dengan pool baru berisi 10.000 unit sintetis per sisi. Keempat bot menguji batas jual di pasar 0 setelah sinyal terverifikasi. Dampak dalam basis poin merupakan penurunan harga spot setelah percobaan empat penjualan, sebelum aksi penyeimbang. Satu basis poin setara 0,01%. Skenario ini membandingkan aturan eksekusi pada likuiditas awal setara. Niat terenkripsi tidak mengikat jumlah atau arah transaksi di pool secara otomatis.

## Hasil lokal 29 Desember 2026

Pada pengujian pukul 21.19 WIB, build dan TypeScript lulus. Sepuluh tes tooling Node lulus dengan data sintetis dan RPC tiruan. Sembilan tes integrasi T13 lulus di Hardhat, termasuk pengujian terbatas A11. Seluruh suite Hardhat yang tersedia pada saat itu lulus 25/25, termasuk sembilan tes tadi. Sinyal acuan TypeScript dan Node cocok pada 1.830 kombinasi parameter.

Skrip empat bot menghasilkan penurunan harga spot 388 bps saat Hijau, 158 bps saat Kuning, dan 0 bps saat Merah sebelum aksi penyeimbang. Pemeriksaan dompet memakai lima alamat sintetis. Belum ada pengujian RPC eksternal, transfer cUSDCMock, verifikasi BscScan, atau bukti transaksi BSC dalam hasil ini.
