// From uji-tahan-arus.mjs, evaluateEpochRisk only, with TypeScript input annotation.
const BUCKETS = 4; // 0: BNB, 1: BTCB, 2: ETH, 3: CAKE
const VOL_CAP = 1_000_000n; // $1M window reference (from AgentShield RiskEngine)
const VEL_CAP = 300n; // 5 intents/sec * 60s = 300 intents per 60s window
const YELLOW_BPS = 4500n; // >= 45.00% risk score -> YELLOW (50% cap)
const RED_BPS = 7000n; // >= 70.00% risk score -> RED (halt sells in epoch)

/**
 * Evaluate encrypted aggregate risk score in [0..10000] bps using only
 * integer additions, multiplications, min/max, and plaintext divisions.
 *
 * AgentShield weights:
 *  30% volumeScore + 25% assetConcentration + 25% sellPressure + 20% velocity
 */
export function evaluateEpochRisk(
  intents: { agentId: string; sizeUsd: bigint; bucket: number; isSell: boolean }[],
  { minDistinctAgents = 2 } = {},
) {
  const n = BigInt(intents.length);
  const distinctAgents = new Set(intents.map((x) => x.agentId)).size;

  if (n < BigInt(minDistinctAgents) || distinctAgents < minDistinctAgents) {
    return {
      signal: 0,
      label: 'GREEN',
      allowPct: 100,
      n: intents.length,
      distinctAgents,
      scoreBps: 0n,
      totalVol: intents.reduce((s, x) => s + BigInt(x.sizeUsd), 0n),
    };
  }

  let totalVol = 0n;
  let sellCount = 0n;
  const bucketCounts = [0n, 0n, 0n, 0n];

  for (const item of intents) {
    const size = BigInt(item.sizeUsd);
    if (size < 0n) throw new Error('Negative sizeUsd rejected');
    if (item.bucket < 0 || item.bucket >= BUCKETS) throw new Error('Invalid bucket');
    totalVol += size;
    if (item.isSell) sellCount += 1n;
    bucketCounts[item.bucket] += 1n;
  }

  const cappedVol = totalVol > VOL_CAP ? VOL_CAP : totalVol;
  const volPartBps = (3000n * cappedVol) / VOL_CAP; // plaintext divisor VOL_CAP

  let maxBucket = 0n;
  for (let b = 0; b < BUCKETS; b++) {
    if (bucketCounts[b] > maxBucket) maxBucket = bucketCounts[b];
  }
  const concPartBps = (2500n * maxBucket) / n; // plaintext divisor n
  const sellPartBps = (2500n * sellCount) / n; // plaintext divisor n

  const cappedVel = n > VEL_CAP ? VEL_CAP : n;
  const velPartBps = (2000n * cappedVel) / VEL_CAP; // plaintext divisor VEL_CAP

  const scoreBps = volPartBps + concPartBps + sellPartBps + velPartBps;

  let signal = 0;
  let label = 'GREEN';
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
    scoreBps,
    totalVol,
    volPartBps,
    concPartBps,
    sellPartBps,
    velPartBps,
  };
}
