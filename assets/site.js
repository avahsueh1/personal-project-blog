
    const menuButton = document.querySelector('.menu-button');
    const navLinks = document.querySelector('.nav-links');

    menuButton.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.addEventListener('click', (event) => {
      if (event.target.matches('a')) {
        navLinks.classList.remove('open');
        menuButton.setAttribute('aria-expanded', 'false');
      }
    });

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const activeReveals = new Set();
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        revealObserver.unobserve(entry.target);
        entry.target.classList.add('visible');
        if (motionPreference.matches || !entry.target.animate) return;
        const siblings = entry.target.parentElement?.querySelectorAll('.uniform-card');
        const index = siblings ? Array.from(siblings).indexOf(entry.target) : 0;
        const animation = entry.target.animate([
          { opacity: 0, transform: 'translateY(28px) scale(.985)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ], { duration: 650, delay: Math.max(0, index % 3) * 85, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
        activeReveals.add(animation);
        animation.finished.then(() => activeReveals.delete(animation)).catch(() => activeReveals.delete(animation));
      });
    }, { threshold: .08, rootMargin: '0px 0px -20px 0px' });
    document.querySelectorAll('.reveal, .uniform-card, .home-section-title').forEach(element => revealObserver.observe(element));
    motionPreference.addEventListener('change', () => {
      if (motionPreference.matches) activeReveals.forEach(animation => animation.cancel());
    });

    const scene = document.querySelector('.agent-scene');
    const hero = document.querySelector('.hero');

    if (hero && scene) hero.addEventListener('pointermove', (event) => {
      if (window.innerWidth < 900 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const x = (event.clientX / window.innerWidth - 0.5) * 12;
      const y = (event.clientY / window.innerHeight - 0.5) * 12;
      scene.style.transform = `translateY(-50%) translate(${x}px, ${y}px)`;
    });
  
    let projectOpener = null;
    document.querySelectorAll('[data-project-dialog]').forEach(button => {
      button.addEventListener('click', () => {
        const dialog = document.getElementById(button.dataset.projectDialog);
        if (!dialog) return;
        projectOpener = button;
        dialog.showModal();
        document.body.style.overflow = 'hidden';
      });
    });
    document.querySelectorAll('.project-dialog').forEach(dialog => {
      dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', event => {
        const rect = dialog.getBoundingClientRect();
        if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
      });
      dialog.addEventListener('close', () => {
        dialog.querySelectorAll('video').forEach(video => video.pause());
        document.body.style.overflow = '';
        if (projectOpener) projectOpener.focus();
      });
    });

if (location.pathname === '/' || location.pathname === '/index.html') {
  const legacyRoutes = {work:'/projects.html',direction:'/experience.html',notes:'/experience.html'};
  const hash=location.hash.slice(1);
  const projects=["copart","elodin","brighter-finance","nourishme","orgorg","mujoco","retrieval","qdrant","qwen-sft","mealstretch","yelp","options","automation"];
  if (legacyRoutes[hash]) location.replace(legacyRoutes[hash]);
  else if (['orgorg','mealstretch'].includes(hash)) location.replace('/experience.html#'+hash);
  else if (projects.includes(hash)) location.replace('/projects.html#'+hash);
}

const resumeSection = document.querySelector('[data-resume-url]');
if (resumeSection && resumeSection.dataset.resumeUrl) {
  const url = resumeSection.dataset.resumeUrl;
  const viewer = document.getElementById('resume-viewer');
  const open = document.getElementById('resume-open');
  const print = document.getElementById('resume-print');
  viewer.addEventListener('load', () => { print.disabled = false; }, { once: true });
  viewer.src = url;
  viewer.hidden = false;
  open.href = url;
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  open.removeAttribute('aria-disabled');
  document.getElementById('resume-status').hidden = true;

  print.addEventListener('click', () => {
    try { viewer.contentWindow.focus(); viewer.contentWindow.print(); }
    catch { window.open(url, '_blank', 'noopener,noreferrer'); }
  });
}

if (location.pathname === '/projects.html' && ['#orgorg','#mealstretch'].includes(location.hash)) location.replace('/experience.html'+location.hash);
