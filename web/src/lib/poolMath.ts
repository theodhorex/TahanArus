import type { BucketIndex, MandateState, PoolReserve, SignalCode, VaultBalances } from './types.ts';
import { POOL_ASSET_LABELS } from './riskEngine.ts';

const SCALE = 1_000_000n;

export function createInitialReserves(initialLiquidityUnits = 10_000): PoolReserve[] {
  return [0, 1, 2, 3].map((market) => ({
    market: market as BucketIndex,
    symbol: POOL_ASSET_LABELS[market],
    base: initialLiquidityUnits,
    cash: initialLiquidityUnits,
  }));
}

export function createInitialVaultBalances(): VaultBalances {
  return {
    usdc: 500,
    assets: [500, 500, 500, 500],
  };
}

export function quoteSwap(
  reserve: PoolReserve,
  amountUnits: number,
  isSell: boolean,
): { outputUnits: number; impactBps: number } {
  if (amountUnits <= 0) {
    return { outputUnits: 0, impactBps: 0 };
  }
  const amount = BigInt(Math.floor(amountUnits)) * SCALE;
  const base = BigInt(Math.floor(reserve.base)) * SCALE;
  const cash = BigInt(Math.floor(reserve.cash)) * SCALE;
  const x = isSell ? base : cash;
  const y = isSell ? cash : base;

  const product = amount * y;
  const output = product / (x + amount);
  const impactBps = product > 0n ? ((product - output * x) * 10_000n) / product : 0n;

  return {
    outputUnits: Number(output) / Number(SCALE),
    impactBps: Number(impactBps),
  };
}

export interface VaultExecutionResult {
  ok: boolean;
  reasonCode:
    | 'OK'
    | 'InactiveAgent'
    | 'MandateExpired'
    | 'PoolNotAllowed'
    | 'InvalidAmount'
    | 'ExceedsCap'
    | 'ExceedsYellowThrottle'
    | 'CircuitBreakerRed';
  message: string;
  effectiveLimitUnits: number;
  outputUnits: number;
  impactBps: number;
  nextMandate: MandateState;
  nextReserves: PoolReserve[];
  nextBalances: VaultBalances;
}

export function simulateVaultTrade(params: {
  mandate: MandateState;
  reserves: PoolReserve[];
  balances: VaultBalances;
  poolAddress: `0x${string}`;
  market: BucketIndex;
  amountUnits: number;
  isSell: boolean;
  effectiveSignal: SignalCode;
  nowSec: number;
}): VaultExecutionResult {
  const {
    mandate,
    reserves,
    balances,
    poolAddress,
    market,
    amountUnits,
    isSell,
    effectiveSignal,
    nowSec,
  } = params;

  const baseFail = (
    reasonCode: VaultExecutionResult['reasonCode'],
    message: string,
    effectiveLimitUnits = 0,
  ): VaultExecutionResult => ({
    ok: false,
    reasonCode,
    message,
    effectiveLimitUnits,
    outputUnits: 0,
    impactBps: 0,
    nextMandate: mandate,
    nextReserves: reserves,
    nextBalances: balances,
  });

  if (mandate.revoked) {
    return baseFail('InactiveAgent', 'Akses agen dicabut oleh pemilik brankas (InactiveAgent).');
  }
  if (nowSec > mandate.expirySec) {
    return baseFail('MandateExpired', 'Mandat sesi agen sudah kedaluwarsa (MandateExpired).');
  }
  if (poolAddress.toLowerCase() !== mandate.allowedPool.toLowerCase()) {
    return baseFail('PoolNotAllowed', 'Pool tujuan tidak termasuk daftar izin brankas (PoolNotAllowed).');
  }
  if (amountUnits <= 0) {
    return baseFail('InvalidAmount', 'Jumlah transaksi harus lebih dari nol (InvalidAmount).');
  }

  const remainingDaily = Math.max(0, mandate.dailyCap - mandate.spentToday);
  const baseCap = Math.min(mandate.perTxCap, remainingDaily);

  if (isSell && effectiveSignal === 2) {
    return baseFail(
      'CircuitBreakerRed',
      'Rem darurat MERAH aktif: transaksi jual ditolak on-chain (CircuitBreakerRed).',
      0,
    );
  }

  if (isSell && effectiveSignal === 1) {
    const yellowCap = Math.floor(baseCap / 2);
    if (amountUnits > yellowCap) {
      return baseFail(
        'ExceedsYellowThrottle',
        `Status WASPADA (KUNING): batas efektif dipotong 50% menjadi ${yellowCap} unit (ExceedsYellowThrottle).`,
        yellowCap,
      );
    }
  } else if (amountUnits > baseCap) {
    return baseFail(
      'ExceedsCap',
      `Melebihi batas mandat aktif (${baseCap} unit) (ExceedsCap).`,
      baseCap,
    );
  }

  const target = reserves[market];
  if (!target) {
    return baseFail('InvalidAmount', 'Pasar aset tidak valid.');
  }

  if (isSell && balances.assets[market] < amountUnits) {
    return baseFail('InvalidAmount', 'Saldo aset brankas tidak cukup untuk dijual.');
  }
  if (!isSell && balances.usdc < amountUnits) {
    return baseFail('InvalidAmount', 'Saldo MockUSDC brankas tidak cukup untuk membeli.');
  }

  const { outputUnits, impactBps } = quoteSwap(target, amountUnits, isSell);
  const nextReserves = reserves.map((row) => {
    if (row.market !== market) return row;
    return isSell
      ? { ...row, base: row.base + amountUnits, cash: row.cash - outputUnits }
      : { ...row, cash: row.cash + amountUnits, base: row.base - outputUnits };
  });

  const nextAssets: [number, number, number, number] = [...balances.assets] as [
    number,
    number,
    number,
    number,
  ];
  let nextUsdc = balances.usdc;
  if (isSell) {
    nextAssets[market] = Number((nextAssets[market] - amountUnits).toFixed(6));
    nextUsdc = Number((nextUsdc + outputUnits).toFixed(6));
  } else {
    nextUsdc = Number((nextUsdc - amountUnits).toFixed(6));
    nextAssets[market] = Number((nextAssets[market] + outputUnits).toFixed(6));
  }

  const effectiveLimitUnits =
    isSell && effectiveSignal === 1 ? Math.floor(baseCap / 2) : baseCap;

  return {
    ok: true,
    reasonCode: 'OK',
    message: isSell
      ? `Penjualan ${amountUnits} ${target.symbol} berhasil (${impactBps} bps dampak harga).`
      : `Pembelian penyelamatan ${amountUnits} MockUSDC → ${outputUnits.toFixed(2)} ${target.symbol} berhasil.`,
    effectiveLimitUnits,
    outputUnits,
    impactBps,
    nextMandate: {
      ...mandate,
      spentToday: mandate.spentToday + amountUnits,
    },
    nextReserves,
    nextBalances: {
      usdc: nextUsdc,
      assets: nextAssets,
    },
  };
}
