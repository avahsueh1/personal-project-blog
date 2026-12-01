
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

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));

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
  const legacyRoutes = {work:'/projects.html',direction:'/experience.html',notes:'/experience.html',contact:'/contact.html'};
  const hash=location.hash.slice(1);
  const projects=["elodin","brighter-finance","nourishme","orgorg","mujoco","retrieval","qdrant","qwen-sft","mealstretch","yelp","options","automation"];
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
  viewer.src = url;
  viewer.hidden = false;
  open.href = url;
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  open.removeAttribute('aria-disabled');
  document.getElementById('resume-status').hidden = true;
  viewer.addEventListener('load', () => { print.disabled = false; });
  print.addEventListener('click', () => {
    try { viewer.contentWindow.focus(); viewer.contentWindow.print(); }
    catch { window.open(url, '_blank', 'noopener,noreferrer'); }
  });
}

if (location.pathname === '/projects.html' && ['#orgorg','#mealstretch'].includes(location.hash)) location.replace('/experience.html'+location.hash);
