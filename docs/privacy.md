# TahanArus · Batas Web3 & Privasi (`T16`)

Dokumen ini mengunci batas privasi dan antarmuka kontrak TahanArus sebelum integrasi frontend dan deployment testnet penuh.

## 1. Apa yang Publik vs Privat

| Data | Di jaringan publik (BSC Testnet / BscScan) | Penjelasan |
|---|---|---|
| Alamat pengirim niat (`msg.sender`), `currentEpochId`, `intentCount` (`n`) | **Publik** | Diperlukan untuk mencegah spam/duplikat per agen per epoch dan menghitung pembagi plaintext `n`. |
| Sinyal rem akhir 2-bit (`epochSignal`, `activeSignal`: `0=HIJAU`, `1=KUNING`, `2=MERAH`) & `signalExpiresAt` | **Publik (terverifikasi KMS)** | Hanya handle `eSignal` 2-bit yang ditandai `FHE.makePubliclyDecryptable` dan diverifikasi lewat `FHE.checkSignatures`. |
| `encSizeUsd`, `encIsSell`, `encBucket` per agen | **Terenkripsi (tidak pernah dibuka)** | Disimpan/diakumulasi dalam `Totals` privat; tidak ada `FHE.makePubliclyDecryptable` dan tidak ada akun luar yang diberi izin ACL. |
| `totals.volume`, `totals.sells`, `totals.counts[0..3]`, dan `scoreBps` mentah | **Terenkripsi (tidak pernah dibuka)** | Hanya hasil perbandingan ambang `4.500` bps (`YELLOW`) dan `7.000` bps (`RED`) menjadi `eSignal` 2-bit yang dibuka. |
| Mandat brankas (`perTxCap`, `dailyCap`, `expiry`, `allowedPool`, `revoked`) & eksekusi swap di `MockLiquidityPool` | **Publik** | Pengaturan batas sesi di `TahanArusVault` dan penyelesaian swap ERC-20 terlihat setelah eksekusi terjadi. |

## 2. Invarian Kontrak yang Diverifikasi

1. **Nol kebocoran input di event/error/state:**
   - Event `TahanArusMesh`: `AgentRegistered(agent)`, `IntentSubmitted(epochId, agent, count)`, `EpochClosedForProof(epochId, handle)`, `SignalFinalized(epochId, signal, expiresAt)`. Tidak ada ukuran USD, arah jual/beli, bucket aset, atau skor mentah.
   - Error `TahanArusMesh` & `TahanArusVault`: tidak pernah menyertakan angka input niat terenkripsi atau skor bps.
2. **Nol pembagian oleh variabel terenkripsi:** seluruh skor 4 metrik menggunakan `VOL_CAP = 1_000_000`, `VEL_CAP = 300`, dan `n` (jumlah pengirim publik) sebagai pembagi plaintext.
3. **Batas penyalahgunaan & anti-lock:**
   - Kurang dari `minDistinctAgents` (`2`) → selesai langsung sebagai `GREEN (0)` tanpa membuka ciphertext.
   - `SIGNAL_TTL = 180` detik → brankas otomatis kembali ke `effectiveSignal() == 0 (GREEN)` jika kedaluwarsa.
   - `withdrawAll()` dan `revokeAgent()` tetap berjalan saat sinyal `RED`.

## 3. Batasan Jujur (Wajib Ditampilkan di Web, README & Video)

- **Ukuran himpunan kecil:** bila hanya 2 agen berpartisipasi dalam satu epoch dan sinyal berubah `RED`, masing-masing agen dapat menebak bahwa rekannya juga mengirim niat jual besar di aset yang sama. Produksi membutuhkan peserta lebih banyak dan pengiriman berkala (*heartbeat padding*).
- **Perilaku pasca-rem di pool ERC-20 publik:** TahanArus melindungi **niat pra-eksekusi** dari *front-running* MEV. Setelah rem menyatakan `HIJAU`/`KUNING`, eksekusi aktual di `MockLiquidityPool` (ERC-20) tetap terlihat di rantai; kerahasiaan saldo pasca-eksekusi membutuhkan integrasi token rahasia (lihat keputusan `T05`).
- **Kepatuhan ukuran niat:** agen terdaftar yang berniat jahat dapat mengirim ukuran palsu hingga `MAX_SIZE_USD` (`10_000_000`); mitigasi produksi memerlukan jaminan (*stake/slashing*) atau pengikatan bukti saldo brankas.
- **Lingkup bukti saat ini:** ABI di `web/src/contracts/` dibekukan dari kompilasi Solidity lokal. Pengujian `A11` pada simulator membuktikan penolakan ACL lokal; bukti penolakan dekripsi oleh akun luar di BSC Testnet dan peramban publik tetap wajib dijalankan setelah deployment testnet (`T09–T10`, `T21`).
