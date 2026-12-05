/**
 * motion.js
 * 1. Fetches modular HTML components (header, body, footer) in order.
 * 2. Initializes navigation, scroll-triggered reveals, and certificate lightbox
 *    only after all components are mounted in the DOM.
 */

const COMPONENTS = [
  { containerId: 'header-container', path: 'html/header/header.html' },
  { containerId: 'body-container', path: 'html/body/body.html' },
  { containerId: 'footer-container', path: 'html/footer/footer.html' }
];

let isInitialized = false;

/**
 * Fetch an HTML partial and inject it into the target container.
 * @param {string} containerId
 * @param {string} filePath
 */
async function loadComponent(containerId, filePath) {
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error(`Missing container element: #${containerId}`);
  }

  try {
    const response = await fetch(filePath);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading ${filePath}`);
    }
    const html = await response.text();
    container.innerHTML = html;
  } catch (error) {
    console.error(`Failed to load component "${filePath}":`, error);
    container.innerHTML = `
      <div class="component-error" role="alert">
        Unable to load <strong>${filePath}</strong>. Make sure you are running the site through a local server (such as VS Code Live Server) rather than opening <code>index.html</code> directly via <code>file://</code>.
      </div>
    `;
    throw error;
  }
}

/**
 * Load all modular HTML components in order, then initialize interactions.
 */
async function initPortfolio() {
  if (isInitialized) return;

  try {
    for (const component of COMPONENTS) {
      await loadComponent(component.containerId, component.path);
    }

    isInitialized = true;
    initNavigation();
    initScrollAnimations();
    initLightbox();
    updateCopyrightYear();
  } catch (error) {
    console.error('Portfolio initialization halted due to component load error.', error);
  }
}

/**
 * Initialize mobile navigation drawer, header scroll shadow, and active link tracking.
 */
function initNavigation() {
  const header = document.getElementById('site-header');
  const navToggle = document.getElementById('nav-toggle');
  const primaryNav = document.getElementById('primary-nav');
  const navLinks = document.querySelectorAll('.nav-link');

  const closeMenu = () => {
    if (!navToggle || !primaryNav) return;
    navToggle.classList.remove('is-open');
    primaryNav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
  };

  if (navToggle && primaryNav) {
    navToggle.addEventListener('click', () => {
      const willOpen = !primaryNav.classList.contains('is-open');
      navToggle.classList.toggle('is-open', willOpen);
      primaryNav.classList.toggle('is-open', willOpen);
      navToggle.setAttribute('aria-expanded', String(willOpen));
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && primaryNav.classList.contains('is-open')) {
        closeMenu();
        navToggle.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (
        primaryNav.classList.contains('is-open') &&
        header &&
        !header.contains(event.target)
      ) {
        closeMenu();
      }
    });
  }

  // Subtle header elevation when scrolled
  if (header) {
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Highlight active navigation link based on visible section
  const sections = document.querySelectorAll('main section[id]');
  if (sections.length && navLinks.length && 'IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const activeId = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            const matches = link.getAttribute('data-section') === activeId;
            link.classList.toggle('is-active', matches);
          });
        });
      },
      {
        rootMargin: '-35% 0px -55% 0px',
        threshold: 0
      }
    );

    sections.forEach((section) => sectionObserver.observe(section));
  }
}

/**
 * Reveal elements smoothly as they enter the viewport.
 */
function initScrollAnimations() {
  const revealElements = document.querySelectorAll('.reveal');
  if (!revealElements.length) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealElements.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  // Add subtle stagger to sibling cards inside grids
  document.querySelectorAll('.cards-grid').forEach((grid) => {
    const cards = grid.querySelectorAll('.reveal');
    cards.forEach((card, index) => {
      card.style.transitionDelay = `${index * 90}ms`;
    });
  });

  document.documentElement.classList.add('js-reveal-ready');

  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.12,
      rootMargin: '0px 0px -40px 0px'
    }
  );

  revealElements.forEach((el) => revealObserver.observe(el));
}

/**
 * Initialize certificate lightbox preview modal.
 */
function initLightbox() {
  const lightbox = document.getElementById('certificate-lightbox');
  const lightboxMedia = document.getElementById('lightbox-media');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxIssuer = document.getElementById('lightbox-issuer');
  const closeBtn = document.getElementById('lightbox-close');
  const triggers = document.querySelectorAll('[data-lightbox-trigger]');

  if (!lightbox || !lightboxMedia || !lightboxTitle || !lightboxIssuer || !triggers.length) {
    return;
  }

  let lastFocusedTrigger = null;

  const openLightbox = (trigger) => {
    lastFocusedTrigger = trigger;

    // Clone the certificate image or SVG inside the clicked button
    const mediaNode = trigger.querySelector('img, svg');
    lightboxMedia.innerHTML = '';
    if (mediaNode) {
      const cloned = mediaNode.cloneNode(true);
      cloned.removeAttribute('aria-hidden');
      lightboxMedia.appendChild(cloned);
    }

    lightboxTitle.textContent = trigger.dataset.certTitle || 'Certificate Preview';
    lightboxIssuer.textContent = trigger.dataset.certIssuer || '';

    lightbox.hidden = false;
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    if (closeBtn) {
      closeBtn.focus();
    }
  };

  const closeLightbox = () => {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    lightbox.setAttribute('aria-hidden', 'true');
    lightboxMedia.innerHTML = '';
    document.body.style.overflow = '';

    if (lastFocusedTrigger) {
      lastFocusedTrigger.focus();
      lastFocusedTrigger = null;
    }
  };

  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => openLightbox(trigger));
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', closeLightbox);
  }

  lightbox.querySelectorAll('[data-lightbox-close]').forEach((el) => {
    el.addEventListener('click', closeLightbox);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !lightbox.hidden) {
      closeLightbox();
    }
  });
}

/**
 * Keep footer copyright year current if #current-year exists.
 */
function updateCopyrightYear() {
  const yearEl = document.getElementById('current-year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
}

document.addEventListener('DOMContentLoaded', initPortfolio);
