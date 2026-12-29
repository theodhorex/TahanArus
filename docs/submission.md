# Draf Pengajuan & Utas X TahanArus (`T28`)

> **Status draf:** Siap ditinjau Theo sebelum dipublikasikan (`T29–T30`). Bagian yang bertanda `<MENUNGGU_...>` baru diisi setelah deployment BSC Testnet, hosting web publik, dan perekaman video 3 menit selesai.

---

## 1. Daftar Tautan Wajib HackQuest (Track Zama)

- **Nama Proyek:** TahanArus
- **Track:** Zama (Confidential FHE DeFi / Agent Coordination)
- **Repositori GitHub:** `https://github.com/theodhorex/TahanArus`
- **Live Web App (HTTPS publik):** `<MENUNGGU_T22_DEPLOY_WEB>`
- **Video Pitch (maks. 3 menit):** `<MENUNGGU_T27_VIDEO>`
- **Utas X:** `<MENUNGGU_T29_POST_X>`
- **Alamat Kontrak BSC Testnet (Chain ID 97):**
  - `ProbeSignal`: `<MENUNGGU_T03>`
  - `TahanArusMesh`: `<MENUNGGU_T09>`
  - `MockLiquidityPool`: `<MENUNGGU_T14>`
  - `TahanArusVault`: `<MENUNGGU_T14>`

---

## 2. Draf Deskripsi Singkat untuk HackQuest

**Tagline:** FHE-encrypted collective circuit breaker for DeFi agents on BNB Smart Chain.

**Problem:** During market drawdowns (such as the October 2025 $19B liquidation cascade), autonomous DeFi bots sell into the same liquidity pools simultaneously. Coordinating beforehand on a public chain leaks trade size, direction, and target assets to MEV front-runners.

**Solution:** TahanArus combines Zama FHEVM (`@fhevm/solidity`) with session-mandate vaults inspired by `AgentShield` and `empruy`:
1. Registered agents submit encrypted trade intents (`encSizeUsd`, `encIsSell`, `encBucket`) to `TahanArusMesh`.
2. Four fixed-point integer risk metrics (`totalVolume`, `assetConcentration`, `sellPressure`, `velocity`) are computed homomorphically with zero division by encrypted variables.
3. Only a 2-bit circuit breaker signal (`0 = GREEN`, `1 = YELLOW`, `2 = RED`) is marked `FHE.makePubliclyDecryptable` and finalized on-chain via `FHE.checkSignatures`.
4. `TahanArusVault` enforces agent mandates (`perTxCap`, `dailyCap`, `expiry`, `allowedPool`): `YELLOW` cuts sell capacity by 50%, `RED` blocks sells while keeping rescue buys (`isSell = false`) and owner `withdrawAll()`/`revokeAgent()` unblocked, and `SIGNAL_TTL = 180s` prevents permanent lockouts.

**Honest Privacy Scope:** Sender addresses, epoch participant count `n`, post-breaker ERC-20 pool swaps, and the 2-bit signal are public; individual trade sizes, directions, asset buckets, and raw risk scores remain encrypted.

---

## 3. Draf Utas Pengenalan X (Siap Review Theo)

### Post 1 (Hook)
In Oct 2025, autonomous DeFi bots amplified a $19B flash crash because none of them could share trade intent on-chain without getting front-run by MEV.

Meet **TahanArus** — an FHE-encrypted collective circuit breaker built with @zama_fhe for @BNBCHAIN Privacy Hackathon.

### Post 2 (How it works)
Bots submit encrypted intents (`sizeUsd`, `isSell`, `bucket`) to `TahanArusMesh`.

Homomorphic fixed-point math computes 4 risk metrics on-chain without ever decrypting any bot's plan.

Only a **2-bit brake signal** (`GREEN / YELLOW / RED`) is selectively opened via `FHE.makePubliclyDecryptable` + `FHE.checkSignatures`.

### Post 3 (On-chain vault enforcement)
When the collective brake hits `YELLOW`, `TahanArusVault` halves sell limits.

When it hits `RED`:
- Panic sells revert (`CircuitBreakerRed`)
- Rescue buys (`isSell = false`) stay allowed
- Owner `withdrawAll()` & `revokeAgent()` never lock
- `180s` TTL guarantees recovery

### Post 4 (Honest scope & links)
We separate **pre-execution intent privacy** (encrypted on FHEVM) from public post-execution swaps, and openly document small-set inference limits.

Built on ideas from @yeheskieltame's `AgentShield` & `empruy`.

- GitHub: `https://github.com/theodhorex/TahanArus`
- Live Demo: `<MENUNGGU_T22_DEPLOY_WEB>`
- 3-min Demo Video: `<MENUNGGU_T27_VIDEO>`

---

## 4. Gerbang Sebelum Pengiriman Final

- [ ] 5 dompet uji tBNB siap (`T01`) dan transaksi probe/mesh/vault chain 97 tercatat di `docs/evidence.md`.
- [ ] Uji validasi mentor `yeheskieltame` dicatat di `docs/validation.md` (`T23`).
- [ ] Web HTTPS publik diuji pada `360px` & `1280px` dalam mode penyamaran (`T22`).
- [ ] Video pitch <= 3 menit selesai (`T27`) dan seluruh 4 tautan diuji tanpa login (`T29`).
- [ ] Persetujuan eksplisit Theo untuk publikasi utas X dan submit HackQuest sebelum **14 Januari 2027 pukul 20.00 WIB**.
