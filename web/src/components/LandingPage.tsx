import { useState } from 'react';
import { ArrowDown, ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import type { SignalCode } from '../lib/types.ts';
import { IsometricCipherCube } from './IsometricCipherCube.tsx';
import { SignalBadge } from './SignalBadge.tsx';

export type WorkbenchTabKey = 'arena' | 'mandate' | 'privacy' | 'proof';

interface LandingPageProps {
  hasLiveContracts: boolean;
  onEnterWorkbench: (tab: WorkbenchTabKey) => void;
}

const PIPELINE_STEPS = [
  {
    num: '01',
    title: 'Bot mengirim niat',
    summary: 'Ukuran USD, arah jual/beli, dan bucket aset dienkripsi lokal sebelum masuk kontrak.',
    detail: 'submitIntent(encSizeUsd, encIsSell, encBucket, inputProof) — maks. 1 kali per agen per epoch 60 detik.',
  },
  {
    num: '02',
    title: 'Epoch ditutup',
    summary: 'Minimal dua agen unik agar satu bot nakal tak bisa memicu rem sendirian.',
    detail: 'closeEpoch() mengunci epoch; jika peserta di bawah kuorum (<2), sinyal langsung HIJAU tanpa dekripsi.',
  },
  {
    num: '03',
    title: 'Skor FHE dihitung',
    summary: 'Empat metrik dihitung homomorfik tanpa pembagian oleh variabel terenkripsi.',
    detail: 'VOL_CAP = 1.000.000, VEL_CAP = 300, ambang KUNING = 4.500 bps, ambang MERAH = 7.000 bps.',
  },
  {
    num: '04',
    title: 'KMS sahkan 2-bit',
    summary: 'Hanya eSignal 2-bit yang ditandai untuk dekripsi publik dan diverifikasi tanda tangannya.',
    detail: 'FHE.makePubliclyDecryptable(eSignal) + verifySignal(epochId, clearSignal, proof) via FHE.checkSignatures.',
  },
  {
    num: '05',
    title: 'Vault tegakkan rem',
    summary: 'Kuning memangkas batas 50%, Merah menahan jual, beli penyelamatan tetap jalan.',
    detail: 'TTL 180 detik memulihkan sinyal ke HIJAU otomatis; withdrawAll() dan revokeAgent() tak pernah terkunci.',
  },
] as const;

const BOT_SIM_ROWS: Record<
  SignalCode,
  {
    scoreBps: string;
    spotImpact: string;
    bots: Array<{
      name: string;
      intent: string;
      ciphertext: string;
      outcome: string;
      statusTone: 'ok' | 'warn' | 'blocked';
    }>;
  }
> = {
  0: {
    scoreBps: '1.816 bps',
    spotImpact: '-3,88%',
    bots: [
      {
        name: 'Health Guard',
        intent: 'Beli penahan $18k (mBNB)',
        ciphertext: '0x94a2…7e11',
        outcome: 'Lolos 100% mandat',
        statusTone: 'ok',
      },
      {
        name: 'Grid Runner',
        intent: 'Jual rutin $24k (mETH)',
        ciphertext: '0x3c18…b409',
        outcome: 'Lolos 100% mandat',
        statusTone: 'ok',
      },
      {
        name: 'Range Keeper',
        intent: 'Beli seimbang $15k (mBTCB)',
        ciphertext: '0x71d0…92aa',
        outcome: 'Lolos 100% mandat',
        statusTone: 'ok',
      },
      {
        name: 'Whale Bot',
        intent: 'Jual $40k (mBNB)',
        ciphertext: '0x5f8c…11e0',
        outcome: 'Lolos 100% mandat',
        statusTone: 'ok',
      },
    ],
  },
  1: {
    scoreBps: '5.002 bps',
    spotImpact: '-1,58%',
    bots: [
      {
        name: 'Health Guard',
        intent: 'Beli penahan $30k (mBNB)',
        ciphertext: '0x94a2…7e11',
        outcome: 'Beli penyelamatan lolos',
        statusTone: 'ok',
      },
      {
        name: 'Grid Runner',
        intent: 'Jual $120k (mBNB)',
        ciphertext: '0x3c18…b409',
        outcome: 'Dipangkas ke batas 50%',
        statusTone: 'warn',
      },
      {
        name: 'Range Keeper',
        intent: 'Jual $140k (mBNB)',
        ciphertext: '0x71d0…92aa',
        outcome: 'Dipangkas ke batas 50%',
        statusTone: 'warn',
      },
      {
        name: 'Whale Bot',
        intent: 'Jual penuh melebihi 50%',
        ciphertext: '0x5f8c…11e0',
        outcome: 'Ditolak (ExceedsYellowThrottle)',
        statusTone: 'blocked',
      },
    ],
  },
  2: {
    scoreBps: '8.026 bps',
    spotImpact: '0,00% jual',
    bots: [
      {
        name: 'Health Guard',
        intent: 'Beli penyelamatan $45k (mBNB)',
        ciphertext: '0x94a2…7e11',
        outcome: 'Tetap lolos (isSell = false)',
        statusTone: 'ok',
      },
      {
        name: 'Grid Runner',
        intent: 'Jual panik $280k (mBNB)',
        ciphertext: '0x3c18…b409',
        outcome: 'Ditolak (CircuitBreakerRed)',
        statusTone: 'blocked',
      },
      {
        name: 'Range Keeper',
        intent: 'Jual panik $260k (mBNB)',
        ciphertext: '0x71d0…92aa',
        outcome: 'Ditolak (CircuitBreakerRed)',
        statusTone: 'blocked',
      },
      {
        name: 'Whale Bot',
        intent: 'Jual panik $420k (mBNB)',
        ciphertext: '0x5f8c…11e0',
        outcome: 'Ditolak (CircuitBreakerRed)',
        statusTone: 'blocked',
      },
    ],
  },
};

export function LandingPage({ hasLiveContracts, onEnterWorkbench }: LandingPageProps) {
  const [heroSignal, setHeroSignal] = useState<SignalCode>(2);
  const [activeStep, setActiveStep] = useState(2);
  const simView = BOT_SIM_ROWS[heroSignal];

  function cycleHeroSignal() {
    setHeroSignal((prev) => ((prev + 1) % 3) as SignalCode);
  }

  return (
    <div className="fab-page">
      {/* Floating Glass Header */}
      <header className="fab-header">
        <a href="#top" className="fab-glass fab-brand-pill">
          <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#006354" />
            <path
              d="M8 16h16M16 8v16M10.5 10.5l11 11"
              stroke="#b6f3c8"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
          <span>TahanArus</span>
        </a>

        <nav className="fab-glass fab-nav-pill" aria-label="Navigasi beranda">
          <a href="#mekanisme" className="fab-nav-link">
            Mekanisme
          </a>
          <a href="#rekam-uji" className="fab-nav-link">
            Rekam Uji
          </a>
          <a href="#empat-bot" className="fab-nav-link">
            4 Bot &amp; Aturan
          </a>
          <a href="#akses" className="fab-nav-link">
            Mode Akses
          </a>
          <a
            href="#bukti"
            className="fab-nav-link"
            onClick={(e) => {
              e.preventDefault();
              onEnterWorkbench('proof');
            }}
          >
            Bukti Publik
          </a>
        </nav>

        <div className="fab-header-actions">
          <button
            type="button"
            className="fab-pill-btn-dark"
            onClick={() => onEnterWorkbench('arena')}
          >
            Buka Simulator
          </button>
        </div>
      </header>

      <main id="main-content">
        {/* Island 1: Framed Hero */}
        <section id="top" className="fab-island fab-island-light fab-hero">
          <div className="fab-telemetry-strip">
            <span className="fab-mono-eyebrow">
              {hasLiveContracts
                ? 'BSC TESTNET CHAIN 97 · KONTRAK TERPASANG'
                : 'SIMULASI LOKAL TERVERIFIKASI · CHAIN 97 MENUNGGU tBNB'}
            </span>
            <div className="fab-chip-row">
              <span className="fab-chip">
                <strong>7.320</strong> skenario acuan lulus
              </span>
              <span className="fab-chip">
                <strong>35</strong> tes kontrak FHEVM
              </span>
              <span className="fab-chip">
                <strong>0%</strong> jual lolos saat MERAH
              </span>
            </div>
          </div>

          <div className="fab-hero-stage">
            <h1 className="fab-hero-title">
              <span className="fab-hero-line1">Niat Privat</span>
              <span className="fab-hero-line2">
                <span className="fab-down-circle" aria-hidden="true">
                  <ArrowDown size={22} />
                </span>
                <span>Terkunci</span>
              </span>
              <span className="fab-hero-line3">Sebelum Crash Terjadi</span>
            </h1>

            <IsometricCipherCube activeSignal={heroSignal} onPulseClick={cycleHeroSignal} />
          </div>

          <div className="fab-hero-bottom">
            <p className="fab-hero-desc">
              Bot DeFi mengirim niat dalam ciphertext ke <span className="mono">TahanArusMesh</span>.
              Hanya rem 2-bit yang dibuka sebelum likuiditas kolam terkuras — klik kubus di atas
              untuk menukar sinyal pratinjau (<span className="mono">HIJAU / KUNING / MERAH</span>).
            </p>

            <div className="fab-hero-buttons">
              <button
                type="button"
                className="fab-btn-brand"
                onClick={() => onEnterWorkbench('arena')}
              >
                Simulasi Flash Crash
              </button>
              <button
                type="button"
                className="fab-btn-pill-light"
                onClick={() => onEnterWorkbench('proof')}
              >
                Lihat Bukti Publik
              </button>
              <button
                type="button"
                className="fab-btn-pill-light"
                onClick={() => onEnterWorkbench('mandate')}
              >
                Brankas &amp; Mandat
              </button>
            </div>
          </div>
        </section>

        {/* Island 2: Dark 5-Step Pipeline */}
        <section id="mekanisme" className="fab-island fab-island-night fab-section-pad">
          <div className="fab-section-kicker">01 · Alur Enkripsi ke Penegakan</div>
          <h2 className="fab-display-h2">Dari niat privat ke rem 2-bit</h2>

          <div className="fab-pipeline-grid" role="group" aria-label="Lima tahap alur TahanArus">
            {PIPELINE_STEPS.map((step, index) => (
              <button
                key={step.num}
                type="button"
                className="fab-pipeline-step"
                aria-pressed={activeStep === index}
                onClick={() => setActiveStep(index)}
              >
                <span className="fab-pipeline-num">{step.num}</span>
                <strong>{step.title}</strong>
                <span>{step.summary}</span>
              </button>
            ))}
          </div>

          <div className="fab-glass-dark fab-pipeline-detail" aria-live="polite">
            <div>
              <div className="fab-section-kicker" style={{ marginBottom: '4px' }}>
                RINCIAN TAHAP {PIPELINE_STEPS[activeStep].num}
              </div>
              <div className="mono" style={{ fontSize: '13px', color: '#f3f7f6' }}>
                {PIPELINE_STEPS[activeStep].detail}
              </div>
            </div>
            <button
              type="button"
              className="fab-btn-brand"
              onClick={() => onEnterWorkbench('privacy')}
            >
              Uji Penolakan ACL <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Island 3: Track Record & Interactive 4-Bot Matrix */}
        <section id="rekam-uji" className="fab-island fab-island-cream fab-section-pad">
          <div className="fab-proof-header">
            <div>
              <div className="fab-section-kicker fab-section-kicker-dark">
                02 · Rekam Uji &amp; Dampak Pool
              </div>
              <h2 className="fab-display-h2">Terbukti di simulasi lokal sebelum ke testnet.</h2>
            </div>

            <div role="group" aria-label="Pilih skenario sinyal" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button type="button" aria-pressed={heroSignal === 0} onClick={() => setHeroSignal(0)}>
                Hijau (-3,88%)
              </button>
              <button type="button" aria-pressed={heroSignal === 1} onClick={() => setHeroSignal(1)}>
                Kuning (-1,58%)
              </button>
              <button type="button" aria-pressed={heroSignal === 2} onClick={() => setHeroSignal(2)}>
                Merah (0% Jual)
              </button>
            </div>
          </div>

          <div className="fab-matrix-card" aria-live="polite">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '14px',
              }}
            >
              <div className="mono" style={{ fontSize: '13px', color: '#2b4744' }}>
                Skor acuan: <strong>{simView.scoreBps}</strong> · Dampak spot sebelum beli penyeimbang:{' '}
                <strong>{simView.spotImpact}</strong>
              </div>
              <SignalBadge signal={heroSignal} />
            </div>

            <table className="fab-matrix-table">
              <thead>
                <tr>
                  <th scope="col">Bot Agen</th>
                  <th scope="col">Niat Privat (Lokal)</th>
                  <th scope="col">Tampak BscScan</th>
                  <th scope="col">Keputusan TahanArusVault</th>
                </tr>
              </thead>
              <tbody>
                {simView.bots.map((bot) => (
                  <tr key={bot.name}>
                    <td>
                      <strong>{bot.name}</strong>
                    </td>
                    <td>{bot.intent}</td>
                    <td className="mono">{bot.ciphertext}</td>
                    <td>
                      <span
                        className={`badge ${
                          bot.statusTone === 'ok'
                            ? 'badge-green'
                            : bot.statusTone === 'warn'
                              ? 'badge-yellow'
                              : 'badge-red'
                        }`}
                      >
                        {bot.outcome}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="fab-capsules">
            <div className="fab-capsule-col">
              <div className="fab-capsule-pill">
                <div className="fab-capsule-fill" style={{ height: '100%' }} />
                <span className="fab-capsule-val">7.320</span>
              </div>
              <span className="mono" style={{ fontSize: '12px' }}>
                Kasus Acuan Node
              </span>
            </div>

            <div className="fab-capsule-col">
              <div className="fab-capsule-pill">
                <div className="fab-capsule-fill" style={{ height: '100%' }} />
                <span className="fab-capsule-val">35/35</span>
              </div>
              <span className="mono" style={{ fontSize: '12px' }}>
                Tes Kontrak Hardhat
              </span>
            </div>

            <div className="fab-capsule-col">
              <div className="fab-capsule-pill">
                <div className="fab-capsule-fill" style={{ height: '100%' }} />
                <span className="fab-capsule-val">10/10</span>
              </div>
              <span className="mono" style={{ fontSize: '12px' }}>
                Tes Skrip Tooling
              </span>
            </div>

            <div className="fab-capsule-col">
              <div className="fab-capsule-pill">
                <div className="fab-capsule-fill" style={{ height: '100%' }} />
                <span className="fab-capsule-val">7/7</span>
              </div>
              <span className="mono" style={{ fontSize: '12px' }}>
                Tes Unit Web
              </span>
            </div>

            <div className="fab-capsule-col">
              <div className="fab-capsule-pill">
                <div className="fab-capsule-fill" style={{ height: '65%' }} />
                <span className="fab-capsule-val">180d</span>
              </div>
              <span className="mono" style={{ fontSize: '12px' }}>
                Pemulihan TTL Sinyal
              </span>
            </div>
          </div>
        </section>

        {/* Island 4: Dark 4-Bot & Privacy Boundaries */}
        <section id="empat-bot" className="fab-island fab-island-night fab-section-pad">
          <div className="fab-section-kicker">03 · Empat Bot Demo &amp; Batas Jujur</div>
          <h2 className="fab-display-h2">Empat agen. Satu mandat ketat.</h2>

          <div className="fab-bot-grid">
            <div className="fab-glass-dark fab-bot-row">
              <div>
                <strong>Health Guard</strong>
                <div style={{ fontSize: '13px', color: '#b7d2ce' }}>
                  Pembelian penyeimbang (<span className="mono">isSell = false</span>) tetap lolos saat MERAH.
                </div>
              </div>
              <span className="badge badge-green">RESCUE</span>
            </div>

            <div className="fab-glass-dark fab-bot-row">
              <div>
                <strong>Grid Runner</strong>
                <div style={{ fontSize: '13px', color: '#b7d2ce' }}>
                  Terkena pangkas 50% di lampu KUNING dan blokir jual di lampu MERAH.
                </div>
              </div>
              <span className="badge badge-yellow">THROTTLE</span>
            </div>

            <div className="fab-glass-dark fab-bot-row">
              <div>
                <strong>Range Keeper</strong>
                <div style={{ fontSize: '13px', color: '#b7d2ce' }}>
                  Dibatasi kuota <span className="mono">perTxCap</span> dan batas harian UTC 00:00.
                </div>
              </div>
              <span className="badge badge-yellow">CAPPED</span>
            </div>

            <div className="fab-glass-dark fab-bot-row">
              <div>
                <strong>Whale Bot</strong>
                <div style={{ fontSize: '13px', color: '#b7d2ce' }}>
                  Order jual besar ditolak <span className="mono">CircuitBreakerRed</span> di pool.
                </div>
              </div>
              <span className="badge badge-red">BLOCKED</span>
            </div>
          </div>

          <div className="fab-rules-strip">
            <div className="fab-rule-item">
              <strong>ENKRIPSI NIAT</strong>
              <span className="mono">encSizeUsd</span>, <span className="mono">encIsSell</span>,{' '}
              <span className="mono">encBucket</span> ditolak ACL bila dibaca akun luar.
            </div>
            <div className="fab-rule-item">
              <strong>HIMPUNAN KECIL</strong>
              Bila hanya 2 agen mengirim saat MERAH, arah rekan bisa ditebak.
            </div>
            <div className="fab-rule-item">
              <strong>SWAP PASCA-REM</strong>
              Swap ERC-20 yang lolos rem tetap tampak di rantai hingga token rahasia.
            </div>
            <div className="fab-rule-item">
              <strong>ANTI KUNCI DANA</strong>
              <span className="mono">withdrawAll()</span> dan{' '}
              <span className="mono">revokeAgent()</span> pemilik selalu jalan saat MERAH.
            </div>
          </div>
        </section>

        {/* Island 5: Two Doors */}
        <section id="akses" className="fab-island fab-island-light fab-section-pad">
          <div className="fab-section-kicker fab-section-kicker-dark">04 · Dua Mode Pengujian</div>
          <h2 className="fab-display-h2">Dua pintu. Bukti yang sama.</h2>

          <div className="fab-doors-grid">
            <div className="fab-door-card">
              <div>
                <div className="fab-mono-eyebrow">TANPA DOMPET · LANGSUNG JALAN</div>
                <h3 style={{ fontSize: '1.35rem', margin: '8px 0' }}>Simulasi Lokal Interaktif</h3>
                <p style={{ margin: 0, color: '#3e5754', fontSize: '14.5px' }}>
                  Jalankan skenario Normal, Kuning, dan Flash Crash dari browser, uji bukti KMS
                  simulasi, dan lihat penolakan <span className="mono">CircuitBreakerRed</span> di
                  brankas.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  className="fab-btn-brand"
                  onClick={() => onEnterWorkbench('arena')}
                >
                  Masuk Arena &amp; Epoch
                </button>
                <button
                  type="button"
                  className="fab-btn-pill-light"
                  onClick={() => onEnterWorkbench('mandate')}
                >
                  Panel Brankas
                </button>
              </div>
            </div>

            <div className="fab-door-card">
              <div>
                <div className="fab-mono-eyebrow">CHAIN ID 97 · PUBLIK READ-ONLY</div>
                <h3 style={{ fontSize: '1.35rem', margin: '8px 0' }}>Inspeksi &amp; Testnet BSC</h3>
                <p style={{ margin: 0, color: '#3e5754', fontSize: '14.5px' }}>
                  Buka layar Bukti Publik tanpa login dompet, atau sambungkan dompet pada jaringan
                  BSC Testnet (97) dengan penjaga akun otomatis.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  className="fab-pill-btn-dark"
                  onClick={() => onEnterWorkbench('proof')}
                >
                  Buka Bukti Publik
                </button>
                <button
                  type="button"
                  className="fab-btn-pill-light"
                  onClick={() => onEnterWorkbench('privacy')}
                >
                  <Lock size={14} aria-hidden="true" />
                  <span>Privacy Inspector</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Island 6: Bold Deep-Teal Ticker */}
        <section className="fab-island fab-island-teal" aria-label="Ringkasan status verifikasi">
          <div className="fab-marquee-track">
            <span>SIMULASI LOKAL TERVERIFIKASI</span>
            <span>·</span>
            <span>7.320 KASUS ACUAN NODE</span>
            <span>·</span>
            <span>35 TES KONTRAK FHEVM</span>
            <span>·</span>
            <span>HANYA SINYAL 2-BIT TERBUKA</span>
            <span>·</span>
            <span>CHAIN 97 MENUNGGU DOMPET tBNB</span>
            <span>·</span>
            <span>SIMULASI LOKAL TERVERIFIKASI</span>
            <span>·</span>
            <span>7.320 KASUS ACUAN NODE</span>
            <span>·</span>
            <span>35 TES KONTRAK FHEVM</span>
            <span>·</span>
            <span>HANYA SINYAL 2-BIT TERBUKA</span>
            <span>·</span>
            <span>CHAIN 97 MENUNGGU DOMPET tBNB</span>
            <span>·</span>
          </div>
        </section>
      </main>

      {/* Island 7: Dark Footer */}
      <footer className="fab-island fab-island-night fab-section-pad" style={{ marginTop: '12px' }}>
        <div className="fab-footer-grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '1.1rem' }}>
              <ShieldCheck size={18} color="#b6f3c8" aria-hidden="true" />
              <span>TahanArus</span>
            </div>
            <p style={{ color: '#b7d2ce', fontSize: '13.5px', marginTop: '10px', maxWidth: '38ch' }}>
              Rem kepanikan kolektif terenkripsi Zama FHEVM untuk BNB Smart Chain. Inspirasi
              AgentShield &amp; empruy. Lisensi BSD-3-Clause-Clear.
            </p>
          </div>

          <div style={{ display: 'grid', gap: '8px', alignContent: 'start' }}>
            <div className="fab-section-kicker" style={{ marginBottom: '2px' }}>
              KONTRAK &amp; SKRIP LOKAL
            </div>
            <div style={{ fontSize: '13px', color: '#d7ebe7' }}>
              TahanArusMesh · TahanArusVault · MockLiquidityPool · ProbeSignal
            </div>
            <a
              href="https://github.com/theodhorex/TahanArus"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#b6f3c8', fontSize: '13.5px', fontWeight: 600 }}
            >
              github.com/theodhorex/TahanArus →
            </a>
          </div>

          <div style={{ display: 'grid', gap: '8px', alignContent: 'start' }}>
            <div className="fab-section-kicker" style={{ marginBottom: '2px' }}>
              VERIFIKASI SENDIRI
            </div>
            <code className="fab-footer-code">node tests/reference/uji-tahan-arus.mjs</code>
            <code className="fab-footer-code">cd contracts && npm test</code>
            <code className="fab-footer-code">cd web && npm test && npm run build</code>
          </div>
        </div>
      </footer>
    </div>
  );
}
