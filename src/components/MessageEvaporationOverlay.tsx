import React, { useEffect, useRef } from 'react';

export interface EvaporationBurst {
  id: string;
  rect: { left: number; top: number; width: number; height: number };
  colors: string[];
  /** Primary bubble fill color for authentic pixel disintegration */
  surfaceColor?: string;
  /** Primary text ink color so text-line clusters match the message */
  inkColor?: string;
  /** Rounded corner radius of the message bubble */
  borderRadius?: number;
  /** Direction wave travels: mine dissolves right->left, others left->right */
  sweepFromRight?: boolean;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  size: number;
  alpha: number;
  delay: number;
  life: number;
  color: string;
  twinklePhase: number;
  twinkleSpeed: number;
  curlAmp: number;
  curlFreq: number;
  square: boolean;
  glint: boolean;
}

interface MessageEvaporationOverlayProps {
  bursts: EvaporationBurst[];
  onBurstComplete: (id: string) => void;
}

function insideRoundedRect(
  rx: number,
  ry: number,
  w: number,
  h: number,
  r: number
): boolean {
  const rad = Math.min(r, w / 2, h / 2);
  if (rx >= rad && rx <= w - rad) return true;
  if (ry >= rad && ry <= h - rad) return true;
  const cx = rx < rad ? rad : w - rad;
  const cy = ry < rad ? rad : h - rad;
  const dx = rx - cx;
  const dy = ry - cy;
  return dx * dx + dy * dy <= rad * rad;
}

function shiftHexLightness(hexOrRgb: string, fallback: string): string {
  return hexOrRgb && hexOrRgb.trim() ? hexOrRgb : fallback;
}

const EvaporationCanvas: React.FC<{
  burst: EvaporationBurst;
  onComplete: (id: string) => void;
}> = ({ burst, onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      onComplete(burst.id);
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      onComplete(burst.id);
      return;
    }

    const padX = 115;
    const padTop = 120;
    const padBottom = 55;
    const viewLeft = Math.max(0, burst.rect.left - padX);
    const viewTop = Math.max(0, burst.rect.top - padTop);
    const width = Math.min(
      window.innerWidth - viewLeft,
      burst.rect.width + padX * 2
    );
    const height = Math.min(
      window.innerHeight - viewTop,
      burst.rect.height + padTop + padBottom
    );
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.left = `${viewLeft}px`;
    canvas.style.top = `${viewTop}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX = burst.rect.left - viewLeft;
    const originY = burst.rect.top - viewTop;
    const bw = Math.max(44, burst.rect.width);
    const bh = Math.max(30, burst.rect.height);
    const radius = burst.borderRadius ?? 20;
    const fromRight = burst.sweepFromRight ?? true;

    const surface = shiftHexLightness(burst.surfaceColor || '', '#E0F2FE');
    const ink = shiftHexLightness(burst.inkColor || '', '#0E2954');
    const accentPalette =
      burst.colors.length > 0
        ? burst.colors
        : ['#1D4ED8', '#60A5FA', '#FFE135', '#FFFFFF'];

    // Dense micro-particle cloud mimicking Telegram's Thanos-snap disintegration
    const area = bw * bh;
    const count = Math.max(320, Math.min(620, Math.round(area / 28)));
    const particles: DustParticle[] = [];

    // Estimate text line bands inside bubble so ink particles cluster realistically
    const lineCount = Math.max(1, Math.min(8, Math.floor((bh - 14) / 18)));
    const lineBands: number[] = [];
    for (let li = 0; li < lineCount; li++) {
      lineBands.push(12 + ((bh - 22) * (li + 0.5)) / lineCount);
    }

    let attempts = 0;
    while (particles.length < count && attempts < count * 3) {
      attempts++;
      const isTextDust = Math.random() < 0.36;
      const rx = isTextDust ? 12 + Math.random() * Math.max(16, bw - 28) : Math.random() * bw;
      const ry = isTextDust
        ? lineBands[Math.floor(Math.random() * lineBands.length)] +
          (Math.random() - 0.5) * 7
        : Math.random() * bh;

      if (!insideRoundedRect(rx, ry, bw, bh, radius)) continue;

      const normX = rx / bw;
      // Smooth diagonal dissolve wave traveling across the bubble
      const waveCoord = fromRight ? 1 - normX : normX;
      const verticalBias = (ry / bh) * 0.08;
      const delay = waveCoord * 0.32 + verticalBias + Math.random() * 0.07;

      // Wind sweeps gracefully away from the wave origin & curls upward
      const dirSign = fromRight ? 1 : -1;
      const baseSpeed = 24 + Math.random() * 78;
      const spreadAngle = -Math.PI * 0.3 + (Math.random() - 0.5) * 0.9;
      const vx = dirSign * Math.abs(Math.cos(spreadAngle)) * baseSpeed + (Math.random() - 0.5) * 24;
      const vy = -Math.abs(Math.sin(spreadAngle)) * baseSpeed * 0.92 - (8 + Math.random() * 26);

      // Authentic color mix: majority bubble surface, clusters of ink, subtle accent dust
      let color = surface;
      const roll = Math.random();
      if (isTextDust && roll < 0.72) {
        color = ink;
      } else if (roll > 0.78) {
        color = accentPalette[Math.floor(Math.random() * accentPalette.length)];
      } else if (roll > 0.62) {
        color = '#FFFFFF';
      }

      particles.push({
        x: originX + rx,
        y: originY + ry,
        vx,
        vy,
        ax: dirSign * (14 + Math.random() * 24),
        ay: -(22 + Math.random() * 34),
        size: isTextDust ? 1.15 + Math.random() * 1.55 : 1.45 + Math.random() * 2.25,
        alpha: isTextDust ? 0.85 + Math.random() * 0.15 : 0.72 + Math.random() * 0.25,
        delay,
        life: 0.52 + Math.random() * 0.4,
        color,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 10 + Math.random() * 14,
        curlAmp: 3 + Math.random() * 9,
        curlFreq: 2.2 + Math.random() * 2.5,
        square: Math.random() < 0.65,
        glint: Math.random() < 0.1,
      });
    }

    const totalDuration = 1.18;
    const startMs = performance.now();
    let rafId = 0;

    const frame = (nowMs: number) => {
      const elapsed = (nowMs - startMs) / 1000;
      ctx.clearRect(0, 0, width, height);

      // Faint receding ghost silhouette clipped behind the sweeping dissolve wave
      if (elapsed < 0.42) {
        const waveProg = Math.min(1, elapsed / 0.38);
        ctx.save();
        ctx.beginPath();
        if (fromRight) {
          const cutX = originX + bw * (1 - waveProg);
          ctx.rect(originX - 2, originY - 2, Math.max(0, cutX - originX + 2), bh + 4);
        } else {
          const cutX = originX + bw * waveProg;
          ctx.rect(cutX, originY - 2, Math.max(0, originX + bw - cutX + 2), bh + 4);
        }
        ctx.clip();
        ctx.globalAlpha = Math.max(0, (1 - waveProg * 0.9) * 0.42);
        ctx.fillStyle = surface;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(originX, originY, bw, bh, radius);
        } else {
          ctx.rect(originX, originY, bw, bh);
        }
        ctx.fill();
        ctx.restore();
      }

      let alive = false;
      for (const p of particles) {
        const t = elapsed - p.delay;
        if (t < 0) {
          // Particles sit seamlessly inside bubble until wave sweeps past them
          alive = true;
          if (elapsed < 0.38) {
            ctx.globalAlpha = p.alpha * 0.5;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
          }
          continue;
        }
        const prog = t / p.life;
        if (prog >= 1) continue;
        alive = true;

        // Smooth acceleration & turbulent swirl mimicking airborne dust
        const x =
          p.x +
          p.vx * t +
          0.5 * p.ax * t * t +
          Math.sin(t * p.curlFreq * Math.PI + p.twinklePhase) * p.curlAmp * prog;
        const y =
          p.y +
          p.vy * t +
          0.5 * p.ay * t * t +
          Math.cos(t * p.curlFreq * 0.8 * Math.PI + p.twinklePhase) * (p.curlAmp * 0.55) * prog;

        const twinkle = 0.78 + 0.22 * Math.sin(elapsed * p.twinkleSpeed + p.twinklePhase);
        const fade = 1 - Math.pow(prog, 1.45);
        const alpha = Math.max(0, p.alpha * fade * twinkle);
        const s = Math.max(0.5, p.size * (1 - prog * 0.52));

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.glint) {
          const r = s * 1.45;
          ctx.beginPath();
          ctx.moveTo(x, y - r);
          ctx.lineTo(x + r * 0.36, y - r * 0.36);
          ctx.lineTo(x + r, y);
          ctx.lineTo(x + r * 0.36, y + r * 0.36);
          ctx.lineTo(x, y + r);
          ctx.lineTo(x - r * 0.36, y + r * 0.36);
          ctx.lineTo(x - r, y);
          ctx.lineTo(x - r * 0.36, y - r * 0.36);
          ctx.closePath();
          ctx.fill();
        } else if (p.square) {
          ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s);
        } else {
          ctx.beginPath();
          ctx.arc(x, y, s * 0.58, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (alive && elapsed < totalDuration) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        onComplete(burst.id);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [burst, onComplete]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed z-[115] pointer-events-none"
    />
  );
};

export const MessageEvaporationOverlay: React.FC<
  MessageEvaporationOverlayProps
> = ({ bursts, onBurstComplete }) => {
  if (bursts.length === 0) return null;
  return (
    <>
      {bursts.map((burst) => (
        <EvaporationCanvas
          key={burst.id}
          burst={burst}
          onComplete={onBurstComplete}
        />
      ))}
    </>
  );
};
