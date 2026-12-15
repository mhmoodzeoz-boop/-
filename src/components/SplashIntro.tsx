import { useEffect, useRef, useState } from 'react';

interface SplashIntroProps {
  onFinish: () => void;
  enabled: boolean;
  appName: string;
  appSubtitle: string;
  logoSrc: string;
}

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

export function SplashIntro({
  onFinish,
  enabled,
  appName,
  appSubtitle,
  logoSrc,
}: SplashIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!enabled) {
      onFinish();
      return;
    }

    const fadeTimer = setTimeout(() => setFading(true), 1750);
    const doneTimer = setTimeout(() => onFinish(), 2200);

    const canvas = canvasRef.current;
    if (!canvas) {
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(doneTimer);
      };
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(doneTimer);
      };
    }

    let animId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: SmokeParticle[] = [];
    const colors = [
      'rgba(6, 182, 212,',
      'rgba(245, 158, 11,',
      'rgba(148, 163, 184,',
      'rgba(139, 92, 246,',
    ];

    let frame = 0;

    const spawnSmoke = () => {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      for (let i = 0; i < 4; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.6 + Math.random() * 2.1;
        particles.push({
          x: cx + (Math.random() - 0.5) * 48,
          y: cy + (Math.random() - 0.5) * 48,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.4,
          radius: 18 + Math.random() * 34,
          alpha: 0.36,
          life: 0,
          maxLife: 45 + Math.random() * 36,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };

    const drawThreadSpark = (cx: number, cy: number) => {
      const bolts = 2 + Math.floor(Math.random() * 2);
      for (let b = 0; b < bolts; b++) {
        let x = cx + (Math.random() - 0.5) * 320;
        let y = Math.max(0, cy - 260);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x, y);
        const steps = 9;
        for (let s = 0; s < steps; s++) {
          x += (Math.random() - 0.5) * 65;
          y += 50 + Math.random() * 25;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle =
          b % 2 === 0 ? 'rgba(6, 182, 212, 0.88)' : 'rgba(245, 158, 11, 0.85)';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#06b6d4';
        ctx.shadowBlur = 16;
        ctx.stroke();
        ctx.restore();
      }
    };

    const tick = () => {
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      spawnSmoke();

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.radius += 0.45;
        p.life++;
        const progress = p.life / p.maxLife;
        const opacity = p.alpha * (1 - progress);
        if (opacity <= 0.01 || p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius);
        grad.addColorStop(0, `${p.color}${opacity})`);
        grad.addColorStop(1, `${p.color}0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (frame === 14 || frame === 34 || frame === 58) {
        drawThreadSpark(canvas.width / 2, canvas.height / 2);
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled, onFinish]);

  if (!enabled) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060a14] transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
      <div className="splash-lightning-flash absolute inset-0 bg-cyan-400/10 pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center gap-5 px-6 text-center">
        <div className="relative flex items-center justify-center w-36 h-36">
          <div className="logo-ring-spinner" />
          <div className="logo-ring-pulse" />
          <div className="relative w-32 h-32 rounded-full overflow-hidden border-2 border-cyan-400/70 bg-[#0b1120] shadow-[0_0_45px_rgba(6,182,212,0.45)]">
            <img
              src={logoSrc}
              alt={appName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover animate-[elgeniusFadeUp_0.7s_ease-out_both]"
            />
          </div>
        </div>

        <h1 className="splash-glitch text-4xl sm:text-5xl font-extrabold tracking-wider brand-elgenius">
          {appName}
        </h1>
        <p className="text-sm sm:text-base text-slate-300 tracking-wide">
          {appSubtitle}
        </p>

        <button
          type="button"
          onClick={onFinish}
          className="mt-2 px-4 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:border-cyan-400 transition-colors cursor-pointer"
        >
          دخول سريع
        </button>
      </div>
    </div>
  );
}
