import React, { useEffect, useRef } from 'react';

export interface EvaporationBurst {
  id: string;
  rect: { left: number; top: number; width: number; height: number };
  colors: string[];
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  delay: number;
  life: number;
  color: string;
  rotation: number;
  vRot: number;
  sparkle: boolean;
}

interface MessageEvaporationOverlayProps {
  bursts: EvaporationBurst[];
  onBurstComplete: (id: string) => void;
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

    const padX = 90;
    const padTop = 95;
    const padBottom = 40;
    const viewLeft = Math.max(0, burst.rect.left - padX);
    const viewTop = Math.max(0, burst.rect.top - padTop);
    const width = Math.min(window.innerWidth - viewLeft, burst.rect.width + padX * 2);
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
    const bw = Math.max(40, burst.rect.width);
    const bh = Math.max(28, burst.rect.height);

    // Telegram-inspired Thanos-snap particle density scaled to message size
    const area = bw * bh;
    const count = Math.max(120, Math.min(260, Math.round(area / 62)));
    const palette =
      burst.colors.length > 0
        ? burst.colors
        : ['#E5F6FE', '#60A5FA', '#1D4ED8', '#FFE135', '#FFFFFF'];

    const particles: DustParticle[] = [];
    for (let i = 0; i < count; i++) {
      const rx = Math.random();
      const ry = Math.random();
      const px = originX + rx * bw;
      const py = originY + ry * bh;
      // Dissolve wave travels gently from right-to-left or left-to-right
      const delay = rx * 0.22 + Math.random() * 0.14;
      const angle = -Math.PI * 0.22 + (Math.random() - 0.5) * 1.15;
      const speed = 28 + Math.random() * 88;
      particles.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed + (Math.random() - 0.3) * 32,
        vy: Math.sin(angle) * speed - (16 + Math.random() * 44),
        size: 1.8 + Math.random() * 3.6,
        alpha: 0.72 + Math.random() * 0.28,
        delay,
        life: 0.48 + Math.random() * 0.34,
        color: palette[Math.floor(Math.random() * palette.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        sparkle: Math.random() < 0.22,
      });
    }

    const totalDuration = 0.88;
    const startMs = performance.now();
    let rafId = 0;

    const frame = (nowMs: number) => {
      const elapsed = (nowMs - startMs) / 1000;
      ctx.clearRect(0, 0, width, height);

      let alive = false;
      for (const p of particles) {
        const t = elapsed - p.delay;
        if (t < 0) {
          alive = true;
          // Draw faint dust clinging before scatter wave reaches it
          ctx.globalAlpha = p.alpha * 0.65;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        const prog = t / p.life;
        if (prog >= 1) continue;
        alive = true;

        // Smooth upward drift + gentle swirl
        const ease = 1 - Math.pow(1 - prog, 2.2);
        const swirl = Math.sin(prog * Math.PI * 2.5 + p.rotation) * 6 * prog;
        const x = p.x + p.vx * ease + swirl;
        const y = p.y + p.vy * ease - 18 * prog * prog;
        const alpha = p.alpha * (1 - Math.pow(prog, 1.55));
        const r = Math.max(0.4, p.size * (1 - prog * 0.55));

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(x, y);
        ctx.rotate(p.rotation + p.vRot * prog);
        ctx.fillStyle = p.color;
        if (p.sparkle) {
          // 4-point tiny Telegram glint star
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.4);
          ctx.lineTo(r * 0.45, -r * 0.45);
          ctx.lineTo(r * 1.4, 0);
          ctx.lineTo(r * 0.45, r * 0.45);
          ctx.lineTo(0, r * 1.4);
          ctx.lineTo(-r * 0.45, r * 0.45);
          ctx.lineTo(-r * 1.4, 0);
          ctx.lineTo(-r * 0.45, -r * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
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
