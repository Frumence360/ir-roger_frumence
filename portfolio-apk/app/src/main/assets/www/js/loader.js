/**
 * Charge le contenu depuis l'API et enregistre les visites.
 * Quand le portfolio est servi par le serveur (npm start), les mises à jour de l'admin s'appliquent ici.
 */
(function () {
  const API = window.location.origin + '/api';

  async function fetchContent() {
    try {
      const res = await fetch(API + '/content');
      if (res.ok) return await res.json();
    } catch (e) {}
    return null;
  }

  function recordVisit() {
    try {
      fetch(API + '/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          page: window.location.pathname || '/',
          referrer: document.referrer || '',
          userAgent: navigator.userAgent
        })
      }).catch(() => {});
    } catch (e) {}
  }

  function setIconText(element, iconClass, text) {
    if (!element) return;
    element.textContent = '';
    const icon = document.createElement('i');
    icon.className = iconClass;
    element.appendChild(icon);
    element.appendChild(document.createTextNode(' ' + (text || '')));
  }

  function setProjectLink(link, url) {
    if (!link) return;
    const hasUrl = typeof url === 'string' && url.trim() && url.trim() !== '#';
    link.style.display = hasUrl ? '' : 'none';
    if (hasUrl) {
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
    }
  }

  function applyContent(c) {
    if (!c) return;
    if (c.hero) {
      const h1 = document.querySelector('.hero-content h1');
      if (h1) {
        h1.textContent = '';
        h1.appendChild(document.createTextNode((c.hero.title || 'Bonjour, je suis') + ' '));
        const span = document.createElement('span');
        span.className = 'highlight';
        span.textContent = c.hero.name || 'Ir Frumence';
        h1.appendChild(span);
      }
      const sub = document.querySelector('.hero-content p');
      if (sub) sub.textContent = c.hero.subtitle || '';
    }
    if (c.about) {
      const paras = document.querySelectorAll('.about-text p');
      if (c.about.paragraphs && paras.length >= 2) {
        paras[0].textContent = c.about.paragraphs[0] || '';
        paras[1].textContent = c.about.paragraphs[1] || '';
      }
      const stats = document.querySelectorAll('.about-stats .stat');
      if (c.about.stats && stats.length >= 3) {
        c.about.stats.forEach((s, i) => {
          if (stats[i]) {
            const num = stats[i].querySelector('.stat-number');
            const lab = stats[i].querySelector('.stat-label');
            if (num) num.textContent = s.number || '';
            if (lab) lab.textContent = s.label || '';
          }
        });
      }
    }
    if (c.projects) {
      const cards = document.querySelectorAll('.project-card');
      c.projects.forEach((p, i) => {
        if (cards[i]) {
          const info = cards[i].querySelector('.project-info');
          if (info) {
            const h3 = info.querySelector('h3');
            const desc = info.querySelector('p');
            const demo = info.querySelector('[data-project-demo]');
            const repo = info.querySelector('[data-project-repo]');
            if (h3) h3.textContent = p.title || '';
            if (desc) desc.textContent = p.description || '';
            setProjectLink(demo, p.demo);
            setProjectLink(repo, p.repo);
          }
          const img = cards[i].querySelector('img');
          if (img && p.image) img.src = p.image;
        }
      });
    }
    if (c.skills) {
      const cards = document.querySelectorAll('.skill-card');
      c.skills.forEach((s, i) => {
        if (cards[i]) {
          const h3 = cards[i].querySelector('h3');
          const prog = cards[i].querySelector('.progress');
          const icon = cards[i].querySelector('i');
          if (h3) h3.textContent = s.name || '';
          if (prog) prog.style.width = (s.level || 0) + '%';
          if (icon && s.icon) icon.className = s.icon.startsWith('fa') ? s.icon : 'fab fa-' + s.icon;
        }
      });
    }
    if (c.contact) {
      const contactP = document.querySelectorAll('.contact-info p');
      setIconText(contactP[0], 'fas fa-envelope', c.contact.email);
      setIconText(contactP[1], 'fas fa-phone', c.contact.phone);
      setIconText(contactP[2], 'fas fa-map-marker-alt', c.contact.location);
    }
    if (c.formspreeId) {
      const form = document.getElementById('contact-form');
      if (form) form.action = 'https://formspree.io/f/' + c.formspreeId;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  async function init() {
    recordVisit();
    const content = await fetchContent();
    if (content) applyContent(content);
  }
})();
