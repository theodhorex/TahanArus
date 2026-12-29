# TahanArus

**Rem kepanikan kolektif terenkripsi FHE untuk agen DeFi di BNB Smart Chain.**

TahanArus mencegah *liquidation cascade* dan *flash crash* akibat ratusan bot DeFi menjual serentak tanpa harus membuka rencana transaksi individual ke pemburu MEV (*front-running*). Proyek ini dibangun untuk **BNB Privacy Hackathon (track Zama)** dan terinspirasi dari [AgentShield](https://github.com/yeheskieltame/AgentShield) serta [empruy](https://github.com/yeheskieltame/empruy) karya [yeheskieltame](https://github.com/yeheskieltame).

> **Status saat ini (29 Desember 2026):** Seluruh mesin risiko acuan, kontrak Solidity FHEVM, tes integrasi, skrip simulasi 4 bot, dan antarmuka web lokal (`web/`) sudah selesai dan lulus verifikasi lokal. Deployment ke **BSC Testnet (chain ID 97)**, uji `cUSDCMock` (`T05`), penolakan `A11` di BscScan/relayer nyata, dan publikasi URL HTTPS publik masih menunggu 5 dompet uji tBNB (`T01`) serta persetujuan transaksi jaringan.

---

## Ringkasan Masalah & Solusi

| Inspirasi | Yang sudah dibuktikan | Celah yang dipecahkan TahanArus |
|---|---|---|
| **AgentShield** | Skor risiko 4 metrik (`volume`, `konsentrasi aset`, `tekanan jual`, `kecepatan`) dengan lampu `GREEN / YELLOW / RED` | Versi asli menyiarkan niat terbuka; TahanArus mengenkripsi `sizeUsd`, `isSell`, dan `bucket` dengan Zama FHEVM agar tidak terbaca pemburu MEV |
| **empruy** | Brankas/sesi agen dengan mandat `perTxCap`, `dailyCap`, `expiry`, daftar pool izin, dan pencabutan cepat | Versi asli melindungi satu dompet dari agennya sendiri; TahanArus menyambungkan rem kolektif `YELLOW` (potong 50%) dan `RED` (blokir jual) langsung ke eksekusi brankas |

### Arsitektur Kontrak & Alur Data

```text
[4 Agen / Bot DeFi] --(encSizeUsd, encIsSell, encBucket)--> [TahanArusMesh.sol]
                                                               |  1. Agregasi integer tetap (tanpa pembagian cipher)
                                                               |  2. FHE.makePubliclyDecryptable(eSignal) [2-bit saja]
                                                               |  3. verifySignal() via FHE.checkSignatures (KMS)
                                                               v
[Pemilik Brankas] --(perTxCap, dailyCap, expiry, pool)--> [TahanArusVault.sol] ---> [MockLiquidityPool.sol]
                                                               ^
                                          effectiveSignal(): 0=HIJAU (100%), 1=KUNING (50%), 2=MERAH (henti jual)
```

1. **`TahanArusMesh.sol`** — Mengelola registri agen, epoch berdurasi `60 detik` (`minDistinctAgents = 2`, anti-duplikat per agen per epoch), perhitungan homomorfik 4 metrik (`VOL_CAP = 1_000_000`, `VEL_CAP = 300`, `YELLOW_BPS = 4_500`, `RED_BPS = 7_000`), pembukaan selektif hanya sinyal 2-bit `eSignal`, verifikasi tanda tangan KMS (`FHE.checkSignatures`), dan masa berlaku sinyal `SIGNAL_TTL = 180 detik`.
2. **`TahanArusVault.sol`** — Mengelola dana uji pemilik dan mandat agen (`perTxCap`, `dailyCap`, `expiry`, `allowedPool`, `revokeAgent`, `withdrawAll`). Saat `MERAH`, transaksi jual ditolak (`CircuitBreakerRed`), sementara pembelian penyeimbang (`isSell = false`) dan `withdrawAll()` pemilik tetap berjalan. Jika `SIGNAL_TTL` habis, `effectiveSignal()` kembali ke `HIJAU (0)`.
3. **`MockLiquidityPool.sol` & `MockUSDC.sol`** — Kolam likuiditas konstan-produk (`x * y = k`) 4 pasar (`0: mBNB`, `1: mBTCB`, `2: mETH`, `3: mCAKE`, 6 desimal) untuk mengukur dampak harga (*price impact*) saat 4 bot bertindak di kondisi `HIJAU`, `KUNING`, dan `MERAH`.
4. **`ProbeSignal.sol`** — Kontrak uji minimal untuk membuktikan `FHE.makePubliclyDecryptable` dan `FHE.checkSignatures` pada `ZamaBscConfig` sebelum atau saat verifikasi chain 97.

---

## Struktur Direktori

```text
TahanArus/
├── contracts/               # Proyek Hardhat v3 + @fhevm/solidity (^0.14.9)
│   ├── contracts/           # FHECounter, ProbeSignal, SignalProof, TahanArusMesh, MockUSDC, MockLiquidityPool, TahanArusVault
│   ├── scripts/             # probe-decrypt, probe-proof, probe-cusdc, test-mesh-testnet, run-bots, check-wallets, prepare-deploy, tooling.test.ts
│   └── test/                # Unit test & integrasi A01–A12
├── web/                     # Aplikasi web React + TypeScript + Vite + wagmi + viem
│   └── src/                 # ArenaCascade, EpochWorkflow, MandatePanel, PrivacyInspector, PublicProofView, NetworkBar
├── tests/reference/         # Model acuan Node (uji-tahan-arus.mjs, 7.320 skenario)
├── specs/                   # PRD dan 14 skenario penerimaan A01–A14
├── tasks/                   # Rencana kerja (plan.md) & daftar tugas harian (todo.md)
└── docs/                    # privacy.md, evidence.md, readiness.md, submission.md
```

---

## Batas Privasi & Kejujuran Sistem

Detail lengkap tersedia di [docs/privacy.md](docs/privacy.md):

- **Yang publik:** alamat pengirim niat (`msg.sender`), `currentEpochId`, jumlah pengirim `n`, mandat brankas, swap aktual yang lolos ke pool publik, serta sinyal akhir 2-bit (`0/1/2`).
- **Yang tetap terenkripsi:** `encSizeUsd`, `encIsSell`, `encBucket` per agen, serta agregat `totalVol`, `sellCount`, `bucketCount`, dan `scoreBps` mentah (tidak diberi `makePubliclyDecryptable` dan tidak dibuka ke akun luar).
- **Batas jujur:**
  1. Jika hanya 2 agen mengirim pada satu epoch dan lampu `MERAH` menyala, masing-masing pihak dapat mengira arah transaksi pihak lain (produksi membutuhkan lebih banyak peserta dan *heartbeat padding*).
  2. TahanArus melindungi **niat pra-eksekusi** dari *front-running* MEV; setelah sinyal `HIJAU`/`KUNING`, eksekusi di pool ERC-20 publik tetap terlihat di rantai sampai dipasangkan dengan token rahasia (`T05`).
  3. Agen terdaftar yang berniat jahat dapat mengirim ukuran palsu hingga `MAX_SIZE_USD` (`10_000_000`) sebelum ada mekanisme *stake/slashing* atau bukti saldo.

---

## Cara Menjalankan & Memverifikasi Lokal

> **Catatan:** Jangan menyimpan private key di repo. Gunakan `.env.example` hanya sebagai acuan variabel publik.

### 1. Model Matematika Acuan (Node)

```sh
node tests/reference/uji-tahan-arus.mjs
```

### 2. Kontrak Solidity, Tes Integrasi & Simulasi 4 Bot

```sh
cd contracts
npm ci --ignore-scripts
npm run build
npm run typecheck
npm test
node --import tsx --test scripts/tooling.test.ts
node --import tsx scripts/run-bots.ts
PROBE_MODE=local npx hardhat run scripts/probe-decrypt.ts
```

### 3. Aplikasi Web Lokal

```sh
cd web
npm ci
npm test
npm run typecheck
npm run build
npm run dev
```

Bukti lengkap hasil uji lokal beserta batasan testnet tercatat di [docs/evidence.md](docs/evidence.md).

---

## Alamat Kontrak BSC Testnet (Chain ID 97)

Belum ada deployment on-chain pada tahap lokal ini; lihat [docs/readiness.md](docs/readiness.md) untuk daftar tunggu dompet uji `T01` dan alamat acuan `cUSDCMock` (`0xbD875FBC6048461f703691793049Da082CeF9e78`).

---

## Lisensi

Mengikuti lisensi basis template Zama FHEVM di [contracts/LICENSE](contracts/LICENSE) (`BSD-3-Clause-Clear`).
