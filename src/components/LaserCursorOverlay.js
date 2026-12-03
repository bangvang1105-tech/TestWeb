'use client';

import { useEffect, useRef } from 'react';

const BAND_RGB = {
  '600+': '16, 185, 129',
  '750+': '56, 189, 248',
  '850+': '167, 139, 250',
  '990': '251, 191, 36',
};

const LASER_SKIN_RGB = {
  cyber_violet: '192, 132, 252',
  phoenix_fire: '249, 115, 22',
  emerald_matrix: '52, 211, 153',
  rose_plasma: '244, 63, 94',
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
      if (trailRef.current.length > 30) trailRef.current.shift();
    };

    const handleClick = (e) => {
      const { clientX, clientY } = e;
      const now = performance.now();
      ripplesRef.current.push({ x: clientX, y: clientY, start: now });

      for (let i = 0; i < 9; i++) {
        const angle = (Math.PI * 2 * i) / 9 + Math.random() * 0.4;
        const speed = 1.8 + Math.random() * 2.6;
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

    const getDynamicRgb = (now) => {
      const activeSkin = localStorage.getItem('equippedLaserSkin') || 'default';
      if (activeSkin === 'rainbow_990') {
        const hue = (now * 0.12) % 360;
        const c = 1;
        const x = 1 - Math.abs(((hue / 60) % 2) - 1);
        let r = 0, g = 0, b = 0;
        if (hue < 60) { r = c; g = x; }
        else if (hue < 120) { r = x; g = c; }
        else if (hue < 180) { g = c; b = x; }
        else if (hue < 240) { g = x; b = c; }
        else if (hue < 300) { r = x; b = c; }
        else { r = c; b = x; }
        return `${Math.round(r * 235 + 20)}, ${Math.round(g * 235 + 20)}, ${Math.round(b * 235 + 20)}`;
      }
      if (LASER_SKIN_RGB[activeSkin]) {
        return LASER_SKIN_RGB[activeSkin];
      }
      const savedBand = localStorage.getItem('targetBand') || '750+';
      return BAND_RGB[savedBand] || BAND_RGB['750+'];
    };

    const renderLoop = () => {
      ctx.clearRect(0, 0, width, height);
      const isDark = localStorage.getItem('homeDarkMode') !== 'false';
      const now = performance.now();
      const rgb = getDynamicRgb(now);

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
      trailRef.current = trailRef.current.filter((pt) => now - pt.time < 340);
      const pts = trailRef.current;
      if (pts.length > 1) {
        for (let i = 1; i < pts.length; i++) {
          const p1 = pts[i - 1];
          const p2 = pts[i];
          const ageRatio = 1 - (now - p2.time) / 340;
          if (ageRatio <= 0) continue;

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(${rgb}, ${ageRatio * (isDark ? 0.48 : 0.36)})`;
          ctx.lineWidth = ageRatio * 11;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = isDark
            ? `rgba(255, 255, 255, ${ageRatio * 0.88})`
            : `rgba(${rgb}, ${ageRatio * 0.92})`;
          ctx.lineWidth = ageRatio * 2.8;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const head = pts[pts.length - 1];
        const glowGrad = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 20);
        glowGrad.addColorStop(0, `rgba(${rgb}, 0.85)`);
        glowGrad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Sóng xung kích & tia lửa khi click
      ripplesRef.current = ripplesRef.current.filter((r) => now - r.start < 650);
      ripplesRef.current.forEach((r) => {
        const progress = (now - r.start) / 650;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 8 + progress * 78, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - progress) * (isDark ? 0.68 : 0.45)})`;
        ctx.lineWidth = (1 - progress) * 3.2;
        ctx.stroke();
      });

      sparksRef.current = sparksRef.current.filter((s) => now - s.start < 450);
      sparksRef.current.forEach((s) => {
        const progress = (now - s.start) / 450;
        s.x += s.vx;
        s.y += s.vy;
        ctx.beginPath();
        ctx.arc(s.x, s.y, (1 - progress) * 2.6, 0, Math.PI * 2);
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