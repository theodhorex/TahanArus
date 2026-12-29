import { useState } from 'react';
import { Lock, Eye, Send, ShieldCheck, Activity } from 'lucide-react';
import type { ArenaCascadeProps } from '../lib/componentContracts.ts';
import { BUCKET_LABELS, RED_BPS, YELLOW_BPS } from '../lib/riskEngine.ts';
import type { BucketIndex } from '../lib/types.ts';
import type { ScenarioPresetKey } from '../lib/scenarios.ts';
import { SignalBadge } from './SignalBadge.tsx';

const PRESET_OPTIONS: ReadonlyArray<{ key: ScenarioPresetKey; label: string }> = [
  { key: 'normal', label: 'Pasar Normal (Hijau)' },
  { key: 'yellow', label: 'Gelombang Jual (Kuning)' },
  { key: 'red', label: 'Flash Crash (Merah)' },
];

export function ArenaCascade({
  mode,
  activePreset,
  onSelectPreset,
  intents,
  onUpdateIntent,
  onSubmitIntentsToEpoch,
  evaluation,
  currentEpoch,
  isWalletReady,
}: ArenaCascadeProps) {
  const [inspectorView, setInspectorView] = useState<'public' | 'simulation'>('public');

  const isEpochOpen = currentEpoch.phase === 'open';
  const canSubmit = isEpochOpen && isWalletReady;
  const scorePct = Math.min(100, Math.round(evaluation.scoreBps / 100));

  return (
    <section aria-labelledby="arena-heading" style={{ display: 'grid', gap: '16px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '12px',
        }}
      >
        <div>
          <p className="eyebrow">T18 · Arena Cascade 4 Bot</p>
          <h2 id="arena-heading">Simulasikan Niat Terenkripsi &amp; Skor Risiko Kolektif</h2>
        </div>

        <div
          role="group"
          aria-label="Pilih skenario pasar"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
        >
          {PRESET_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={activePreset === option.key}
              onClick={() => onSelectPreset(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-asymmetric">
        <div className="card" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div>
              <p className="eyebrow">Input Privat Agen (Lokal di Browser)</p>
              <h3 style={{ fontSize: '1.1rem' }}>4 Bot DeFi di Epoch #{currentEpoch.epochId}</h3>
            </div>
            <span className="mono" style={{ fontSize: '12px', color: 'var(--muted)' }}>
              {mode === 'local' ? 'Simulasi Lokal' : 'BSC Testnet (97)'}
            </span>
          </div>

          <div style={{ display: 'grid', gap: '12px' }}>
            {intents.map((item) => {
              const sizeId = `intent-size-${item.agentId}`;
              const bucketId = `intent-bucket-${item.agentId}`;
              const dirId = `intent-dir-${item.agentId}`;

              return (
                <fieldset
                  key={item.agentId}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px',
                    margin: 0,
                    background: 'var(--bg)',
                    minWidth: 0,
                  }}
                >
                  <legend
                    style={{
                      padding: '0 6px',
                      fontWeight: 700,
                      fontSize: '13.5px',
                      color: 'var(--ink)',
                    }}
                  >
                    {item.agentName} ·{' '}
                    <span style={{ fontWeight: 500, color: 'var(--muted)' }}>{item.role}</span>
                  </legend>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                      gap: '10px',
                      marginTop: '4px',
                    }}
                  >
                    <div style={{ display: 'grid', gap: '4px', minWidth: 0 }}>
                      <label
                        htmlFor={sizeId}
                        style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)' }}
                      >
                        Ukuran (USD)
                      </label>
                      <input
                        id={sizeId}
                        type="number"
                        min={0}
                        max={10000000}
                        step={5000}
                        value={item.sizeUsd}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          onUpdateIntent(item.agentId, {
                            sizeUsd: Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0,
                          });
                        }}
                        className="mono"
                        style={{
                          width: '100%',
                          minHeight: '38px',
                          padding: '6px 10px',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--line-strong)',
                          background: 'var(--surface)',
                          color: 'var(--ink)',
                          fontSize: '13.5px',
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gap: '4px', minWidth: 0 }}>
                      <label
                        htmlFor={dirId}
                        style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)' }}
                      >
                        Arah Niat
                      </label>
                      <select
                        id={dirId}
                        value={item.isSell ? 'sell' : 'buy'}
                        onChange={(e) =>
                          onUpdateIntent(item.agentId, { isSell: e.target.value === 'sell' })
                        }
                        style={{
                          width: '100%',
                          minHeight: '38px',
                          padding: '6px 10px',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--line-strong)',
                          background: 'var(--surface)',
                          color: 'var(--ink)',
                          fontSize: '13.5px',
                          fontWeight: 600,
                        }}
                      >
                        <option value="sell">Jual / Likuidasi</option>
                        <option value="buy">Beli / Tambah Aman</option>
                      </select>
                    </div>

                    <div style={{ display: 'grid', gap: '4px', minWidth: 0 }}>
                      <label
                        htmlFor={bucketId}
                        style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)' }}
                      >
                        Aset Target
                      </label>
                      <select
                        id={bucketId}
                        value={item.bucket}
                        onChange={(e) =>
                          onUpdateIntent(item.agentId, {
                            bucket: Number(e.target.value) as BucketIndex,
                          })
                        }
                        style={{
                          width: '100%',
                          minHeight: '38px',
                          padding: '6px 10px',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--line-strong)',
                          background: 'var(--surface)',
                          color: 'var(--ink)',
                          fontSize: '13.5px',
                          fontWeight: 600,
                        }}
                      >
                        {BUCKET_LABELS.map((symbol, index) => (
                          <option key={symbol} value={index}>
                            {index}: {symbol}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              paddingTop: '4px',
            }}
          >
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
              {isEpochOpen
                ? 'Setiap agen mengirim maksimal 1 niat terenkripsi per epoch.'
                : 'Epoch saat ini sudah ditutup; majukan ke epoch baru untuk mengirim lagi.'}
            </span>
            <button
              type="button"
              className="btn-primary"
              disabled={!canSubmit}
              onClick={onSubmitIntentsToEpoch}
            >
              <Send size={15} aria-hidden="true" />
              <span>Kirim 4 Niat ke Epoch #{currentEpoch.epochId}</span>
            </button>
          </div>
        </div>

        <aside className="stage-card" aria-live="polite" style={{ display: 'grid', gap: '14px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div>
              <p className="eyebrow">Keluaran Kontrak FHE</p>
              <h3 style={{ fontSize: '1.1rem', color: 'var(--stage-ink)' }}>
                Perbandingan Publik vs Model Risiko
              </h3>
            </div>
            <SignalBadge signal={evaluation.signal} />
          </div>

          <div
            role="group"
            aria-label="Sudut pandang keluaran FHE"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
          >
            <button
              type="button"
              aria-pressed={inspectorView === 'public'}
              onClick={() => setInspectorView('public')}
              style={{
                background: inspectorView === 'public' ? '#b6f3c8' : 'var(--stage-surface)',
                color: inspectorView === 'public' ? 'var(--stage-bg)' : 'var(--stage-ink)',
                borderColor: inspectorView === 'public' ? '#b6f3c8' : 'var(--stage-border)',
              }}
            >
              <Lock size={14} aria-hidden="true" />
              <span>Tampak Publik (BscScan)</span>
            </button>
            <button
              type="button"
              aria-pressed={inspectorView === 'simulation'}
              onClick={() => setInspectorView('simulation')}
              style={{
                background: inspectorView === 'simulation' ? '#b6f3c8' : 'var(--stage-surface)',
                color: inspectorView === 'simulation' ? 'var(--stage-bg)' : 'var(--stage-ink)',
                borderColor: inspectorView === 'simulation' ? '#b6f3c8' : 'var(--stage-border)',
              }}
            >
              <Eye size={14} aria-hidden="true" />
              <span>Rincian 4 Metrik (Simulasi)</span>
            </button>
          </div>

          {inspectorView === 'public' ? (
            <div style={{ display: 'grid', gap: '10px' }}>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#cde2df' }}>
                Pengamat publik dan bot pencari celah MEV hanya melihat alamat pengirim serta
                handle ciphertext teracak. Ukuran USD, arah jual/beli, dan aset tetap tertutup.
              </p>

              <div
                style={{
                  display: 'grid',
                  gap: '8px',
                  background: 'var(--stage-surface)',
                  border: '1px solid var(--stage-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '12px',
                }}
              >
                {intents.map((item) => (
                  <div
                    key={item.agentId}
                    style={{
                      display: 'grid',
                      gap: '2px',
                      paddingBottom: '8px',
                      borderBottom: '1px solid var(--stage-border)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '12.5px',
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>{item.agentName}</span>
                      <span className="mono" style={{ color: 'var(--stage-muted)' }}>
                        {item.address.slice(0, 8)}…{item.address.slice(-4)}
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: '12px', color: '#9bd2c8' }}>
                      ciphertext: {item.ciphertextPreview}
                    </div>
                  </div>
                ))}
                <div style={{ fontSize: '12.5px', color: '#b6f3c8', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>
                    Satu-satunya keluaran terbuka: sinyal 2-bit{' '}
                    <strong className="mono">{evaluation.label} ({evaluation.signal})</strong>
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '13.5px', color: '#cde2df' }}>
                  Skor Risiko Kolektif (Acuan Lokal)
                </span>
                <span className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: '#ffffff' }}>
                  {evaluation.scoreBps} / 10000 bps ({scorePct}%)
                </span>
              </div>

              <div
                aria-label={`Meter risiko ${scorePct} persen`}
                style={{
                  position: 'relative',
                  height: '16px',
                  borderRadius: 'var(--radius-sm)',
                  background: '#22484d',
                  overflow: 'hidden',
                  border: '1px solid var(--stage-border)',
                }}
              >
                <div
                  style={{
                    width: `${scorePct}%`,
                    height: '100%',
                    background:
                      evaluation.signal === 2
                        ? '#ffb4a2'
                        : evaluation.signal === 1
                          ? '#ffd17c'
                          : '#b6f3c8',
                    transition: 'width 180ms ease',
                  }}
                />
              </div>

              <div
                className="mono"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '11.5px',
                  color: 'var(--stage-muted)',
                }}
              >
                <span>0</span>
                <span>Kuning ≥ {Number(YELLOW_BPS)} bps</span>
                <span>Merah ≥ {Number(RED_BPS)} bps</span>
                <span>10000</span>
              </div>

              <dl
                style={{
                  margin: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    background: 'var(--stage-surface)',
                    border: '1px solid var(--stage-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px',
                  }}
                >
                  <dt style={{ fontSize: '12px', color: 'var(--stage-muted)' }}>Volume (maks 3000)</dt>
                  <dd className="mono" style={{ margin: '4px 0 0', fontWeight: 700 }}>
                    {evaluation.volPartBps} bps
                  </dd>
                </div>
                <div
                  style={{
                    background: 'var(--stage-surface)',
                    border: '1px solid var(--stage-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px',
                  }}
                >
                  <dt style={{ fontSize: '12px', color: 'var(--stage-muted)' }}>Konsentrasi Aset (maks 2500)</dt>
                  <dd className="mono" style={{ margin: '4px 0 0', fontWeight: 700 }}>
                    {evaluation.concPartBps} bps
                  </dd>
                </div>
                <div
                  style={{
                    background: 'var(--stage-surface)',
                    border: '1px solid var(--stage-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px',
                  }}
                >
                  <dt style={{ fontSize: '12px', color: 'var(--stage-muted)' }}>Tekanan Jual (maks 2500)</dt>
                  <dd className="mono" style={{ margin: '4px 0 0', fontWeight: 700 }}>
                    {evaluation.sellPartBps} bps
                  </dd>
                </div>
                <div
                  style={{
                    background: 'var(--stage-surface)',
                    border: '1px solid var(--stage-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px',
                  }}
                >
                  <dt style={{ fontSize: '12px', color: 'var(--stage-muted)' }}>Kecepatan n={evaluation.n}</dt>
                  <dd className="mono" style={{ margin: '4px 0 0', fontWeight: 700 }}>
                    {evaluation.velPartBps} bps
                  </dd>
                </div>
              </dl>

              <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--stage-muted)', display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                <Activity size={14} style={{ flexShrink: 0, marginTop: '3px' }} aria-hidden="true" />
                <span>
                  Catatan jujur: rincian skor bps hanya tampil di mode simulasi lokal. Kontrak
                  on-chain menjaga skor dan total volume tetap terenkripsi.
                </span>
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
