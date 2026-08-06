(function () {
  const banner = document.getElementById('statusBanner');
  const statusText = document.getElementById('statusText');
  const statusClose = document.getElementById('statusClose');
  const offlineToggle = document.getElementById('offlineToggle');
  const offlineLabel = document.getElementById('offlineToggleLabel');

  const OFFLINE_READY_KEY = 'nnkodo-offline-ready';

  function showBanner(message, isOffline) {
    if (!banner) return;
    statusText.textContent = message;
    banner.classList.toggle('is-offline', !!isOffline);
    banner.hidden = false;
  }

  function hideBannerSoon(delay) {
    if (!banner) return;
    window.setTimeout(() => {
      banner.hidden = true;
    }, delay || 3200);
  }

  if (statusClose) {
    statusClose.addEventListener('click', () => {
      banner.hidden = true;
    });
  }

  // Online / offline awareness
  window.addEventListener('offline', () => {
    showBanner("You're offline — showing the saved version of this page.", true);
  });

  window.addEventListener('online', () => {
    showBanner("Back online.", false);
    hideBannerSoon(2200);
  });

  // Service worker registration
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('service-worker.js')
        .then((registration) => {
          // If a saved offline copy already exists, reflect that in the UI.
          if (localStorage.getItem(OFFLINE_READY_KEY) === '1') {
            setOfflineReady();
          }

          navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data && event.data.type === 'CACHE_COMPLETE') {
              localStorage.setItem(OFFLINE_READY_KEY, '1');
              setOfflineReady();
              showBanner('Saved — this page will now open offline.', false);
              hideBannerSoon(3200);
            }
          });
        })
        .catch(() => {
          // Offline saving simply won't be available; the site still
          // works fully online, so fail quietly.
        });
    });
  } else if (offlineToggle) {
    offlineToggle.disabled = true;
    offlineLabel.textContent = 'Offline not supported';
  }

  function setOfflineReady() {
    if (!offlineToggle) return;
    offlineToggle.classList.remove('is-busy');
    offlineToggle.classList.add('is-ready');
    offlineLabel.textContent = 'Saved for offline';
  }

  if (offlineToggle) {
    offlineToggle.addEventListener('click', () => {
      if (!('serviceWorker' in navigator)) return;

      offlineToggle.classList.add('is-busy');
      offlineLabel.textContent = 'Saving…';

      navigator.serviceWorker.ready.then((registration) => {
        if (registration.active) {
          registration.active.postMessage({ type: 'CACHE_ALL' });
        }
      });
    });
  }

  // --- Lightbox for viewing images isolated ---
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = lightbox ? lightbox.querySelector('.lightbox-img') : null;
  const lightboxClose = lightbox ? lightbox.querySelector('.lightbox-close') : null;

  function openLightbox(src, alt) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = alt || '';
    lightbox.hidden = false;
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox || !lightboxImg) return;
    lightbox.hidden = true;
    lightbox.setAttribute('aria-hidden', 'true');
    lightboxImg.src = '';
    document.body.style.overflow = '';
  }

  // Attach to images marked .lightboxable
  document.querySelectorAll('img.lightboxable').forEach(img => {
    img.style.cursor = 'zoom-in';
    img.addEventListener('click', (e) => {
      openLightbox(img.src, img.alt || '');
    });
  });

  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      // close when clicking outside the image
      if (e.target === lightbox || e.target === lightboxClose) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lightbox && !lightbox.hidden) {
        closeLightbox();
      }
    });
  }

  // --- Navigation active state ---
  const navLinks = document.querySelectorAll('.nav-links a');
  function setActiveByHash(hash) {
    if (!navLinks.length) return;
    navLinks.forEach(a => {
      if (a.getAttribute('href') === hash) {
        a.classList.add('active');
      } else {
        a.classList.remove('active');
      }
    });
  }

  navLinks.forEach(a => {
    a.addEventListener('click', () => {
      navLinks.forEach(n => n.classList.remove('active'));
      a.classList.add('active');
    });
  });

  window.addEventListener('hashchange', () => {
    setActiveByHash(location.hash || '#home');
  });

  // set initial active link
  setActiveByHash(location.hash || '#home');
  
  // update copyright year if present
  const yearEl = document.getElementById('currentYear');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  /* --- Hero slider: autoplay loop-forward, controls, and swipe --- */
  (function initHeroSlider() {
    const slider = document.querySelector('.hero-slider');
    if (!slider) return;
    const slidesContainer = slider.querySelector('.slides');
    const slides = Array.from(slidesContainer.children);
    let current = 0;
    let autoplayId = null;
    const AUTOPLAY_MS = 3800;

    function goTo(index) {
      current = ((index % slides.length) + slides.length) % slides.length;
      slidesContainer.style.transform = `translateX(-${current * 100}%)`;
    }

    function step() {
      goTo(current + 1);
    }

    function startAutoplay() {
      stopAutoplay();
      autoplayId = window.setInterval(step, AUTOPLAY_MS);
    }
    function stopAutoplay() {
      if (autoplayId) {
        clearInterval(autoplayId);
        autoplayId = null;
      }
    }

    // controls
    const prevBtn = slider.querySelector('.slider-btn.prev');
    const nextBtn = slider.querySelector('.slider-btn.next');
    if (prevBtn) prevBtn.addEventListener('click', () => { goTo(current - 1); });
    if (nextBtn) nextBtn.addEventListener('click', () => { goTo(current + 1); });

    // basic swipe handling (stop while dragging, resume after)
    let pointerDown = false;
    let startX = 0;
    let deltaX = 0;
    slidesContainer.addEventListener('pointerdown', (e) => {
      pointerDown = true;
      startX = e.clientX;
      slidesContainer.setPointerCapture(e.pointerId);
      stopAutoplay();
    });
    slidesContainer.addEventListener('pointermove', (e) => {
      if (!pointerDown) return;
      deltaX = e.clientX - startX;
      slidesContainer.style.transform = `translateX(calc(-${current * 100}% + ${deltaX}px))`;
    });
    function endPointer(e) {
      if (!pointerDown) return;
      pointerDown = false;
      try { slidesContainer.releasePointerCapture(e.pointerId); } catch (err) {}
      if (Math.abs(deltaX) > 60) {
        if (deltaX < 0) { /* swiped left */
          goTo(current + 1);
        } else { /* swiped right */
          goTo(current - 1);
        }
      } else {
        goTo(current); // snap back
      }
      deltaX = 0;
      startAutoplay();
    }
    slidesContainer.addEventListener('pointerup', endPointer);
    slidesContainer.addEventListener('pointercancel', endPointer);
    slidesContainer.addEventListener('lostpointercapture', endPointer);

    // keyboard accessibility
    slides.forEach((s, i) => { s.setAttribute('role', 'group'); s.setAttribute('aria-roledescription', 'slide'); s.setAttribute('aria-label', `Slide ${i+1} of ${slides.length}`); });

    // kick off
    goTo(0);
    startAutoplay();
  })();

  /* --- Theme toggle (light / dark) --- */
  (function initThemeToggle() {
    const toggle = document.getElementById('themeToggle');
    const STORAGE_KEY = 'nnkodo-theme';
    const root = document.documentElement;
    function applyTheme(theme) {
      if (theme === 'dark') {
        root.classList.add('dark');
        root.setAttribute('data-theme', 'dark');
        if (toggle) toggle.innerHTML = '<svg class="theme-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        if (toggle) toggle.setAttribute('aria-pressed', 'true');
      } else {
        root.classList.remove('dark');
        root.setAttribute('data-theme', 'light');
        if (toggle) toggle.innerHTML = '<svg class="theme-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" fill="currentColor"/></svg>';
        if (toggle) toggle.setAttribute('aria-pressed', 'false');
      }
    }

    // choose initial theme: stored -> prefer -> light
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) applyTheme(stored);
    else {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyTheme(prefersDark ? 'dark' : 'light');
    }

    if (!toggle) return;
    // ensure initial ARIA and text reflect state
    toggle.setAttribute('aria-pressed', root.classList.contains('dark') ? 'true' : 'false');
    toggle.addEventListener('click', () => {
      const isDark = root.classList.contains('dark');
      const next = isDark ? 'light' : 'dark';
      applyTheme(next);
      localStorage.setItem(STORAGE_KEY, next);
    });
  })();

  /* --- Prevent double-tap / accidental repeated activations on contact anchors --- */
  (function initContactGuards() {
    // any element with data-contact attribute will be guarded; group items by contact id
    const guarded = document.querySelectorAll('[data-contact]');
    if (!guarded.length) return;

    function handler(e) {
      const el = e.currentTarget;
      const contactId = el.getAttribute('data-contact');
      if (!contactId) return;
      const group = document.querySelectorAll(`[data-contact="${contactId}"]`);
      // if any in group disabled, block
      if (group[0] && group[0].dataset.disabled === '1') {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      e.preventDefault();
      // mark all as disabled to avoid multiple triggers
      group.forEach(g => g.dataset.disabled = '1');
      const href = el.getAttribute('href');
      if (href) {
        // navigate via location so default navigation doesn't fire twice
        window.location.href = href;
      }
      // re-enable after a short delay (1.5s)
      window.setTimeout(() => group.forEach(g => g.dataset.disabled = '0'), 1500);
    }

    guarded.forEach(el => {
      el.addEventListener('click', handler);
      // also guard pointerdown for extra responsiveness on mobile
      el.addEventListener('pointerdown', (e) => {
        if (el.dataset.disabled === '1') {
          e.preventDefault(); e.stopImmediatePropagation();
        }
      });
    });
  })();

  /* --- Reveal secondary phone number behind a small "more" toggle --- */
  (function initPhoneReveal() {
    const moreToggles = document.querySelectorAll('.more-toggle');
    moreToggles.forEach(btn => {
      const phoneGroup = btn.closest('.phone-group');
      if (!phoneGroup) return;
      const more = phoneGroup.querySelector('.more-contacts');
      btn.addEventListener('click', (e) => {
        const isExpanded = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', isExpanded ? 'false' : 'true');
        if (!more) return;
        if (isExpanded) {
          more.hidden = true;
          more.classList.remove('show');
        } else {
          more.hidden = false;
          more.classList.add('show');
        }
      });
    });

    // close any open more-contacts when clicking elsewhere
    document.addEventListener('click', (e) => {
      moreToggles.forEach(btn => {
        const phoneGroup = btn.closest('.phone-group');
        const more = phoneGroup ? phoneGroup.querySelector('.more-contacts') : null;
        if (!more || more.hidden) return;
        if (!phoneGroup.contains(e.target)) {
          btn.setAttribute('aria-expanded', 'false');
          more.hidden = true;
          more.classList.remove('show');
        }
      });
    });
  })();

})();
