"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#FF3B6B", "#D99A28", "#38BDF8", "#A855F7", "#22C55E", "#F59E0B", "#FCE8E5"];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vRot: number;
  gravity: number;
}

export default function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const particles: Particle[] = [];

    // Initial party-popper explosion from center
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    for (let i = 0; i < 110; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 11;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        w: 7 + Math.random() * 6,
        h: 10 + Math.random() * 6,
        color: COLORS[i % COLORS.length],
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 14,
        gravity: 0.22,
      });
    }

    const spawnTop = () => {
      particles.push({
        x: Math.random() * canvas.width,
        y: -15,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 2.5 + Math.random() * 3.5,
        w: 7 + Math.random() * 5,
        h: 10 + Math.random() * 5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 10,
        gravity: 0.04,
      });
    };

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Continuously spawn falling confetti until Done is clicked
      for (let k = 0; k < 3; k++) spawnTop();

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rot += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();

        if (p.y > canvas.height + 30) {
          particles.splice(i, 1);
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
    />
  );
}
