import { useState } from 'react';
import type { SignalCode } from '../lib/types.ts';

interface IsometricCipherCubeProps {
  activeSignal: SignalCode;
  onPulseClick?: () => void;
}

interface CubeCell {
  ix: number;
  iy: number;
  iz: number;
  x: number;
  y: number;
  isCore: boolean;
  delayMs: number;
}

/**
 * 3x3x3 isometric FHE cipher cluster inspired by architectural block sculptures.
 * The center cube acts as the selectively decrypted 2-bit signal core while
 * the 26 surrounding cubes remain opaque encrypted intents.
 */
export function IsometricCipherCube({ activeSignal, onPulseClick }: IsometricCipherCubeProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const size = 28;
  const dx = size * 0.866;
  const dy = size * 0.5;
  const dz = size;
  const originX = 185;
  const originY = 175;

  const cubes: CubeCell[] = [];
  for (let ix = -1; ix <= 1; ix += 1) {
    for (let iy = -1; iy <= 1; iy += 1) {
      for (let iz = -1; iz <= 1; iz += 1) {
        const x = originX + (ix - iy) * dx * 1.12;
        const y = originY + (ix + iy) * dy * 1.12 - iz * dz * 1.12;
        const isCore = ix === 0 && iy === 1 && iz === 0;
        cubes.push({
          ix,
          iy,
          iz,
          x,
          y,
          isCore,
          delayMs: ((ix + 1) * 140 + (iy + 1) * 90 + (iz + 1) * 110) % 900,
        });
      }
    }
  }

  // Painter's algorithm sort: back-to-front by depth (ix + iy - iz)
  cubes.sort((a, b) => a.ix + a.iy - a.iz - (b.ix + b.iy - b.iz));

  const coreColor =
    activeSignal === 2 ? '#ef4444' : activeSignal === 1 ? '#f59e0b' : '#10b981';
  const coreGlow =
    activeSignal === 2
      ? 'rgba(239, 68, 68, 0.55)'
      : activeSignal === 1
        ? 'rgba(245, 158, 11, 0.55)'
        : 'rgba(16, 185, 129, 0.55)';

  return (
    <div className="fab-cube-stage" onClick={onPulseClick}>
      <svg
        viewBox="0 0 370 350"
        className="fab-cube-svg"
        role="img"
        aria-label="Ilustrasi 3D klaster 27 kubus terenkripsi FHE dengan inti sinyal rem 2-bit"
      >
        <defs>
          <radialGradient id="cubeCoreAura" cx="50%" cy="54%" r="48%">
            <stop offset="0%" stopColor={coreGlow} />
            <stop offset="55%" stopColor="rgba(0, 99, 84, 0.14)" />
            <stop offset="100%" stopColor="rgba(0, 99, 84, 0)" />
          </radialGradient>
          <linearGradient id="topFace" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#d8ebe4" />
          </linearGradient>
          <linearGradient id="leftFace" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#cfe4dc" />
            <stop offset="100%" stopColor="#a7ccc0" />
          </linearGradient>
          <linearGradient id="rightFace" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#9ac3b6" />
            <stop offset="100%" stopColor="#72a797" />
          </linearGradient>
        </defs>

        <circle cx="188" cy="188" r="158" fill="url(#cubeCoreAura)" />

        {cubes.map((c) => {
          const key = `${c.ix},${c.iy},${c.iz}`;
          const isHovered = hoveredKey === key;
          const lift = isHovered ? -5 : 0;

          const topPts = `${c.x},${c.y - dz + lift} ${c.x + dx},${c.y - dy + lift} ${c.x},${c.y + lift} ${c.x - dx},${c.y - dy + lift}`;
          const leftPts = `${c.x - dx},${c.y - dy + lift} ${c.x},${c.y + lift} ${c.x},${c.y + dz + lift} ${c.x - dx},${c.y + dy + lift}`;
          const rightPts = `${c.x},${c.y + lift} ${c.x + dx},${c.y - dy + lift} ${c.x + dx},${c.y + dy + lift} ${c.x},${c.y + dz + lift}`;

          return (
            <g
              key={key}
              className={c.isCore ? 'fab-cube-core' : 'fab-cube-cell'}
              style={{ animationDelay: `${c.delayMs}ms` }}
              onMouseEnter={() => setHoveredKey(key)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              <polygon
                points={topPts}
                fill={c.isCore ? coreColor : 'url(#topFace)'}
                stroke={c.isCore ? '#ffffff' : 'rgba(13, 42, 44, 0.14)'}
                strokeWidth="1"
              />
              <polygon
                points={leftPts}
                fill={c.isCore ? coreColor : 'url(#leftFace)'}
                fillOpacity={c.isCore ? 0.88 : 1}
                stroke={c.isCore ? '#ffffff' : 'rgba(13, 42, 44, 0.14)'}
                strokeWidth="1"
              />
              <polygon
                points={rightPts}
                fill={c.isCore ? coreColor : 'url(#rightFace)'}
                fillOpacity={c.isCore ? 0.72 : 1}
                stroke={c.isCore ? '#ffffff' : 'rgba(13, 42, 44, 0.14)'}
                strokeWidth="1"
              />
              {c.isCore && (
                <circle
                  cx={c.x}
                  cy={c.y + 4 + lift}
                  r="6"
                  fill="#ffffff"
                  fillOpacity="0.92"
                />
              )}
            </g>
          );
        })}
      </svg>

      <div className="fab-stamp" aria-hidden="true">
        <svg viewBox="0 0 100 100" className="fab-stamp-ring">
          <defs>
            <path
              id="stampCirclePath"
              d="M 50, 50 m -37, 0 a 37,37 0 1,1 74,0 a 37,37 0 1,1 -74,0"
            />
          </defs>
          <text fill="currentColor" fontSize="7.2" fontWeight="600" letterSpacing="2">
            <textPath href="#stampCirclePath">
              2-BIT ONLY · FHEVM · NO LEAK ·
            </textPath>
          </text>
        </svg>
        <div className="fab-stamp-core">⌘</div>
      </div>
    </div>
  );
}
