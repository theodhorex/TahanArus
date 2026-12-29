import { useState } from 'react';
import {
  ShieldOff,
  RotateCcw,
  Wallet,
  ArrowDownUp,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import type { MandatePanelProps } from '../lib/componentContracts.ts';
import { POOL_ASSET_LABELS } from '../lib/riskEngine.ts';
import { quoteSwap } from '../lib/poolMath.ts';
import type { BucketIndex } from '../lib/types.ts';
import { SignalBadge } from './SignalBadge.tsx';

function signalRuleCopy(signal: MandatePanelProps['effectiveSignal']): string {
  if (signal === 2) {
    return 'MERAH aktif: seluruh transaksi jual ditolak on-chain (CircuitBreakerRed). Pembelian penyeimbang dan withdrawAll() tetap lolos.';
  }
  if (signal === 1) {
    return 'KUNING aktif: batas efektif transaksi jual dipangkas 50% dari min(perTxCap, sisa harian).';
  }
  return 'HIJAU aktif: transaksi jual maupun beli diizinkan hingga 100% dari batas mandat aktif.';
}

export function MandatePanel({
  mode,
  effectiveSignal,
  mandate,
  reserves,
  balances,
  logs,
  onUpdateMandate,
  onExecuteTrade,
  onRevokeAgent,
  onRestoreMandate,
  onWithdrawAll,
}: MandatePanelProps) {
  const [market, setMarket] = useState<BucketIndex>(0);
  const [amountUnits, setAmountUnits] = useState<number>(40);
  const [isSell, setIsSell] = useState<boolean>(true);

  const remainingDaily = Math.max(0, mandate.dailyCap - mandate.spentToday);
  const baseCap = Math.min(mandate.perTxCap, remainingDaily);
  const effectiveSellCap =
    effectiveSignal === 2 ? 0 : effectiveSignal === 1 ? Math.floor(baseCap / 2) : baseCap;

  const activeReserve = reserves[market];
  const preview = activeReserve ? quoteSwap(activeReserve, amountUnits, isSell) : { outputUnits: 0, impactBps: 0 };

  return (
    <section aria-labelledby="mandate-heading" style={{ display: 'grid', gap: '18px' }}>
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
        <div style={{ display: 'grid', gap: '4px' }}>
          <p className="eyebrow">T20 · Brankas Mandat &amp; Pool Likuiditas</p>
          <h2 id="mandate-heading">
            Kendali Sesi Agen (<span className="mono">TahanArusVault</span>)
          </h2>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>
            {signalRuleCopy(effectiveSignal)}
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <SignalBadge signal={effectiveSignal} />
          <span className="mono" style={{ fontSize: '12px', color: 'var(--muted)' }}>
            {mode === 'local' ? 'Simulasi Lokal' : 'BSC Testnet (97)'}
          </span>
        </div>
      </div>

      <div className="grid-2">
        <div className="card" style={{ display: 'grid', gap: '14px', alignContent: 'start' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <div>
              <p className="eyebrow">Kontrol Pemilik Brankas</p>
              <h3 style={{ fontSize: '1.08rem' }}>Mandat Sesi &amp; Penarikan Darurat</h3>
            </div>
            <span
              className={`badge ${mandate.revoked ? 'badge-red' : 'badge-green'}`}
              role="status"
            >
              {mandate.revoked ? 'Dicabut (Revoked)' : 'Agen Aktif'}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '10px',
            }}
          >
            <div style={{ display: 'grid', gap: '4px' }}>
              <label htmlFor="mandate-pertx" style={{ fontSize: '12.5px', fontWeight: 600 }}>
                Batas per Transaksi (<span className="mono">perTxCap</span>)
              </label>
              <input
                id="mandate-pertx"
                type="number"
                min={1}
                max={10000}
                value={mandate.perTxCap}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    onUpdateMandate({ perTxCap: Math.floor(val) });
                  }
                }}
                className="mono"
                style={{
                  width: '100%',
                  minHeight: '38px',
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--line-strong)',
                  background: 'var(--bg)',
                }}
              />
            </div>

            <div style={{ display: 'grid', gap: '4px' }}>
              <label htmlFor="mandate-daily" style={{ fontSize: '12.5px', fontWeight: 600 }}>
                Batas Harian (<span className="mono">dailyCap</span>)
              </label>
              <input
                id="mandate-daily"
                type="number"
                min={1}
                max={100000}
                value={mandate.dailyCap}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    onUpdateMandate({ dailyCap: Math.floor(val) });
                  }
                }}
                className="mono"
                style={{
                  width: '100%',
                  minHeight: '38px',
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--line-strong)',
                  background: 'var(--bg)',
                }}
              />
            </div>
          </div>

          <div
            className="mono"
            style={{
              display: 'grid',
              gap: '4px',
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface-subtle)',
              border: '1px solid var(--line)',
              fontSize: '12.5px',
            }}
          >
            <div>
              Terpakai hari ini: <strong>{mandate.spentToday}</strong> unit · Sisa kuota:{' '}
              <strong>{remainingDaily}</strong> unit
            </div>
            <div>
              Batas efektif jual saat ini: <strong>{effectiveSellCap}</strong> unit · Beli tetap:{' '}
              <strong>{baseCap}</strong> unit
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {mandate.revoked ? (
              <button type="button" className="btn-primary" onClick={onRestoreMandate}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>Aktifkan Ulang Mandat</span>
              </button>
            ) : (
              <button type="button" className="btn-danger" onClick={onRevokeAgent}>
                <ShieldOff size={15} aria-hidden="true" />
                <span>Cabut Izin Agen (revokeAgent)</span>
              </button>
            )}

            <button type="button" className="btn-primary" onClick={onWithdrawAll}>
              <Wallet size={15} aria-hidden="true" />
              <span>Tarik Semua Saldo (withdrawAll)</span>
            </button>
          </div>
        </div>

        <div className="card" style={{ display: 'grid', gap: '14px', alignContent: 'start' }}>
          <div>
            <p className="eyebrow">Coba Eksekusi Agen</p>
            <h3 style={{ fontSize: '1.08rem' }}>Uji Jual vs Beli Penyeimbang di Pool</h3>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '10px',
            }}
          >
            <div style={{ display: 'grid', gap: '4px' }}>
              <label htmlFor="trade-market" style={{ fontSize: '12.5px', fontWeight: 600 }}>
                Pasar Aset
              </label>
              <select
                id="trade-market"
                value={market}
                onChange={(e) => setMarket(Number(e.target.value) as BucketIndex)}
                style={{
                  width: '100%',
                  minHeight: '38px',
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--line-strong)',
                  background: 'var(--bg)',
                  fontWeight: 600,
                }}
              >
                {POOL_ASSET_LABELS.map((sym, idx) => (
                  <option key={sym} value={idx}>
                    {idx}: {sym} / MockUSDC
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gap: '4px' }}>
              <label htmlFor="trade-amount" style={{ fontSize: '12.5px', fontWeight: 600 }}>
                Jumlah (unit)
              </label>
              <input
                id="trade-amount"
                type="number"
                min={1}
                max={10000}
                value={amountUnits}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAmountUnits(Number.isFinite(val) && val > 0 ? Math.floor(val) : 1);
                }}
                className="mono"
                style={{
                  width: '100%',
                  minHeight: '38px',
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--line-strong)',
                  background: 'var(--bg)',
                }}
              />
            </div>

            <div style={{ display: 'grid', gap: '4px' }}>
              <label htmlFor="trade-direction" style={{ fontSize: '12.5px', fontWeight: 600 }}>
                Arah Transaksi
              </label>
              <select
                id="trade-direction"
                value={isSell ? 'sell' : 'buy'}
                onChange={(e) => setIsSell(e.target.value === 'sell')}
                style={{
                  width: '100%',
                  minHeight: '38px',
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--line-strong)',
                  background: 'var(--bg)',
                  fontWeight: 600,
                }}
              >
                <option value="sell">Jual Aset (kena rem)</option>
                <option value="buy">Beli Penyeimbang (lolos MERAH)</option>
              </select>
            </div>
          </div>

          <div
            className="mono"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg)',
              border: '1px solid var(--line)',
              fontSize: '12.5px',
            }}
          >
            Pratinjau pool: estimasi hasil <strong>{preview.outputUnits.toFixed(2)}</strong> · dampak
            harga <strong>{preview.impactBps} bps</strong> ({(preview.impactBps / 100).toFixed(2)}
            %)
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => onExecuteTrade(market, amountUnits, isSell)}
            >
              <ArrowDownUp size={15} aria-hidden="true" />
              <span>
                {isSell
                  ? `Coba Jual ${amountUnits} ${POOL_ASSET_LABELS[market]}`
                  : `Beli Penyeimbang ${amountUnits} MockUSDC`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onExecuteTrade(market, 40, false)}
            >
              <span>Uji Beli 40 saat MERAH (A07)</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card" style={{ display: 'grid', gap: '10px' }}>
          <h3 style={{ fontSize: '1.05rem' }}>Saldo Brankas &amp; Cadangan 4 Pool</h3>
          <div className="mono" style={{ fontSize: '13px', fontWeight: 700 }}>
            MockUSDC di Brankas: {balances.usdc.toFixed(2)}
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
                  <th style={{ padding: '8px 6px' }}>Pasar</th>
                  <th style={{ padding: '8px 6px' }}>Saldo Brankas</th>
                  <th style={{ padding: '8px 6px' }}>Cadangan Dasar Pool</th>
                  <th style={{ padding: '8px 6px' }}>Cadangan MockUSDC</th>
                </tr>
              </thead>
              <tbody className="mono">
                {reserves.map((row, idx) => (
                  <tr key={row.symbol} style={{ borderBottom: '1px solid var(--line)' }}>
                    <td style={{ padding: '8px 6px', fontWeight: 700 }}>{row.symbol}</td>
                    <td style={{ padding: '8px 6px' }}>{balances.assets[idx].toFixed(2)}</td>
                    <td style={{ padding: '8px 6px' }}>{row.base.toFixed(2)}</td>
                    <td style={{ padding: '8px 6px' }}>{row.cash.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ display: 'grid', gap: '10px', alignContent: 'start' }}>
          <h3 style={{ fontSize: '1.05rem' }}>Riwayat Eksekusi &amp; Penolakan</h3>
          {logs.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--muted)' }}>
              Belum ada eksekusi di sesi ini. Coba kirim niat atau jalankan transaksi jual/beli di
              panel kiri.
            </p>
          ) : (
            <ul
              aria-live="polite"
              style={{
                listStyle: 'none',
                margin: 0,
                padding: 0,
                display: 'grid',
                gap: '8px',
                maxHeight: '260px',
                overflowY: 'auto',
              }}
            >
              {logs.map((entry) => (
                <li
                  key={entry.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--line)',
                    background:
                      entry.status === 'blocked'
                        ? 'var(--red-bg)'
                        : entry.status === 'warn'
                          ? 'var(--yellow-bg)'
                          : 'var(--bg)',
                    display: 'grid',
                    gap: '3px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontWeight: 700,
                      fontSize: '13px',
                      color:
                        entry.status === 'blocked'
                          ? 'var(--red-ink)'
                          : entry.status === 'warn'
                            ? 'var(--yellow-ink)'
                            : 'var(--green-ink)',
                    }}
                  >
                    {entry.status === 'blocked' ? (
                      <XCircle size={15} aria-hidden="true" />
                    ) : entry.status === 'warn' ? (
                      <AlertTriangle size={15} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 size={15} aria-hidden="true" />
                    )}
                    <span>{entry.title}</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--ink)' }}>{entry.detail}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
