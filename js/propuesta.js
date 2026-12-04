// Deamlow Sites · interacción de las secciones bajo la portada.
// Independiente de js/hero.js: no lee ni modifica #hero.
// Sin red, sin almacenamiento, sin dependencias.
(() => {
  'use strict';
  const root = document.querySelector('.dmx');
  if (!root) return;

  const PREFIX = 'Estilo de referencia: ';
  const topic = document.getElementById('cf-topic');
  const message = document.getElementById('cf-message');
  const styleField = document.getElementById('dmx-style-field');
  const styleValue = document.getElementById('dmx-style-value');
  const styleClear = document.getElementById('dmx-style-clear');
  const contact = document.getElementById('contacto');

  function flash(el) {
    if (!el) return;
    el.classList.remove('dmx-flash');
    void el.offsetWidth;
    el.classList.add('dmx-flash');
  }

  // Servicios → tipo de sitio del formulario real.
  root.querySelectorAll('[data-topic]').forEach((link) => {
    link.addEventListener('click', () => {
      if (!topic) return;
      const value = link.dataset.topic;
      if (Array.from(topic.options).some((o) => o.value === value)) {
        topic.value = value;
        flash(topic);
      }
    });
  });

  // Estilo elegido → primera línea del mensaje.
  function stripStyle(text) {
    return text.split('\n').filter((line) => !line.startsWith(PREFIX)).join('\n').replace(/^\n+/, '');
  }
  function setStyle(style) {
    if (!message) return;
    const rest = stripStyle(message.value);
    message.value = style ? PREFIX + style + '\n' + rest : rest;
    if (styleField && styleValue) {
      styleValue.textContent = style || '';
      styleField.hidden = !style;
    }
    root.querySelectorAll('[data-style]').forEach((a) => {
      if (style && a.dataset.style === style) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  if (styleClear) {
    styleClear.addEventListener('click', () => {
      setStyle('');
      if (message) message.focus();
    });
  }

  // Vista ampliada de modelos.
  const viewer = document.getElementById('dmx-viewer');
  const viewerTitle = document.getElementById('dmx-viewer-title');
  const viewerImg = document.getElementById('dmx-viewer-img');
  const viewerWebp = document.getElementById('dmx-viewer-webp');
  const choose = document.getElementById('dmx-choose');
  const canDialog = viewer && typeof viewer.showModal === 'function';
  let current = null;

  function openViewer(link) {
    current = link;
    const thumb = link.querySelector('img');
    viewerTitle.textContent = link.dataset.style;
    viewerWebp.srcset = link.dataset.full + '.webp';
    viewerImg.src = link.dataset.full + '.jpg';
    viewerImg.alt = thumb ? thumb.alt : '';
    viewer.showModal();
    viewer.scrollTop = 0;
    choose.focus({ preventScroll: true });
  }
  function closeViewer() {
    if (viewer.open) viewer.close();
  }

  if (canDialog) {
    root.querySelectorAll('[data-style]').forEach((link) => {
      link.addEventListener('click', (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        openViewer(link);
      });
    });
    viewer.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeViewer));
    viewer.addEventListener('click', (event) => { if (event.target === viewer) closeViewer(); });
    viewer.addEventListener('close', () => { if (current) current.focus({ preventScroll: true }); });
    choose.addEventListener('click', () => {
      if (!current) return;
      setStyle(current.dataset.style);
      current = null;
      closeViewer();
      if (contact) contact.scrollIntoView({ block: 'start' });
      if (message) {
        message.focus({ preventScroll: true });
        const end = message.value.length;
        try { message.setSelectionRange(end, end); } catch (_) { /* sin selección */ }
        flash(message);
      }
    });
  }
})();
