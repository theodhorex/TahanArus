import { useState } from 'react';
import {
  ArrowRight,
  Lock,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  FileCheck2,
  EyeOff,
} from 'lucide-react';
import type { SignalCode } from '../lib/types.ts';
import { HalftoneCascadeCanvas } from './HalftoneCascadeCanvas.tsx';
import { SignalBadge } from './SignalBadge.tsx';

export type WorkbenchTabKey = 'arena' | 'mandate' | 'privacy' | 'proof';

interface LandingPageProps {
  hasLiveContracts: boolean;
  onEnterWorkbench: (tab: WorkbenchTabKey) => void;
}

const SIGNAL_PREVIEW: Record<
  SignalCode,
  {
    scoreBps: string;
    poolImpact: string;
    vaultRule: string;
    whaleSellOutcome: string;
    rescueBuyOutcome: string;
  }
> = {
  0: {
    scoreBps: '1.816 bps',
    poolImpact: '-3,88% spot',
    vaultRule: '100% kuota mandat aktif',
    whaleSellOutcome: 'Jual lolos sesuai batas per transaksi',
    rescueBuyOutcome: 'Beli penyeimbang lolos',
  },
  1: {
    scoreBps: '5.002 bps',
    poolImpact: '-1,58% spot',
    vaultRule: 'Rem 50% (setengah sisa batas)',
    whaleSellOutcome: 'Jual di atas 50% ditolak (ExceedsYellowThrottle)',
    rescueBuyOutcome: 'Beli penyeimbang tetap lolos',
  },
  2: {
    scoreBps: '8.026 bps',
    poolImpact: '0,00% jual',
    vaultRule: 'Blokir jual selama TTL 180 dtk',
    whaleSellOutcome: 'Jual ditolak on-chain (CircuitBreakerRed)',
    rescueBuyOutcome: 'Beli penyeimbang & withdrawAll() tetap lolos',
  },
};

export function LandingPage({ hasLiveContracts, onEnterWorkbench }: LandingPageProps) {
  const [previewSignal, setPreviewSignal] = useState<SignalCode>(2);
  const currentPreview = SIGNAL_PREVIEW[previewSignal];

  return (
    <div className="landing-root">
      <header className="landing-hero" aria-labelledby="landing-hero-title">
        <HalftoneCascadeCanvas />

        <nav className="landing-nav" aria-label="Navigasi beranda TahanArus">
          <a href="#landing-hero-title" className="landing-brand">
            <svg width="20" height="20" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#006354" />
              <path
                d="M8 16h16M16 8v16M10.5 10.5l11 11"
                stroke="#b6f3c8"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <span>TahanArus</span>
          </a>

          <div className="landing-nav-links">
            <a href="#mekanisme" className="landing-nav-link">
              Mekanisme
            </a>
            <a href="#arsitektur" className="landing-nav-link">
              Arsitektur
            </a>
            <a href="#privasi" className="landing-nav-link">
              Batas Privasi
            </a>
            <a
              href="#bukti"
              className="landing-nav-link"
              onClick={(event) => {
                event.preventDefault();
                onEnterWorkbench('proof');
              }}
            >
              Bukti Publik
            </a>
          </div>

          <button
            type="button"
            className="landing-nav-cta"
            onClick={() => onEnterWorkbench('arena')}
          >
            Buka Simulator
          </button>
        </nav>

        <div className="landing-copy">
          <div className="landing-kicker">
            <Lock size={12} aria-hidden="true" />
            <span>Zama FHEVM · BNB Privacy Hackathon</span>
          </div>

          <h1 id="landing-hero-title" className="landing-h1">
            <span className="landing-h1-muted">Menahan Kepanikan,</span>
            <span>Menjaga Privasi Bot.</span>
          </h1>

          <p className="landing-sub">
            Agen DeFi berkoordinasi dalam ciphertext FHE sebelum menyentuh pool likuiditas. Hanya
            sinyal rem 2-bit yang dibuka ke publik; rencana transaksi tetap tertutup dari pemburu MEV.
          </p>

          <div className="landing-cta-row">
            <div className="landing-cta-glow">
              <button
                type="button"
                className="landing-cta-primary"
                onClick={() => onEnterWorkbench('arena')}
              >
                <span>Coba Simulasi Flash Crash</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              className="landing-cta-secondary"
              onClick={() => onEnterWorkbench('proof')}
            >
              Lihat Bukti Publik
            </button>
          </div>
        </div>

        <div className="landing-stack" aria-label="Fondasi arsitektur TahanArus">
          <span className="landing-stack-item">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 1l8 4.5v9L10 19l-8-4.5v-9zM10 5.5L5.5 8v4l4.5 2.5 4.5-2.5V8z" />
            </svg>
            Zama FHEVM
          </span>
          <span className="landing-stack-item">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2l4 4-4 4-4-4zm-6 6l3 3-3 3-3-3zm12 0l3 3-3 3-3-3zm-6 4l4 4-4 4-4-4z" />
            </svg>
            BNB Chain 97
          </span>
          <span className="landing-stack-item">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M3 16l4-10 3 5 3-7 4 12z" />
            </svg>
            AgentShield 4-Metrik
          </span>
          <span className="landing-stack-item">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M4 3h12v4H4zm0 6h12v8H4zm4 2v4h4v-4z" />
            </svg>
            empruy Vault
          </span>
          <span className="landing-stack-item">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a8 8 0 110 16 8 8 0 010-16zm0 4a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
            KMS 2-Bit Proof
          </span>
          <span className="landing-stack-item">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 5h16v3H2zm0 5h10v3H2zm0 5h14v3H2z" />
            </svg>
            MockPool 4-Aset
          </span>
        </div>
      </header>

      <main id="main-content">
        {/* Section 2: Paradoks Flash Crash & Simulasi Cepat Interaktif */}
        <section id="mekanisme" className="landing-section">
          <div className="container-wide landing-paradox-grid">
            <div className="container-prose">
              <p className="eyebrow">01 · Masalah Tabrakan Likuidasi</p>
              <h2>Mengapa bot DeFi memperparah flash crash?</h2>
              <p style={{ color: 'var(--muted)', marginTop: '12px' }}>
                Pada insiden 10–11 Oktober 2025, miliaran dolar posisi terhapus karena ribuan bot
                mengirim order jual ke pool yang sama secara bersamaan. Berbagi rencana transaksi di
                jaringan publik mustahil dilakukan karena pemburu MEV langsung melakukan{' '}
                <em>front-running</em>.
              </p>
              <p style={{ color: 'var(--muted)', marginTop: '12px' }}>
                TahanArus membalik masalah ini: kontrak hanya membuka lampu rem{' '}
                <strong style={{ color: 'var(--ink)' }}>HIJAU, KUNING, atau MERAH</strong>. Coba
                ubah kondisi sinyal di sebelah kanan untuk melihat efek nyata di brankas pada
                simulasi empat bot lokal.
              </p>

              <div
                role="group"
                aria-label="Pratinjau efek rem 2-bit pada brankas"
                style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '18px' }}
              >
                <button
                  type="button"
                  aria-pressed={previewSignal === 0}
                  onClick={() => setPreviewSignal(0)}
                >
                  Hijau · Normal
                </button>
                <button
                  type="button"
                  aria-pressed={previewSignal === 1}
                  onClick={() => setPreviewSignal(1)}
                >
                  Kuning · Rem 50%
                </button>
                <button
                  type="button"
                  aria-pressed={previewSignal === 2}
                  onClick={() => setPreviewSignal(2)}
                >
                  Merah · Henti Jual
                </button>
              </div>
            </div>

            <aside className="stage-card" aria-live="polite">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div>
                  <p className="eyebrow">Simulasi 4 Bot Lokal · Dampak Nyata</p>
                  <div className="mono" style={{ fontSize: '13px', color: '#c8dfdb' }}>
                    Skor acuan: {currentPreview.scoreBps} · Dampak spot: {currentPreview.poolImpact}
                  </div>
                </div>
                <SignalBadge signal={previewSignal} />
              </div>

              <div
                style={{
                  marginTop: '16px',
                  padding: '14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--stage-surface)',
                  border: '1px solid var(--stage-border)',
                  display: 'grid',
                  gap: '10px',
                  fontSize: '13.5px',
                }}
              >
                <div>
                  <div className="mono" style={{ fontSize: '11px', color: 'var(--stage-muted)' }}>
                    TAMPAK PUBLIK DI BSCSCAN (TETAP ACAK)
                  </div>
                  <div className="mono" style={{ fontSize: '12.5px', marginTop: '4px' }}>
                    encSizeUsd: 0x8f41c9e2…00a4 · encIsSell: 0x3b71…91 · encBucket: 0x5d0e…1c
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--stage-border)',
                    paddingTop: '10px',
                    display: 'grid',
                    gap: '6px',
                  }}
                >
                  <div>
                    <strong>Aturan Brankas:</strong> {currentPreview.vaultRule}
                  </div>
                  <div>
                    <strong>Whale Bot (Jual):</strong> {currentPreview.whaleSellOutcome}
                  </div>
                  <div>
                    <strong>Health Guard (Beli Penyeimbang):</strong>{' '}
                    {currentPreview.rescueBuyOutcome}
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Section 3: Arsitektur 3 Tahap & Diagram Aliran */}
        <section id="arsitektur" className="landing-section landing-section-surface">
          <div className="container-wide">
            <div className="container-prose">
              <p className="eyebrow">02 · Aliran Enkripsi ke Penegakan</p>
              <h2>Tiga lapis pengaman tanpa membocorkan strategi</h2>
            </div>

            <div className="landing-ledger">
              <article className="landing-ledger-cell">
                <span className="mono" style={{ fontSize: '12px', color: 'var(--brand)', fontWeight: 700 }}>
                  TAHAP 01 · NIAT PRIVAT
                </span>
                <h3>Kirim ciphertext ke TahanArusMesh</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14.5px' }}>
                  Setiap agen mengirim <span className="mono">encSizeUsd</span>,{' '}
                  <span className="mono">encIsSell</span>, dan <span className="mono">encBucket</span>{' '}
                  maksimal satu kali per epoch 60 detik. Akun luar ditolak oleh kontrol akses FHE.
                </p>
              </article>

              <article className="landing-ledger-cell">
                <span className="mono" style={{ fontSize: '12px', color: 'var(--brand)', fontWeight: 700 }}>
                  TAHAP 02 · DEKRIPSI SELEKTIF 2-BIT
                </span>
                <h3>Hitung 4 metrik tanpa pembagian cipher</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14.5px' }}>
                  Volume, konsentrasi aset, tekanan jual, dan kecepatan dijumlahkan dalam bilangan
                  bulat tetap. Hanya <span className="mono">eSignal</span> 2-bit yang disahkan lewat{' '}
                  <span className="mono">FHE.checkSignatures</span>.
                </p>
              </article>

              <article className="landing-ledger-cell">
                <span className="mono" style={{ fontSize: '12px', color: 'var(--brand)', fontWeight: 700 }}>
                  TAHAP 03 · MANDAT BRANKAS
                </span>
                <h3>Tegakkan rem di TahanArusVault</h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14.5px' }}>
                  Kuning memangkas batas jual 50%, Merah menolak aksi jual, sementara pembelian
                  penyelamatan (<span className="mono">isSell = false</span>) dan{' '}
                  <span className="mono">withdrawAll()</span> tetap lancar dengan pemulihan otomatis
                  180 detik.
                </p>
              </article>
            </div>

            <div className="landing-diagram-box" aria-label="Diagram alur kontrak TahanArus">
              <svg
                viewBox="0 0 920 150"
                width="100%"
                style={{ minWidth: '640px', height: 'auto', display: 'block' }}
                role="img"
                aria-label="Aliran data dari 4 agen terenkripsi ke TahanArusMesh, verifikasi KMS, hingga TahanArusVault dan MockLiquidityPool"
              >
                <defs>
                  <marker
                    id="arrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#006354" />
                  </marker>
                </defs>
                <rect x="10" y="24" width="185" height="96" rx="10" fill="#fffef9" stroke="#9fb0a8" />
                <text x="26" y="54" fill="#006354" fontSize="11" fontWeight="700" fontFamily="monospace">
                  4 AGEN DEFI
                </text>
                <text x="26" y="78" fill="#132a2c" fontSize="14" fontWeight="700">
                  Niat Terenkripsi
                </text>
                <text x="26" y="100" fill="#465d5c" fontSize="12" fontFamily="monospace">
                  size, isSell, bucket
                </text>

                <path d="M195 72h42" stroke="#006354" strokeWidth="2.2" markerEnd="url(#arrow)" />

                <rect x="242" y="16" width="215" height="112" rx="10" fill="#10292d" stroke="#2f565b" />
                <text x="258" y="46" fill="#a7d4cc" fontSize="11" fontWeight="700" fontFamily="monospace">
                  TAHANARUSMESH.SOL
                </text>
                <text x="258" y="70" fill="#f3f7f6" fontSize="14" fontWeight="700">
                  Skor FHE 4 Metrik
                </text>
                <text x="258" y="92" fill="#c8dfdb" fontSize="12">
                  Buka hanya eSignal 2-bit
                </text>
                <text x="258" y="112" fill="#a7d4cc" fontSize="11.5" fontFamily="monospace">
                  FHE.checkSignatures(KMS)
                </text>

                <path d="M457 72h42" stroke="#006354" strokeWidth="2.2" markerEnd="url(#arrow)" />

                <rect x="504" y="24" width="200" height="96" rx="10" fill="#fffef9" stroke="#9fb0a8" />
                <text x="520" y="54" fill="#006354" fontSize="11" fontWeight="700" fontFamily="monospace">
                  TAHANARUSVAULT.SOL
                </text>
                <text x="520" y="78" fill="#132a2c" fontSize="14" fontWeight="700">
                  Mandat &amp; Rem Sesi
                </text>
                <text x="520" y="100" fill="#465d5c" fontSize="12">
                  Merah blokir jual · TTL 180d
                </text>

                <path d="M704 72h36" stroke="#006354" strokeWidth="2.2" markerEnd="url(#arrow)" />

                <rect x="745" y="24" width="165" height="96" rx="10" fill="#ece8dc" stroke="#9fb0a8" />
                <text x="761" y="54" fill="#132a2c" fontSize="11" fontWeight="700" fontFamily="monospace">
                  MOCKPOOL AMM
                </text>
                <text x="761" y="78" fill="#132a2c" fontSize="14" fontWeight="700">
                  4 Pasar Uji
                </text>
                <text x="761" y="100" fill="#465d5c" fontSize="12" fontFamily="monospace">
                  mBNB BTCB ETH CAKE
                </text>
              </svg>
            </div>
          </div>
        </section>

        {/* Section 4: Batas Privasi Jujur & Bukti Terverifikasi */}
        <section id="privasi" className="landing-section">
          <div className="container-wide">
            <div className="container-prose" style={{ marginBottom: '22px' }}>
              <p className="eyebrow">03 · Kejujuran Batas &amp; Pengujian</p>
              <h2>Apa yang benar-benar tertutup dan apa batasnya</h2>
              <p style={{ color: 'var(--muted)', marginTop: '10px' }}>
                Seluruh uji acuan Node (7.320 skenario), 35 tes kontrak Hardhat, dan 7 unit tes web
                sudah lulus di lingkungan lokal. Uji transaksi nyata di BSC Testnet (chain 97)
                masih menunggu lima dompet uji tBNB.
              </p>
            </div>

            <div className="landing-table-wrap">
              <table className="landing-table">
                <thead>
                  <tr>
                    <th scope="col">Komponen Data</th>
                    <th scope="col">Status di Jaringan</th>
                    <th scope="col">Penjelasan &amp; Batas Jujur</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="mono">encSizeUsd, encIsSell, encBucket</td>
                    <td>
                      <strong style={{ color: 'var(--green-ink)' }}>Terenkripsi Privat</strong>
                    </td>
                    <td>
                      Tidak pernah diberi izin <span className="mono">makePubliclyDecryptable</span>;
                      pembacaan oleh akun luar ditolak kontrol akses FHE.
                    </td>
                  </tr>
                  <tr>
                    <td className="mono">totalVol, sellCount, scoreBps</td>
                    <td>
                      <strong style={{ color: 'var(--green-ink)' }}>Terenkripsi Privat</strong>
                    </td>
                    <td>
                      Hanya hasil pembandingan terhadap ambang 4.500 dan 7.000 bps yang menjadi
                      sinyal 2-bit.
                    </td>
                  </tr>
                  <tr>
                    <td className="mono">msg.sender, n, activeSignal (0/1/2)</td>
                    <td>
                      <strong>Publik Terverifikasi</strong>
                    </td>
                    <td>
                      Jika hanya 2 agen mengirim dan lampu Merah menyala, tiap pihak bisa mengira
                      arah rekannya (mitigasi produksi butuh peserta lebih banyak).
                    </td>
                  </tr>
                  <tr>
                    <td>Swap aktual di pool ERC-20</td>
                    <td>
                      <strong>Publik Pasca-Rem</strong>
                    </td>
                    <td>
                      TahanArus melindungi niat pra-eksekusi dari MEV; eksekusi yang lolos ke pool
                      ERC-20 tetap terlihat sampai memakai token rahasia (<span className="mono">cUSDCMock</span>).
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 5: Pintu Masuk ke 4 Layar Interaktif */}
        <section className="landing-section landing-section-stage" aria-labelledby="launch-heading">
          <div className="container-wide">
            <div className="container-prose">
              <p className="eyebrow">04 · Workbench Interaktif</p>
              <h2 id="launch-heading">Masuk langsung ke layar yang ingin diuji</h2>
              <p style={{ color: '#c8dfdb', marginTop: '10px' }}>
                Status jaringan saat ini:{' '}
                {hasLiveContracts
                  ? 'Kontrak BSC Testnet (chain 97) terdeteksi siap.'
                  : 'Mode Simulasi Lokal aktif (kontrak chain 97 menunggu dompet uji tBNB).'}
              </p>
            </div>

            <div className="landing-launch-grid">
              <button
                type="button"
                className="landing-launch-btn"
                onClick={() => onEnterWorkbench('arena')}
              >
                <ShieldAlert size={20} color="#ffd17c" aria-hidden="true" />
                <div>
                  <strong style={{ display: 'block', fontSize: '15px' }}>Arena &amp; Epoch</strong>
                  <span style={{ fontSize: '13px', color: '#c4dad7' }}>
                    Jalankan skenario Normal, Kuning, atau Flash Crash lalu verifikasi bukti KMS.
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="landing-launch-btn"
                onClick={() => onEnterWorkbench('mandate')}
              >
                <SlidersHorizontal size={20} color="#b6f3c8" aria-hidden="true" />
                <div>
                  <strong style={{ display: 'block', fontSize: '15px' }}>Brankas &amp; Mandat</strong>
                  <span style={{ fontSize: '13px', color: '#c4dad7' }}>
                    Uji jual ditolak saat Merah, beli penyeimbang lolos, cabut izin, dan withdrawAll.
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="landing-launch-btn"
                onClick={() => onEnterWorkbench('privacy')}
              >
                <EyeOff size={20} color="#9bd2c8" aria-hidden="true" />
                <div>
                  <strong style={{ display: 'block', fontSize: '15px' }}>Privacy Inspector</strong>
                  <span style={{ fontSize: '13px', color: '#c4dad7' }}>
                    Bandingkan tampilan BscScan vs privat dan uji penolakan akun luar (A11).
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="landing-launch-btn"
                onClick={() => onEnterWorkbench('proof')}
              >
                <FileCheck2 size={20} color="#f3f7f6" aria-hidden="true" />
                <div>
                  <strong style={{ display: 'block', fontSize: '15px' }}>Bukti Publik</strong>
                  <span style={{ fontSize: '13px', color: '#c4dad7' }}>
                    Periksa status chain 97, TTL sinyal, dan riwayat epoch tanpa login dompet.
                  </span>
                </div>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer
        style={{
          padding: '22px 20px',
          background: 'var(--bg)',
          color: 'var(--muted)',
          fontSize: '13px',
          borderTop: '1px solid var(--line)',
        }}
      >
        <div
          className="container-wide"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <span>
            <ShieldCheck size={14} style={{ verticalAlign: '-2px', marginRight: '6px' }} aria-hidden="true" />
            TahanArus · Rem kepanikan kolektif terenkripsi Zama FHEVM untuk BNB Smart Chain.
          </span>
          <span className="mono" style={{ fontSize: '12px' }}>
            Inspirasi: AgentShield &amp; empruy · Lisensi BSD-3-Clause-Clear
          </span>
        </div>
      </footer>
    </div>
  );
}
