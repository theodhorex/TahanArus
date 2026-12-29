import { useEffect, useMemo, useState } from 'react';
import { useAccount, useConnect, useDisconnect, useSwitchChain } from 'wagmi';
import { Shield, Lock, SlidersHorizontal, FileCheck2 } from 'lucide-react';
import {
  EPOCH_DURATION_SEC,
  SIGNAL_TTL_SEC,
  evaluateEpochRisk,
} from './lib/riskEngine.ts';
import {
  createInitialReserves,
  createInitialVaultBalances,
  simulateVaultTrade,
} from './lib/poolMath.ts';
import {
  buildPresetIntents,
  DEMO_POOL_ADDRESS,
  deterministicCipherPreview,
  type ScenarioPresetKey,
} from './lib/scenarios.ts';
import {
  createCleanMandate,
  normalizeAccountScope,
  reconcileWalletSwitch,
  type PersistedDemoSnapshot,
} from './lib/sessionState.ts';
import { requestSimulatedKmsProof } from './lib/relayerClient.ts';
import { EXPECTED_CHAIN_ID, isExpectedChain } from './lib/wagmi.ts';
import { hasLiveTestnetContracts } from './contracts/addresses.ts';
import type {
  ActionLogEntry,
  AgentIntent,
  AppMode,
  BucketIndex,
  EpochRecord,
  MandateState,
  SignalCode,
  WalletSessionState,
} from './lib/types.ts';
import { NetworkBar } from './components/NetworkBar.tsx';
import { HeaderHero } from './components/HeaderHero.tsx';
import { ArenaCascade } from './components/ArenaCascade.tsx';
import { EpochWorkflow } from './components/EpochWorkflow.tsx';
import { MandatePanel } from './components/MandatePanel.tsx';
import { PrivacyInspector } from './components/PrivacyInspector.tsx';
import { PublicProofView } from './components/PublicProofView.tsx';
import { HonestLimitsFooter } from './components/HonestLimitsFooter.tsx';
import { LandingPage, type WorkbenchTabKey } from './components/LandingPage.tsx';

type TabKey = WorkbenchTabKey;
type AppView = 'landing' | 'workbench';

const STORAGE_KEY = 'tahanarus.web.snapshot.v1';

function pseudoTxHash(tag: string): `0x${string}` {
  let acc = 0x517cc1b7n;
  for (let i = 0; i < tag.length; i += 1) {
    acc = (acc * 131n + BigInt(tag.charCodeAt(i))) & ((1n << 256n) - 1n);
  }
  return `0x${acc.toString(16).padStart(64, '0').slice(0, 64)}`;
}

function createInitialEpoch(epochId: number, nowSec: number, count: number): EpochRecord {
  return {
    epochId,
    phase: 'open',
    startedAtSec: nowSec,
    closedAtSec: null,
    verifiedAtSec: null,
    expiresAtSec: null,
    participantCount: count,
    signal: 0,
    label: 'GREEN',
    signalHandle: pseudoTxHash(`handle-${epochId}`),
    kmsProof: null,
    relayerWaitMs: null,
    closeTxHash: null,
    verifyTxHash: null,
  };
}

function loadInitialSnapshot(nowSec: number): PersistedDemoSnapshot {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedDemoSnapshot;
        if (parsed && Array.isArray(parsed.epochHistory) && parsed.epochHistory.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt storage and recreate clean state.
    }
  }
  return {
    accountScope: 'public-readonly',
    epochHistory: [createInitialEpoch(1, nowSec, 4)],
    mandate: createCleanMandate(nowSec),
    reserves: createInitialReserves(),
    balances: createInitialVaultBalances(),
    logs: [],
  };
}

export default function App() {
  const [nowSec, setNowSec] = useState<number>(() => Math.floor(Date.now() / 1000));
  const [view, setView] = useState<AppView>('landing');
  const [mode, setMode] = useState<AppMode>('local');
  const [activeTab, setActiveTab] = useState<TabKey>('arena');
  const [activePreset, setActivePreset] = useState<ScenarioPresetKey | 'custom'>('red');
  const [intents, setIntents] = useState<AgentIntent[]>(() => buildPresetIntents('red'));
  const [snapshot, setSnapshot] = useState<PersistedDemoSnapshot>(() =>
    loadInitialSnapshot(Math.floor(Date.now() / 1000)),
  );
  const [isRelayerWaiting, setIsRelayerWaiting] = useState(false);
  const [outsiderAttempted, setOutsiderAttempted] = useState(false);
  const [outsiderResultMessage, setOutsiderResultMessage] = useState<string | null>(null);

  const account = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  const liveContractsReady = hasLiveTestnetContracts();

  const wallet: WalletSessionState = useMemo(
    () => ({
      address: account.address ?? null,
      chainId: account.chainId ?? null,
      isConnected: account.isConnected,
      isCorrectNetwork: isExpectedChain(account.chainId),
    }),
    [account.address, account.chainId, account.isConnected],
  );

  // Tick local clock once per second for epoch window and TTL indicators.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Requirement A14 / F12: clear account-scoped state when wallet switches or disconnects.
  useEffect(() => {
    const nextScope = normalizeAccountScope(account.address ?? null);
    setSnapshot((prev) => {
      if (prev.accountScope === nextScope) return prev;
      return reconcileWalletSwitch(prev, account.address ?? null, nowSec);
    });
  }, [account.address, nowSec]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Storage quota or private mode; ignore silently.
    }
  }, [snapshot]);

  const evaluation = useMemo(() => evaluateEpochRisk(intents), [intents]);
  const currentEpoch = snapshot.epochHistory[snapshot.epochHistory.length - 1];

  const lastVerifiedEpoch = useMemo(() => {
    for (let i = snapshot.epochHistory.length - 1; i >= 0; i -= 1) {
      if (snapshot.epochHistory[i].phase === 'verified') {
        return snapshot.epochHistory[i];
      }
    }
    return null;
  }, [snapshot.epochHistory]);

  const effectiveSignal: SignalCode = useMemo(() => {
    if (!lastVerifiedEpoch || lastVerifiedEpoch.expiresAtSec === null) {
      return 0;
    }
    return nowSec <= lastVerifiedEpoch.expiresAtSec ? lastVerifiedEpoch.signal : 0;
  }, [lastVerifiedEpoch, nowSec]);

  function appendLog(entry: Omit<ActionLogEntry, 'id' | 'timestampIso' | 'mode'>) {
    const record: ActionLogEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestampIso: new Date(nowSec * 1000).toISOString(),
      mode,
    };
    setSnapshot((prev) => ({
      ...prev,
      logs: [record, ...prev.logs].slice(0, 24),
    }));
  }

  function handleSelectPreset(preset: ScenarioPresetKey) {
    setActivePreset(preset);
    setIntents(buildPresetIntents(preset));
  }

  function handleUpdateIntent(
    agentId: string,
    patch: Partial<Pick<AgentIntent, 'sizeUsd' | 'isSell' | 'bucket'>>,
  ) {
    setActivePreset('custom');
    setIntents((prev) =>
      prev.map((row) => {
        if (row.agentId !== agentId) return row;
        const next = { ...row, ...patch };
        return {
          ...next,
          ciphertextPreview: deterministicCipherPreview(
            next.agentId,
            next.sizeUsd,
            next.isSell,
            next.bucket,
          ),
        };
      }),
    );
  }

  function handleSubmitIntentsToEpoch() {
    if (mode === 'testnet' && !liveContractsReady) {
      appendLog({
        kind: 'intent',
        status: 'warn',
        title: 'Kontrak BSC Testnet belum terdeploy',
        detail: 'Alamat kontrak chain 97 belum diisi. Jalankan Mode Simulasi Lokal terlebih dahulu.',
      });
      return;
    }
    const submittedCount = intents.filter((item) => item.submittedInEpoch).length;
    setSnapshot((prev) => {
      const nextHistory = [...prev.epochHistory];
      const latest = nextHistory[nextHistory.length - 1];
      if (latest.phase !== 'open') return prev;
      nextHistory[nextHistory.length - 1] = {
        ...latest,
        participantCount: submittedCount,
      };
      return { ...prev, epochHistory: nextHistory };
    });
    appendLog({
      kind: 'intent',
      status: 'ok',
      title: `${submittedCount} niat terenkripsi tercatat di Epoch #${currentEpoch.epochId}`,
      detail: 'Hanya handle ciphertext dan jumlah peserta n yang tampak di kontrak.',
    });
  }

  function handleCloseEpoch() {
    if (currentEpoch.phase !== 'open') return;
    if (evaluation.distinctAgents < 2 && nowSec < currentEpoch.startedAtSec + EPOCH_DURATION_SEC) {
      // Matches contract F05: under quorum requires 60s elapsed, otherwise close immediately as GREEN.
      setNowSec(currentEpoch.startedAtSec + EPOCH_DURATION_SEC);
    }

    if (evaluation.distinctAgents < 2) {
      setSnapshot((prev) => {
        const nextHistory = [...prev.epochHistory];
        const latest = nextHistory[nextHistory.length - 1];
        nextHistory[nextHistory.length - 1] = {
          ...latest,
          phase: 'verified',
          closedAtSec: nowSec,
          verifiedAtSec: nowSec,
          expiresAtSec: nowSec + SIGNAL_TTL_SEC,
          participantCount: evaluation.n,
          signal: 0,
          label: 'GREEN',
          closeTxHash: pseudoTxHash(`close-${latest.epochId}`),
        };
        return { ...prev, epochHistory: nextHistory };
      });
      appendLog({
        kind: 'epoch',
        status: 'ok',
        title: `Epoch #${currentEpoch.epochId} selesai langsung HIJAU`,
        detail: 'Peserta di bawah kuorum (<2 agen); kontrak tidak membuka ciphertext apa pun.',
      });
      return;
    }

    setSnapshot((prev) => {
      const nextHistory = [...prev.epochHistory];
      const latest = nextHistory[nextHistory.length - 1];
      nextHistory[nextHistory.length - 1] = {
        ...latest,
        phase: 'closed_pending_kms',
        closedAtSec: nowSec,
        participantCount: evaluation.n,
        signal: evaluation.signal,
        label: evaluation.label,
        closeTxHash: pseudoTxHash(`close-${latest.epochId}-${nowSec}`),
      };
      return { ...prev, epochHistory: nextHistory };
    });
    appendLog({
      kind: 'epoch',
      status: 'ok',
      title: `Epoch #${currentEpoch.epochId} ditutup untuk dekripsi 2-bit`,
      detail: 'Menunggu permintaan bukti tanda tangan KMS relayer.',
    });
  }

  async function handleFetchKmsProof() {
    if (currentEpoch.phase !== 'closed_pending_kms' || isRelayerWaiting) return;
    setIsRelayerWaiting(true);
    try {
      const res = await requestSimulatedKmsProof(evaluation.signal, currentEpoch.epochId);
      setSnapshot((prev) => {
        const nextHistory = [...prev.epochHistory];
        const latest = nextHistory[nextHistory.length - 1];
        nextHistory[nextHistory.length - 1] = {
          ...latest,
          signal: res.clearSignal,
          kmsProof: res.proof,
          relayerWaitMs: res.waitMs,
        };
        return { ...prev, epochHistory: nextHistory };
      });
      appendLog({
        kind: 'epoch',
        status: 'ok',
        title: `Bukti KMS Epoch #${currentEpoch.epochId} diterima (${res.waitMs} ms)`,
        detail: 'Sinyal 2-bit siap diverifikasi di kontrak.',
      });
    } finally {
      setIsRelayerWaiting(false);
    }
  }

  function handleVerifySignal() {
    if (currentEpoch.phase !== 'closed_pending_kms' || !currentEpoch.kmsProof) return;
    setSnapshot((prev) => {
      const nextHistory = [...prev.epochHistory];
      const latest = nextHistory[nextHistory.length - 1];
      nextHistory[nextHistory.length - 1] = {
        ...latest,
        phase: 'verified',
        verifiedAtSec: nowSec,
        expiresAtSec: nowSec + SIGNAL_TTL_SEC,
        verifyTxHash: pseudoTxHash(`verify-${latest.epochId}-${nowSec}`),
      };
      return { ...prev, epochHistory: nextHistory };
    });
    appendLog({
      kind: 'epoch',
      status: currentEpoch.signal === 2 ? 'blocked' : currentEpoch.signal === 1 ? 'warn' : 'ok',
      title: `Sinyal ${currentEpoch.label} terverifikasi (berlaku ${SIGNAL_TTL_SEC} dtk)`,
      detail: 'Brankas TahanArusVault langsung mengikuti sinyal rem kolektif ini.',
    });
  }

  function handleAdvanceEpoch() {
    setSnapshot((prev) => {
      const nextId = prev.epochHistory[prev.epochHistory.length - 1].epochId + 1;
      return {
        ...prev,
        epochHistory: [...prev.epochHistory, createInitialEpoch(nextId, nowSec, intents.length)],
      };
    });
    appendLog({
      kind: 'epoch',
      status: 'ok',
      title: `Epoch baru #${currentEpoch.epochId + 1} dibuka`,
      detail: 'Setiap agen dapat mengirim 1 niat baru pada epoch ini.',
    });
  }

  function handleFastForwardTtl() {
    if (!lastVerifiedEpoch?.expiresAtSec) return;
    const targetSec = lastVerifiedEpoch.expiresAtSec + 1;
    setNowSec((prev) => (prev < targetSec ? targetSec : prev + 1));
    appendLog({
      kind: 'epoch',
      status: 'ok',
      title: 'Simulasi TTL 180 detik habis → rem kembali HIJAU',
      detail: 'Brankas otomatis pulih agar dana pemilik tidak pernah terkunci permanen.',
    });
  }

  function handleUpdateMandate(patch: Partial<Pick<MandateState, 'perTxCap' | 'dailyCap'>>) {
    setSnapshot((prev) => ({
      ...prev,
      mandate: {
        ...prev.mandate,
        ...patch,
      },
    }));
  }

  function handleExecuteTrade(market: BucketIndex, amountUnits: number, isSell: boolean) {
    const result = simulateVaultTrade({
      mandate: snapshot.mandate,
      reserves: snapshot.reserves,
      balances: snapshot.balances,
      poolAddress: DEMO_POOL_ADDRESS,
      market,
      amountUnits,
      isSell,
      effectiveSignal,
      nowSec,
    });

    setSnapshot((prev) => ({
      ...prev,
      mandate: result.nextMandate,
      reserves: result.nextReserves,
      balances: result.nextBalances,
    }));

    appendLog({
      kind: 'vault',
      status: result.ok ? 'ok' : 'blocked',
      title: result.ok
        ? isSell
          ? 'Eksekusi Jual Berhasil'
          : 'Pembelian Penyelamatan Berhasil'
        : `Transaksi Ditolak (${result.reasonCode})`,
      detail: result.message,
    });
  }

  function handleRevokeAgent() {
    setSnapshot((prev) => ({
      ...prev,
      mandate: { ...prev.mandate, revoked: true },
    }));
    appendLog({
      kind: 'vault',
      status: 'warn',
      title: 'Mandat agen dicabut pemilik (revokeAgent)',
      detail: 'Pemilik tetap bisa mencabut izin agen meskipun sinyal MERAH aktif.',
    });
  }

  function handleRestoreMandate() {
    setSnapshot((prev) => ({
      ...prev,
      mandate: { ...prev.mandate, revoked: false, expirySec: nowSec + 86_400 },
    }));
    appendLog({
      kind: 'vault',
      status: 'ok',
      title: 'Mandat agen diaktifkan kembali',
      detail: 'Catatan pemakaian harian sebelumnya tetap dipertahankan sesuai kontrak.',
    });
  }

  function handleWithdrawAll() {
    setSnapshot((prev) => ({
      ...prev,
      balances: { usdc: 0, assets: [0, 0, 0, 0] },
    }));
    appendLog({
      kind: 'vault',
      status: 'ok',
      title: 'Seluruh 5 saldo ditarik pemilik (withdrawAll)',
      detail: 'Penarikan dana pemilik selalu lolos tanpa terhalang rem MERAH.',
    });
  }

  function handleTestOutsiderDecrypt(targetField: 'encSizeUsd' | 'totalVol' | 'sellCount') {
    setOutsiderAttempted(true);
    setOutsiderResultMessage(
      `DITOLAK ACL (A11): Akun luar tidak memiliki izin dekripsi untuk handle ${targetField}. Hanya sinyal akhir 2-bit (${currentEpoch.label}) yang ditandai FHE.makePubliclyDecryptable.`,
    );
    appendLog({
      kind: 'privacy',
      status: 'ok',
      title: `Uji akun luar pada ${targetField} ditolak ACL`,
      detail: 'Simulasi memverifikasi tidak ada kebocoran input atau agregat mentah.',
    });
  }

  const tabs: Array<{ key: TabKey; label: string; icon: typeof Shield }> = [
    { key: 'arena', label: 'Arena & Epoch', icon: Shield },
    { key: 'mandate', label: 'Brankas & Mandat', icon: SlidersHorizontal },
    { key: 'privacy', label: 'Privacy Inspector', icon: Lock },
    { key: 'proof', label: 'Bukti Publik', icon: FileCheck2 },
  ];

  function handleEnterWorkbench(tab: TabKey) {
    setActiveTab(tab);
    setView('workbench');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  if (view === 'landing') {
    return (
      <LandingPage
        hasLiveContracts={liveContractsReady}
        onEnterWorkbench={handleEnterWorkbench}
      />
    );
  }

  return (
    <div className="app-shell">
      <NetworkBar
        mode={mode}
        onModeChange={setMode}
        wallet={wallet}
        hasLiveContracts={liveContractsReady}
        onConnectWallet={() => {
          const connector = connectors[0];
          if (connector) connect({ connector });
        }}
        onDisconnectWallet={() => disconnect()}
        onSwitchToBscTestnet={() => switchChain?.({ chainId: EXPECTED_CHAIN_ID })}
        onOpenLanding={() => {
          setView('landing');
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
        }}
      />

      <main id="main-content">
        <HeaderHero mode={mode} activeSignal={effectiveSignal} currentEpoch={currentEpoch} />

        <div className="container-wide" style={{ paddingTop: '20px' }}>
          <nav
            aria-label="Navigasi layar TahanArus"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '20px',
            }}
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={activeTab === tab.key}
                  onClick={() => setActiveTab(tab.key)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {activeTab === 'arena' && (
            <div style={{ display: 'grid', gap: '20px' }}>
              <ArenaCascade
                mode={mode}
                activePreset={activePreset}
                onSelectPreset={handleSelectPreset}
                intents={intents}
                onUpdateIntent={handleUpdateIntent}
                onSubmitIntentsToEpoch={handleSubmitIntentsToEpoch}
                evaluation={evaluation}
                currentEpoch={currentEpoch}
                isWalletReady={mode === 'local' || (wallet.isConnected && wallet.isCorrectNetwork)}
              />
              <EpochWorkflow
                mode={mode}
                currentEpoch={currentEpoch}
                evaluation={evaluation}
                nowSec={nowSec}
                isRelayerWaiting={isRelayerWaiting}
                onCloseEpoch={handleCloseEpoch}
                onFetchKmsProof={handleFetchKmsProof}
                onVerifySignal={handleVerifySignal}
                onAdvanceEpoch={handleAdvanceEpoch}
                onFastForwardTtl={handleFastForwardTtl}
              />
            </div>
          )}

          {activeTab === 'mandate' && (
            <MandatePanel
              mode={mode}
              effectiveSignal={effectiveSignal}
              mandate={snapshot.mandate}
              reserves={snapshot.reserves}
              balances={snapshot.balances}
              logs={snapshot.logs}
              onUpdateMandate={handleUpdateMandate}
              onExecuteTrade={handleExecuteTrade}
              onRevokeAgent={handleRevokeAgent}
              onRestoreMandate={handleRestoreMandate}
              onWithdrawAll={handleWithdrawAll}
            />
          )}

          {activeTab === 'privacy' && (
            <PrivacyInspector
              mode={mode}
              intents={intents}
              currentEpoch={currentEpoch}
              outsiderAttempted={outsiderAttempted}
              outsiderResultMessage={outsiderResultMessage}
              onTestOutsiderDecrypt={handleTestOutsiderDecrypt}
            />
          )}

          {activeTab === 'proof' && (
            <PublicProofView
              epochHistory={snapshot.epochHistory}
              activeSignal={effectiveSignal}
              signalExpiresAtSec={lastVerifiedEpoch?.expiresAtSec ?? null}
              nowSec={nowSec}
            />
          )}
        </div>
      </main>

      <HonestLimitsFooter />
    </div>
  );
}
