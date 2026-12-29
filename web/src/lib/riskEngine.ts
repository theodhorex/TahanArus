import type { BucketIndex, RiskEvaluation, SignalCode, SignalLabel } from './types.ts';

export const BUCKET_LABELS: readonly string[] = ['BNB', 'BTCB', 'ETH', 'CAKE'];
export const POOL_ASSET_LABELS: readonly string[] = ['mBNB', 'mBTCB', 'mETH', 'mCAKE'];

export const VOL_CAP = 1_000_000n;
export const VEL_CAP = 300n;
export const MAX_SIZE_USD = 10_000_000n;
export const YELLOW_BPS = 4_500n;
export const RED_BPS = 7_000n;
export const EPOCH_DURATION_SEC = 60;
export const SIGNAL_TTL_SEC = 180;

export interface RawRiskIntent {
  agentId: string;
  sizeUsd: bigint | number;
  bucket: number;
  isSell: boolean;
}

/**
 * Evaluates collective 4-metric risk score using the exact integer fixed-point
 * math verified against TahanArusMesh.sol and uji-tahan-arus.mjs.
 */
export function evaluateEpochRisk(
  intents: readonly RawRiskIntent[],
  minDistinctAgents = 2,
): RiskEvaluation {
  const n = BigInt(intents.length);
  const distinctAgents = new Set(intents.map((item) => item.agentId)).size;

  let totalVolBig = 0n;
  let sellCount = 0n;
  const bucketCounts = [0n, 0n, 0n, 0n];

  for (const item of intents) {
    const rawSize = BigInt(item.sizeUsd);
    if (rawSize < 0n) {
      throw new Error('Ukuran niat negatif tidak diizinkan');
    }
    const clampedSize = rawSize > MAX_SIZE_USD ? MAX_SIZE_USD : rawSize;
    // Matches Solidity clamping: buckets outside 0..3 safely clamp to bucket 0.
    const clampedBucket: BucketIndex =
      item.bucket >= 0 && item.bucket <= 3 ? (item.bucket as BucketIndex) : 0;

    totalVolBig += clampedSize;
    if (item.isSell) sellCount += 1n;
    bucketCounts[clampedBucket] += 1n;
  }

  if (n < BigInt(minDistinctAgents) || distinctAgents < minDistinctAgents) {
    return {
      signal: 0,
      label: 'GREEN',
      allowPct: 100,
      n: intents.length,
      distinctAgents,
      scoreBps: 0,
      totalVol: Number(totalVolBig),
      volPartBps: 0,
      concPartBps: 0,
      sellPartBps: 0,
      velPartBps: 0,
    };
  }

  const cappedVol = totalVolBig > VOL_CAP ? VOL_CAP : totalVolBig;
  const volPartBps = (3000n * cappedVol) / VOL_CAP;

  let maxBucket = 0n;
  for (let b = 0; b < 4; b += 1) {
    if (bucketCounts[b] > maxBucket) {
      maxBucket = bucketCounts[b];
    }
  }
  const concPartBps = (2500n * maxBucket) / n;
  const sellPartBps = (2500n * sellCount) / n;
  const cappedVel = n > VEL_CAP ? VEL_CAP : n;
  const velPartBps = (2000n * cappedVel) / VEL_CAP;

  const scoreBps = volPartBps + concPartBps + sellPartBps + velPartBps;

  let signal: SignalCode = 0;
  let label: SignalLabel = 'GREEN';
  let allowPct = 100;
  if (scoreBps >= RED_BPS) {
    signal = 2;
    label = 'RED';
    allowPct = 0;
  } else if (scoreBps >= YELLOW_BPS) {
    signal = 1;
    label = 'YELLOW';
    allowPct = 50;
  }

  return {
    signal,
    label,
    allowPct,
    n: intents.length,
    distinctAgents,
    scoreBps: Number(scoreBps),
    totalVol: Number(totalVolBig),
    volPartBps: Number(volPartBps),
    concPartBps: Number(concPartBps),
    sellPartBps: Number(sellPartBps),
    velPartBps: Number(velPartBps),
  };
}
