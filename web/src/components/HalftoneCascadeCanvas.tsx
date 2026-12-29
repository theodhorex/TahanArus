import { useEffect, useRef } from 'react';

const LOOP_SECONDS = 18;
const QUANTIZED_LEVELS = [0, 0.26, 0.52, 0.78, 1];

function hash2d(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smoothstep(a: number, b: number, x: number): number {
  const clamped = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return clamped * clamped * (3 - 2 * clamped);
}

function mixAt(t: number, on: number, off: number, dur: number): number {
  return smoothstep(on, on + dur, t) * (1 - smoothstep(off, off + dur, t));
}

/**
 * Procedurally paints two stylized opposing forces into an offscreen tile
 * so the halftone renderer never relies on external CDN image loads.
 * Pose A ('surge'): reaching/converging cascade hands & wave fingers.
 * Pose B ('shield'): open arrested palms holding behind the FHE shield boundary.
 */
function buildProceduralPoseTile(side: 'left' | 'right', pose: 'surge' | 'shield'): HTMLCanvasElement {
  const tile = document.createElement('canvas');
  tile.width = 420;
  tile.height = 240;
  const g = tile.getContext('2d');
  if (!g) return tile;

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, tile.width, tile.height);

  g.save();
  if (side === 'right') {
    g.translate(tile.width, 0);
    g.scale(-1, 1);
  }

  // Softly blurred dark silhouette gives rich halftone midtones for LED dot quantization.
  g.filter = 'blur(3.5px)';
  g.fillStyle = '#111111';

  if (pose === 'surge') {
    // Reaching forearm & extended fingers pushing toward the center line.
    g.beginPath();
    g.moveTo(-20, 95);
    g.quadraticCurveTo(110, 82, 225, 92);
    g.quadraticCurveTo(285, 86, 355, 82);
    g.quadraticCurveTo(372, 85, 366, 97);
    g.quadraticCurveTo(320, 107, 278, 110);
    g.quadraticCurveTo(345, 112, 386, 118);
    g.quadraticCurveTo(395, 125, 382, 132);
    g.quadraticCurveTo(325, 132, 276, 130);
    g.quadraticCurveTo(334, 140, 362, 150);
    g.quadraticCurveTo(366, 160, 348, 161);
    g.quadraticCurveTo(295, 150, 250, 146);
    g.quadraticCurveTo(175, 162, -20, 168);
    g.closePath();
    g.fill();

    // Flowing cascade waves echoing sell pressure currents.
    g.strokeStyle = '#2b2b2b';
    g.lineWidth = 10;
    g.lineCap = 'round';
    for (let k = 0; k < 3; k += 1) {
      const offsetY = 44 + k * 64;
      g.beginPath();
      g.moveTo(-10, offsetY);
      g.bezierCurveTo(95, offsetY - 18, 195, offsetY + 20, 290 - k * 24, offsetY + 4);
      g.stroke();
    }
  } else {
    // Open upright palm acting as a circuit-breaker wall before the center quiet zone.
    g.beginPath();
    g.moveTo(-20, 124);
    g.quadraticCurveTo(105, 118, 196, 132);
    g.quadraticCurveTo(234, 118, 256, 72);
    g.quadraticCurveTo(268, 56, 279, 64);
    g.quadraticCurveTo(276, 98, 260, 126);
    g.quadraticCurveTo(286, 86, 304, 48);
    g.quadraticCurveTo(316, 40, 323, 52);
    g.quadraticCurveTo(312, 96, 289, 132);
    g.quadraticCurveTo(318, 108, 336, 78);
    g.quadraticCurveTo(347, 74, 349, 88);
    g.quadraticCurveTo(332, 126, 298, 156);
    g.quadraticCurveTo(254, 186, 188, 180);
    g.quadraticCurveTo(90, 176, -20, 186);
    g.closePath();
    g.fill();

    // Vertical shield arc behind the halted palm.
    g.strokeStyle = '#1f1f1f';
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(240, 124, 92, -0.78, 0.78);
    g.stroke();
  }

  g.restore();
  return tile;
}

export function HalftoneCascadeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const fA = document.createElement('canvas');
    const fB = document.createElement('canvas');
    const cA = fA.getContext('2d', { willReadFrequently: true });
    const cB = fB.getContext('2d', { willReadFrequently: true });
    if (!cA || !cB) return;

    const tiles = {
      LA: buildProceduralPoseTile('left', 'surge'),
      RA: buildProceduralPoseTile('right', 'surge'),
      LB: buildProceduralPoseTile('left', 'shield'),
      RB: buildProceduralPoseTile('right', 'shield'),
    };

    let width = 0;
    let height = 0;
    let dpr = 1;
    let step = 6;
    let rowStep = 12;
    let cols = 1;
    let rows = 1;
    let seeds = new Float32Array(1);
    let rafId = 0;

    function resize() {
      if (!cv) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = cv.clientWidth || 1;
      height = cv.clientHeight || 1;
      cv.width = Math.round(width * dpr);
      cv.height = Math.round(height * dpr);

      step = Math.max(5.5, width / 196);
      rowStep = step * 2.05;
      cols = Math.max(1, Math.ceil(width / step));
      rows = Math.max(1, Math.ceil(height / rowStep));
      fA.width = cols;
      fB.width = cols;
      fA.height = rows;
      fB.height = rows;

      seeds = new Float32Array(cols * rows);
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          seeds[j * cols + i] = 0.55 * hash2d(i, j) + 0.45 * hash2d(j * 3.1, 7.7);
        }
      }
    }

    function drawTile(
      target: CanvasRenderingContext2D,
      img: HTMLCanvasElement,
      side: 0 | 1,
      t: number,
    ) {
      const portrait = height > width;
      const hw = portrait ? width * 0.64 : width * 0.5;
      const hh = hw * (240 / 420);
      const cy = portrait ? height * 0.66 : height * 0.55;

      const phase = side ? Math.PI : 0;
      const angle = (2 * Math.PI * t) / LOOP_SECONDS;
      const reach = (0.032 * Math.sin(angle + phase) + 0.011 * Math.sin(2 * angle + 1.3 + phase)) * width;
      const scale = 1 + 0.06 * Math.sin(angle + 0.9 + phase);
      const rot = (side ? -1 : 1) * 0.042 * Math.sin(angle + 2.1 + phase);
      const x = side ? width - hw + width * 0.04 - reach : reach - width * 0.04;

      target.save();
      target.scale(cols / width, rows / height);
      target.translate(side ? width : 0, cy);
      target.rotate(rot);
      target.scale(scale, scale);
      target.translate(-(side ? width : 0), -cy);
      target.drawImage(img, x, cy - hh / 2, hw, hh);
      target.restore();
    }

    function render(tSeconds: number) {
      if (!ctx || !cA || !cB) return;
      const t = ((tSeconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;

      cA.fillStyle = '#ffffff';
      cA.fillRect(0, 0, cols, rows);
      cB.fillStyle = '#ffffff';
      cB.fillRect(0, 0, cols, rows);
      drawTile(cA, tiles.LA, 0, t);
      drawTile(cA, tiles.RA, 1, t);
      drawTile(cB, tiles.LB, 0, t);
      drawTile(cB, tiles.RB, 1, t);

      const dA = cA.getImageData(0, 0, cols, rows).data;
      const dB = cB.getImageData(0, 0, cols, rows).data;

      const mixLeft = mixAt(t, 5.6, 13.4, 1.5);
      const mixRight = mixAt(t, 2.2, 9.8, 1.5);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const radius = step * 0.44;
      const tick = Math.floor(t * 7);
      const portrait = height > width;

      ctx.fillStyle = '#132a2c';
      for (let j = 0; j < rows; j += 1) {
        const glitchSeed = hash2d(j, tick);
        const shift = glitchSeed > 0.968 ? Math.round((hash2d(tick, j) - 0.5) * 7) : 0;
        const y = (j + 0.5) * rowStep;

        for (let i = 0; i < cols; i += 1) {
          const si = Math.min(cols - 1, Math.max(0, i - shift));
          const k = j * cols + si;
          const p = k * 4;
          const m = i < cols / 2 ? mixLeft : mixRight;
          const s = seeds[k];
          const useB = s < m;
          const lum = (useB ? dB[p] : dA[p]) / 255;

          let v = Math.min(1, Math.max(0, (1 - lum - 0.14) / 0.48));
          const edge = Math.abs(s - m);
          if (m > 0.001 && m < 0.999 && edge < 0.12) {
            v *= (edge / 0.12) * (hash2d(i + tick, j) > 0.4 ? 1 : 0.3);
          }
          v *= 0.88 + 0.12 * Math.sin(t * 3.1 + s * 36);

          // Dissolve cleanly around the centered copy & CTA block so text stays untouched.
          const cx = Math.abs((i + 0.5) / cols - 0.5);
          v *= smoothstep(0.05, 0.14, cx);
          const ex = cx / (portrait ? 0.58 : 0.31);
          const ey =
            ((j + 0.5) * rowStep / height - (portrait ? 0.48 : 0.49)) /
            (portrait ? 0.27 : 0.23);
          v *= smoothstep(0.86, 1.28, Math.hypot(ex, ey));

          let q = 0;
          for (let n = QUANTIZED_LEVELS.length - 1; n >= 0; n -= 1) {
            if (v >= QUANTIZED_LEVELS[n] - 0.13) {
              q = QUANTIZED_LEVELS[n];
              break;
            }
          }
          if (q <= 0) continue;

          const r = radius * (q < 0.3 ? 0.38 : q);
          ctx.beginPath();
          ctx.arc((i + 0.5) * step, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    resize();
    window.addEventListener('resize', resize);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      render(3.8);
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    const startTime = performance.now();
    const tickFrame = (now: number) => {
      render((now - startTime) / 1000);
      rafId = window.requestAnimationFrame(tickFrame);
    };
    rafId = window.requestAnimationFrame(tickFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="landing-canvas" aria-hidden="true" />;
}
