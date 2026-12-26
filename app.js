/* =========================================================
   Sri Kumar M — Portfolio v2 Application Logic
   Exact written intro timeline:
     0.0s–1.5s : Glowing dot drops & bounces
     1.5s–2.0s : Bar falls above it, forming "!"
     2.0s–4.5s : 3D letters tumble out -> "SRI KUMAR"
     4.5s–6.5s : Letters flip one by one -> "PORTFOLIO"
     6.5s–7.5s : Title slides to lower third; name, role, Contact fade in
     7.5s–8.5s : Nav fades in
     8.5s–12.0s: Particles assemble portrait behind title
   ========================================================= */

(function () {
  'use strict';

  const SESSION_KEY = 'sk_intro_seen';
  const WHATSAPP_NUMBER = '918248128329';

  const FRONT_WORD = 'SRI KUMAR'; // 9 slots
  const BACK_WORD = 'PORTFOLIO';  // 9 slots

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = reducedMotionQuery.matches;

  // DOM References
  const body = document.body;
  const siteHeader = document.getElementById('siteHeader');
  const skipIntroBtn = document.getElementById('skipIntroBtn');
  const replayIntroBtn = document.getElementById('replayIntroBtn');

  const introStage = document.getElementById('introStage');
  const exclAssembly = document.getElementById('exclAssembly');
  const exclBar = document.getElementById('exclBar');
  const exclDot = document.getElementById('exclDot');
  const exclRipple = document.getElementById('exclRipple');
  const kineticTitleWrap = document.getElementById('kineticTitleWrap');
  const kineticTitle = document.getElementById('kineticTitle');

  const heroStaticTitle = document.getElementById('heroStaticTitle');
  const heroName = document.getElementById('heroName');
  const heroRole = document.getElementById('heroRole');
  const heroActions = document.getElementById('heroActions');
  const heroHint = document.getElementById('heroHint');
  const portraitCanvas = document.getElementById('portraitCanvas');

  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const drawerClose = document.getElementById('drawerClose');

  const serviceSelect = document.getElementById('serviceSelect');
  const contactForm = document.getElementById('contactForm');
  const senderName = document.getElementById('senderName');
  const senderEmail = document.getElementById('senderEmail');
  const senderMessage = document.getElementById('senderMessage');
  const formStatus = document.getElementById('formStatus');
  const currentYear = document.getElementById('currentYear');

  if (currentYear) {
    currentYear.textContent = String(new Date().getFullYear());
  }

  // Initialize Particle Portrait
  const portrait = window.createParticlePortrait(portraitCanvas, 'assets/me.jpg', {
    reducedMotion: prefersReducedMotion
  });
  window.__PORTRAIT__ = portrait;

  // Timer queue for clean cancel/skip/replay
  let timers = [];
  let introRunning = false;

  function schedule(fn, ms) {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    while (timers.length) {
      window.clearTimeout(timers.pop());
    }
  }

  function buildKineticSlots() {
    kineticTitle.innerHTML = '';
    const count = Math.max(FRONT_WORD.length, BACK_WORD.length);

    // Deterministic spread vectors so letters burst cleanly out from "!"
    const vectors = [
      { tx: -120, ty: -90, tz: -280, rx: 165, ry: -110, rz: -38 },
      { tx: -80,  ty: 110, tz: -260, rx: -150, ry: 95,  rz: 26 },
      { tx: -40,  ty: -120, tz: -310, rx: 190, ry: 140, rz: -24 },
      { tx: 0,    ty: 80,  tz: -220, rx: -120, ry: -90, rz: 18 },
      { tx: 20,   ty: -95, tz: -300, rx: 155, ry: -130, rz: 32 },
      { tx: 60,   ty: 115, tz: -270, rx: -175, ry: 110, rz: -30 },
      { tx: 95,   ty: -105, tz: -290, rx: 140, ry: 150, rz: 28 },
      { tx: 130,  ty: 90,  tz: -250, rx: -160, ry: -105, rz: -22 },
      { tx: 165,  ty: -80, tz: -320, rx: 185, ry: 120, rz: 36 }
    ];

    const slots = [];
    for (let i = 0; i < count; i++) {
      const frontChar = FRONT_WORD[i] || ' ';
      const backChar = BACK_WORD[i] || ' ';
      const slot = document.createElement('span');
      slot.className = 'k-slot' + (frontChar === ' ' ? ' space-slot' : '');

      const v = vectors[i % vectors.length];
      slot.style.setProperty('--tx', v.tx + 'px');
      slot.style.setProperty('--ty', v.ty + 'px');
      slot.style.setProperty('--tz', v.tz + 'px');
      slot.style.setProperty('--rx', v.rx + 'deg');
      slot.style.setProperty('--ry', v.ry + 'deg');
      slot.style.setProperty('--rz', v.rz + 'deg');
      slot.style.setProperty('--delay', (i * 0.115).toFixed(3) + 's');
      slot.style.setProperty('--flip-delay', (i * 0.155).toFixed(3) + 's');

      const front = document.createElement('span');
      front.className = 'k-face k-front';
      front.textContent = frontChar === ' ' ? '\u00A0' : frontChar;

      const back = document.createElement('span');
      back.className = 'k-face k-back';
      back.textContent = backChar === ' ' ? '\u00A0' : backChar;

      slot.appendChild(front);
      slot.appendChild(back);
      kineticTitle.appendChild(slot);
      slots.push(slot);
    }

    return slots;
  }

  function resetIntroElements() {
    exclAssembly.classList.remove('fade-out');
    exclBar.classList.remove('anim-drop');
    exclDot.classList.remove('anim-drop');
    exclRipple.classList.remove('anim-pulse');
    void exclDot.offsetWidth; // Force reflow for replay

    kineticTitleWrap.style.transform = '';
    kineticTitleWrap.style.opacity = '1';
    kineticTitle.innerHTML = '';

    introStage.classList.remove('hidden');

    heroStaticTitle.classList.remove('visible');
    heroName.classList.remove('visible');
    heroRole.classList.remove('visible');
    heroActions.classList.remove('visible');
    heroHint.classList.remove('visible');

    siteHeader.classList.remove('visible');
    portraitCanvas.classList.remove('active');
  }

  function markIntroSeen() {
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch (_) {
      // sessionStorage may be disabled in private contexts
    }
  }

  function hasSeenIntro() {
    try {
      return window.sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function finishIntroImmediate(withStaticPortrait) {
    clearTimers();
    introRunning = false;
    markIntroSeen();

    body.classList.remove('intro-active');
    introStage.classList.add('hidden');
    skipIntroBtn.classList.remove('visible');

    heroStaticTitle.classList.add('visible');
    heroName.classList.add('visible');
    heroRole.classList.add('visible');
    heroActions.classList.add('visible');
    if (!prefersReducedMotion) {
      heroHint.classList.add('visible');
    }
    siteHeader.classList.add('visible');

    if (withStaticPortrait || prefersReducedMotion) {
      portrait.showStatic();
    } else {
      portrait.showInstant();
    }

    window.__INTRO_STATE__ = 'done';
  }

  function startIntroSequence() {
    if (prefersReducedMotion) {
      finishIntroImmediate(true);
      return;
    }

    clearTimers();
    resetIntroElements();
    introRunning = true;
    window.__INTRO_STATE__ = 'playing';

    body.classList.add('intro-active');
    skipIntroBtn.classList.add('visible');
    window.scrollTo({ top: 0, behavior: 'auto' });

    const slots = buildKineticSlots();

    // 0.0s–1.5s: Glowing dot drops & bounces
    exclDot.classList.add('anim-drop');
    exclRipple.classList.add('anim-pulse');
    window.__INTRO_STATE__ = 'dot-bounce';

    // 1.5s–2.0s: Bar falls above dot, forming "!"
    schedule(() => {
      exclBar.classList.add('anim-drop');
      window.__INTRO_STATE__ = 'exclamation';
    }, 1500);

    // 2.0s–4.5s: 3D letters tumble out and form "SRI KUMAR"
    schedule(() => {
      exclAssembly.classList.add('fade-out');
      slots.forEach((slot) => slot.classList.add('tumble-in'));
      window.__INTRO_STATE__ = 'tumble-sri-kumar';
    }, 2000);

    // 4.5s–6.5s: Letters flip one by one into "PORTFOLIO"
    schedule(() => {
      slots.forEach((slot) => {
        if (slot.classList.contains('space-slot')) {
          slot.classList.add('settled-space');
        }
        slot.classList.add('flip-out');
      });
      window.__INTRO_STATE__ = 'flip-portfolio';
    }, 4500);

    // 6.5s–7.5s: Title slides to lower third; name, role & Contact fade in
    schedule(() => {
      const wrapRect = kineticTitleWrap.getBoundingClientRect();
      const targetRect = heroStaticTitle.getBoundingClientRect();
      const deltaY = (targetRect.top + targetRect.height / 2) - (wrapRect.top + wrapRect.height / 2);

      kineticTitleWrap.style.transform = 'translate3d(0, ' + Math.round(deltaY) + 'px, 0)';
      window.__INTRO_STATE__ = 'lower-third';

      // Fade in name, role, and Contact button while title settles
      schedule(() => {
        heroName.classList.add('visible');
        heroRole.classList.add('visible');
        heroActions.classList.add('visible');
      }, 280);

      // Crossfade kinetic layer cleanly onto static accessible h1
      schedule(() => {
        heroStaticTitle.classList.add('visible');
        kineticTitleWrap.style.opacity = '0';
      }, 780);
    }, 6500);

    // 7.5s–8.5s: Nav fades in & scroll unlocks
    schedule(() => {
      introStage.classList.add('hidden');
      siteHeader.classList.add('visible');
      body.classList.remove('intro-active');
      window.__INTRO_STATE__ = 'nav-in';
    }, 7500);

    // 8.5s–12.0s: Particles assemble portrait behind title
    schedule(() => {
      portrait.startAssembly(3500);
      window.__INTRO_STATE__ = 'particle-assembly';
    }, 8500);

    // 11.6s: Fade in subtle scatter hint
    schedule(() => {
      heroHint.classList.add('visible');
    }, 11600);

    // 12.0s: Complete intro & hide Skip button
    schedule(() => {
      introRunning = false;
      markIntroSeen();
      skipIntroBtn.classList.remove('visible');
      window.__INTRO_STATE__ = 'done';
    }, 12000);
  }

  // Decide whether to play intro on load
  const params = new URLSearchParams(window.location.search);
  const forceIntro = params.get('intro') === '1';

  if (prefersReducedMotion) {
    finishIntroImmediate(true);
  } else if (forceIntro || !hasSeenIntro()) {
    startIntroSequence();
  } else {
    finishIntroImmediate(false);
  }

  // Skip & Replay handlers
  skipIntroBtn.addEventListener('click', () => {
    if (introRunning) {
      finishIntroImmediate(false);
    }
  });

  if (replayIntroBtn) {
    replayIntroBtn.addEventListener('click', () => {
      if (prefersReducedMotion) return;
      try {
        window.sessionStorage.removeItem(SESSION_KEY);
      } catch (_) {}
      startIntroSequence();
    });
  }

  // =========================================================
  // Mobile Navigation Drawer
  // =========================================================
  let lastFocused = null;

  function openDrawer() {
    lastFocused = document.activeElement;
    mobileDrawer.classList.add('open');
    mobileDrawer.setAttribute('aria-hidden', 'false');
    menuToggle.setAttribute('aria-expanded', 'true');
    body.classList.add('drawer-open');
    drawerClose.focus();
  }

  function closeDrawer() {
    mobileDrawer.classList.remove('open');
    mobileDrawer.setAttribute('aria-hidden', 'true');
    menuToggle.setAttribute('aria-expanded', 'false');
    body.classList.remove('drawer-open');
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  menuToggle.addEventListener('click', () => {
    if (mobileDrawer.classList.contains('open')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  });

  drawerClose.addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);

  document.querySelectorAll('.drawer-link').forEach((link) => {
    link.addEventListener('click', () => {
      closeDrawer();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileDrawer.classList.contains('open')) {
      closeDrawer();
    }
  });

  // =========================================================
  // Header scroll state & active nav link
  // =========================================================
  const navLinks = Array.from(document.querySelectorAll('.desktop-nav .nav-link'));
  const sections = ['home', 'about', 'services', 'projects', 'contact']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function updateHeaderScroll() {
    if (window.scrollY > 36) {
      siteHeader.classList.add('scrolled');
    } else {
      siteHeader.classList.remove('scrolled');
    }
  }

  window.addEventListener('scroll', updateHeaderScroll, { passive: true });
  updateHeaderScroll();

  if ('IntersectionObserver' in window) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            const matches = link.getAttribute('href') === '#' + id;
            link.classList.toggle('active', matches);
          });
        });
      },
      { rootMargin: '-40% 0px -45% 0px', threshold: 0 }
    );
    sections.forEach((sec) => navObserver.observe(sec));
  }

  // =========================================================
  // Scroll Reveals
  // =========================================================
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('in-view'));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.08 }
    );
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  // =========================================================
  // Service Buttons & Demo Project CTAs -> Preselect Contact
  // =========================================================
  function selectServiceAndScroll(serviceName) {
    if (serviceSelect && serviceName) {
      serviceSelect.value = serviceName;
      const field = serviceSelect.closest('.form-field');
      if (field) {
        field.classList.add('preselected');
        window.setTimeout(() => field.classList.remove('preselected'), 1800);
      }
    }

    // Ensure intro is unlocked if user jumps directly
    if (introRunning) {
      finishIntroImmediate(false);
    }

    const contactSection = document.getElementById('contact');
    if (contactSection) {
      contactSection.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    }

    // Focus name input gently after scroll settles
    window.setTimeout(() => {
      if (senderName) {
        senderName.focus({ preventScroll: true });
      }
    }, prefersReducedMotion ? 0 : 650);
  }

  document.querySelectorAll('[data-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const svc = btn.getAttribute('data-service');
      selectServiceAndScroll(svc);
    });
  });

  // =========================================================
  // Contact Form -> Direct WhatsApp Same-Tab Redirect (no popup)
  // =========================================================
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    formStatus.className = 'form-status';

    const nameVal = senderName.value.trim();
    const emailVal = senderEmail.value.trim();
    const serviceVal = serviceSelect.value;
    const messageVal = senderMessage.value.trim();

    if (!nameVal) {
      formStatus.textContent = 'Please enter your name.';
      formStatus.classList.add('error');
      senderName.focus();
      return;
    }

    if (!messageVal) {
      formStatus.textContent = 'Please add a short note about your project.';
      formStatus.classList.add('error');
      senderMessage.focus();
      return;
    }

    const lines = [
      'Hello Sri Kumar, I found your portfolio.',
      'Name: ' + nameVal,
      emailVal ? 'Contact: ' + emailVal : null,
      'Service: ' + serviceVal,
      'Details: ' + messageVal
    ].filter(Boolean);

    const waUrl = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(lines.join('\n'));
    window.__LAST_WA_URL__ = waUrl;

    formStatus.textContent = 'Opening WhatsApp with your details...';
    formStatus.classList.add('ok');

    // Same-tab navigation — no window.open, no popup blocker issues
    window.location.href = waUrl;
  });
})();
