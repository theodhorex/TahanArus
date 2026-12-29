import { AlertCircle, ExternalLink } from 'lucide-react';

export function HonestLimitsFooter() {
  return (
    <footer
      style={{
        marginTop: '36px',
        padding: '24px 0 36px',
        borderTop: '1px solid var(--line)',
        background: 'var(--surface)',
      }}
    >
      <div className="container-wide">
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div>
            <p className="eyebrow">Kejujuran Arsitektur &amp; Batasan</p>
            <h2 style={{ fontSize: '1.1rem', marginBottom: '10px' }}>
              Yang Dilindungi &amp; Yang Masih Terbuka
            </h2>
            <ul
              style={{
                margin: 0,
                paddingLeft: '18px',
                display: 'grid',
                gap: '6px',
                fontSize: '14px',
                color: 'var(--muted)',
              }}
            >
              <li>
                <strong>Ukuran himpunan kecil:</strong> bila hanya 2 bot mengirim niat di satu
                epoch dan lampu MERAH menyala, bot A bisa menduga niat bot B.
              </li>
              <li>
                <strong>Eksekusi pool ERC-20 publik:</strong> TahanArus melindungi{' '}
                <em>niat sebelum eksekusi</em> dari front-running MEV; swap yang lolos di pool
                publik tetap terlihat di rantai.
              </li>
              <li>
                <strong>Mode Simulasi Lokal vs BSC Testnet:</strong> angka di mode Simulasi Lokal
                memakai mesin TypeScript yang diverifikasi cocok dengan kontrak, bukan transaksi
                chain 97 sampai kontrak di-deploy.
              </li>
            </ul>
          </div>

          <div
            style={{
              background: 'var(--surface-subtle)',
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-md)',
              padding: '16px',
              fontSize: '13.5px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
              <AlertCircle size={16} aria-hidden="true" />
              <span>Referensi &amp; Kode Sumber</span>
            </div>
            <p style={{ margin: '8px 0 12px', color: 'var(--muted)' }}>
              Terinspirasi dari <span className="mono">AgentShield</span> dan{' '}
              <span className="mono">empruy</span> (yeheskieltame). Dibangun untuk BNB Smart Chain
              Testnet (chain ID 97) dengan Zama <span className="mono">@fhevm/solidity</span>.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              <a
                href="https://github.com/theodhorex/TahanArus"
                target="_blank"
                rel="noreferrer"
                style={{
                  color: 'var(--brand)',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <span>Repositori GitHub</span>
                <ExternalLink size={14} aria-hidden="true" />
              </a>
              <a
                href="https://testnet.bscscan.com/"
                target="_blank"
                rel="noreferrer"
                style={{
                  color: 'var(--brand)',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <span>BscScan Testnet</span>
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
