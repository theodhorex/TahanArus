# TahanArus | Dokumen kebutuhan produk

**Versi 0.1 · 29 Desember 2026 · Pemilik produk Theo · BNB Privacy Hackathon, jalur Zama**

[Rencana kerja](../tasks/plan.md) · [Daftar tugas](../tasks/todo.md) · [Simulasi lokal](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/hasil/BNB-Mentor-Lab.html) · [Uji logika acuan](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/work/bnb29/uji-tahan-arus.mjs)

> **Keputusan Theo (29 Desember 2026).** Proyek BNB Privacy Hackathon dikunci ke **TahanArus** (jalur Zama), dimulai dengan menyusun PRD dan rencana kerja terlebih dahulu. Terinspirasi dari [AgentShield](https://github.com/yeheskieltame/AgentShield) dan [empruy](https://github.com/yeheskieltame/empruy) karya mentor Theo ([yeheskieltame](https://github.com/yeheskieltame)). Theo mengerjakan proyek sendiri sekitar 4–5 jam per hari.

## 1. Masalah dan janji produk

Pada pasar kripto, bot trading, agen pemantau utang, dan bot likuidasi bekerja secara terpisah. Ketika harga aset turun tajam, ribuan bot mengirim perintah jual ke kolam likuiditas yang sama secara bersamaan dan memicu efek domino (*liquidation cascade*). Catatan proyek [AgentShield](https://github.com/yeheskieltame/AgentShield) mendokumentasikan insiden 10–11 Oktober 2025 yang menghapus 19 miliar dolar AS posisi berleverage dalam hitungan jam.

Bot sebenarnya bisa mencegah tabrakan jika saling memberi tahu rencana transaksi sebelum eksekusi. Namun di jaringan publik seperti BNB Smart Chain, menyiarkan niat transaksi (`aset`, `arah jual/beli`, `ukuran`) secara terbuka berarti bunuh diri: bot pemburu celah antrean (MEV) langsung menyerobot (*front-running*), dan pesaing langsung membaca strategi.

**TahanArus menyelesaikan paradoks itu: agen DeFi mengirim niat transaksi dalam keadaan terenkripsi, kontrak FHE menghitung risiko tabrakan kolektif tanpa membuka isi niat satu pun, lalu hanya menyalakan lampu rem 2-bit (`HIJAU`, `KUNING`, atau `MERAH`) yang langsung mengendalikan batas eksekusi on-chain setiap brankas agen.**

### Hubungan dengan karya yeheskieltame

| Sumber inspirasi | Yang sudah dibuktikan | Celah yang dipecahkan TahanArus |
|---|---|---|
| [AgentShield](https://github.com/yeheskieltame/AgentShield) | Rumus risiko 4 metrik (volume, konsentrasi aset, tekanan jual, kecepatan) dengan lampu `GREEN/YELLOW/RED`. | Versi asli menyiarkan niat terbuka di Hedera HCS. TahanArus mengenkripsi niat dengan Zama FHE sehingga aman dari MEV. |
| [empruy](https://github.com/yeheskieltame/empruy) | Brankas/sesi agen di BSC testnet dengan batas belanja harian, daftar kontrak tujuan yang diizinkan, dan pencabutan cepat. | Versi asli menjaga keamanan satu dompet terhadap agennya sendiri. TahanArus menghubungkan rem kolektif `KUNING` (potong 50%) dan `MERAH` (henti sementara) ke eksekusi agen. |

### Apa yang sudah berjalan

| Bagian | Bukti hari ini | Syarat agar boleh disebut berjalan di testnet |
|---|---|---|
| Matematika risiko 4 metrik | [Uji Node lokal](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/work/bnb29/uji-tahan-arus.mjs) lolos **7.320 skenario** bilangan bulat tetap | Hitungan FHE di kontrak Solidity cocok dengan hasil acuan pada seluruh kasus wajib |
| Simulasi 4 bot & layar publik | [BNB-Mentor-Lab.html](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/hasil/BNB-Mentor-Lab.html) terverifikasi desktop & seluler | Transaksi nyata BSC testnet, niat terenkripsi tak terbaca dari akun luar, sinyal 2-bit terverifikasi bukti KMS |
| Rem sesi on-chain | Uji fungsi lokal `executeAgentAction` | Brankas on-chain di chain 97 benar-benar memotong 50% saat `KUNING` dan menolak jual saat `MERAH` |
| Prasyarat jaringan | BSC Testnet RPC (`0x61`), relayer Zama, dan `cUSDCMock` terdeteksi aktif pada 29 Des | Kontrak contoh & alur `makePubliclyDecryptable` + `checkSignatures` terbukti berjalan dari kode kita |

Belum ada deployment, dompet terhubung, atau transaksi jaringan dalam folder proyek ini. Simulasi lokal hanya pembanding logika dan wajib dilabeli terpisah dari bukti testnet.

## 2. Sasaran rilis hackathon

| Peran | Yang ingin diselesaikan | Bukti berhasil |
|---|---|---|
| Pemilik brankas | Menyetor dana uji, menetapkan batas harian/per-transaksi, dan mengaktifkan rem kolektif | Agen hanya bisa memanggil pool uji sesuai batas; pemilik bisa mencabut izin atau menarik dana kapan saja |
| Agen DeFi (4 bot demo) | Mengirim niat transaksi terenkripsi sebelum mengeksekusi swap atau pelunasan | Niat tercatat sebagai ciphertext di BSC; eksekusi otomatis mengikuti sinyal epoch aktif |
| Penggerak epoch (siapa saja) | Menutup jendela epoch dan mengajukan bukti dekripsi 2-bit dari relayer Zama | Kontrak memverifikasi tanda tangan KMS (`FHE.checkSignatures`) dan mengunci sinyal tanpa membuka input individual |
| Pengamat atau juri | Membuktikan bahwa bot tak bisa diintip tetapi tabrakan tetap terhenti | Dapat memicu skenario Normal vs Flash Crash di web, melihat BscScan penuh ciphertext, dan memverifikasi penolakan transaksi saat Merah |

**Kriteria rilis.** Semua skenario penerimaan wajib pada bagian 7 lulus sesuai jenis buktinya (`Lokal` dan `BSC`). Ulangi satu skenario **Normal → Kuning → Merah → Pulih** di BSC testnet dari pengiriman niat terenkripsi sampai eksekusi brankas yang ditolak/dibatasi, plus satu percobaan membaca input terenkripsi dari akun luar yang ditolak. Setelah halaman dimuat ulang, status kontrak dan riwayat hash transaksi tetap konsisten.

**Cakupan MVP.**
- Satu jaringan: **BNB Smart Chain Testnet (chain ID 97)** dengan `ZamaBscConfig`.
- Empat aset kategori tetap (`0: BNB`, `1: BTCB`, `2: ETH`, `3: CAKE`) yang direpresentasikan di `MockLiquidityPool` untuk memperagakan dampak *price impact* sebelum dan sesudah rem menyala.
- Minimal 4 akun agen uji terdaftar (mis. Health Guard, Grid Runner, Range Keeper, Whale Bot).
- Satu kontrak koordinator FHE (`TahanArusMesh.sol`) dan satu kontrak brankas mandat (`TahanArusVault.sol`) memakai token uji ERC-20 / `cUSDCMock` (lihat uji T05 untuk konfirmasi operator ERC-7984).
- Satu aplikasi web statis interaktif (Arena Simulasi + Live BSC Testnet Control + BscScan/Privacy Inspector).

**Di luar rilis.** Dana nyata (mainnet), integrasi langsung ke router produksi PancakeSwap/Venus mainnet, pasar multi-chain, pembagian biaya protokol, pemulihan kunci multisig, serta deteksi anomali berbasis LLM.

## 3. Aturan matematika FHE dan eksekusi brankas

Semua perhitungan menggunakan bilangan bulat tak bertanda (`uint64` / `euint64`) dalam basis poin (`10.000 = 100%`) tanpa koma mengambang dan **tanpa pembagian oleh variabel terenkripsi** (syarat kompilator `@fhevm/solidity ^0.14.9`).

### 3.1 Agregasi risiko per epoch (`TahanArusMesh`)

Setiap epoch berdurasi tetap (mis. `EPOCH_DURATION = 60 detik`, dapat ditutup lebih cepat oleh penggerak demo setelah minimal `minDistinctAgents = 2` agen berbeda mengirim niat).

1. **Input terenkripsi per agen** (maksimal 1 pengiriman per agen per epoch):
   - `encSizeUsd` (`externalEuint64`): nilai transaksi dalam satuan USD bulat (dibulatkan/di-cap ke batas aman mis. `10_000_000`).
   - `encIsSell` (`externalEbool`): `true` jika niat bersifat menjual / melikuidasi / menarik likuiditas, `false` jika membeli / menambah posisi aman.
   - `encBucket` (`externalEuint8`): indeks aset `0..3` (nilai di luar rentang di-clamp secara aman dengan `FHE.select` ke bucket `0` atau diabaikan nilainya).
2. **Jumlah pengirim `n`** bersifat publik (terlihat dari daftar alamat pengirim di transaksi epoch). Nilai `n` menjadi pembagi plaintext yang sah.
3. **Empat komponen skor risiko (bobot mengikuti `AgentShield`, total maksimum `10.000` bps):**
   - `VOL_CAP = 1_000_000`, `VEL_CAP = 300`, `YELLOW_BPS = 4_500`, `RED_BPS = 7_000`.
   - `cappedVol = FHE.min(totalVol, FHE.asEuint64(VOL_CAP))` → `volPart = FHE.div(FHE.mul(cappedVol, 3000), VOL_CAP)`
   - Untuk tiap bucket `k ∈ {0,1,2,3}`: `bucketCount[k] = sum(FHE.select(FHE.eq(encBucket, k), 1, 0))`. `maxBucket = max(bucketCount[0..3])`.
   - `concPart = FHE.div(FHE.mul(maxBucket, 2500), n)`
   - `sellPart = FHE.div(FHE.mul(sellCount, 2500), n)`
   - `velPart = (2000 * min(n, VEL_CAP)) / VEL_CAP` (komponen kecepatan murni plaintext atau ditambahkan ke nilai terenkripsi).
   - `scoreBps = volPart + concPart + sellPart + velPart`.
4. **Keputusan 2-bit terenkripsi:**
   - Jika `n < minDistinctAgents`: tidak memenuhi syarat agregasi, epoch tetap dianggap `GREEN (0)` (mencegah satu agen jahat menyalakan rem sendirian).
   - Jika `n >= minDistinctAgents`:
     - `isRed = FHE.ge(scoreBps, FHE.asEuint64(RED_BPS))`
     - `isYellow = FHE.ge(scoreBps, FHE.asEuint64(YELLOW_BPS))`
     - `eSignal = FHE.select(isRed, FHE.asEuint8(2), FHE.select(isYellow, FHE.asEuint8(1), FHE.asEuint8(0)))`
5. **Pembukaan selektif (hanya 2-bit):**
   - Saat epoch ditutup (`closeEpoch`), kontrak memanggil `FHE.makePubliclyDecryptable(eSignal)` **hanya untuk `eSignal`** — tidak pernah untuk `totalVol`, `sellCount`, `bucketCount`, atau `encSizeUsd` individu.
   - Setelah `verifySignal(epochId, clearSignal, decryptionProof)` memverifikasi bukti KMS lewat `FHE.checkSignatures`, `epochSignal[epochId]` disahkan dan berlaku selama jendela aktif (`SIGNAL_TTL = 180 detik` atau sampai epoch berikutnya disahkan). Jika `SIGNAL_TTL` lewat tanpa sinyal baru, sistem otomatis kembali ke `GREEN` agar dana pemilik tidak pernah terkunci permanen oleh penggerak yang diam.

### 3.2 Penegakan batas sesi di brankas (`TahanArusVault`)

Mengadaptasi pola pengendalian sesi [empruy](https://github.com/yeheskieltame/empruy):

- Pemilik menetapkan mandat untuk agennya: `perTxCap`, `dailyCap`, `expiry`, dan `allowedPool`.
- Pemilik dapat memanggil `revokeAgent()` atau `withdrawAll()` kapan saja tanpa terhalang status sinyal `RED` (penarikan pemilik ke dompet sendiri tidak pernah diblokir).
- Ketika agen memanggil `executeSwapOrGuard(pool, amount, isSell)`:
  - Wajib memenuhi: agen aktif, belum `revoked`, `block.timestamp <= expiry`, `pool == allowedPool`.
  - Cek sinyal aktif dari `TahanArusMesh`:
    - Jika `isSell == false` (pembelian penyeimbang / tambah agunan): tetap diizinkan hingga `min(perTxCap, remainingDailyCap)`.
    - Jika `isSell == true`:
      - Sinyal `GREEN (0)`: izinkan hingga `100%` dari `min(perTxCap, remainingDailyCap)`.
      - Sinyal `YELLOW (1)`: pangkas batas efektif menjadi **50%** (`effectiveCap = min(perTxCap, remainingDailyCap) / 2`). Jika `amount > effectiveCap`, transaksi ditolak (`ExceedsYellowThrottle`).
      - Sinyal `RED (2)`: **tolak transaksi jual** (`CircuitBreakerRed`) sampai masa jeda `RED` selesai atau epoch berikutnya berstatus aman.

**Syarat yang tidak boleh dilanggar (invarian):**
1. Tidak ada fungsi di `TahanArusMesh` atau `TahanArusVault` yang menaruh `sizeUsd`, `isSell`, `bucket`, atau `scoreBps` ke dalam event log, state publik, atau pesan error.
2. Satu agen hanya bisa mengirim paling banyak 1 niat per epoch.
3. Dana di `TahanArusVault` milik pemiliknya 100%; pengelola kontrak atau penggerak epoch tidak punya jalan menarik atau memindahkan dana ke alamat asing.
4. Sinyal `RED` selalu memiliki waktu kedaluwarsa (`SIGNAL_TTL`) sehingga tidak bisa melumpuhkan brankas selamanya.

## 4. Batas Web3 dan privasi

**TahanArus adalah dApp Web3 dengan agregasi terenkripsi dan penegakan batas sesi sepenuhnya on-chain.** Tidak ada backend server terpusat yang memegang kunci privat pengguna maupun yang memutuskan rem `GREEN/YELLOW/RED` secara sepihak.

| Lapisan | Tanggung jawab | Batas kepercayaan |
|---|---|---|
| BNB Smart Chain Testnet (ID 97) | Menyimpan registri agen, jumlah kiriman per epoch, handle ciphertext, sinyal epoch terverifikasi, brankas dana, dan `MockLiquidityPool` | Publik melihat alamat pengirim niat, waktu pengiriman, dan sinyal akhir 2-bit per epoch. |
| Browser & Dompet Pengguna | Mengenripsi `(sizeUsd, isSell, bucket)` secara lokal via Zama Relayer SDK (`bscTestnet`) dan menandatangani mandat/transaksi | Layar pengirim mengetahui inputnya sendiri sebelum dikirim. |
| Infrastruktur Zama (Coprocessor + KMS) | Menjalankan operasi FHE di luar chain dan menandatangani dekripsi publik 2-bit | Layanan relayer bisa lambat (>15 detik) atau gagal; kontrak memverifikasi `FHE.checkSignatures` sebelum mengubah status. |
| Registri Agen (Demo) | Mengesahkan agen uji agar pengganggu anonim tak membanjiri epoch | Untuk demo memakai daftar agen terdaftar pemilik; di produksi dapat disambungkan ke ERC-8004 (`0x8004A818...`). |

| Data | Boleh dibaca oleh |
|---|---|
| Alamat pengirim niat, ID epoch, jumlah peserta `n`, dan sinyal akhir (`0/1/2`) | Publik |
| `sizeUsd`, `isSell`, `bucket` milik satu agen tertentu | **Tidak siapa pun di kontrak** setelah dienkripsi (bahkan tidak dibuka via `makePubliclyDecryptable`) |
| `totalVol`, `sellCount`, dan `scoreBps` mentah | Tetap terenkripsi selama proses; hanya hasil perbandingan ambang (`0/1/2`) yang dibuka |
| Batas mandat (`perTxCap`, `dailyCap`, sisa harian) dan saldo brankas | Publik / pemilik brankas (opsional memakai `cUSDCMock` jika T05 lulus) |

**Batas privasi yang jujur (wajib ditulis di README & video):**
1. **Ukuran himpunan kecil:** Jika tepat 2 agen mengirim di satu epoch dan lampu `MERAH` menyala, agen A dapat menyimpulkan bahwa agen B kemungkinan besar juga mengirim niat jual besar di aset yang terkonsentrasi. Mitigasi produksi membutuhkan peserta lebih banyak dan pengiriman *heartbeat* berkala (*padding*).
2. **Kebocoran perilaku setelah rem:** Saat eksekusi nyata terjadi di `MockLiquidityPool` publik setelah sinyal `HIJAU`/`KUNING`, jumlah transaksi aktual di pool publik akan terlihat kecuali pool memakai ERC-7984. TahanArus secara spesifik melindungi **niat sebelum eksekusi (*pre-execution intent*)** dari *front-running* MEV.
3. **Spam batas maksimum:** Agen terdaftar yang berniat jahat tetap dapat mengirim ukuran `encSizeUsd` palsu sebesar batas atas. Mitigasi lanjut membutuhkan jaminan (*stake/slashing*) atau pembuktian kesesuaian ukuran niat dengan saldo brankas aktual (dicatat sebagai rencana pasca-hackathon).

## 5. Perjalanan pengguna dan persyaratan wajib

| Layar | Keputusan pengguna | Informasi utama |
|---|---|---|
| Arena Cascade (Beranda) | Pilih skenario (Normal / Gelombang Jual / Flash Crash) atau kirim niat dari dompet sendiri | Perbandingan dua kolom: tampak publik di BscScan (ciphertext acak) vs kondisi pool & status rem 2-bit |
| Panel Agen & Mandat | Atur batas transaksi, daftar pool izin, atau cabut izin agen seketika | Status mandat aktif, sisa kuota harian, riwayat penolakan `RED` / pemangkasan `YELLOW`, tombol tarik dana darurat |
| Proses Epoch & Bukti KMS | Tutup epoch aktif, minta `publicDecrypt` dari relayer Zama, lalu kirim `verifySignal` | Hitung mundur/jumlah peserta `n`, hash transaksi penutup, bukti tanda tangan KMS, masa berlaku sinyal |
| Bukti Publik (Tanpa Login) | Periksa keabsahan tanpa menyambungkan dompet | Alamat kontrak chain 97, riwayat sinyal per epoch, bukti bahwa nilai `sizeUsd`/`isSell` gagal dibaca akun luar |

| ID | Perilaku yang diwajibkan |
|---|---|
| F01 | Kontrak `TahanArusMesh` harus mewarisi `ZamaBscConfig`, menerima pendaftaran agen uji oleh admin demo, dan menetapkan konstanta ambang `YELLOW_BPS = 4500`, `RED_BPS = 7000`, serta `minDistinctAgents = 2`. |
| F02 | Agen terdaftar dapat mengirim tepat satu niat terenkripsi (`externalEuint64`, `externalEbool`, `externalEuint8`, `inputProof`) per epoch aktif; kiriman kedua di epoch yang sama oleh agen yang sama wajib ditolak. |
| F03 | Kontrak harus menolak pengirim yang tidak terdaftar sebagai agen aktif dan menangani nilai bucket di luar `0..3` secara aman tanpa membocorkan error spesifik. |
| F04 | Ketika `closeEpoch()` dipanggil pada epoch yang memenuhi syarat (`n >= minDistinctAgents`), kontrak menghitung `scoreBps` dan `eSignal` secara homomorfik, menandai HANYA `eSignal` dengan `FHE.makePubliclyDecryptable`, dan mengunci epoch agar tidak bisa ditambah niat baru. |
| F05 | Ketika `closeEpoch()` dipanggil dengan `n < minDistinctAgents`, epoch langsung selesai sebagai `GREEN (0)` tanpa perlu membocorkan data apa pun dan tanpa membekukan epoch berikutnya. |
| F06 | Fungsi `verifySignal(epochId, clearSignal, proof)` wajib memanggil `FHE.checkSignatures` untuk memvalidasi tanda tangan KMS Zama; bukti palsu, salah epoch, atau nilai `clearSignal` yang dimodifikasi wajib ditolak. |
| F07 | Epoch yang sudah disahkan harus memperbarui `activeSignal`, `signalExpiresAt`, dan otomatis memajukan `currentEpochId` ke epoch baru sehingga agen bisa segera mulai mengirim di putaran baru. |
| F08 | Di `TahanArusVault`, pemilik dapat menyetor dana uji, menyetel `perTxCap`, `dailyCap`, `expiry`, dan `allowedPool`, serta mencabut mandat (`revokeAgent`) atau menarik semua dana (`withdrawAll`) kapan pun tanpa tergantung status rem `RED`. |
| F09 | Ketika agen mengeksekusi aksi jual pada `TahanArusVault`: sinyal `GREEN` mengizinkan `<= min(perTxCap, remainingDaily)`, sinyal `YELLOW` memangkas izin efektif menjadi 50%, dan sinyal `RED` (selama belum kedaluwarsa) menolak transaksi jual dengan `CircuitBreakerRed`. |
| F10 | Aksi non-jual (`isSell == false`, mis. tambah agunan atau beli penahan harga) tetap diizinkan meskipun sinyal `RED`, selama berada di dalam `perTxCap`, `dailyCap`, dan `allowedPool`. |
| F11 | Ketika `signalExpiresAt` lewat tanpa sinyal pemulihan baru, brankas otomatis menganggap status efektif kembali `GREEN` agar dana pemilik tidak pernah terkunci permanen. |
| F12 | Aplikasi web harus memeriksa jaringan (`chainId === 97`), menampilkan status hash transaksi nyata vs mode simulasi dengan jelas, serta membersihkan state akun lama saat dompet diganti. |

## 6. Mutu dan penanganan gangguan

- **Privasi.** Nol nilai `sizeUsd`, `isSell`, atau `bucket` terbuka di event log, state publik, URL, atau log konsol browser. Uji dengan akun luar memakai Zama SDK untuk memastikan tidak ada handle internal selain `eSignal` yang bisa didekripsi.
- **Ketahanan relayer.** Permintaan `publicDecrypt` ke relayer Zama kadang memakan waktu 10–30 detik. Tampilkan status menunggu berdasar ID epoch dan izinkan coba ulang tanpa mengirim `closeEpoch()` dua kali.
- **Pengalaman pengguna.** Sediakan dua mode terpisah dan berlabel jelas: **Mode Demo Testnet (BSC chain 97)** dan **Mode Simulasi Lokal (cepat tanpa dompet)**. Akses keyboard penuh, tanpa gulir horizontal pada lebar 360 px dan 1280 px.
- **Keamanan operasional.** Tidak ada private key yang disimpan di kode frontend atau repositori. Skrip pengujian multi-agen menggunakan wallet uji khusus testnet yang didanai tBNB dari faucet resmi.

| Kondisi | Pesan pada layar | Pemulihan |
|---|---|---|
| Jaringan salah | Pindah ke BNB Smart Chain Testnet (ID 97) untuk melanjutkan. | Blokir tombol tanda tangan transaksi; mode simulasi lokal tetap boleh dicoba |
| Sinyal `RED` memblokir transaksi | Rem darurat MERAH aktif: transaksi jual ditahan untuk mencegah crash berantai. | Tampilkan sisa waktu kedaluwarsa sinyal atau tombol buka epoch baru setelah tenang |
| Sinyal `YELLOW` memangkas ukuran | Status WASPADA: batas maksimal transaksi dipotong 50%. | Sarankan ukuran baru yang lolos atau tunggu sinyal kembali Hijau |
| Relayer dekripsi > 30 detik | Menunggu tanda tangan bukti KMS Zama untuk sinyal 2-bit. | Tombol periksa ulang status dekripsi tanpa mengulang `closeEpoch` |
| Bukti KMS tidak cocok / kedaluwarsa | Bukti dekripsi ditolak kontrak. | Ambil ulang proof terbaru untuk `epochId` yang aktif |
| Mandat dicabut / melewati batas harian | Akses agen ditolak oleh brankas (mandat dicabut atau batas harian habis). | Pemilik bisa menyetel mandat baru atau menarik saldo langsung |

## 7. Kriteria penerimaan

**Lokal** berarti pengujian kontrak Hardhat/FHEVM mock/Forge dan unit test TypeScript. **BSC** berarti transaksi terkonfirmasi di BSC Testnet (chain ID 97) dengan bukti hash yang dapat dibuka di BscScan Testnet. Simulasi HTML saja tidak memenuhi kriteria penerimaan teknis.

| ID | Diberikan | Ketika | Maka | Bukti minimum |
|---|---|---|---|---|
| A01 | Kontrak baru di-deploy | Agen terdaftar mengirim 1 niat terenkripsi di epoch 1 | Handle ciphertext tersimpan; pengiriman kedua oleh agen yang sama di epoch 1 ditolak | Lokal, BSC |
| A02 | Pengirim bukan agen terdaftar | Mencoba mengirim niat ke epoch aktif | Transaksi ditolak (`NotRegisteredAgent`) | Lokal dan 1 penolakan BSC |
| A03 | Hanya 1 agen mengirim di epoch | Penggerak menutup epoch (`n = 1 < 2`) | Epoch langsung selesai sebagai `GREEN (0)` tanpa membocorkan nilai input | Lokal, BSC |
| A04 | 4 agen mengirim transaksi normal terdiversifikasi | Epoch ditutup dan `verifySignal` dijalankan dengan bukti KMS | Sinyal akhir terverifikasi `GREEN (0)`; brankas mengizinkan jual penuh hingga `perTxCap` | Lokal, BSC |
| A05 | 3 agen mengirim jual terkonsentrasi (skor 45%–69%) | Epoch ditutup dan `verifySignal` dijalankan | Sinyal akhir terverifikasi `YELLOW (1)`; eksekusi jual 80% cap ditolak, eksekusi 40% cap sukses | Lokal, BSC |
| A06 | 4 agen mengirim jual serentak volume tinggi (skor ≥ 70%) | Epoch ditutup dan `verifySignal` dijalankan | Sinyal akhir terverifikasi `RED (2)`; eksekusi jual di `TahanArusVault` ditolak `CircuitBreakerRed` | Lokal, BSC |
| A07 | Status sinyal `RED (2)` aktif | Agen mencoba eksekusi `isSell = false` (tambah posisi aman / bayar utang) | Eksekusi tetap diizinkan sesuai batas mandat | Lokal, BSC |
| A08 | Status sinyal `RED (2)` aktif | Pemilik brankas memanggil `withdrawAll()` atau `revokeAgent()` | Penarikan dan pencabutan izin langsung berhasil tanpa terhalang rem | Lokal, BSC |
| A09 | Status sinyal `RED (2)` melewati `SIGNAL_TTL` | Agen mengeksekusi jual setelah sinyal kedaluwarsa | Sistem otomatis kembali ke status efektif `GREEN` dan mengizinkan eksekusi sesuai mandat | Lokal |
| A10 | Bukti dekripsi KMS untuk `epoch 1` atau nilai `clearSignal` dipalsukan | Penyerang memanggil `verifySignal` | `FHE.checkSignatures` menolak transaksi (`InvalidDecryptionProof`) | Lokal dan 1 penolakan BSC |
| A11 | Epoch berjalan dengan 4 agen terdaftar | Akun luar membaca state kontrak dan mencoba mendekripsi handle `encSizeUsd` via SDK | Hanya `epochSignal` yang bisa dibaca; handle `encSizeUsd`, `totalVol`, dan `sellCount` ditolak ACL | BSC dan browser |
| A12 | Brankas memiliki mandat `perTxCap = 50`, `dailyCap = 100` | Agen mengeksekusi 60 sekaligus, atau dua kali 60 dalam 1 hari, atau ke `pool` tak diizinkan | Seluruh pelanggaran mandat ditolak kontrak (`ExceedsCap` / `PoolNotAllowed`) | Lokal |
| A13 | Uji `cUSDCMock` (`0xbD87...9e78`) | Setor dan transfer uji di chain 97 (tugas T05) | Saldo dan perubahan token terenkripsi terbukti, atau terdokumentasi beralih ke `MockERC20` jika operator ERC-7984 terkendala | BSC (keputusan di T05) |
| A14 | Web dibuka tanpa login wallet, lalu berganti akun di browser 360px & 1280px | Muat ulang halaman di tengah alur epoch dan cek explorer publik | Web tetap merender bukti publik dari chain, tidak ada gulir samping, state lama bersih saat akun berubah | Browser dan BSC |

## 8. Keputusan menuju implementasi

- [ ] **Validasi 15 menit dengan `yeheskieltame`:** Tunjukkan diagram 2-lapisan (`AgentShield` FHE + `empruy` Vault) dan minta kritik atas pilihan epoch 60 detik serta batasan dua agen.
- [ ] **Gerbang T01–T05 (29–31 Desember):** Buktikan template `fhevm-hardhat-template` di BSC testnet (chain 97), alur `makePubliclyDecryptable` → `publicDecrypt` → `FHE.checkSignatures`, serta uji kompatibilitas `cUSDCMock`.
- [ ] **Kejujuran publikasi:** Pisahkan secara eksplisit skrip multi-agen demo (4 dompet uji terkoordinasi di web/CLI) dari skenario pasar nyata di README, web, dan video tiga menit.
