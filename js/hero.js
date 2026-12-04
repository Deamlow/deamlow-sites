// Deamlow Sites · portada animada (misma de Deamlow Security).
// Órbitas en 3D sobre <canvas> + palabra rotativa.
// Sin red, sin almacenamiento, sin dependencias. Respeta "reducir movimiento" y se pausa
// cuando la portada no está visible o la pestaña está oculta.
(() => {
  'use strict';
  const hero = document.getElementById('hero');
  const canvas = document.getElementById('heroOrbit');
  const button = document.getElementById('heroMotionToggle');
  const word = document.getElementById('heroWord');
  if (!hero || !canvas || !button) return;

  const colors = ['59,107,255', '56,189,248', '129,140,248', '199,210,254'];
  const tones = ['blue', 'sky', 'indigo', 'ice'];
  let wordList = [];
  try { wordList = JSON.parse((word && word.dataset.words) || '[]'); } catch (_) { wordList = []; }
  const words = wordList.map((text, i) => ({ text, tone: tones[i % tones.length] }));
  const labelPause = button.dataset.pause || 'Pausar animación';
  const labelPlay = button.dataset.play || 'Reanudar animación';

  let ctx = null;
  try { ctx = canvas.getContext('2d'); } catch (_) { /* queda el fondo estático */ }

  const tau = Math.PI * 2;
  let width = 1, height = 1, time = 4.2, last = 0, frame = 0, playing = false;
  let x = 0, y = 0, targetX = 0, targetY = 0;

  function glow(cx, cy, radius, color, opacity) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    g.addColorStop(0, `rgba(${color},${opacity})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    const cx = width * 0.5 + x * 16, cy = height * 0.46 + y * 12;
    const scale = Math.min(width * 0.48, height * 0.6);
    glow(cx - scale * 0.7, cy + scale * 0.5, scale * 0.8, colors[0], 0.2);
    glow(cx + scale * 0.7, cy - scale * 0.35, scale * 0.9, colors[1], 0.14);
    const samples = width < 620 ? 120 : 210;
    for (let ring = 0; ring < 6; ring++) {
      const color = colors[ring % 4];
      const tilt = 0.24 + ring * 0.29 + Math.sin(time * 0.15) * 0.12;
      const rotation = time * 0.08 + ring * 0.23;
      const radius = 1 + ring * 0.018;
      const point = (angle) => {
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * Math.cos(tilt) * radius;
        const pz = Math.sin(angle) * Math.sin(tilt) * radius;
        const sx = px * Math.cos(0.3) - py * Math.sin(0.3);
        const sy = px * Math.sin(0.3) + py * Math.cos(0.3);
        const rx = sx * Math.cos(rotation) + pz * Math.sin(rotation);
        const rz = -sx * Math.sin(rotation) + pz * Math.cos(rotation);
        const p = 3.8 / (3.8 + rz);
        return [cx + rx * scale * p, cy + sy * scale * p];
      };
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const p = point((i / samples) * tau);
        if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
      }
      ctx.strokeStyle = `rgba(${color},.07)`; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = `rgba(${color},.38)`; ctx.lineWidth = 1; ctx.stroke();
      const start = ((time * (0.055 + ring * 0.006) + ring * 0.17) % 1) * tau;
      ctx.beginPath();
      let head = point(start);
      ctx.moveTo(head[0], head[1]);
      for (let i = 1; i < 40; i++) { head = point(start + i * 0.007); ctx.lineTo(head[0], head[1]); }
      ctx.shadowBlur = 13; ctx.shadowColor = `rgb(${color})`;
      ctx.strokeStyle = `rgba(${color},.95)`; ctx.lineWidth = 2; ctx.stroke(); ctx.shadowBlur = 0;
      glow(head[0], head[1], 24, color, 0.45);
      ctx.beginPath(); ctx.arc(head[0], head[1], 2, 0, tau); ctx.fillStyle = '#F4F7FF'; ctx.fill();
    }
  }

  function tick(now) {
    frame = 0;
    if (!playing) return;
    if (!last || now - last >= 1000 / 30) {
      if (last) time += Math.min((now - last) / 1000, 0.06);
      last = now; x += (targetX - x) * 0.08; y += (targetY - y) * 0.08; draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    if (!ctx) return;
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    const ratio = Math.min(window.devicePixelRatio || 1, width < 620 ? 1.5 : 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw();
  }

  function setPlaying(value) {
    if (playing === value) return;
    playing = value; last = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = playing ? requestAnimationFrame(tick) : 0;
  }

  let wordIndex = 0, wordTimer = 0, wordFade = 0;
  function cycleWord() {
    if (!word || words.length < 2) return;
    word.classList.add('is-changing');
    wordFade = window.setTimeout(() => {
      wordIndex = (wordIndex + 1) % words.length;
      word.textContent = words[wordIndex].text;
      word.dataset.tone = words[wordIndex].tone;
      word.classList.remove('is-changing');
    }, 280);
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches, visible = true, active = true;
  function sync() {
    const running = !paused && visible && active && !document.hidden;
    setPlaying(running);
    window.clearInterval(wordTimer); window.clearTimeout(wordFade); wordTimer = 0;
    if (word) word.classList.remove('is-changing');
    if (running) wordTimer = window.setInterval(cycleWord, 3600);
    button.textContent = paused ? labelPlay : labelPause;
    button.setAttribute('aria-pressed', String(paused));
  }

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
  else window.addEventListener('resize', resize, { passive: true });
  hero.addEventListener('pointermove', (e) => {
    if (!playing || e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    targetX = (e.clientX - r.left) / r.width - 0.5;
    targetY = (e.clientY - r.top) / r.height - 0.5;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; });
  button.hidden = false;
  button.addEventListener('click', () => { paused = !paused; sync(); });
  reduce.addEventListener('change', () => { paused = reduce.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { active = false; sync(); });
  window.addEventListener('pageshow', () => { active = true; sync(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; sync(); }, { threshold: 0 }).observe(hero);
  }
  resize();
  sync();
})();
