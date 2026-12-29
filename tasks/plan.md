# TahanArus | Rencana kerja hackathon

**29 Desember 2026 – 14 Januari 2027 · WIB · Theo, solo · 60 jam terjadwal (30 sesi × 2 jam)**

[PRD dan kriteria penerimaan](../specs/TahanArus.spec.md) · [Daftar tugas harian](./todo.md) · [Simulasi lokal](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/hasil/BNB-Mentor-Lab.html) · [Uji acuan Node](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/work/bnb29/uji-tahan-arus.mjs)

## Hasil yang ingin ditunjukkan

Juri melihat 4 bot DeFi (Health Guard, Grid Runner, Range Keeper, Whale Bot) mengirim niat transaksi ke `TahanArusMesh` di BSC testnet. Di penjelajah BscScan Testnet, seluruh ukuran transaksi, arah jual/beli, dan aset target tampak teracak sebagai ciphertext. Pada skenario *Flash Crash*, setelah penggerak menutup epoch dan mengajukan bukti tanda tangan Zama KMS (`FHE.checkSignatures`), kontrak menyalakan lampu **MERAH (2)** tanpa membuka input satu bot pun. Saat Whale Bot mencoba tetap menjual lewat `TahanArusVault`, transaksi langsung ditolak on-chain, sementara aksi beli/penyelamatan (`isSell = false`) dan penarikan pemilik tetap lancar.

**Tenggat resmi** adalah 15 Januari 2027 pukul 23.59 UTC (**Sabtu, 16 Januari 2027 pukul 06.59 WIB**). Target internal pengiriman adalah **Kamis, 14 Januari 2027 pukul 20.00 WIB**, menyisakan cadangan 34 jam 59 menit untuk perbaikan tautan.

### Keadaan awal

- Sudah tersedia [PRD TahanArus](../specs/TahanArus.spec.md), [uji logika acuan Node](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/work/bnb29/uji-tahan-arus.mjs) (7.320 kombinasi lulus), dan [simulasi interaktif](/home/theo/OpenBot/Agents/agent-42051a31-3ba2-42e5-aaf2-5260b368f225/hasil/BNB-Mentor-Lab.html).
- Prasyarat teknis terverifikasi aktif pada 29 Desember 2026: `forge 1.8.6`, `node v26.15.0`, `pnpm 12.11.2`, RPC BSC testnet (`eth_chainId` = `0x61`), host relayer Zama (`https://relayer.testnet.zama.org/`), template resmi `zama-ai/fhevm-hardhat-template` (`@fhevm/solidity ^0.14.9`), serta kontrak `cUSDCMock` (`0xbD875FBC6048461f703691793049Da082CeF9e78`) terpasang di BSC testnet.
- Belum ada repositori proyek, deployment kontrak, maupun pendaftaran HackQuest yang dilakukan.

## Kalender pelaksanaan (60 jam solo)

Anggaran 15 hari efektif × 4 jam/hari (30 sesi × 2 jam). **1 Januari** dan **15 Januari** disisihkan sebagai cadangan penuh. Jam kelima di hari kerja tersedia untuk hambatan teknis tanpa menambah fitur baru.

| Waktu (WIB) | Jam | Tugas | Hasil yang harus bisa diperiksa |
|---|---:|---|---|
| 30–31 Des | 8 | T01–T04 | Repo Hardhat Zama siap (`ZamaBscConfig`), probe FHE 2-bit (`makePubliclyDecryptable` + `checkSignatures`) lulus di BSC testnet |
| 1 Jan | 0 | Cadangan | Pulihkan hambatan relayer / testnet jika T01–T04 tersendat |
| 2–4 Jan | 12 | T05–T10 | Uji `cUSDCMock` (keputusan token T05), kontrak `TahanArusMesh.sol` lengkap + unit test lokal + deploy BSC testnet |
| 5–7 Jan | 12 | T11–T16 | Kontrak `TahanArusVault.sol` + `MockLiquidityPool.sol`, penegakan mandat & rem `GREEN/YELLOW/RED`, skrip simulasi 4 bot nyata di chain 97 |
| 8–10 Jan | 12 | T17–T22 | Web React/Vite (`bscTestnet`), Arena Cascade, Panel Mandat, BscScan Privacy Inspector, dan mode Simulasi Lokal |
| 11–13 Jan | 12 | T23–T28 | Validasi 15 menit ke `yeheskieltame`, regresi `A01–A14`, audit privasi ACL SDK, dokumentasi README, video 3 menit & utas X |
| 14 Jan | 4 | T29–T30 | Uji tautan dari browser bersih tanpa login, kirim formulir HackQuest sebelum pukul 20.00 WIB, simpan tanda terima |
| 15 Jan – 16 Jan 06.59 | Cadangan | Perbaikan | Tangani hanya kendala tautan atau pengiriman; hindari perubahan kontrak tanpa regresi ulang |

**Urutan kritis.** Akses BSC testnet + tBNB → bukti 2-bit `publicDecrypt` + `FHE.checkSignatures` → `TahanArusMesh.sol` → `TahanArusVault.sol` → demo 4 bot skrip → web publik → materi pitch & submit.

## Rancangan teknis yang diusulkan

| Bagian | Pilihan & Versi Acuan | Cara membuktikan |
|---|---|---|
| Kontrak & FHE | Solidity `0.8.27`, Hardhat v3, `@fhevm/solidity ^0.14.9`, `ZamaBscConfig` (`ZamaConfig.sol`), `encrypted-types ^0.0.4` | Lulus tes FHEVM lokal (`fhevm-hardhat-plugin-v3`) dan terdeploy di BSC testnet (chain 97) dengan sumber terverifikasi |
| Aset Uji | Keputusan di T05: `cUSDCMock` (`0xbD875FBC6048461f703691793049Da082CeF9e78`, ERC-7984) atau fallback `MockUSDC` ERC-20 untuk brankas | Bukti transfer saldo nyata antar-dompet uji di chain 97 |
| SDK Dekripsi & Web | React, TypeScript, Vite, `wagmi`, `viem`, `@zama-fhe/relayer-sdk` dengan preset `bscTestnet` | Koneksi dompet uji di URL HTTPS, panggilan `publicDecrypt`, dan penolakan baca ciphertext pada akun luar |
| Bukti Publik | `deployments/97.json`, ABI, skrip replay 4-bot, dan tautan transaksi [BscScan Testnet](https://testnet.bscscan.com/) | Pihak kedua dapat membuka web tanpa login dan memverifikasi tx hash serta penolakan SDK |

### Arsitektur 3 kontrak utama

```text
[4 Agen / Bot DeFi] --(encSizeUsd, encIsSell, encBucket)--> [TahanArusMesh.sol]
                                                               |  1. Homomorphic sum & threshold
                                                               |  2. makePubliclyDecryptable(eSignal)
                                                               |  3. verifySignal() via FHE.checkSignatures
                                                               v
[Pemilik Dana] --(mandat: perTxCap, dailyCap, pool)--> [TahanArusVault.sol] ---> [MockLiquidityPool.sol]
                                                               ^
                                          cek sinyal aktif (0=100%, 1=50%, 2=BLOCK SELL)
```

1. **`TahanArusMesh.sol`** — Mengelola registri agen uji, jendela epoch (`60 detik` atau tutup manual oleh penggerak demo setelah `n >= 2`), agregasi integer 4 metrik tanpa pembagian variabel terenkripsi, `makePubliclyDecryptable(eSignal)`, dan `verifySignal` dengan `FHE.checkSignatures`.
2. **`TahanArusVault.sol`** — Menyimpan dana pemilik, aturan mandat ala `empruy` (`perTxCap`, `dailyCap`, `expiry`, `allowedPool`, `revoked`), dan menjalankan `executeTrade(pool, amount, isSell)` dengan pemotongan 50% saat `YELLOW`, penolakan saat `RED` (kecuali `isSell == false` atau `SIGNAL_TTL` habis), serta `withdrawAll()` yang selalu terbuka bagi pemilik.
3. **`MockLiquidityPool.sol`** — Kolam likuiditas uji konstan-produk (`x * y = k`) sederhana di chain 97 untuk memvisualisasikan perbandingan nyata *slippage* ketika 4 bot menjual tanpa rem versus ketika `TahanArusVault` memblokir di lampu `RED`.

## Titik evaluasi & cutline jika waktu mepet

| Titik evaluasi | Kondisi peringatan | Tindakan penyelamatan |
|---|---|---|
| **31 Des** | Relayer `publicDecrypt` atau `ZamaBscConfig` gagal di chain 97 | Gunakan hari cadangan 1 Jan; uji minimal `ProbeSignal.sol` 1 nilai terlebih dahulu dengan preset resmi Zama |
| **3 Jan** | Operator `cUSDCMock` (ERC-7984) terlalu kompleks untuk alur brankas | Kunci **TahanArusVault** memakai `MockUSDC` ERC-20 untuk setoran/penarikan agar fokus FHE tetap 100% di `TahanArusMesh` (tidak mengorbankan nilai inti) |
| **7 Jan** | Multi-bot wallet automation di browser rumit | Jalankan 3 bot latar lewat skrip Node (`scripts/run-bots.ts`) di BSC testnet dan biarkan juri mengendalikan Bot ke-4 dari browser |
| **10 Jan** | UI terlalu padat atau lambat di 360px | Pangkas grafik animasi tambahan; pertahankan 2 layar inti (Arena 4-Bot + BscScan Inspector & Mandat Brankas) |
| **12 Jan** | Mentor belum sempat review | Cantumkan validasi sebagai batas jujur; tampilkan bukti wawancara/uji skenario sintetis tanpa klaim berlebih |

## Alur video pitch tiga menit

| Durasi | Konten layar & narasi |
|---|---|
| **0:00–0:25** | Masalah *flash crash* Oktober 2025 ($19B terhapus): bot saling menabrak karena tak berani berbagi niat di jaringan terbuka (MEV *front-running*). |
| **0:25–0:55** | Solusi **TahanArus** (evolusi `AgentShield` + `empruy` di atas Zama FHE): niat terenkripsi masuk ke kontrak, hanya rem 2-bit yang dibuka. |
| **0:55–1:45** | Demo langsung BSC testnet: 4 bot mengirim niat terenkripsi; tunjukkan di BscScan dan SDK bahwa akun luar ditolak membaca ukuran/arah transaksi. |
| **1:45–2:30** | Simulasi *Flash Crash*: penggerak menutup epoch, relayer mengembalikan bukti KMS, lampu **MERAH** menyala; Bot ke-4 mencoba menjual lewat `TahanArusVault` dan **ditolak on-chain**, sementara penarikan pemilik tetap berhasil. |
| **2:30–3:00** | Batasan jujur (ukuran himpunan kecil & jumlah pengirim terlihat), arsitektur kode, tautan web live & repo. |

## Daftar periksa pengiriman HackQuest

- [ ] Pendaftaran akun & pilihan track **Zama** terkonfirmasi di [HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon).
- [ ] Empat tautan wajib dapat dibuka dari sesi browser penyamaran (tanpa login): GitHub repo, Live Web App, Utas pengenalan X (sekaligus memenuhi syarat Zama), dan Video Pitch 3 menit.
- [ ] Repo bersih dari secret/private key; `README.md` mencantumkan arsitektur, alamat kontrak BSC testnet, cara menjalankan tes, inspirasi `AgentShield` & `empruy`, serta batasan privasi.
- [ ] Bukti pengiriman HackQuest disimpan sebelum **14 Januari 2027 pukul 20.00 WIB**.
