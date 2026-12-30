import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  FileCheck2,
  LayoutGrid,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { BUCKET_LABELS, evaluateEpochRisk } from '../lib/riskEngine.ts';
import { buildPresetIntents, type ScenarioPresetKey } from '../lib/scenarios.ts';
import type { SignalCode } from '../lib/types.ts';
import { EnergyFibresCanvas } from './EnergyFibresCanvas.tsx';

export type WorkbenchTabKey = 'arena' | 'mandate' | 'privacy' | 'proof';

interface LandingPageProps {
  hasLiveContracts: boolean;
  onEnterWorkbench: (tab: WorkbenchTabKey) => void;
}

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useAnimatedNumber(target: number, reducedMotion: boolean, durationMs = 280): number {
  const [display, setDisplay] = useState<number>(target);
  const currentRef = useRef<number>(target);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = target;
      setDisplay(target);
      return undefined;
    }
    const startVal = currentRef.current;
    if (startVal === target) return undefined;

    let raf = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [durationMs, reducedMotion, target]);

  return display;
}

interface ScrambleTextProps {
  text: string;
  play: boolean;
  delayMs?: number;
  reducedMotion: boolean;
}

function ScrambleText({ text, play, delayMs = 0, reducedMotion }: ScrambleTextProps) {
  const [resolvedCount, setResolvedCount] = useState<number>(() =>
    reducedMotion ? text.length : 0,
  );
  const [seed, setSeed] = useState<number>(0);

  useEffect(() => {
    if (reducedMotion) {
      setResolvedCount(text.length);
      return undefined;
    }
    if (!play) {
      setResolvedCount(0);
      return undefined;
    }

    let timer = 0;
    const startTime = performance.now();
    const totalMs = Math.min(360, Math.max(180, text.length * 14));

    const step = () => {
      const elapsed = performance.now() - startTime - delayMs;
      if (elapsed < 0) return;
      const progress = Math.min(1, elapsed / totalMs);
      const nextCount = Math.floor(progress * text.length * 1.0001);
      setResolvedCount(nextCount);
      setSeed(Math.floor(elapsed / 30));
      if (progress >= 1) {
        window.clearInterval(timer);
      }
    };

    step();
    timer = window.setInterval(step, 32);
    return () => window.clearInterval(timer);
  }, [delayMs, play, reducedMotion, text]);

  if (reducedMotion || resolvedCount >= text.length) {
    return <span>{text}</span>;
  }

  const head = text.slice(0, resolvedCount);
  let tail = '';
  for (let k = resolvedCount; k < text.length; k += 1) {
    const ch = text[k];
    tail += ch === ' ' ? ' ' : SCRAMBLE_GLYPHS[(k * 7 + seed * 13) % SCRAMBLE_GLYPHS.length];
  }

  return (
    <span aria-label={text}>
      <span aria-hidden="true">
        {head}
        <span className="ef-sc">{tail}</span>
      </span>
    </span>
  );
}

interface ScenarioMeta {
  preset: ScenarioPresetKey;
  navLabel: string;
  signalLabel: string;
  signalHint: string;
  spotImpact: string;
  accentColor: string;
  toneRgb: string;
  vaultVerdicts: ReadonlyArray<{
    verdict: string;
    tone: string;
    statusTone: 'allow' | 'warn' | 'block';
    actionNote: string;
  }>;
}

const SCENARIO_META: Record<SignalCode, ScenarioMeta> = {
  0: {
    preset: 'normal',
    navLabel: 'Pasar Normal (0)',
    signalLabel: 'Sinyal 0 · Hijau',
    signalHint: 'Semua mandat berjalan penuh (100% batas per transaksi)',
    spotImpact: '-3,88%',
    accentColor: '#6ee7b7',
    toneRgb: '110, 231, 183',
    vaultVerdicts: [
      { verdict: 'Lolos penuh', tone: '#6ee7b7', statusTone: 'allow', actionNote: 'Beli penyeimbang sesuai mandat' },
      { verdict: 'Lolos penuh', tone: '#6ee7b7', statusTone: 'allow', actionNote: 'Jual rutin dalam batas perTxCap' },
      { verdict: 'Lolos penuh', tone: '#6ee7b7', statusTone: 'allow', actionNote: 'Tambah posisi likuiditas aman' },
      { verdict: 'Lolos penuh', tone: '#6ee7b7', statusTone: 'allow', actionNote: 'Eksekusi normal dalam kuota' },
    ],
  },
  1: {
    preset: 'yellow',
    navLabel: 'Tekanan Jual (1)',
    signalLabel: 'Sinyal 1 · Kuning',
    signalHint: 'Waspada aktif: batas jual dipangkas 50% oleh brankas',
    spotImpact: '-1,58%',
    accentColor: '#e7bd64',
    toneRgb: '231, 189, 100',
    vaultVerdicts: [
      { verdict: 'Lolos 50% cap', tone: '#f7d88a', statusTone: 'warn', actionNote: 'Batas jual turun separuh' },
      { verdict: 'Dipangkas 50%', tone: '#f7d88a', statusTone: 'warn', actionNote: 'Order di atas separuh ditolak' },
      { verdict: 'Dipangkas 50%', tone: '#f7d88a', statusTone: 'warn', actionNote: 'ExceedsYellowThrottle aktif' },
      { verdict: 'Ditolak (>50%)', tone: '#fca5a5', statusTone: 'block', actionNote: 'Melebihi setengah perTxCap' },
    ],
  },
  2: {
    preset: 'red',
    navLabel: 'Flash Crash (2)',
    signalLabel: 'Sinyal 2 · Merah',
    signalHint: 'Rem darurat: penjualan ditahan, beli penyelamatan tetap jalan',
    spotImpact: '0,00%',
    accentColor: '#fca5a5',
    toneRgb: '252, 165, 165',
    vaultVerdicts: [
      { verdict: 'Beli lolos (A07)', tone: '#6ee7b7', statusTone: 'allow', actionNote: 'Beli penyelamatan diizinkan' },
      { verdict: 'Ditolak Merah', tone: '#fca5a5', statusTone: 'block', actionNote: 'CircuitBreakerRed aktif' },
      { verdict: 'Ditolak Merah', tone: '#fca5a5', statusTone: 'block', actionNote: 'CircuitBreakerRed aktif' },
      { verdict: 'Ditolak Merah', tone: '#fca5a5', statusTone: 'block', actionNote: '0% order jual menembus pool' },
    ],
  },
};

const WORKBENCH_MODULES = [
  {
    tab: 'arena' as const,
    index: '01',
    title: 'Arena & Epoch',
    subtitle: '4 Bot FHE · 60d',
    Icon: Shield,
  },
  {
    tab: 'mandate' as const,
    index: '02',
    title: 'Brankas & Mandat',
    subtitle: 'Batas 50% / 0%',
    Icon: SlidersHorizontal,
  },
  {
    tab: 'privacy' as const,
    index: '03',
    title: 'Privacy Inspector',
    subtitle: 'Uji ACL A11',
    Icon: Lock,
  },
  {
    tab: 'proof' as const,
    index: '04',
    title: 'Bukti Publik',
    subtitle: 'Tanpa Dompet',
    Icon: FileCheck2,
  },
] as const;

const EPOCH_STEPS = [
  {
    num: '01',
    title: 'Enkripsi niat lokal',
    summary: 'Ukuran USD, arah jual, dan bucket aset disegel dalam ciphertext sebelum menyentuh kontrak.',
    call: 'TahanArusMesh.submitIntent(encSizeUsd, encIsSell, encBucket, inputProof)',
    note: 'Maksimal satu kiriman per agen per epoch; akun luar ditolak oleh kontrol akses FHE.',
  },
  {
    num: '02',
    title: 'Kunci kuorum 60 detik',
    summary: 'Minimal dua agen unik wajib berpartisipasi agar satu bot tidak memicu rem sendirian.',
    call: 'TahanArusMesh.closeEpoch()',
    note: 'Bila peserta di bawah kuorum (<2 agen), sinyal langsung ditutup Hijau tanpa membuka data.',
  },
  {
    num: '03',
    title: 'Skor homomorfik 4 metrik',
    summary: 'Volume, konsentrasi aset, rasio jual, dan kecepatan dijumlahkan dalam bilangan bulat tetap.',
    call: 'scoreBps = volPart(3000) + concPart(2500) + sellPart(2500) + velPart(2000)',
    note: 'Ambang Kuning dimulai di 4.500 bps dan ambang Merah di 7.000 bps.',
  },
  {
    num: '04',
    title: 'Bukti 2-bit & TTL 180 detik',
    summary: 'KMS hanya membuka sinyal 2 bit (0, 1, atau 2) lalu TahanArusVault menegakkannya selama 180 detik.',
    call: 'verifySignal(epochId, clearSignal, proof) -> TahanArusVault.executeSwapOrGuard(...)',
    note: 'Setelah 180 detik tanpa pembaruan, brankas otomatis kembali ke Hijau.',
  },
] as const;

const BOT_PROFILES = [
  {
    name: 'Health Guard',
    role: 'Pembeli penyeimbang',
    summary: 'Menahan kepanikan kolam dengan pembelian berlawanan arah saat pasar jatuh.',
    green: 'Lolos 100% sesuai batas perTxCap pemilik.',
    yellow: 'Beli penyelamatan bebas pemangkasan 50%.',
    red: 'Tetap lolos (A07) karena isSell bernilai false.',
    guard: 'Lolos saat Merah untuk beli penyelamatan',
  },
  {
    name: 'Grid Runner',
    role: 'Bot grid rutin',
    summary: 'Melakukan jual beli berkala yang langsung direm ketika tekanan pasar naik.',
    green: 'Eksekusi penuh dalam batas perTxCap.',
    yellow: 'Batas jual per transaksi dipangkas setengah (50%).',
    red: 'Semua order jual ditahan sampai TTL 180 detik berakhir.',
    guard: 'ExceedsYellowThrottle / CircuitBreakerRed',
  },
  {
    name: 'Range Keeper',
    role: 'Penjaga rentang dengan kuota harian',
    summary: 'Memakai kuota token 6 desimal tanpa konversi USD dan reset tiap 00:00 UTC.',
    green: 'Menggunakan kuota harian bertahap sesuai mandat.',
    yellow: 'Terkena pemangkasan 50% sekaligus pengecekan kuota harian.',
    red: 'Jual ditahan; pemilik tetap bisa memanggil withdrawAll().',
    guard: 'ExceedsDailyCap / CircuitBreakerRed',
  },
  {
    name: 'Whale Bot',
    role: 'Pemicu konsentrasi aset',
    summary: 'Arus jual besar pada satu bucket yang mendorong komponen konsentrasi dan rasio jual.',
    green: 'Lolos selama masih di bawah batas mandat.',
    yellow: 'Order jual besar ditolak saat melewati setengah batas.',
    red: 'Tertolak penuh sebelum menyentuh cadangan likuiditas.',
    guard: 'CircuitBreakerRed (0% jual lolos)',
  },
] as const;

const VERIFY_COMMANDS = [
  'node tests/reference/uji-tahan-arus.mjs',
  'cd contracts && npm test',
  'cd web && npm test && npm run build',
] as const;

const FOOTER_CONTRACTS = [
  { name: 'TahanArusMesh', role: 'Agregator FHE' },
  { name: 'TahanArusVault', role: 'Penegak Rem' },
  { name: 'MockLiquidityPool', role: 'Pool Uji' },
  { name: 'ProbeSignal', role: 'Uji 2-bit' },
] as const;

/* Geometric split-gate mark representing incoming surge moderated by privacy threshold */
function TahanArusLogoMark() {
  return (
    <svg viewBox="0 0 26 18" aria-hidden="true">
      <defs>
        <linearGradient id="taGoldMark" x1="0" x2="1">
          <stop offset="0" stopColor="#f4d898" />
          <stop offset="1" stopColor="#c8913f" />
        </linearGradient>
      </defs>
      <rect x="2" y="7.8" width="6.5" height="2.4" rx="1.2" fill="#f4d898" />
      <rect x="11.2" y="2" width="2.6" height="14" rx="1.3" fill="url(#taGoldMark)" />
      <rect x="16.5" y="4.5" width="7.5" height="2.2" rx="1.1" fill="url(#taGoldMark)" />
      <rect x="16.5" y="11.3" width="4.8" height="2.2" rx="1.1" fill="#a56e36" />
    </svg>
  );
}

function SignalStatusIcon({ signal }: { signal: SignalCode }) {
  return (
    <span className="ef-sig-stack" aria-hidden="true">
      <span className={`ef-sig-glyph ${signal === 0 ? 'is-active' : ''}`} style={{ color: '#6ee7b7' }}>
        <ShieldCheck size={15} strokeWidth={1.75} />
      </span>
      <span className={`ef-sig-glyph ${signal === 1 ? 'is-active' : ''}`} style={{ color: '#f7d88a' }}>
        <AlertTriangle size={15} strokeWidth={1.75} />
      </span>
      <span className={`ef-sig-glyph ${signal === 2 ? 'is-active' : ''}`} style={{ color: '#fca5a5' }}>
        <ShieldAlert size={15} strokeWidth={1.75} />
      </span>
    </span>
  );
}

export function LandingPage({ hasLiveContracts, onEnterWorkbench }: LandingPageProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [navScrolled, setNavScrolled] = useState(false);
  const [revealArmed, setRevealArmed] = useState(false);
  const [seenSections, setSeenSections] = useState<Record<string, boolean>>({});

  const [frameSignal, setFrameSignal] = useState<SignalCode>(2);
  const [aclTested, setAclTested] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(2);
  const [selectedBotIdx, setSelectedBotIdx] = useState(0);
  const [copiedCmdIdx, setCopiedCmdIdx] = useState<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const dashSectionRef = useRef<HTMLElement | null>(null);
  const dashPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.body.classList.add('ef-body');
    return () => {
      document.body.classList.remove('ef-body');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCommand = async (cmd: string, idx: number) => {
    try {
      await navigator.clipboard?.writeText(cmd);
    } catch {
      // Clipboard may be restricted in headless/insecure contexts; still confirm visual state.
    }
    setCopiedCmdIdx(idx);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedCmdIdx((prev) => (prev === idx ? null : prev));
    }, 1800);
  };

  useEffect(() => {
    if (reducedMotion) {
      setRevealArmed(false);
      return undefined;
    }

    setRevealArmed(true);

    let rafId = 0;
    const syncTransform = () => {
      rafId = 0;
      setNavScrolled(window.scrollY > 28);
      const sectionEl = dashSectionRef.current;
      const panelEl = dashPanelRef.current;
      if (!sectionEl || !panelEl) return;

      const rect = sectionEl.getBoundingClientRect();
      const vh = Math.max(1, window.innerHeight);
      const raw = (vh * 0.94 - rect.top) / (vh * 0.56);
      const clamped = Math.max(0, Math.min(1, raw));
      const eased = 1 - Math.pow(1 - clamped, 3);
      const tilt = (1 - eased) * 24;
      const lift = (1 - eased) * 34;

      panelEl.style.transform =
        clamped >= 0.995
          ? 'translate3d(0, 0, 0) rotateX(0deg)'
          : `translate3d(0, ${lift.toFixed(1)}px, 0) rotateX(${tilt.toFixed(2)}deg)`;
    };

    const scheduleSync = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(syncTransform);
      }
    };

    syncTransform();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion && dashPanelRef.current) {
      dashPanelRef.current.style.transform = 'none';
    }
  }, [reducedMotion]);

  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>('[data-ef-section]');
    const checkVisible = () => {
      const vh = window.innerHeight || 900;
      nodes.forEach((n) => {
        const key = n.dataset.efSection;
        if (!key) return;
        const rect = n.getBoundingClientRect();
        if (rect.top < vh * 0.96) {
          setSeenSections((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
        }
      });
    };

    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      const all: Record<string, boolean> = {};
      nodes.forEach((n) => {
        if (n.dataset.efSection) all[n.dataset.efSection] = true;
      });
      setSeenSections(all);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const key = (entry.target as HTMLElement).dataset.efSection;
            if (key) {
              setSeenSections((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
            }
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px 80px 0px' },
    );

    nodes.forEach((el) => observer.observe(el));
    window.addEventListener('scroll', checkVisible, { passive: true });
    checkVisible();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', checkVisible);
    };
  }, [reducedMotion]);

  const scenario = SCENARIO_META[frameSignal];
  const intents = useMemo(() => buildPresetIntents(scenario.preset), [scenario.preset]);
  const evaluation = useMemo(() => evaluateEpochRisk(intents), [intents]);
  const animatedScoreBps = useAnimatedNumber(evaluation.scoreBps, reducedMotion);
  const animatedAllowPct = useAnimatedNumber(evaluation.allowPct, reducedMotion);
  const animatedVolBps = useAnimatedNumber(evaluation.volPartBps, reducedMotion);
  const animatedConcBps = useAnimatedNumber(evaluation.concPartBps, reducedMotion);
  const animatedSellBps = useAnimatedNumber(evaluation.sellPartBps, reducedMotion);
  const animatedVelBps = useAnimatedNumber(evaluation.velPartBps, reducedMotion);
  const currentStep = EPOCH_STEPS[activeStepIdx];
  const featuredBot = BOT_PROFILES[selectedBotIdx];

  // Unified 0..100% capacity scale against each FHEVM component cap (3000 / 2500 / 2500 / 2000 / 10000)
  const chartBars = useMemo(
    () => [
      {
        label: 'Volume',
        valueText: `${animatedVolBps}`,
        ratio: Math.max(0.08, evaluation.volPartBps / 3000),
      },
      {
        label: 'Kons.',
        valueText: `${animatedConcBps}`,
        ratio: Math.max(0.08, evaluation.concPartBps / 2500),
      },
      {
        label: 'Jual',
        valueText: `${animatedSellBps}`,
        ratio: Math.max(0.08, evaluation.sellPartBps / 2500),
      },
      {
        label: 'Laju',
        valueText: `${animatedVelBps}`,
        ratio: Math.max(0.04, evaluation.velPartBps / 2000),
      },
      {
        label: 'Total',
        valueText: `${animatedScoreBps}`,
        ratio: Math.max(0.08, evaluation.scoreBps / 10000),
      },
    ],
    [animatedConcBps, animatedScoreBps, animatedSellBps, animatedVelBps, animatedVolBps, evaluation],
  );

  const isSectionVisible = (key: string) => reducedMotion || Boolean(seenSections[key]);

  return (
    <div className="ef-page" data-reveal-armed={revealArmed ? 'true' : 'false'}>
      <EnergyFibresCanvas reducedMotion={reducedMotion} />

      <header className={`ef-nav ${navScrolled ? 'scrolled' : ''}`}>
        <div className="ef-nav-inner">
          <a href="#top" className="ef-logo">
            <TahanArusLogoMark />
            <span>TahanArus</span>
          </a>

          <nav className="ef-links" aria-label="Navigasi utama">
            <a href="#cara-kerja">Alur Epoch</a>
            <a href="#dasbor-protokol">
              Dasbor<span className="ef-plus">+</span>
            </a>
            <a href="#simulasi-bot">Mandat Bot</a>
            <a href="#bukti-uji">Bukti Uji</a>
          </nav>

          <button
            type="button"
            className="ef-navcta"
            onClick={() => onEnterWorkbench('arena')}
          >
            Buka Simulator
          </button>
        </div>
      </header>

      <div className="ef-content">
        <main id="main-content">
          {/* =================================================================
              SECTION 1: ENERGY FIBRES HERO
             ================================================================= */}
          <section id="top" className="ef-hero">
            <div className="ef-hero-inner">
              <div className="ef-hero-copy">
                <p className="ef-eyebrow">
                  <i aria-hidden="true" />
                  <ScrambleText
                    text={
                      hasLiveContracts
                        ? 'TESTNET BSC 97 AKTIF · ZAMA FHEVM'
                        : 'REM FHEVM · CHAIN 97'
                    }
                    play
                    reducedMotion={reducedMotion}
                  />
                </p>

                <h1 className="ef-h">
                  <span className="ef-ln">
                    <ScrambleText
                      text="Rem Darurat Terenkripsi"
                      play
                      reducedMotion={reducedMotion}
                    />
                  </span>
                  <span className="ef-ln">
                    <ScrambleText
                      text="Untuk Agen DeFi"
                      play
                      delayMs={170}
                      reducedMotion={reducedMotion}
                    />
                  </span>
                </h1>

                <p className="ef-p ef-hero-p">
                  Bot mengirim niat dalam ciphertext ke kontrak TahanArusMesh sebelum eksekusi.
                  Jaringan hanya membaca sinyal dua bit tanpa membuka ukuran maupun arah order.
                </p>

                <div className="ef-btns">
                  <button
                    type="button"
                    className="ef-btn ef-btn-pri ef-hero-pri"
                    onClick={() => onEnterWorkbench('arena')}
                  >
                    <span>Jalankan Simulator</span>
                    <b aria-hidden="true">
                      <Plus size={14} strokeWidth={2.4} />
                    </b>
                  </button>

                  <button
                    type="button"
                    className="ef-btn ef-btn-sec ef-hero-sec"
                    onClick={() => onEnterWorkbench('proof')}
                  >
                    Lihat Bukti Publik
                  </button>
                </div>
              </div>
            </div>

            <a href="#cara-kerja" className="ef-hero-cue">
              <span className="ef-cue-line" aria-hidden="true" />
              <span>Telusuri Alur Protokol</span>
            </a>
          </section>

          {/* =================================================================
              SECTION 2: SCROLL STORY BEAT + INTERACTIVE 60s EPOCH FLOW
             ================================================================= */}
          <section
            id="cara-kerja"
            className="ef-story-sec"
            data-ef-section="epoch"
          >
            <div className="ef-wrap">
              <div className={`ef-story-head ef-reveal ${isSectionVisible('epoch') ? 'is-visible' : ''}`}>
                <p className="ef-eyebrow">
                  <i aria-hidden="true" />
                  <ScrambleText
                    text="ALUR EPOCH 60 DETIK"
                    play={isSectionVisible('epoch')}
                    reducedMotion={reducedMotion}
                  />
                </p>
                <h2 className="ef-h">
                  <span className="ef-ln">
                    <ScrambleText
                      text="Satu Lapisan Privasi."
                      play={isSectionVisible('epoch')}
                      reducedMotion={reducedMotion}
                    />
                  </span>
                  <span className="ef-ln">
                    <ScrambleText
                      text="Empat Tahap Penentu."
                      play={isSectionVisible('epoch')}
                      delayMs={180}
                      reducedMotion={reducedMotion}
                    />
                  </span>
                </h2>
                <p className="ef-p">
                  Seluruh penilaian risiko berjalan di atas ciphertext dalam satu epoch 60 detik,
                  lalu hanya melepas sinyal 2-bit yang otomatis pulih sesudah 180 detik.
                </p>
              </div>

              <div
                className={`ef-epoch-panel ef-reveal ${isSectionVisible('epoch') ? 'is-visible' : ''}`}
                style={{ ['--ef-delay' as string]: '70ms' }}
              >
                <div className="ef-steps-rail" role="group" aria-label="Empat tahap epoch TahanArus">
                  <div
                    className="ef-steps-indicator"
                    style={{ transform: `translateX(${activeStepIdx * 100}%)` }}
                    aria-hidden="true"
                  />
                  {EPOCH_STEPS.map((step, idx) => (
                    <button
                      key={step.num}
                      type="button"
                      className="ef-step-btn"
                      aria-pressed={activeStepIdx === idx}
                      onClick={() => setActiveStepIdx(idx)}
                    >
                      <span className="ef-step-num">Tahap {step.num}</span>
                      <span className="ef-step-title">{step.title}</span>
                      <span className="ef-step-desc">{step.summary}</span>
                    </button>
                  ))}
                </div>

                <div className="ef-epoch-meta" aria-live="polite">
                  <div key={currentStep.num} className="ef-step-swap">
                    <div className="ef-call-line">{currentStep.call}</div>
                    <div style={{ fontSize: '13.5px', color: 'var(--ef-grey)' }}>
                      {currentStep.note}
                    </div>
                  </div>

                  <div className="ef-gauge-wrap">
                    <div className="ef-gauge-top">
                      <span>
                        Skor aktif ({scenario.signalLabel}):{' '}
                        <strong className="ef-mono">
                          {animatedScoreBps.toLocaleString('id-ID')} bps
                        </strong>
                      </span>
                      <span>Pulih otomatis 180 detik</span>
                    </div>
                    <div className="ef-gauge-bar" aria-hidden="true">
                      <div className="ef-gauge-fill-wrap">
                        <div style={{ width: '45%', background: 'rgba(110, 231, 183, 0.55)' }} />
                        <div style={{ width: '25%', background: 'rgba(231, 189, 100, 0.8)' }} />
                        <div style={{ width: '30%', background: 'rgba(248, 113, 113, 0.8)' }} />
                      </div>
                      <div
                        className="ef-gauge-needle"
                        style={{ left: `${Math.min(99, Math.max(1, evaluation.scoreBps / 100))}%` }}
                      />
                    </div>
                    <div className="ef-gauge-scale">
                      <span>0 bps Hijau</span>
                      <span>4.500 bps Kuning</span>
                      <span>7.000 bps Merah</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 3: CENTERED INTRO + INTERACTIVE AMBREL-STYLE DASHBOARD
             ================================================================= */}
          <section
            id="dasbor-protokol"
            ref={dashSectionRef}
            className="ef-dash-sec"
            data-ef-section="dash"
          >
            <div className="ef-wrap">
              <div className={`ef-dash-head ef-reveal ${isSectionVisible('dash') ? 'is-visible' : ''}`}>
                <p className="ef-eyebrow">
                  <i aria-hidden="true" />
                  <ScrambleText
                    text="SOLUSI TERINTEGRASI"
                    play={isSectionVisible('dash')}
                    reducedMotion={reducedMotion}
                  />
                </p>
                <h2 className="ef-h">
                  <span className="ef-ln">
                    <ScrambleText
                      text="Kendali Rem Kolektif"
                      play={isSectionVisible('dash')}
                      reducedMotion={reducedMotion}
                    />
                  </span>
                  <span className="ef-ln">
                    <ScrambleText
                      text="Dalam Satu Jendela"
                      play={isSectionVisible('dash')}
                      delayMs={180}
                      reducedMotion={reducedMotion}
                    />
                  </span>
                </h2>
              </div>

              <div className="ef-dash-perspective">
                <div
                  ref={dashPanelRef}
                  className="ef-dash"
                  aria-label="Dasbor interaktif protokol TahanArus"
                >
                  <aside className="ef-side">
                    <div className="ef-side-brand">
                      <TahanArusLogoMark />
                      <span>TahanArus</span>
                    </div>

                    <div className="ef-side-nav" role="group" aria-label="Pilih skenario dasbor">
                      {([0, 1, 2] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          className="ef-mi"
                          aria-pressed={frameSignal === code}
                          onClick={() => {
                            setFrameSignal(code);
                            setAclTested(false);
                          }}
                        >
                          <span
                            className="ef-mi-sig"
                            style={{ background: SCENARIO_META[code].accentColor }}
                            aria-hidden="true"
                          />
                          <span>{SCENARIO_META[code].navLabel}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        className="ef-mi"
                        onClick={() => onEnterWorkbench('arena')}
                      >
                        <LayoutGrid size={15} strokeWidth={1.65} className="ef-mi-glyph" aria-hidden="true" />
                        <span>Buka Workbench</span>
                      </button>
                      <button
                        type="button"
                        className="ef-mi"
                        onClick={() => onEnterWorkbench('privacy')}
                      >
                        <Lock size={15} strokeWidth={1.65} className="ef-mi-glyph" aria-hidden="true" />
                        <span>Uji ACL Lengkap</span>
                      </button>
                    </div>

                    <div className="ef-side-note">
                      Angka berasal langsung dari{' '}
                      <span className="ef-mono">riskEngine.ts</span> dan simulasi 4 bot lokal.
                    </div>
                  </aside>

                  <div className="ef-dash-main">
                    {/* Mobile Scenario Switcher */}
                    <div className="ef-mobile-scenarios" role="group" aria-label="Pilih skenario pasar">
                      {([0, 1, 2] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          className="ef-pay-btn"
                          style={
                            frameSignal === code
                              ? {
                                  background: 'rgba(231, 189, 100, 0.2)',
                                  borderColor: 'var(--ef-gold)',
                                }
                              : undefined
                          }
                          aria-pressed={frameSignal === code}
                          onClick={() => {
                            setFrameSignal(code);
                            setAclTested(false);
                          }}
                        >
                          {SCENARIO_META[code].navLabel}
                        </button>
                      ))}
                    </div>

                    {/* Top KPI Strip */}
                    <div className="ef-kpis">
                      <div className="ef-kpi">
                        <small>Skenario Model</small>
                        <strong>
                          7.320 <em>uji</em>
                        </strong>
                      </div>
                      <div className="ef-kpi">
                        <small>Skor Epoch</small>
                        <strong>
                          {animatedScoreBps.toLocaleString('id-ID')} <em>bps</em>
                        </strong>
                      </div>
                      <div className="ef-kpi">
                        <small>Dampak Spot</small>
                        <strong>{scenario.spotImpact}</strong>
                      </div>
                      <div className="ef-kpi">
                        <small>Tes Hardhat</small>
                        <strong>
                          35 / 35 <em>lulus</em>
                        </strong>
                      </div>
                      <div className="ef-tools">
                        <span className="ef-chip">
                          <span className="ef-dot" aria-hidden="true" />
                          <span>Lokal</span>
                        </span>
                        <span className="ef-chip">
                          <span
                            className="ef-dot"
                            style={{ background: hasLiveContracts ? '#6ee7b7' : 'var(--ef-gold)' }}
                            aria-hidden="true"
                          />
                          <span>{hasLiveContracts ? 'Chain 97' : 'Siap 97'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Active Signal & ACL Verification Strip */}
                    <div className="ef-pay-wrap" aria-live="polite">
                      <div className="ef-pay">
                        <span
                          className="ef-signal-badge"
                          style={{
                            borderColor: `rgba(${scenario.toneRgb}, 0.28)`,
                            background: `rgba(${scenario.toneRgb}, 0.08)`,
                          }}
                        >
                          <SignalStatusIcon signal={frameSignal} />
                        </span>
                        <div className="ef-pay-t">
                          <span style={{ color: scenario.accentColor, fontWeight: 500 }}>
                            {scenario.signalLabel}
                          </span>
                          <small>{scenario.signalHint}</small>
                        </div>
                        <span className="ef-pay-amt">
                          {animatedAllowPct}% jual
                        </span>
                        <button
                          type="button"
                          className="ef-pay-btn"
                          aria-expanded={aclTested}
                          onClick={() => setAclTested((prev) => !prev)}
                        >
                          <span>{aclTested ? 'Tutup Uji ACL' : 'Uji Dekripsi Luar'}</span>
                          <ArrowRight size={13} strokeWidth={1.85} aria-hidden="true" />
                        </button>
                      </div>

                      {aclTested && (
                        <div className="ef-acl-banner" role="status">
                          DITOLAK ACL (A11): Akun luar hanya menerima handle 0x…
                          {intents[0].ciphertextPreview.slice(-10)} dan sinyal 2-bit ({scenario.signalLabel}).
                        </div>
                      )}
                    </div>

                    {/* Main Chart + Bot Decision Feed */}
                    <div className="ef-dash-row">
                      <div className="ef-card">
                        <div className="ef-card-head">
                          <div>
                            <h5>Proporsi Skor Homomorfik</h5>
                            <h6>Rasio tiap bobot terhadap batas maksimum (bps)</h6>
                          </div>
                          <span className="ef-mono" style={{ fontSize: '12px', color: 'var(--ef-gold)' }}>
                            {animatedScoreBps.toLocaleString('id-ID')} bps
                          </span>
                        </div>

                        <div className="ef-chart">
                          <div className="ef-chart-ax" aria-hidden="true">
                            <span>100%</span>
                            <span>75%</span>
                            <span>50%</span>
                            <span>0%</span>
                          </div>
                          <div className="ef-chart-grid" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                            <span />
                          </div>
                          <div className="ef-bars">
                            {chartBars.map((bar, idx) => (
                              <div key={bar.label} className="ef-bar-slot">
                                <span className="ef-bar-val">{bar.valueText}</span>
                                <div className="ef-bar-clip">
                                  <div
                                    className="ef-bar-bevel"
                                    style={{
                                      transform: `translateY(${((1 - bar.ratio) * 100).toFixed(1)}%)`,
                                      transitionDelay: reducedMotion ? '0ms' : `${idx * 35}ms`,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="ef-chart-xl">
                            {chartBars.map((bar) => (
                              <span key={bar.label}>{bar.label}</span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="ef-card">
                        <div className="ef-card-head">
                          <div>
                            <h5>Status 4 Bot &amp; Handle</h5>
                            <h6>Ciphertext lokal vs penegakan Vault</h6>
                          </div>
                        </div>

                        <div className="ef-news">
                          {intents.map((bot, idx) => {
                            const v = scenario.vaultVerdicts[idx];
                            const pipColor =
                              v.statusTone === 'allow'
                                ? '#6ee7b7'
                                : v.statusTone === 'warn'
                                  ? '#f7d88a'
                                  : '#fca5a5';
                            return (
                              <div key={bot.agentId} className="ef-news-item">
                                <span
                                  className="ef-news-pip"
                                  style={{ backgroundColor: pipColor }}
                                  aria-hidden="true"
                                />
                                <p>
                                  <span className="ef-news-head">
                                    <span>{bot.agentName}</span>
                                    <span className="ef-mono ef-news-handle">
                                      0x…{bot.ciphertextPreview.slice(-8)}
                                    </span>
                                  </span>
                                  <small>
                                    {bot.isSell ? 'Jual' : 'Beli'} $
                                    {Math.round(bot.sizeUsd / 1000)}k ({BUCKET_LABELS[bot.bucket]}) ·{' '}
                                    {v.actionNote}
                                  </small>
                                </p>
                                <span className="ef-news-tag" style={{ color: v.tone }}>
                                  {v.verdict}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 4 Workbench Launch Tiles: unified crisp lucide-react icons without dark gradient boxes */}
                    <div className="ef-card">
                      <div className="ef-card-head">
                        <h5>Modul Simulator &amp; Audit</h5>
                        <span style={{ fontSize: '11.5px', color: 'var(--ef-grey)' }}>
                          Pilih modul untuk simulasi lengkap
                        </span>
                      </div>

                      <div className={`ef-opp ${isSectionVisible('dash') ? 'is-visible' : ''}`}>
                        {WORKBENCH_MODULES.map(({ tab, index, title, subtitle, Icon }, idx) => (
                          <button
                            key={tab}
                            type="button"
                            className="ef-opp-btn"
                            style={{ ['--ef-stagger' as string]: `${idx * 40}ms` }}
                            onClick={() => onEnterWorkbench(tab)}
                          >
                            <div className="ef-opp-top">
                              <Icon size={16} strokeWidth={1.65} className="ef-opp-icon" aria-hidden="true" />
                              <span className="ef-opp-idx">{index}</span>
                              <ArrowUpRight size={14} strokeWidth={1.75} className="ef-opp-arrow" aria-hidden="true" />
                            </div>
                            <div className="ef-opp-meta">
                              <span>{title}</span>
                              <small>{subtitle}</small>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 4: 4 BOT MANDATES + HONEST PRIVACY BOUNDARIES
             ================================================================= */}
          <section
            id="simulasi-bot"
            className="ef-band-sec"
            data-ef-section="bots"
          >
            <div className="ef-wrap">
              <div className={`ef-sec-header ef-reveal ${isSectionVisible('bots') ? 'is-visible' : ''}`}>
                <div>
                  <p className="ef-eyebrow">
                    <span>MANDAT BRANKAS &amp; PRIVASI</span>
                  </p>
                  <h2 className="ef-h">Empat bot uji di bawah satu brankas.</h2>
                </div>
                <p className="ef-p">
                  Pilih profil agen untuk melihat bagaimana mandat per transaksi dan kuota harian
                  bereaksi di setiap level sinyal rem.
                </p>
              </div>

              <div
                className={`ef-bot-split ef-reveal ${isSectionVisible('bots') ? 'is-visible' : ''}`}
                style={{ ['--ef-delay' as string]: '75ms' }}
              >
                <div className="ef-bot-list" role="group" aria-label="Pilih profil bot">
                  {BOT_PROFILES.map((bot, idx) => (
                    <button
                      key={bot.name}
                      type="button"
                      className="ef-bot-item"
                      aria-pressed={selectedBotIdx === idx}
                      onClick={() => setSelectedBotIdx(idx)}
                    >
                      <div>
                        <div className="ef-bot-name">{bot.name}</div>
                        <div className="ef-bot-desc">{bot.summary}</div>
                      </div>
                      <span className="ef-bot-role">{bot.role}</span>
                    </button>
                  ))}
                </div>

                <aside className="ef-bot-detail" aria-live="polite">
                  <div key={featuredBot.name} className="ef-bot-detail-inner">
                    <div>
                      <div className="ef-mono" style={{ fontSize: '12px', color: 'var(--ef-gold)' }}>
                        {featuredBot.role}
                      </div>
                      <h3 style={{ fontSize: '24px', fontWeight: 400, marginTop: '4px', color: 'var(--ef-ink)' }}>
                        {featuredBot.name}
                      </h3>
                      <p style={{ margin: '8px 0 0', fontSize: '14px', color: 'var(--ef-grey)' }}>
                        {featuredBot.summary}
                      </p>
                    </div>

                    <div className="ef-kv-list">
                      <div className="ef-kv-row">
                        <span className="ef-kv-key">Saat Hijau</span>
                        <span className="ef-kv-val">{featuredBot.green}</span>
                      </div>
                      <div className="ef-kv-row">
                        <span className="ef-kv-key">Saat Kuning</span>
                        <span className="ef-kv-val" style={{ color: '#f7d88a' }}>
                          {featuredBot.yellow}
                        </span>
                      </div>
                      <div className="ef-kv-row">
                        <span className="ef-kv-key">Saat Merah</span>
                        <span className="ef-kv-val" style={{ color: '#fca5a5' }}>
                          {featuredBot.red}
                        </span>
                      </div>
                      <div className="ef-kv-row">
                        <span className="ef-kv-key">Penegakan Vault</span>
                        <span className="ef-kv-val ef-mono" style={{ color: 'var(--ef-hi)' }}>
                          {featuredBot.guard}
                        </span>
                      </div>
                    </div>

                    <div>
                      <button
                        type="button"
                        className="ef-btn ef-btn-pri"
                        onClick={() => onEnterWorkbench('mandate')}
                      >
                        <span>Uji Mandat Di Brankas</span>
                        <b aria-hidden="true">
                          <ArrowRight size={14} strokeWidth={2.2} />
                        </b>
                      </button>
                    </div>
                  </div>
                </aside>
              </div>

              <div
                id="batas-privasi"
                className={`ef-limits-grid ef-reveal ${isSectionVisible('bots') ? 'is-visible' : ''}`}
                style={{ ['--ef-delay' as string]: '130ms' }}
              >
                <div className="ef-limit-row">
                  <strong>Niat dan agregat ditolak untuk akun luar</strong>
                  <p>
                    Handle terenkripsi untuk ukuran transaksi, arah jual, serta total volume hanya
                    diproses di dalam kontrak; permintaan dekripsi dari akun luar gagal oleh kontrol akses.
                  </p>
                </div>
                <div className="ef-limit-row">
                  <strong>Himpunan dua peserta tetap memiliki batas</strong>
                  <p>
                    Jika hanya dua bot mengirim niat saat sinyal menyala Merah, salah satu peserta
                    masih bisa memperkirakan arah rekan lainnya.
                  </p>
                </div>
                <div className="ef-limit-row">
                  <strong>Swap yang lolos rem terlihat di rantai publik</strong>
                  <p>
                    Selama token dasar masih berstandar ERC-20 biasa, eksekusi transaksi yang diizinkan
                    oleh Vault tetap terbaca secara publik setelah melewati pemeriksaan rem.
                  </p>
                </div>
                <div className="ef-limit-row">
                  <strong>Dana pemilik tidak pernah bisa terkunci</strong>
                  <p>
                    Fungsi penarikan penuh dan pencabutan mandat agen selalu berjalan meskipun kondisi
                    pasar berada pada level Merah.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* =================================================================
              SECTION 5: HONEST VERIFICATION LEDGER + DIRECT ACCESS
             ================================================================= */}
          <section
            id="bukti-uji"
            className="ef-band-sec"
            data-ef-section="proof"
          >
            <div className="ef-wrap ef-proof-split">
              <div className={`ef-reveal ${isSectionVisible('proof') ? 'is-visible' : ''}`}>
                <p className="ef-eyebrow">
                  <span>BUKTI TERUKUR</span>
                </p>
                <h2 className="ef-h" style={{ fontSize: 'clamp(1.75rem, 2.6vw, 2.3rem)', marginTop: '16px' }}>
                  Status uji lokal vs kesiapan testnet.
                </h2>
                <p className="ef-p" style={{ marginTop: '12px' }}>
                  Tabel ini memisahkan pengujian lokal yang sudah lulus dari tahap jaringan Chain 97
                  yang masih menunggu lima dompet tBNB.
                </p>

                <table className="ef-ledger-table">
                  <thead>
                    <tr>
                      <th scope="col">Komponen</th>
                      <th scope="col">Hasil</th>
                      <th scope="col">Lingkup</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Model matematika acuan</td>
                      <td className="ef-mono" style={{ color: 'var(--ef-hi)' }}>
                        7.320 skenario lulus
                      </td>
                      <td>Lokal</td>
                    </tr>
                    <tr>
                      <td>Kontrak &amp; integrasi FHEVM</td>
                      <td className="ef-mono" style={{ color: 'var(--ef-hi)' }}>
                        35 / 35 tes lulus
                      </td>
                      <td>Lokal</td>
                    </tr>
                    <tr>
                      <td>Skrip tooling &amp; 4 bot</td>
                      <td className="ef-mono" style={{ color: 'var(--ef-hi)' }}>
                        10 / 10 tes lulus
                      </td>
                      <td>Lokal</td>
                    </tr>
                    <tr>
                      <td>Unit tes &amp; penjaga web</td>
                      <td className="ef-mono" style={{ color: 'var(--ef-hi)' }}>
                        7 / 7 unit tes lulus
                      </td>
                      <td>Lokal</td>
                    </tr>
                    <tr>
                      <td>Deploy BSC Testnet (Chain 97)</td>
                      <td className="ef-mono" style={{ color: 'var(--ef-gold)' }}>
                        Menunggu 5 dompet tBNB
                      </td>
                      <td>Belum dijalankan</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div
                className={`ef-access-stack ef-reveal ${isSectionVisible('proof') ? 'is-visible' : ''}`}
                style={{ ['--ef-delay' as string]: '85ms' }}
              >
                <article className="ef-access-card">
                  <div>
                    <h3>Simulasi lokal tanpa dompet</h3>
                    <p style={{ marginTop: '6px' }}>
                      Jalankan empat bot secara interaktif, tutup epoch hingga verifikasi sinyal 2-bit,
                      dan uji penolakan transaksi jual saat kondisi Merah di brankas.
                    </p>
                  </div>
                  <div className="ef-btns">
                    <button
                      type="button"
                      className="ef-btn ef-btn-pri"
                      onClick={() => onEnterWorkbench('arena')}
                    >
                      <span>Buka Arena &amp; Epoch</span>
                      <b aria-hidden="true">
                        <ArrowRight size={14} strokeWidth={2.2} />
                      </b>
                    </button>
                    <button
                      type="button"
                      className="ef-btn ef-btn-sec"
                      onClick={() => onEnterWorkbench('mandate')}
                    >
                      Brankas &amp; Mandat
                    </button>
                  </div>
                </article>

                <article className="ef-access-card">
                  <div>
                    <h3>Inspeksi publik dan Privacy Inspector</h3>
                    <p style={{ marginTop: '6px' }}>
                      Periksa riwayat epoch tanpa menghubungkan dompet atau uji perbandingan data
                      publik BscScan melawan nilai privat yang ditolak oleh ACL kontrak.
                    </p>
                  </div>
                  <div className="ef-btns">
                    <button
                      type="button"
                      className="ef-btn ef-btn-sec"
                      onClick={() => onEnterWorkbench('proof')}
                    >
                      Buka Bukti Publik
                    </button>
                    <button
                      type="button"
                      className="ef-btn ef-btn-sec"
                      onClick={() => onEnterWorkbench('privacy')}
                    >
                      Privacy Inspector
                    </button>
                  </div>
                </article>
              </div>
            </div>
          </section>
        </main>

        <footer id="footer-penutup" className="ef-footer" data-ef-section="footer">
          <div className="ef-footer-backdrop" aria-hidden="true" />

          <div className="ef-wrap ef-footer-inner">
            <div className={`ef-footer-cta ef-reveal ${isSectionVisible('footer') ? 'is-visible' : ''}`}>
              <p className="ef-eyebrow">
                <i aria-hidden="true" />
                <ScrambleText
                  text="SIAP DIUJI · LOKAL & CHAIN 97"
                  play={isSectionVisible('footer')}
                  reducedMotion={reducedMotion}
                />
              </p>

              <h2 className="ef-h">
                <span className="ef-ln">
                  <ScrambleText
                    text="Privasi Niat Terjaga."
                    play={isSectionVisible('footer')}
                    reducedMotion={reducedMotion}
                  />
                </span>
                <span className="ef-ln">
                  <ScrambleText
                    text="Eksekusi Tetap Terkendali."
                    play={isSectionVisible('footer')}
                    delayMs={160}
                    reducedMotion={reducedMotion}
                  />
                </span>
              </h2>

              <p className="ef-p">
                Jalankan keempat bot secara lokal tanpa dompet atau inspeksi riwayat epoch yang
                diverifikasi publik sebelum deploy ke BSC Testnet.
              </p>

              <div className="ef-btns">
                <button
                  type="button"
                  className="ef-btn ef-btn-pri"
                  onClick={() => onEnterWorkbench('arena')}
                >
                  <span>Jalankan Simulator</span>
                  <b aria-hidden="true">
                    <Plus size={14} strokeWidth={2.4} />
                  </b>
                </button>
                <button
                  type="button"
                  className="ef-btn ef-btn-sec"
                  onClick={() => onEnterWorkbench('proof')}
                >
                  Lihat Bukti Publik
                </button>
              </div>
            </div>

            <div className={`ef-footer-deck ef-reveal ${isSectionVisible('footer') ? 'is-visible' : ''}`} style={{ ['--ef-delay' as string]: '70ms' }}>
              <div className="ef-footer-grid">
                <div className="ef-footer-col">
                  <div className="ef-logo">
                    <TahanArusLogoMark />
                    <span>TahanArus</span>
                  </div>
                  <p className="ef-footer-about">
                    Rem flash crash kolektif berbasis Zama FHEVM untuk BNB Smart Chain. Lisensi
                    BSD-3-Clause-Clear.
                  </p>
                  <div className="ef-footer-status">
                    <span
                      className="ef-dot"
                      style={{ background: hasLiveContracts ? '#6ee7b7' : 'var(--ef-gold)' }}
                      aria-hidden="true"
                    />
                    <span>
                      {hasLiveContracts
                        ? 'Kontrak Chain 97 aktif dan siap diuji'
                        : 'Lokal terverifikasi · Chain 97 menunggu 5 dompet tBNB'}
                    </span>
                  </div>
                  <a
                    href="https://github.com/theodhorex/TahanArus"
                    target="_blank"
                    rel="noreferrer"
                    className="ef-footer-ext"
                  >
                    <span>Repositori GitHub</span>
                    <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
                  </a>
                </div>

                <div className="ef-footer-col ef-footer-nav-split">
                  <div>
                    <div className="ef-footer-heading">Bagian Halaman</div>
                    <nav className="ef-footer-links" aria-label="Navigasi footer">
                      <a href="#top">Beranda</a>
                      <a href="#cara-kerja">Alur Epoch</a>
                      <a href="#dasbor-protokol">Dasbor Protokol</a>
                      <a href="#simulasi-bot">Mandat Bot</a>
                      <a href="#bukti-uji">Bukti Uji</a>
                    </nav>
                  </div>
                  <div>
                    <div className="ef-footer-heading">Layar Simulator</div>
                    <div className="ef-footer-links">
                      {WORKBENCH_MODULES.map((mod) => (
                        <button
                          key={mod.tab}
                          type="button"
                          className="ef-footer-link-btn"
                          onClick={() => onEnterWorkbench(mod.tab)}
                        >
                          <span>{mod.title}</span>
                          <ArrowUpRight size={12} strokeWidth={1.7} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="ef-footer-col ef-footer-cmds">
                  <div className="ef-footer-heading">Kontrak &amp; Verifikasi Lokal</div>
                  <div className="ef-footer-contract-grid">
                    {FOOTER_CONTRACTS.map((item) => (
                      <div key={item.name} className="ef-footer-contract-item">
                        <span className="ef-mono">{item.name}</span>
                        <small>{item.role}</small>
                      </div>
                    ))}
                  </div>
                  {VERIFY_COMMANDS.map((cmd, idx) => {
                    const isCopied = copiedCmdIdx === idx;
                    return (
                      <button
                        key={cmd}
                        type="button"
                        className="ef-footer-cmd-btn"
                        onClick={() => handleCopyCommand(cmd, idx)}
                        aria-label={`Salin perintah ${cmd}`}
                      >
                        <code className="ef-footer-cmd-text">{cmd}</code>
                        <span className="ef-copy-stack" aria-hidden="true">
                          <span className={`ef-copy-glyph ${!isCopied ? 'is-active' : ''}`}>
                            <Copy size={13} strokeWidth={1.7} />
                          </span>
                          <span
                            className={`ef-copy-glyph ${isCopied ? 'is-active' : ''}`}
                            style={{ color: '#6ee7b7' }}
                          >
                            <Check size={13} strokeWidth={2.1} />
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ef-footer-bottom">
                <span>
                  TahanArus · BNB Privacy Hackathon · Track Zama FHEVM
                </span>
                <a href="#top" className="ef-back-top">
                  <span>Kembali ke atas</span>
                  <ArrowUp size={13} strokeWidth={1.8} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
