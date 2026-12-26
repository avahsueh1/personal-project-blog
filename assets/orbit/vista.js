// A short approach on arrival. Once settled, only redraw on interaction or resize.
(() => {
  const canvas = document.querySelector('.vista canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!canvas || navigator.connection?.saveData || !window.createOrbitScene) return;
  let draw, visible = false, frame = 0, previous = 0, elapsed = 0;
  let x = 0, y = 0, pan = 0, tilt = 0;
  const duration = 3.6;

  function schedule() {
    if (!frame && visible && !document.hidden && !reduced.matches) {
      frame = requestAnimationFrame(render);
    }
  }

  function render(now) {
    frame = 0;
    if (!visible || document.hidden || reduced.matches) return;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio, 1.75, Math.sqrt(975000 / (width * height)));
    const w = Math.round(width * scale), h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const dt = Math.min(.08, (now - previous) / 1000);
    previous = now;
    elapsed = Math.min(duration, elapsed + dt);
    const ease = 1 - Math.exp(-dt * 6);
    pan += (x - pan) * ease;
    tilt += (y - tilt) * ease;
    try {
      if (draw === undefined) draw = window.createOrbitScene(canvas, canvas.dataset.destination);
      if (!draw) return;
      draw(duration * (1 - (1 - elapsed / duration) ** 2), pan, tilt, width, height);
      canvas.classList.add('ready');
    } catch (error) {
      draw = null;
      canvas.classList.remove('ready');
      console.warn('Using the still landscape.', error);
      return;
    }
    if (elapsed < duration || Math.abs(x - pan) + Math.abs(y - tilt) > .001) schedule();
  }

  new ResizeObserver(schedule).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(canvas);
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !visible) return;
    x = event.clientX / innerWidth - .5;
    y = event.clientY / innerHeight - .5;
    schedule();
  }, { passive: true });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    canvas.classList.remove('ready');
    draw = null;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    draw = undefined;
    schedule();
  });
})();
