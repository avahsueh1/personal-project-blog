(() => {
  const home = document.querySelector('#home');
  const coast = home.querySelector('.coast');
  const landmarks = coast.querySelector('.landmarks');
  const controls = coast.querySelector('.coast-base');
  const canvas = coast.querySelector('#orbit');
  const pins = ['summit', 'ridge', 'fjord', 'inlet'].map(name => [name, coast.querySelector('.' + name)]);
  const replayButton = coast.querySelector('#coast-replay');
  const motionButton = coast.querySelector('#coast-motion');
  const viewButton = coast.querySelector('#coast-view');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  let offscreen = false, resized = true, frame = 0, last = 0;
  let progress = 0, velocity = 0, target = 0;
  let time = paused ? window.orbitRig?.intro ?? 4 : 0;
  let draw, frameCount = 0, missedFrames = 0, interval = 0, resolution = 1;
  let width = 0, height = 0;
  let pressedPin = null;

  function setControl(button, active, label) {
    button.classList.toggle('switched', active);
    button.title = label;
    button.setAttribute('aria-label', label);
  }

  function setPaused(value) {
    paused = value;
    coast.classList.toggle('paused', value);
    setControl(motionButton, value, value ? 'Play motion' : 'Pause motion');
    updateFlight();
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

  function updateOverlay(value) {
    coast.style.setProperty('--scroll', value);
    // On a fast scroll the next section can arrive before the fade finishes.
    // Stop the outgoing links catching taps, and wait for them to reappear on return.
    const leaving = Math.max(target, value);
    controls.toggleAttribute('inert', leaving >= .16);
    landmarks.toggleAttribute('inert', leaving >= 1 / 3);
  }

  // Native scrolling drives both the camera and the transition. Never intercept
  // wheel, touch or keyboard input, including jumps to an anchor.
  function syncScroll() {
    const fraction = Math.max(0, window.scrollY) / (height || coast.clientHeight);
    const flying = home.classList.contains('flight');
    const past = fraction >= (flying ? .94 : .25);
    document.body.classList.toggle('past-coast', past);
    if (past && document.body.classList.contains('no-labels')) showArtOnly(false);
    const next = flying ? Math.min(1, fraction / 1.25) : 0;
    if (next === target && (flying || progress === 0)) return;
    const resume = target === 1;
    target = next;
    if (!flying || target === 1 || resume) {
      // Don't animate through stale positions when returning from a deep link.
      progress = target;
      velocity = last = 0;
      updateOverlay(progress);
    }
    if (target < 1) requestFrame();
  }

  function updateFlight() {
    home.classList.toggle('flight', Boolean(draw && !paused && !reduce.matches));
    syncScroll();
  }

  function moveCamera(dt) {
    if (target === progress && !velocity) return;
    // Critically damp wheel steps and preserve velocity on a reversal.
    const rate = 19;
    const offset = progress - target;
    const decay = Math.exp(-rate * dt);
    const step = (velocity + rate * offset) * dt;
    progress = target + (offset + step) * decay;
    velocity = (velocity - rate * step) * decay;
    if (Math.abs(progress - target) < .00001 && Math.abs(velocity) < .0001) {
      progress = target;
      velocity = 0;
    }
    updateOverlay(progress);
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
    if (target === 1) return;
    if (!paused && pressedPin === null) {
      // Don't jump ahead after shader compilation or a long browser stall.
      const step = Math.min(.05, dt);
      time += step;
      moveCamera(step);
    }
    try {
      const positions = draw(time, 0, 0, width, height, progress);
      for (const [name, pin] of pins) {
        const [u, v] = positions[name];
        pin.style.setProperty('--pin', `translate3d(${u * width}px, ${v * height}px, 0)`);
      }
    } catch (error) {
      console.warn('Using the still landscape.', error);
      draw = null;
      replayButton.hidden = true;
      coast.classList.remove('rendering');
      updateFlight();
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
    updateFlight();
    resized = true;
    last = 0;
    requestFrame();
  }

  window.addEventListener('scroll', syncScroll, { passive: true });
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
  window.addEventListener('blur', () => { pressedPin = null; });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
    replayButton.hidden = true;
    cancelAnimationFrame(frame);
    frame = 0;
    coast.classList.remove('rendering');
    updateFlight();
  });
  canvas.addEventListener('webglcontextrestored', start);

  replayButton.addEventListener('click', () => {
    progress = velocity = time = 0;
    updateOverlay(0);
    home.scrollIntoView({ behavior: reduce.matches ? 'instant' : 'smooth' });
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
    height = coast.clientHeight;
    syncScroll();
    resized = true;
    requestFrame();
  }).observe(coast);
  new IntersectionObserver(([entry]) => {
    offscreen = !entry.isIntersecting;
    coast.classList.toggle('out-of-view', offscreen);
    if (!offscreen) {
      last = 0;
      requestFrame();
    }
  }).observe(coast);
  setPaused(paused);
  coast.querySelector('.scene-tools').hidden = false;
  start();
})();
