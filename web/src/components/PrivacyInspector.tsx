import { Eye, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { PrivacyInspectorProps } from '../lib/componentContracts.ts';
import { SignalBadge } from './SignalBadge.tsx';

export function PrivacyInspector({
  mode,
  intents,
  currentEpoch,
  outsiderAttempted,
  outsiderResultMessage,
  onTestOutsiderDecrypt,
}: PrivacyInspectorProps) {
  return (
    <section aria-labelledby="privacy-heading" style={{ display: 'grid', gap: '18px' }}>
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div>
          <p className="eyebrow">T21 · BscScan Privacy Inspector (Skenario A11)</p>
          <h2 id="privacy-heading">Buktikan Akun Luar Ditolak Membaca Input &amp; Agregat Privat</h2>
        </div>
        <span className="mono" style={{ fontSize: '12px', color: 'var(--muted)' }}>
          {mode === 'local' ? 'Simulasi ACL Lokal' : 'Pembacaan ACL BSC Testnet'}
        </span>
      </div>

      <div className="grid-asymmetric">
        <div className="card" style={{ display: 'grid', gap: '12px', alignContent: 'start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Eye size={17} color="var(--brand)" aria-hidden="true" />
            <h3 style={{ fontSize: '1.05rem' }}>Yang Terbaca Publik di BscScan</h3>
          </div>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--muted)' }}>
            Siapa pun tanpa dompet dapat melihat ID epoch, jumlah peserta <span className="mono">n</span>,
            dan sinyal akhir 2-bit setelah bukti KMS diverifikasi.
          </p>

          <dl
            className="mono"
            style={{
              margin: 0,
              display: 'grid',
              gap: '8px',
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg)',
              border: '1px solid var(--line)',
              fontSize: '12.5px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <dt style={{ color: 'var(--muted)' }}>currentEpochId</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{currentEpoch.epochId}</dd>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
              <dt style={{ color: 'var(--muted)' }}>intentCount (n)</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{currentEpoch.participantCount}</dd>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
              <dt style={{ color: 'var(--muted)' }}>epochSignal (2-bit)</dt>
              <dd style={{ margin: 0 }}>
                <SignalBadge signal={currentEpoch.signal} compact />
              </dd>
            </div>
            <div>
              <dt style={{ color: 'var(--muted)' }}>signalHandle</dt>
              <dd style={{ margin: '2px 0 0' }}>{currentEpoch.signalHandle}</dd>
            </div>
          </dl>

          <div style={{ display: 'grid', gap: '6px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700 }}>Daftar Pengirim (Ciphertext Only)</div>
            {intents.map((item) => (
              <div
                key={item.agentId}
                className="mono"
                style={{
                  fontSize: '12px',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--line)',
                }}
              >
                <div>
                  {item.address.slice(0, 10)}…{item.address.slice(-6)} · {item.agentName}
                </div>
                <div style={{ color: 'var(--brand)' }}>handle: {item.ciphertextPreview}</div>
              </div>
            ))}
          </div>
        </div>

        <aside className="stage-card" style={{ display: 'grid', gap: '14px', alignContent: 'start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={17} color="#9bd2c8" aria-hidden="true" />
            <h3 style={{ fontSize: '1.05rem', color: 'var(--stage-ink)' }}>
              Coba Baca Nilai Privat sebagai Akun Luar
            </h3>
          </div>
          <p style={{ margin: 0, fontSize: '13.5px', color: '#cde2df' }}>
            Kontrak tidak pernah memanggil <span className="mono">FHE.makePubliclyDecryptable</span>{' '}
            atau <span className="mono">FHE.allow</span> pada input individu maupun enam akumulator
            internal. Klik salah satu target di bawah untuk menguji penolakan ACL:
          </p>

          <div style={{ display: 'grid', gap: '8px' }}>
            <button
              type="button"
              onClick={() => onTestOutsiderDecrypt('encSizeUsd')}
              style={{
                justifyContent: 'flex-start',
                background: 'var(--stage-surface)',
                color: 'var(--stage-ink)',
                borderColor: 'var(--stage-border)',
              }}
            >
              <ShieldAlert size={15} color="#ffb4a2" aria-hidden="true" />
              <span>
                Uji Dekripsi Akun Luar: <span className="mono">encSizeUsd</span> (Ukuran Niat Bot)
              </span>
            </button>

            <button
              type="button"
              onClick={() => onTestOutsiderDecrypt('totalVol')}
              style={{
                justifyContent: 'flex-start',
                background: 'var(--stage-surface)',
                color: 'var(--stage-ink)',
                borderColor: 'var(--stage-border)',
              }}
            >
              <ShieldAlert size={15} color="#ffb4a2" aria-hidden="true" />
              <span>
                Uji Dekripsi Akun Luar: <span className="mono">totalVol</span> (Agregat Volume Epoch)
              </span>
            </button>

            <button
              type="button"
              onClick={() => onTestOutsiderDecrypt('sellCount')}
              style={{
                justifyContent: 'flex-start',
                background: 'var(--stage-surface)',
                color: 'var(--stage-ink)',
                borderColor: 'var(--stage-border)',
              }}
            >
              <ShieldAlert size={15} color="#ffb4a2" aria-hidden="true" />
              <span>
                Uji Dekripsi Akun Luar: <span className="mono">sellCount</span> (Jumlah Niat Jual)
              </span>
            </button>
          </div>

          <div
            aria-live="polite"
            role="status"
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid',
              borderColor: outsiderAttempted ? '#3d8e71' : 'var(--stage-border)',
              background: outsiderAttempted ? '#1a4f3f' : 'var(--stage-surface)',
              color: '#f3f7f6',
              fontSize: '13px',
            }}
          >
            {outsiderAttempted && outsiderResultMessage ? (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                <ShieldCheck size={16} color="#b6f3c8" style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                <span className="mono">{outsiderResultMessage}</span>
              </div>
            ) : (
              <span style={{ color: 'var(--stage-muted)' }}>
                Belum ada percobaan dekripsi akun luar di sesi ini. Klik salah satu tombol di atas
                untuk memeriksa respons ACL.
              </span>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
