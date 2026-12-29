import type { AgentIntent } from './types.ts';

export type ScenarioPresetKey = 'normal' | 'yellow' | 'red';

const BASE_AGENTS: ReadonlyArray<{
  agentId: string;
  agentName: string;
  role: string;
  address: `0x${string}`;
}> = [
  {
    agentId: '1',
    agentName: 'Health Guard',
    role: 'Pemantau agunan pinjaman',
    address: '0x1111111111111111111111111111111111111001',
  },
  {
    agentId: '2',
    agentName: 'Grid Runner',
    role: 'Bot rentang otomatis',
    address: '0x2222222222222222222222222222222222222002',
  },
  {
    agentId: '3',
    agentName: 'Range Keeper',
    role: 'Penjaga likuiditas',
    address: '0x3333333333333333333333333333333333333003',
  },
  {
    agentId: '4',
    agentName: 'Whale Bot',
    role: 'Eksekutor posisi besar',
    address: '0x4444444444444444444444444444444444444004',
  },
];

export function deterministicCipherPreview(agentId: string, sizeUsd: number, isSell: boolean, bucket: number): `0x${string}` {
  const seed = `${agentId}:${sizeUsd}:${isSell ? 1 : 0}:${bucket}`;
  let acc = 0x9e3779b9n;
  for (let i = 0; i < seed.length; i += 1) {
    acc = (acc * 131n + BigInt(seed.charCodeAt(i))) & ((1n << 256n) - 1n);
  }
  const hex = acc.toString(16).padStart(64, 'a').slice(0, 64);
  return `0x${hex}`;
}

export function buildPresetIntents(preset: ScenarioPresetKey): AgentIntent[] {
  const configs: Record<
    ScenarioPresetKey,
    Array<{ sizeUsd: number; isSell: boolean; bucket: 0 | 1 | 2 | 3 }>
  > = {
    normal: [
      { sizeUsd: 50_000, isSell: false, bucket: 0 },
      { sizeUsd: 40_000, isSell: true, bucket: 1 },
      { sizeUsd: 60_000, isSell: false, bucket: 2 },
      { sizeUsd: 30_000, isSell: false, bucket: 3 },
    ],
    yellow: [
      { sizeUsd: 50_000, isSell: true, bucket: 0 },
      { sizeUsd: 50_000, isSell: true, bucket: 0 },
      { sizeUsd: 50_000, isSell: true, bucket: 0 },
      { sizeUsd: 50_000, isSell: true, bucket: 0 },
    ],
    red: [
      { sizeUsd: 350_000, isSell: true, bucket: 0 },
      { sizeUsd: 300_000, isSell: true, bucket: 0 },
      { sizeUsd: 250_000, isSell: true, bucket: 0 },
      { sizeUsd: 200_000, isSell: true, bucket: 0 },
    ],
  };

  return BASE_AGENTS.map((meta, idx) => {
    const cfg = configs[preset][idx];
    return {
      ...meta,
      sizeUsd: cfg.sizeUsd,
      isSell: cfg.isSell,
      bucket: cfg.bucket,
      submittedInEpoch: true,
      ciphertextPreview: deterministicCipherPreview(meta.agentId, cfg.sizeUsd, cfg.isSell, cfg.bucket),
    };
  });
}

export const DEMO_POOL_ADDRESS: `0x${string}` = '0x5555555555555555555555555555555555555005';
export const DEMO_MESH_ADDRESS: `0x${string}` = '0x6666666666666666666666666666666666666006';
export const DEMO_VAULT_ADDRESS: `0x${string}` = '0x7777777777777777777777777777777777777007';
export const DEMO_CUSDC_MOCK_ADDRESS: `0x${string}` = '0xbD875FBC6048461f703691793049Da082CeF9e78';
