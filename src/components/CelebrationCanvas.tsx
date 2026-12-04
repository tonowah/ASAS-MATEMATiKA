import { useEffect, useRef } from 'react';

interface CelebrationCanvasProps {
  triggerKey: string | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  alpha: number;
  shape: 'rect' | 'ribbon';
}

const CELEBRATION_COLORS = ['#0369A1', '#0284C7', '#059669', '#0D9488', '#10B981', '#D97706'];

export function CelebrationCanvas({ triggerKey }: CelebrationCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!triggerKey) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const updateSize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    updateSize();
    window.addEventListener('resize', updateSize);

    const particles: Particle[] = [];
    const originLeftX = window.innerWidth * 0.22;
    const originRightX = window.innerWidth * 0.78;
    const originY = window.innerHeight * 0.28;

    for (let i = 0; i < 90; i += 1) {
      const fromLeft = i % 2 === 0;
      const baseAngle = fromLeft ? -Math.PI / 3 : (-2 * Math.PI) / 3;
      const spread = (Math.random() - 0.5) * 0.9;
      const speed = 5 + Math.random() * 9;
      particles.push({
        x: fromLeft ? originLeftX : originRightX,
        y: originY,
        vx: Math.cos(baseAngle + spread) * speed,
        vy: Math.sin(baseAngle + spread) * speed - 2,
        size: 6 + Math.random() * 6,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        color: CELEBRATION_COLORS[i % CELEBRATION_COLORS.length],
        alpha: 1,
        shape: i % 3 === 0 ? 'ribbon' : 'rect',
      });
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let activeCount = 0;
      for (const p of particles) {
        p.vy += 0.22;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        if (elapsed > 2200) {
          p.alpha = Math.max(0, p.alpha - 0.018);
        }

        if (p.alpha > 0.02 && p.y < window.innerHeight + 40) {
          activeCount += 1;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          if (p.shape === 'ribbon') {
            ctx.fillRect(-p.size * 0.8, -p.size * 0.28, p.size * 1.6, p.size * 0.55);
          } else {
            ctx.fillRect(-p.size * 0.45, -p.size * 0.45, p.size * 0.9, p.size * 0.9);
          }
          ctx.restore();
        }
      }

      if (activeCount > 0 && elapsed < 4500) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
  }, [triggerKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full no-print"
    />
  );
}
