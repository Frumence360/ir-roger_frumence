// Appliquer la configuration (js/config.js)
(function applyConfig() {
  if (typeof CONFIG === 'undefined') return;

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

  const form = document.getElementById('contact-form');
  if (form && CONFIG.formspreeId && CONFIG.formspreeId !== 'YOUR_FORM_ID') {
    form.action = `https://formspree.io/f/${CONFIG.formspreeId}`;
  }
  document.querySelectorAll('.project-card').forEach((card, i) => {
    if (CONFIG.projects && CONFIG.projects[i]) {
      const demo = card.querySelector('[data-project-demo]');
      const repo = card.querySelector('[data-project-repo]');
      setProjectLink(demo, CONFIG.projects[i].demo);
      setProjectLink(repo, CONFIG.projects[i].repo);
    }
  });
})();

// Menu hamburger
const hamburger = document.querySelector('.hamburger');
const navMenu = document.querySelector('.nav-menu');

hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('active');
    navMenu.classList.toggle('active');
});

// Fermer le menu quand on clique sur un lien
document.querySelectorAll('.nav-menu a').forEach(link => {
    link.addEventListener('click', () => {
        hamburger.classList.remove('active');
        navMenu.classList.remove('active');
    });
});

// Animation au scroll
window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    if (window.scrollY > 50) {
        navbar.style.backgroundColor = 'rgba(255, 255, 255, 0.95)';
        navbar.style.backdropFilter = 'blur(10px)';
    } else {
        navbar.style.backgroundColor = '#fff';
        navbar.style.backdropFilter = 'none';
    }
});

// Gestion du formulaire de contact (Formspree)
const contactForm = document.getElementById('contact-form');

contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!contactForm.action || contactForm.action === '#' || (typeof CONFIG !== 'undefined' && CONFIG.formspreeId === 'YOUR_FORM_ID')) {
        alert('Configurez votre ID Formspree dans js/config.js (formspree.io)');
        return;
    }

    const submitBtn = contactForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Envoi en cours...';

    try {
        const formData = new FormData(contactForm);
        const response = await fetch(contactForm.action, {
            method: 'POST',
            body: formData,
            headers: { 'Accept': 'application/json' }
        });

        if (response.ok) {
            alert('Merci pour votre message ! Je vous répondrai dans les plus brefs délais.');
            contactForm.reset();
        } else {
            const data = await response.json();
            throw new Error(data.error || 'Erreur lors de l\'envoi');
        }
    } catch (err) {
        alert('Une erreur est survenue. Veuillez réessayer ou m\'écrire directement à rogerfrumence@gmail.com');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
});

// Animation des barres de progression
const skillCards = document.querySelectorAll('.skill-card');

const animateProgressBars = () => {
    skillCards.forEach(card => {
        const progressBar = card.querySelector('.progress');
        const progressWidth = progressBar.style.width;

        // Réinitialiser la largeur à 0 puis l'animer
        progressBar.style.width = '0';

        setTimeout(() => {
            progressBar.style.width = progressWidth;
        }, 100);
    });
};

// Observer pour détecter quand la section compétences est visible
const skillsSection = document.querySelector('#competences');
let animated = false;

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting && !animated) {
            animateProgressBars();
            animated = true;
        }
    });
}, { threshold: 0.5 });

observer.observe(skillsSection);

// Animation d'apparition des cartes de projets
const projectCards = document.querySelectorAll('.project-card');

const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const projectObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

projectCards.forEach(card => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(20px)';
    card.style.transition = 'opacity 0.5s, transform 0.5s';
    projectObserver.observe(card);
});

/* ═════════════════════════════════════════════════════════════════════════
   🤖 GESTION DU BOUTON FLOTTANT CHATBOT
   ═════════════════════════════════════════════════════════════════════════ */

(function initChatbot() {
    const floatingBtn = document.getElementById('chatbot-floating-btn');
    const chatbotModal = document.getElementById('chatbot-modal');
    const closeBtn = document.getElementById('close-chatbot-btn');

    if (!floatingBtn || !chatbotModal || !closeBtn) return;

    // Ouvrir le modal au clic sur le bouton flottant
    floatingBtn.addEventListener('click', () => {
        chatbotModal.classList.add('active');
    });

    // Fermer le modal au clic sur le bouton de fermeture
    closeBtn.addEventListener('click', () => {
        chatbotModal.classList.remove('active');
    });

    // Fermer le modal en cliquant en dehors du contenu
    chatbotModal.addEventListener('click', (e) => {
        if (e.target === chatbotModal) {
            chatbotModal.classList.remove('active');
        }
    });

    // Fermer le modal avec la touche Échap
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && chatbotModal.classList.contains('active')) {
            chatbotModal.classList.remove('active');
        }
    });

    window.addEventListener('message', (e) => {
        if (e.origin !== window.location.origin) return;
        if (e.data?.type === 'close-chatbot') {
            chatbotModal.classList.remove('active');
        }
    });
})();
