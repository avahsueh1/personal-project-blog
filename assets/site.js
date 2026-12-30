// Keep links from earlier, single-page versions of the portfolio working.
const section = location.hash.slice(1);
if (location.pathname === '/' || location.pathname === '/index.html') {
  if (section === 'work') location.replace('/projects.html');
  if (['direction', 'notes'].includes(section)) location.replace('/experience.html');
  if (['copart', 'elodin', 'brighter-finance', 'brighter-robots', 'nourishme', 'mujoco', 'retrieval', 'qdrant', 'qwen-sft', 'yelp', 'options', 'automation'].includes(section)) {
    location.replace('/projects.html' + location.hash);
  }
}
if (['/', '/index.html', '/projects.html'].includes(location.pathname) && ['orgorg', 'mealstretch'].includes(section)) {
  location.replace('/experience.html' + location.hash);
}

const menu = document.querySelector('.menu-button');
const navigation = menu.closest('nav');
const header = document.querySelector('.site-header');
if (header) {
  const updateHeader = () => header.classList.toggle('scrolled', scrollY > 12);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
}
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
}
menu.addEventListener('click', () => {
  // Only animate a menu the visitor opened, not a change of orientation.
  navigation.classList.add('menu-animated');
  menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
});
document.addEventListener('click', event => {
  if (!navigation.contains(event.target) || event.target.closest('a')) closeMenu();
});
document.addEventListener('focusin', event => {
  if (!navigation.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
matchMedia('(max-width: 55rem)').addEventListener('change', () => {
  navigation.classList.remove('menu-animated');
  closeMenu();
});
window.addEventListener('pageshow', closeMenu);

// Keep the full study index available without JavaScript. On small screens
// expose the same links through a disclosure so the current study comes first.
const studies = document.querySelector('.study-nav');
if (studies) {
  const compact = matchMedia('(max-width: 56rem)');
  const disclosure = document.createElement('details');
  const summary = document.createElement('summary');
  const current = document.createElement('span');
  current.textContent = studies.querySelector('[aria-current]').textContent;
  summary.append('Elodin studies', current);
  disclosure.append(summary);
  function layoutStudies() {
    if (compact.matches) {
      disclosure.open = false;
      studies.before(disclosure);
      disclosure.append(studies);
    } else if (disclosure.isConnected) {
      disclosure.replaceWith(studies);
    }
  }
  layoutStudies();
  compact.addEventListener('change', layoutStudies);
  disclosure.addEventListener('keydown', event => {
    if (event.key === 'Escape' && disclosure.open) {
      disclosure.open = false;
      summary.focus();
    }
  });
}

const filters = document.querySelector('.filters');
if (filters) {
  const projects = document.querySelectorAll('.project');
  const buttons = filters.querySelectorAll('button');
  const count = document.querySelector('#filter-count');
  function filterBy(button) {
    const category = button.textContent.trim();
    let visible = 0;
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    projects.forEach(project => {
      project.hidden = category !== 'All' && project.dataset.category !== category;
      if (!project.hidden) visible++;
    });
    count.textContent = visible + (visible === 1 ? ' project' : ' projects');
  }
  buttons.forEach(button => button.addEventListener('click', () => filterBy(button)));
  filterBy(buttons[0]);
  const views = document.querySelectorAll('[data-layout-mode]');
  const list = document.querySelector('#work .project-list');
  function showLayout(mode) {
    list.classList.toggle('compact', mode === 'list');
    views.forEach(view => view.setAttribute('aria-pressed', String(view.dataset.layoutMode === mode)));
  }
  views.forEach(view => view.addEventListener('click', () => {
    showLayout(view.dataset.layoutMode);
    try { sessionStorage.setItem('project-layout', view.dataset.layoutMode); } catch {}
  }));
  try {
    if (sessionStorage.getItem('project-layout') === 'list') showLayout('list');
  } catch {}
  filters.closest('.project-toolbar').hidden = false;

  // A link from a study can target an item hidden by an earlier filter.
  window.addEventListener('hashchange', () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches('.project[hidden]')) {
      filterBy(buttons[0]);
      target.scrollIntoView();
    }
  });
}

document.querySelectorAll('[data-project-dialog]').forEach(button => {
  const dialog = document.getElementById(button.dataset.projectDialog);
  button.addEventListener('click', () => {
    dialog.showModal();
    dialog.querySelector('.dialog-body').scrollTop = 0;
    if (button.hasAttribute('data-play')) {
      // If playback is blocked, the native controls remain available.
      dialog.querySelector('video').play().catch(() => {});
    }
    dialog.addEventListener('close', () => button.focus({ preventScroll: true }), { once: true });
  });
});

document.querySelectorAll('.project-dialog').forEach(dialog => {
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.querySelector('video')?.pause();
  });
});

const preview = document.querySelector('.resume-preview button');
if (preview) {
  const image = preview.querySelector('img');
  const allowMotion = matchMedia('(prefers-reduced-motion: no-preference)');
  let zoom;
  const print = document.querySelector('#resume-print');
  print.hidden = false;
  print.addEventListener('click', () => window.print());

  // Keep the same spot in view when zooming into the single-page résumé.
  preview.addEventListener('click', event => {
    const frame = preview.parentElement;
    const visible = image.getBoundingClientRect();
    zoom?.cancel();
    const before = preview.getBoundingClientRect();
    const x = event.detail ? event.clientX : frame.getBoundingClientRect().left;
    const y = event.detail ? event.clientY : before.top;
    const zoomIn = preview.getAttribute('aria-pressed') === 'false';
    preview.setAttribute('aria-pressed', String(zoomIn));
    preview.setAttribute('aria-label', zoomIn ? 'Reduce résumé preview' : 'Enlarge résumé preview');
    const resized = preview.getBoundingClientRect();
    const scale = resized.width / before.width;
    frame.scrollLeft += resized.left + (x - before.left) * scale - x;
    window.scrollBy({ top: (y - before.top) * (scale - 1), behavior: 'instant' });

    // Animate from the previous screen position without resizing the page on every frame.
    if (allowMotion.matches && image.animate) {
      const after = image.getBoundingClientRect();
      const start = `translate(${visible.left - after.left}px, ${visible.top - after.top}px) scale(${visible.width / after.width})`;
      zoom = image.animate([{ transform: start }, { transform: 'none' }], {
        duration: 200, easing: 'cubic-bezier(.2,.7,.3,1)'
      });
    }
  });
}
