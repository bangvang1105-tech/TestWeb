'use client';

import { useEffect, useRef } from 'react';

const BAND_RGB = {
  '600+': '16, 185, 129',
  '750+': '56, 189, 248',
  '850+': '167, 139, 250',
  '990': '251, 191, 36',
};

export default function LaserCursorOverlay() {
  const canvasRef = useRef(null);
  const trailRef = useRef([]);
  const ripplesRef = useRef([]);
  const sparksRef = useRef([]);
  const pointerRef = useRef({ x: -1000, y: -1000 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let width = 0;
    let height = 0;
    let particles = [];

    const initParticles = () => {
      const count = Math.min(40, Math.floor((width * height) / 30000));
      particles = Array.from({ length: Math.max(16, count) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        size: Math.random() * 2 + 1,
      }));
    };

    const handleResize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles();
    };

    const handleMouseMove = (e) => {
      const { clientX, clientY } = e;
      pointerRef.current = { x: clientX, y: clientY };
      trailRef.current.push({ x: clientX, y: clientY, time: performance.now() });
      if (trailRef.current.length > 28) trailRef.current.shift();
    };

    const handleClick = (e) => {
      const { clientX, clientY } = e;
      const now = performance.now();
      ripplesRef.current.push({ x: clientX, y: clientY, start: now });

      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
        const speed = 1.8 + Math.random() * 2.5;
        sparksRef.current.push({
          x: clientX,
          y: clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          start: now,
        });
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('click', handleClick, { passive: true });

    const renderLoop = () => {
      ctx.clearRect(0, 0, width, height);
      const savedBand = localStorage.getItem('targetBand') || '750+';
      const isDark = localStorage.getItem('homeDarkMode') !== 'false';
      const rgb = BAND_RGB[savedBand] || BAND_RGB['750+'];
      const now = performance.now();

      const px = pointerRef.current.x;
      const py = pointerRef.current.y;

      // 1. Hạt năng lượng nền phản hồi chuột
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        const dx = p.x - px;
        const dy = p.y - py;
        const dist = Math.sqrt(dx * dx + dy * dy);
        let boost = 0;
        if (dist < 130 && dist > 0) {
          boost = 1 - dist / 130;
          p.x += (dx / dist) * boost * 1.4;
          p.y += (dy / dist) * boost * 1.4;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + boost * 1.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${(isDark ? 0.22 : 0.16) + boost * 0.5})`;
        ctx.fill();
      }

      // 2. Dải tia laser đuổi chuột
      trailRef.current = trailRef.current.filter((pt) => now - pt.time < 320);
      const pts = trailRef.current;
      if (pts.length > 1) {
        for (let i = 1; i < pts.length; i++) {
          const p1 = pts[i - 1];
          const p2 = pts[i];
          const ageRatio = 1 - (now - p2.time) / 320;
          if (ageRatio <= 0) continue;

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(${rgb}, ${ageRatio * (isDark ? 0.45 : 0.35)})`;
          ctx.lineWidth = ageRatio * 10;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = isDark
            ? `rgba(255, 255, 255, ${ageRatio * 0.85})`
            : `rgba(${rgb}, ${ageRatio * 0.9})`;
          ctx.lineWidth = ageRatio * 2.6;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const head = pts[pts.length - 1];
        const glowGrad = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 18);
        glowGrad.addColorStop(0, `rgba(${rgb}, 0.8)`);
        glowGrad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Sóng xung kích & tia lửa khi click
      ripplesRef.current = ripplesRef.current.filter((r) => now - r.start < 650);
      ripplesRef.current.forEach((r) => {
        const progress = (now - r.start) / 650;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 8 + progress * 75, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - progress) * (isDark ? 0.65 : 0.45)})`;
        ctx.lineWidth = (1 - progress) * 3;
        ctx.stroke();
      });

      sparksRef.current = sparksRef.current.filter((s) => now - s.start < 450);
      sparksRef.current.forEach((s) => {
        const progress = (now - s.start) / 450;
        s.x += s.vx;
        s.y += s.vy;
        ctx.beginPath();
        ctx.arc(s.x, s.y, (1 - progress) * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${1 - progress})`;
        ctx.fill();
      });

      animId = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="hidden md:block fixed inset-0 pointer-events-none z-50"
    />
  );
}