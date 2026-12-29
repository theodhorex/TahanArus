import { ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react';
import type { PublicProofViewProps } from '../lib/componentContracts.ts';
import { CHAIN_97_DEPLOYMENT, hasLiveTestnetContracts } from '../contracts/addresses.ts';
import { bscScanAddressUrl, bscScanTxUrl } from '../lib/wagmi.ts';
import { SignalBadge } from './SignalBadge.tsx';

function formatAddressRow(label: string, addr: `0x${string}` | null) {
  return (
    <div
      key={label}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 0',
        borderBottom: '1px solid var(--line)',
      }}
    >
      <span style={{ fontWeight: 600, fontSize: '13.5px' }}>{label}</span>
      {addr ? (
        <a
          href={bscScanAddressUrl(addr)}
          target="_blank"
          rel="noreferrer"
          className="mono"
          style={{
            color: 'var(--brand)',
            fontSize: '12.5px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <span>{addr}</span>
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      ) : (
        <span className="mono" style={{ fontSize: '12.5px', color: 'var(--muted)' }}>
          Menunggu deployment BSC Testnet
        </span>
      )}
    </div>
  );
}

export function PublicProofView({
  epochHistory,
  activeSignal,
  signalExpiresAtSec,
  nowSec,
}: PublicProofViewProps) {
  const liveReady = hasLiveTestnetContracts();
  const ttlLeft =
    signalExpiresAtSec !== null ? Math.max(0, signalExpiresAtSec - nowSec) : null;

  return (
    <section aria-labelledby="proof-heading" style={{ display: 'grid', gap: '18px' }}>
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
          <p className="eyebrow">A14 · Layar Bukti Publik (Tanpa Login Dompet)</p>
          <h2 id="proof-heading">Status Kontrak Chain 97 &amp; Riwayat Sinyal Epoch</h2>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <SignalBadge signal={activeSignal} />
          <span className="mono" style={{ fontSize: '12.5px', color: 'var(--muted)' }}>
            {ttlLeft === null
              ? 'Belum ada sinyal terkunci'
              : ttlLeft > 0
                ? `Sisa TTL: ${ttlLeft} dtk`
                : 'TTL habis (otomatis HIJAU)'}
          </span>
        </div>
      </div>

      <div className="grid-2">
        <div className="card" style={{ display: 'grid', gap: '8px', alignContent: 'start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={17} color="var(--brand)" aria-hidden="true" />
            <h3 style={{ fontSize: '1.05rem' }}>Konfigurasi Jaringan BSC Testnet (ID 97)</h3>
          </div>
          <p style={{ margin: '0 0 6px', fontSize: '13.5px', color: 'var(--muted)' }}>
            Halaman ini tetap dapat dibuka juri dari sesi penyamaran tanpa menghubungkan dompet.
          </p>

          <div>
            {formatAddressRow('TahanArusMesh', CHAIN_97_DEPLOYMENT.mesh)}
            {formatAddressRow('TahanArusVault', CHAIN_97_DEPLOYMENT.vault)}
            {formatAddressRow('MockLiquidityPool', CHAIN_97_DEPLOYMENT.pool)}
            {formatAddressRow('ProbeSignal', CHAIN_97_DEPLOYMENT.probeSignal)}
            {formatAddressRow('cUSDCMock (Prasyarat chain 97)', CHAIN_97_DEPLOYMENT.cUsdcMock)}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '8px',
                paddingTop: '8px',
                fontSize: '12.5px',
              }}
            >
              <span style={{ fontWeight: 600 }}>Relayer Zama Testnet</span>
              <span className="mono" style={{ color: 'var(--muted)' }}>
                {CHAIN_97_DEPLOYMENT.relayerUrl}
              </span>
            </div>
          </div>
        </div>

        <div className="card" style={{ display: 'grid', gap: '12px', alignContent: 'start' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCheck2 size={17} color="var(--brand)" aria-hidden="true" />
            <h3 style={{ fontSize: '1.05rem' }}>Riwayat Epoch Tercatat ({epochHistory.length})</h3>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '13px',
              }}
            >
              <thead>
                <tr style={{ borderBottom: '1px solid var(--line-strong)', textAlign: 'left' }}>
                  <th style={{ padding: '8px 6px' }}>Epoch</th>
                  <th style={{ padding: '8px 6px' }}>Peserta</th>
                  <th style={{ padding: '8px 6px' }}>Sinyal</th>
                  <th style={{ padding: '8px 6px' }}>Bukti / Hash</th>
                </tr>
              </thead>
              <tbody>
                {[...epochHistory].reverse().map((row) => (
                  <tr key={row.epochId} style={{ borderBottom: '1px solid var(--line)' }}>
                    <td className="mono" style={{ padding: '8px 6px', fontWeight: 700 }}>
                      #{row.epochId}
                    </td>
                    <td className="mono" style={{ padding: '8px 6px' }}>
                      n={row.participantCount}
                    </td>
                    <td style={{ padding: '8px 6px' }}>
                      <SignalBadge signal={row.signal} compact />
                    </td>
                    <td className="mono" style={{ padding: '8px 6px', fontSize: '12px' }}>
                      {row.verifyTxHash ? (
                        liveReady ? (
                          <a
                            href={bscScanTxUrl(row.verifyTxHash)}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              color: 'var(--brand)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <span>
                              {row.verifyTxHash.slice(0, 10)}…{row.verifyTxHash.slice(-4)}
                            </span>
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        ) : (
                          <span>
                            Simulasi: {row.verifyTxHash.slice(0, 10)}…{row.verifyTxHash.slice(-4)}
                          </span>
                        )
                      ) : (
                        <span style={{ color: 'var(--muted)' }}>Fase: {row.phase}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
