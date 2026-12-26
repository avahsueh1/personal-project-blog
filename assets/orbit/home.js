(() => {
  const coast = document.querySelector('#home');
  const canvas = coast.querySelector('#orbit');
  const pins = ['summit', 'ridge', 'fjord', 'inlet'].map(name => [name, coast.querySelector('.' + name)]);
  const replayButton = coast.querySelector('#coast-replay');
  const motionButton = coast.querySelector('#coast-motion');
  const viewButton = coast.querySelector('#coast-view');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  let offscreen = false, resized = true, frame = 0, last = 0;
  let x = 0, y = 0, vx = 0, vy = 0, targetX = 0, targetY = 0;
  let time = paused ? window.orbitRig?.intro ?? 4 : 0;
  let draw, frameCount = 0, missedFrames = 0, interval = 0, resolution = 1;
  let width = 0, height = 0;
  let pressedPin = null;
  let mouseLook = false;

  function setControl(button, active, label) {
    button.classList.toggle('switched', active);
    button.title = label;
    button.setAttribute('aria-label', label);
  }

  function setPaused(value) {
    paused = value;
    coast.classList.toggle('paused', value);
    setControl(motionButton, value, value ? 'Play motion' : 'Pause motion');
    last = 0;
    requestFrame();
  }

  function showArtOnly(value) {
    document.body.classList.toggle('no-labels', value);
    setControl(viewButton, value, value ? 'Show labels' : 'Hide labels');
  }

  function requestFrame() {
    if (!frame && draw && !document.hidden && !offscreen) frame = requestAnimationFrame(render);
  }

  function moveCamera(dt) {
    // A critically damped spring carries velocity through a change of direction.
    // Ease into long sweeps, but keep small corrections close to the cursor.
    const dx = x - targetX, dy = y - targetY;
    const rate = mouseLook ? 11 + 12 / (1 + 2 * (dx * dx + dy * dy)) : 14;
    const decay = Math.exp(-rate * dt);
    const sx = (vx + rate * dx) * dt, sy = (vy + rate * dy) * dt;
    x = targetX + (dx + sx) * decay;
    y = targetY + (dy + sy) * decay;
    vx = (vx - rate * sx) * decay;
    vy = (vy - rate * sy) * decay;
  }

  function adaptResolution(dt) {
    // Count repeated misses, not a single long shader compile or browser stall.
    interval += Math.min(dt, .05);
    frameCount++;
    if (dt > .020) missedFrames++;
    if (interval < .5) return;
    const mean = interval / frameCount;
    // Drop detail quickly under load, then require sustained headroom to
    // reallocate both the scene and reflection buffers at higher resolution.
    const overloaded = mean > .020 && missedFrames >= 4;
    if (!overloaded && interval < 3) return;
    let next = resolution;
    if (overloaded) next = Math.max(.5, resolution * (mean > .04 ? .75 : .9));
    if (mean < .0175) next = Math.min(1, resolution + .05);
    resized = next !== resolution;
    resolution = next;
    frameCount = missedFrames = interval = 0;
  }

  function render(now) {
    frame = 0;
    if (!draw || document.hidden || offscreen) return;
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (dt > 0 && !paused && !resized) adaptResolution(dt);
    if (resized) {
      width = coast.clientWidth;
      height = coast.clientHeight;
      const scale = Math.min(devicePixelRatio, 2, Math.sqrt(1850000 / (width * height))) * resolution;
      const w = Math.round(width * scale), h = Math.round(height * scale);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      resized = false;
    }
    if (!paused && pressedPin === null) {
      // Don't jump ahead after shader compilation or a long browser stall.
      const step = Math.min(.05, dt);
      time += step;
      moveCamera(step);
    }
    try {
      const positions = draw(time, x, y, width, height);
      for (const [name, pin] of pins) {
        const [u, v] = positions[name];
        pin.style.setProperty('--pin', `translate3d(${u * width}px, ${v * height}px, 0)`);
      }
    } catch (error) {
      console.warn('Using the still landscape.', error);
      draw = null;
      replayButton.hidden = true;
      coast.classList.remove('rendering');
      return;
    }
    coast.classList.add('rendering');
    if (!paused) requestFrame();
  }

  function start() {
    // The picture underneath is a still frame from these same shaders.
    // It also keeps navigation usable through WebGL loss or initialization failure.
    try {
      draw = window.createOrbitScene?.(canvas);
    } catch (error) {
      console.warn('Using the still landscape.', error);
      draw = null;
    }
    replayButton.hidden = !draw;
    resized = true;
    last = 0;
    requestFrame();
  }

  // Magnify small movements near the center. The linear part keeps the camera
  // moving near the edges without pushing the landmarks out of the frame.
  function mouseAxis(value, range) {
    return range * (.7 * value + .3 * Math.tanh(5 * value));
  }

  coast.addEventListener('pointermove', event => {
    if (paused || offscreen) return;
    const bounds = coast.getBoundingClientRect();
    targetX = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    targetY = 1 - (event.clientY - bounds.top) / bounds.height * 2;
    mouseLook = event.pointerType === 'mouse';
    if (mouseLook) {
      // Short and portrait layouts have less room around the four links.
      const range = bounds.width >= 960 && bounds.height >= 640 && bounds.width >= bounds.height ? 1.8 : 1;
      targetX = mouseAxis(targetX, range);
      targetY = mouseAxis(targetY, range);
    }
  }, { passive: true });
  const center = () => { targetX = targetY = 0; };
  // Keep the scene and the link together during a press, so a moving target
  // cannot slide out from under a fingertip between pointerdown and click.
  coast.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0 && event.target.closest('.landmark')) {
      pressedPin = event.pointerId;
    }
  });
  function releasePin(event) {
    if (pressedPin === event.pointerId) pressedPin = null;
  }
  window.addEventListener('pointerup', releasePin);
  window.addEventListener('pointercancel', releasePin);
  window.addEventListener('blur', () => { pressedPin = null; center(); });
  coast.addEventListener('pointerleave', event => {
    // The fixed header is a sibling layered over the sky, still inside the view.
    if (!event.relatedTarget?.closest?.('.coast-header')) center();
  });
  coast.addEventListener('pointercancel', center);
  coast.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch') center();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
    replayButton.hidden = true;
    cancelAnimationFrame(frame);
    frame = 0;
    coast.classList.remove('rendering');
  });
  canvas.addEventListener('webglcontextrestored', start);

  replayButton.addEventListener('click', () => {
    x = y = vx = vy = time = 0;
    center();
    setPaused(false);
  });
  motionButton.addEventListener('click', () => setPaused(!paused));
  viewButton.addEventListener('click', () => showArtOnly(!document.body.classList.contains('no-labels')));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') showArtOnly(false);
  });
  reduce.addEventListener('change', () => setPaused(reduce.matches));
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (!paused) requestFrame();
  });
  new ResizeObserver(() => {
    resized = true;
    requestFrame();
  }).observe(coast);
  new IntersectionObserver(([entry]) => {
    offscreen = !entry.isIntersecting;
    coast.classList.toggle('out-of-view', offscreen);
    const past = entry.intersectionRatio < .75;
    document.body.classList.toggle('past-coast', past);
    if (past) showArtOnly(false);
    if (!offscreen) {
      last = 0;
      requestFrame();
    }
  }, { threshold: [0, .75] }).observe(coast);
  setPaused(paused);
  coast.querySelector('.scene-tools').hidden = false;
  start();
})();
