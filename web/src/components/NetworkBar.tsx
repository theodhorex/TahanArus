import { AlertTriangle, PlugZap, Unplug, Cpu, Globe, ArrowLeft } from 'lucide-react';
import type { NetworkBarProps } from '../lib/componentContracts.ts';
import { EXPECTED_CHAIN_ID } from '../lib/wagmi.ts';

function shortAddress(address: `0x${string}`): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function NetworkBar({
  mode,
  onModeChange,
  wallet,
  hasLiveContracts,
  onConnectWallet,
  onDisconnectWallet,
  onSwitchToBscTestnet,
  onOpenLanding,
}: NetworkBarProps & { onOpenLanding?: () => void }) {
  const showWrongChainWarning = wallet.isConnected && !wallet.isCorrectNetwork;
  const showMissingDeployNotice = mode === 'testnet' && !hasLiveContracts;

  return (
    <header
      className="network-header"
      style={{
        background: 'var(--surface)',
        borderBottom: '1px solid var(--line)',
        position: 'sticky',
        top: 0,
        zIndex: 20,
      }}
    >
      <div
        className="container-wide"
        style={{
          paddingTop: '12px',
          paddingBottom: '12px',
          display: 'grid',
          gap: '10px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {onOpenLanding && (
              <button
                type="button"
                onClick={onOpenLanding}
                aria-label="Kembali ke halaman beranda"
                style={{ padding: '7px 11px', minHeight: '36px', fontSize: '13px' }}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>Beranda</span>
              </button>
            )}
            <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#0e1f1c" />
              <rect x="6" y="14.5" width="7" height="3" rx="1.5" fill="#f4d898" />
              <rect x="15" y="7" width="3" height="18" rx="1.5" fill="#e7bd64" />
              <rect x="20" y="10.5" width="6.5" height="2.6" rx="1.3" fill="#e7bd64" />
              <rect x="20" y="18.9" width="4.2" height="2.6" rx="1.3" fill="#a56e36" />
            </svg>
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: '1.1rem',
                  lineHeight: 1.1,
                }}
              >
                TahanArus
              </div>
              <div className="mono" style={{ fontSize: '11px', color: 'var(--muted)' }}>
                Zama FHEVM · BSC Testnet ({EXPECTED_CHAIN_ID})
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div
              role="group"
              aria-label="Pilih mode aplikasi"
              style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}
            >
              <button
                type="button"
                aria-pressed={mode === 'local'}
                onClick={() => onModeChange('local')}
              >
                <Cpu size={14} aria-hidden="true" />
                <span>Simulasi Lokal</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'testnet'}
                onClick={() => onModeChange('testnet')}
              >
                <Globe size={14} aria-hidden="true" />
                <span>Demo Testnet BSC</span>
              </button>
            </div>

            {wallet.isConnected && wallet.address ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                <span
                  className="mono"
                  style={{
                    fontSize: '12.5px',
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--line)',
                  }}
                >
                  {shortAddress(wallet.address)} · chain {wallet.chainId ?? '?'}
                </span>
                <button type="button" onClick={onDisconnectWallet}>
                  <Unplug size={14} aria-hidden="true" />
                  <span>Putuskan</span>
                </button>
              </div>
            ) : (
              <button type="button" className="btn-primary" onClick={onConnectWallet}>
                <PlugZap size={15} aria-hidden="true" />
                <span>Hubungkan Dompet</span>
              </button>
            )}
          </div>
        </div>

        {showWrongChainWarning && (
          <div
            role="alert"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--red-bg)',
              border: '1px solid var(--red-border)',
              color: 'var(--red-ink)',
              fontSize: '13.5px',
              fontWeight: 600,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={16} aria-hidden="true" />
              <span>
                Jaringan dompet berada di chain {wallet.chainId}. Pindah ke BNB Smart Chain Testnet
                (ID {EXPECTED_CHAIN_ID}) untuk melanjutkan transaksi testnet.
              </span>
            </div>
            <button type="button" className="btn-danger" onClick={onSwitchToBscTestnet}>
              Pindah ke BSC Testnet ({EXPECTED_CHAIN_ID})
            </button>
          </div>
        )}

        {showMissingDeployNotice && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--yellow-bg)',
              border: '1px solid var(--yellow-border)',
              color: 'var(--yellow-ink)',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            <AlertTriangle size={15} aria-hidden="true" />
            <span>
              Mode Testnet BSC dipilih, namun alamat kontrak chain {EXPECTED_CHAIN_ID} belum
              terpasang. Gunakan Mode Simulasi Lokal untuk mencoba alur penuh sekarang.
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
