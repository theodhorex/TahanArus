import { Lock, ShieldCheck, ArrowRight, Activity } from 'lucide-react';
import type { AppMode, EpochRecord, SignalCode } from '../lib/types.ts';
import { SignalBadge } from './SignalBadge.tsx';

interface HeaderHeroProps {
  mode: AppMode;
  activeSignal: SignalCode;
  currentEpoch: EpochRecord;
}

export function HeaderHero({ mode, activeSignal, currentEpoch }: HeaderHeroProps) {
  return (
    <section
      aria-labelledby="hero-heading"
      style={{
        padding: '28px 0 22px',
        borderBottom: '1px solid var(--line)',
      }}
    >
      <div className="container-wide">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 0.9fr)',
            gap: '24px',
            alignItems: 'start',
          }}
          className="hero-grid"
        >
          <div className="container-prose">
            <p className="eyebrow">BNB Privacy Hackathon · Track Zama FHEVM</p>
            <h1 id="hero-heading">Rem flash crash terenkripsi untuk agen DeFi.</h1>
            <p style={{ margin: '12px 0 18px', color: 'var(--muted)', maxWidth: '62ch' }}>
              Bot mengirim niat transaksi dalam bentuk terenkripsi ke{' '}
              <span className="mono">TahanArusMesh</span>. Kontrak menghitung skor risiko kolektif
              tanpa membuka isi niat satu pun, lalu hanya merilis sinyal rem 2-bit yang ditegakkan
              otomatis oleh <span className="mono">TahanArusVault</span>.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <SignalBadge signal={activeSignal} />
              <span
                className="mono"
                style={{
                  fontSize: '12px',
                  color: 'var(--muted)',
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--line)',
                }}
              >
                Epoch #{currentEpoch.epochId} · Peserta n={currentEpoch.participantCount} ·{' '}
                {mode === 'local' ? 'Simulasi Lokal' : 'BSC Testnet (97)'}
              </span>
            </div>
          </div>

          <aside className="stage-card" aria-label="Ringkasan aliran privasi TahanArus">
            <p className="eyebrow">Aliran Zama FHE · Hanya 2-Bit Terbuka</p>
            <ol
              style={{
                listStyle: 'none',
                padding: 0,
                margin: '10px 0 0',
                display: 'grid',
                gap: '10px',
                fontSize: '13.5px',
              }}
            >
              <li style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <Lock size={17} style={{ flexShrink: 0, marginTop: '3px', color: '#9bd2c8' }} aria-hidden="true" />
                <div>
                  <strong>1. Niat Privat</strong>
                  <div style={{ color: '#c4dad7', fontSize: '13px' }}>
                    <span className="mono">encSizeUsd, encIsSell, encBucket</span> tetap terenkripsi;
                    akun luar ditolak ACL.
                  </div>
                </div>
              </li>
              <li style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <Activity size={17} style={{ flexShrink: 0, marginTop: '3px', color: '#ffd17c' }} aria-hidden="true" />
                <div>
                  <strong>2. Skor FHE &amp; Bukti KMS</strong>
                  <div style={{ color: '#c4dad7', fontSize: '13px' }}>
                    Hanya <span className="mono">eSignal</span> 2-bit dibuka via{' '}
                    <span className="mono">makePubliclyDecryptable</span> dan{' '}
                    <span className="mono">FHE.checkSignatures</span>.
                  </div>
                </div>
              </li>
              <li style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: '3px', color: '#b6f3c8' }} aria-hidden="true" />
                <div>
                  <strong>3. Rem Brankas</strong>
                  <div style={{ color: '#c4dad7', fontSize: '13px' }}>
                    Kuning potong 50%, Merah tahan jual; beli penyelamatan dan{' '}
                    <span className="mono">withdrawAll()</span> tetap jalan{' '}
                    <ArrowRight size={13} style={{ verticalAlign: 'middle' }} aria-hidden="true" />
                  </div>
                </div>
              </li>
            </ol>
          </aside>
        </div>
      </div>
    </section>
  );
}
