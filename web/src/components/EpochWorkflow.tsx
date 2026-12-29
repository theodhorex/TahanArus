import { Clock, KeyRound, CheckCircle, SkipForward, TimerOff, Loader2 } from 'lucide-react';
import type { EpochWorkflowProps } from '../lib/componentContracts.ts';
import { EPOCH_DURATION_SEC } from '../lib/riskEngine.ts';
import { SignalBadge } from './SignalBadge.tsx';

function phaseLabel(phase: EpochWorkflowProps['currentEpoch']['phase']): string {
  if (phase === 'open') return 'Terbuka (Menerima Niat)';
  if (phase === 'closed_pending_kms') return 'Tertutup · Menunggu Bukti KMS';
  return 'Terverifikasi KMS';
}

export function EpochWorkflow({
  mode,
  currentEpoch,
  evaluation,
  nowSec,
  isRelayerWaiting,
  onCloseEpoch,
  onFetchKmsProof,
  onVerifySignal,
  onAdvanceEpoch,
  onFastForwardTtl,
}: EpochWorkflowProps) {
  const epochElapsed = Math.max(0, nowSec - currentEpoch.startedAtSec);
  const epochRemaining = Math.max(0, EPOCH_DURATION_SEC - epochElapsed);
  const ttlRemaining =
    currentEpoch.expiresAtSec !== null ? Math.max(0, currentEpoch.expiresAtSec - nowSec) : null;

  const canClose = currentEpoch.phase === 'open';
  const canFetchKms =
    currentEpoch.phase === 'closed_pending_kms' && !currentEpoch.kmsProof && !isRelayerWaiting;
  const canVerify =
    currentEpoch.phase === 'closed_pending_kms' && Boolean(currentEpoch.kmsProof);
  const canAdvance = currentEpoch.phase === 'verified';
  const canFastForwardTtl =
    currentEpoch.phase === 'verified' && ttlRemaining !== null && ttlRemaining > 0;

  return (
    <section
      aria-labelledby="epoch-heading"
      className="card"
      style={{ display: 'grid', gap: '16px' }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div>
          <p className="eyebrow">T19 · Proses Epoch &amp; Bukti KMS</p>
          <h2 id="epoch-heading">
            Alur Penutupan Epoch #{currentEpoch.epochId} hingga Verifikasi 2-Bit
          </h2>
        </div>
        <SignalBadge signal={currentEpoch.phase === 'verified' ? currentEpoch.signal : evaluation.signal} />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px',
        }}
      >
        <div
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--line)',
            background: 'var(--bg)',
          }}
        >
          <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600 }}>Fase Epoch</div>
          <div style={{ fontWeight: 700, marginTop: '4px' }}>{phaseLabel(currentEpoch.phase)}</div>
        </div>

        <div
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--line)',
            background: 'var(--bg)',
          }}
        >
          <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600 }}>
            Peserta Publik (n)
          </div>
          <div className="mono" style={{ fontWeight: 700, marginTop: '4px' }}>
            n = {currentEpoch.participantCount} agen{' '}
            {currentEpoch.participantCount < 2 ? '(< kuorum 2)' : '(memenuhi kuorum)'}
          </div>
        </div>

        <div
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--line)',
            background: 'var(--bg)',
          }}
        >
          <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600 }}>
            Jendela Epoch / Sisa TTL
          </div>
          <div className="mono" style={{ fontWeight: 700, marginTop: '4px' }}>
            {currentEpoch.phase === 'open'
              ? `Jendela: ${epochRemaining} dtk`
              : ttlRemaining !== null
                ? `TTL Sinyal: ${ttlRemaining} dtk`
                : 'Menunggu pengesahan'}
          </div>
        </div>

        <div
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--line)',
            background: 'var(--bg)',
          }}
        >
          <div style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 600 }}>
            Jeda Relayer Zama
          </div>
          <div className="mono" style={{ fontWeight: 700, marginTop: '4px' }}>
            {isRelayerWaiting
              ? 'Meminta bukti KMS…'
              : currentEpoch.relayerWaitMs !== null
                ? `${currentEpoch.relayerWaitMs} ms (${mode === 'local' ? 'simulasi' : 'testnet'})`
                : 'Belum diminta'}
          </div>
        </div>
      </div>

      {isRelayerWaiting && (
        <div
          role="status"
          aria-live="polite"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--yellow-bg)',
            border: '1px solid var(--yellow-border)',
            color: 'var(--yellow-ink)',
            fontSize: '13.5px',
            fontWeight: 600,
          }}
        >
          <Loader2 size={16} aria-hidden="true" />
          <span>
            Menunggu tanda tangan KMS relayer untuk sinyal 2-bit. Tidak perlu memanggil
            closeEpoch() dua kali.
          </span>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <button type="button" className="btn-primary" disabled={!canClose} onClick={onCloseEpoch}>
          <Clock size={15} aria-hidden="true" />
          <span>1. Tutup Epoch</span>
        </button>

        <button type="button" disabled={!canFetchKms} onClick={onFetchKmsProof}>
          <KeyRound size={15} aria-hidden="true" />
          <span>2. Minta Bukti KMS (publicDecrypt)</span>
        </button>

        <button type="button" className="btn-primary" disabled={!canVerify} onClick={onVerifySignal}>
          <CheckCircle size={15} aria-hidden="true" />
          <span>3. Verifikasi Sinyal (checkSignatures)</span>
        </button>

        <button type="button" disabled={!canAdvance} onClick={onAdvanceEpoch}>
          <SkipForward size={15} aria-hidden="true" />
          <span>Majukan ke Epoch #{currentEpoch.epochId + 1}</span>
        </button>

        <button type="button" disabled={!canFastForwardTtl} onClick={onFastForwardTtl}>
          <TimerOff size={15} aria-hidden="true" />
          <span>Simulasi Lewati TTL 180 dtk (A09)</span>
        </button>
      </div>

      <div
        className="mono"
        style={{
          display: 'grid',
          gap: '6px',
          padding: '12px',
          borderRadius: 'var(--radius-md)',
          background: 'var(--surface-subtle)',
          border: '1px solid var(--line)',
          fontSize: '12.5px',
        }}
      >
        <div>signalHandle: {currentEpoch.signalHandle}</div>
        <div>
          kmsProof: {currentEpoch.kmsProof ? currentEpoch.kmsProof : 'Belum diambil dari relayer'}
        </div>
        <div>
          closeTx: {currentEpoch.closeTxHash ?? 'Belum dikirim'} · verifyTx:{' '}
          {currentEpoch.verifyTxHash ?? 'Belum diverifikasi'}
        </div>
      </div>
    </section>
  );
}
