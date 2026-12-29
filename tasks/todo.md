# TahanArus | Daftar tugas harian

[PRD dan kriteria penerimaan A01–A14](../specs/TahanArus.spec.md) · [Rencana kerja & jadwal](./plan.md)

**Theo · 30 sesi × 2 jam = 60 jam.** Seluruh tanggal memakai WIB. Mulai kerja intensif 30 Desember 2026 (persiapan akun/faucet boleh malam ini 29 Des). Centang hanya setelah bukti tersedia di `docs/evidence.md`. Jalur kerja relatif terhadap `/home/theo/Documents/dev/hackathon/BNB-Privacy/TahanArus/`.

## 29–31 Desember · Buktikan jalur Zama di BSC Testnet

- [ ] **T01 · 29–30 Des** · Mulai di sini  
  Siapkan daftar 5 dompet uji testnet (1 admin/owner brankas + 4 bot), isi tBNB dari faucet BSC testnet, dan cek status pendaftaran di HackQuest. Catat di `docs/readiness.md`.  
  *Lulus bila* — Seluruh 5 dompet uji memiliki saldo tBNB di chain 97; tidak ada private key tersimpan di berkas terlacak Git.

- [ ] **T02 · 30 Des** · Sesudah T01  
  Inisialisasi proyek dari `zama-ai/fhevm-hardhat-template` di `contracts/`, tambahkan konfigurasi jaringan `bscTestnet` (chain ID `97`) dan `ZamaBscConfig`.  
  *Lulus bila* — `hardhat build` dan tes contoh lokal `FHECounter` lulus tanpa error.

- [ ] **T03 · 30 Des** · Sesudah T02  
  Buat kontrak uji minimal `contracts/ProbeSignal.sol` untuk menerima 2 nilai terenkripsi, menghitung batas ambang, memanggil `FHE.makePubliclyDecryptable`, dan memverifikasi hasil lewat `FHE.checkSignatures`.  
  *Lulus bila* — Tes lokal lulus dan deployment ke BSC testnet menghasilkan minimal 1 transaksi terkonfirmasi.

- [ ] **T04 · 31 Des** · Sesudah T03  
  Jalankan skrip `scripts/probe-decrypt.ts` untuk meminta `publicDecrypt` dari relayer Zama (`https://relayer.testnet.zama.org`) lalu mengirim proof kembali ke `ProbeSignal.sol`, serta uji penolakan baca nilai internal oleh akun luar.  
  *Lulus bila* — Sinyal 2-bit terverifikasi KMS on-chain di chain 97; bukti penolakan akun luar dan durasi tunggu relayer tercatat di `docs/evidence.md`.

- [ ] **Pemeriksaan 31 Des (Gerbang 1).** Jika T03–T04 belum tembus di chain 97, pakai cadangan **1 Januari** untuk menyelesaikannya sebelum menulis logika penuh.

## 2–4 Januari · Kontrak inti TahanArusMesh

- [ ] **T05 · 2 Jan** · Sesudah T04  
  Uji kompatibilitas `cUSDCMock` (`0xbD875FBC6048461f703691793049Da082CeF9e78`) untuk setoran dan transfer brankas (`scripts/probe-cusdc.ts`).  
  *Lulus bila* — Keputusan resmi tercatat (`A13`): gunakan `cUSDCMock` bila alur operator ERC-7984 mulus, atau kunci `MockUSDC` ERC-20 untuk brankas tanpa menunda jadwal.

- [ ] **T06 · 2 Jan** · Sesudah T04  
  Tulis struktur state & registri agen di `contracts/TahanArusMesh.sol` (epoch 60 detik, `minDistinctAgents = 2`, anti-duplikat per agen per epoch, clamping bucket `0..3`).  
  *Lulus bila* — Lulus unit test `A01`, `A02`, `A03` secara lokal.

- [ ] **T07 · 3 Jan** · Sesudah T06  
  Implementasikan perhitungan FHE 4 metrik integer tetap (`VOL_CAP`, konsentrasi max 4 bucket, tekanan jual, kecepatan) dan pemilihan `eSignal` (`0/1/2`) tanpa pembagian oleh variabel terenkripsi.  
  *Lulus bila* — Lulus pengujian lokal membandingkan skor/sinyal kontrak terhadap skrip acuan `uji-tahan-arus.mjs`.

- [ ] **T08 · 3 Jan** · Sesudah T07  
  Tambahkan `closeEpoch()`, `verifySignal(epochId, clearSignal, proof)` via `FHE.checkSignatures`, `SIGNAL_TTL`, serta pemajuan `currentEpochId`.  
  *Lulus bila* — Lulus tes lokal `A04`, `A05`, `A06`, `A10` (termasuk penolakan proof palsu atau salah epoch).

- [ ] **T09 · 4 Jan** · Sesudah T08  
  Deploy `TahanArusMesh.sol` ke BSC testnet, simpan alamat ke `deployments/97.json`, dan verifikasi sumber kontrak di BscScan Testnet.  
  *Lulus bila* — Kontrak terverifikasi publik dan transaksi pendaftaran 4 agen uji terekam.

- [ ] **T10 · 4 Jan** · Sesudah T09  
  Jalankan skrip end-to-end 4 agen nyata di chain 97 (`scripts/test-mesh-testnet.ts`) untuk satu putaran Normal (`GREEN`) dan satu putaran Flash Crash (`RED`).  
  *Lulus bila* — Terbukti `A04`, `A06`, `A10`, dan `A11` (akun luar gagal mendekripsi `encSizeUsd`/`totalVol`) di chain 97.

- [ ] **Pemeriksaan 4 Jan (Gerbang 2).** `TahanArusMesh` harus sudah hidup dan terbukti dekripsi selektif 2-bit di BSC testnet.

## 5–7 Januari · Brankas mandat & eksekusi 4 bot

- [ ] **T11 · 5 Jan** · Sesudah T05, T09  
  Buat `contracts/MockLiquidityPool.sol` (kolam AMM uji sederhana untuk memperlihatkan *price impact* saat beberapa bot menjual beruntun).  
  *Lulus bila* — Swap beli/jual di testnet dan pembacaan simulasi *slippage* berjalan.

- [ ] **T12 · 5 Jan** · Sesudah T11  
  Buat `contracts/TahanArusVault.sol` dengan aturan mandat (`perTxCap`, `dailyCap`, `expiry`, `allowedPool`, `revokeAgent`, `withdrawAll`) dan bacaan sinyal aktif dari `TahanArusMesh`.  
  *Lulus bila* — Lulus unit test lokal `A07`, `A08`, `A09`, `A12` (penolakan `RED`, pemangkasan 50% `YELLOW`, penarikan pemilik tetap lolos saat `RED`).

- [ ] **T13 · 6 Jan** · Sesudah T12  
  Tulis test integrasi lintas-kontrak (`test/TahanArus.integration.ts`) menghubungkan `TahanArusMesh`, `TahanArusVault`, dan `MockLiquidityPool`.  
  *Lulus bila* — Seluruh skenario `A01–A12` lulus pada lingkungan simulasi Hardhat/FHEVM.

- [ ] **T14 · 6 Jan** · Sesudah T13  
  Deploy `MockLiquidityPool` dan `TahanArusVault` ke BSC testnet (`deployments/97.json`), sambungkan ke `TahanArusMesh` testnet.  
  *Lulus bila* — Semua kontrak terverifikasi di BscScan Testnet dan mandat awal tercatat.

- [ ] **T15 · 7 Jan** · Sesudah T14  
  Buat skrip simulasi bot (`scripts/run-bots.ts`) untuk menjalankan skenario penuh: 3 bot latar + 1 bot utama, membandingkan dampak pool pada `GREEN` vs `YELLOW` vs `RED`.  
  *Lulus bila* — Hash penolakan jual saat `RED` (`A06`), transaksi lolos saat `YELLOW` 40% cap (`A05`), dan transaksi `isSell = false` (`A07`) terekam di BSC testnet.

- [ ] **T16 · 7 Jan** · Sesudah T15  
  Bekukan ABI kontrak di `web/src/contracts/` dan susun dokumen batas privasi (`docs/privacy.md`).  
  *Lulus bila* — Antarmuka kontrak stabil, tidak ada event atau variabel publik yang membocorkan input niat.

- [ ] **Pemeriksaan 7 Jan (Gerbang 3).** Seluruh alur kontrak dari niat terenkripsi sampai penolakan jual di brankas terbukti on-chain di chain 97.

## 8–10 Januari · Web interaktif untuk juri

- [ ] **T17 · 8 Jan** · Sesudah T16  
  Inisialisasi frontend React + TypeScript + Vite + `wagmi` + `viem` di `web/`, pasang pengecekan jaringan `chainId === 97` (`F12`) dan pembersihan state saat ganti akun.  
  *Lulus bila* — Build web berjalan bersih, layar Bukti Publik dapat dilihat tanpa menghubungkan dompet.

- [ ] **T18 · 8 Jan** · Sesudah T17  
  Bangun layar **Arena Cascade** dengan mode Simulasi Lokal (cepat tanpa dompet) dan mode Demo Testnet BSC (enkripsi input di browser lewat `@zama-fhe/relayer-sdk`).  
  *Lulus bila* — Pengiriman niat dari browser memicu enkripsi lokal, menampilkan hash transaksi BscScan, dan memperlihatkan ciphertext yang tidak terbaca publik.

- [ ] **T19 · 9 Jan** · Sesudah T18  
  Bangun komponen **Proses Epoch & Bukti KMS**: hitung mundur / jumlah peserta `n`, tombol `Tutup Epoch`, indikator tunggu >30 detik relayer, dan tombol `Verifikasi Sinyal` (`verifySignal`).  
  *Lulus bila* — Satu putaran epoch bisa ditutup dan diverifikasi penuh dari browser juri tanpa CLI.

- [ ] **T20 · 9 Jan** · Sesudah T19  
  Bangun layar **Panel Agen & Mandat** untuk mengatur `perTxCap`/`dailyCap`, mencabut izin (`revokeAgent`), mencoba transaksi jual saat `YELLOW`/`RED`, dan menarik dana (`withdrawAll`).  
  *Lulus bila* — Pesan error rem `MERAH` dan pemotongan `KUNING` tampil jelas dalam bahasa manusia bersama tautan BscScan.

- [ ] **T21 · 10 Jan** · Sesudah T20  
  Bangun **BscScan Privacy Inspector** di web (membandingkan apa yang terbaca publik vs hasil SDK akun luar yang ditolak) agar juri dapat menguji `A11` langsung di UI.  
  *Lulus bila* — Akun luar yang mencoba membaca `encSizeUsd` menampilkan pesan penolakan akses yang jelas.

- [ ] **T22 · 10 Jan** · Sesudah T21  
  Deploy web ke hosting HTTPS publik (mis. Vercel / OpenBot site / Cloudflare Pages) dan uji di lebar 360px & 1280px serta navigasi keyboard (`A14`).  
  *Lulus bila* — URL publik jalan di sesi penyamaran, zero horizontal overflow, dan reload mempertahankan state dari chain 97.

- [ ] **Pemeriksaan 10 Jan (Gerbang 4).** Web live berfungsi penuh di BSC testnet tanpa meminjam private key pengembang di browser juri.

## 11–14 Januari · Validasi mentor, regresi & pengiriman

- [ ] **T23 · 11 Jan** · Sesudah T22  
  Diskusi validasi 15 menit dengan `yeheskieltame` (menunjukkan live demo / video kasar + perbandingan dengan `AgentShield` & `empruy`). Catat masukan jujur di `docs/validation.md`.  
  *Lulus bila* — Catatan masukan tersimpan (atau ditandai jujur bila belum sempat dijawab).

- [ ] **T24 · 11 Jan** · Sesudah T22  
  Jalankan regresi penuh seluruh skenario `A01–A14` dan rekam semua tx hash, alamat kontrak, dan tangkapan layar ke `docs/evidence.md`.  
  *Lulus bila* — Setiap baris `A01–A14` punya bukti nyata atau catatan batas yang jujur.

- [ ] **T25 · 12 Jan** · Sesudah T23, T24  
  Perbaiki temuan kritis dari validasi dan regresi; ulangi pengujian bagian yang berubah.  
  *Lulus bila* — Nol kebocoran input di event/log, penolakan bukti palsu lulus, dan web bebas crash.

- [ ] **T26 · 12 Jan** · Sesudah T25  
  Tulis `README.md` utama lengkap (diagram arsitektur, cara jalan lokal & testnet, perbandingan dengan `AgentShield`/`empruy`, batas privasi, lisensi) dan pastikan instalasi bersih dari nol lulus.  
  *Lulus bila* — Repo publik bersih dari file sensitif `.env`/kunci uji.

- [ ] **T27 · 13 Jan** · Sesudah T26  
  Rekam dan sunting video pitch 3 menit mengikuti papan cerita di [rencana](./plan.md).  
  *Lulus bila* — Durasi ≤ 3 menit, audio jelas, menampilkan ciphertext BscScan, rem MERAH aktif, penolakan jual di vault, serta batasan jujur.

- [ ] **T28 · 13 Jan** · Sesudah T27  
  Siapkan draf utas pengenalan di X (`docs/submission.md`) dan periksa syarat khusus Zama.  
  *Lulus bila* — Draf siap ditinjau dan disetujui Theo sebelum dipublikasikan.

- [ ] **T29 · 14 Jan** · Sesudah T28  
  Publikasikan utas X (setelah persetujuan Theo), lalu uji seluruh 4 tautan wajib (GitHub, Live Web, X Post, Video) dari browser penyamaran tanpa login.  
  *Lulus bila* — Keempat tautan terbuka sempurna untuk peninjau eksternal.

- [ ] **T30 · 14 Jan** · Sesudah T29 (Target selesai pukul 20.00 WIB)  
  Kirim pengajuan final di [HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) pada track **Zama** (setelah konfirmasi Theo) dan simpan tanda terima pengajuan.  
  *Lulus bila* — Tanda terima pengajuan tersimpan sebelum **16 Januari 2027 pukul 06.59 WIB** (sisakan 15 Januari sebagai buffer perbaikan tautan).
