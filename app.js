(function () {
  'use strict';

  const WHATSAPP_NUMBER = '918248128329';
  const header = document.getElementById('siteHeader');
  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const drawerClose = document.getElementById('drawerClose');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const serviceSelect = document.getElementById('serviceSelect');
  const messageInput = document.getElementById('senderMessage');
  const contactForm = document.getElementById('contactForm');
  const formError = document.getElementById('formError');
  const formStatus = document.getElementById('formStatus');
  const contactSection = document.getElementById('contact');
  const yearEl = document.getElementById('currentYear');

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* Header scrolled state */
  function syncHeader() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 24);
  }
  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });

  /* Mobile drawer */
  function openDrawer() {
    mobileDrawer.classList.add('open');
    mobileDrawer.setAttribute('aria-hidden', 'false');
    menuToggle.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    drawerClose.focus();
  }

  function closeDrawer() {
    mobileDrawer.classList.remove('open');
    mobileDrawer.setAttribute('aria-hidden', 'true');
    menuToggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  if (menuToggle && mobileDrawer && drawerClose && drawerBackdrop) {
    menuToggle.addEventListener('click', openDrawer);
    drawerClose.addEventListener('click', () => {
      closeDrawer();
      menuToggle.focus();
    });
    drawerBackdrop.addEventListener('click', closeDrawer);
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeDrawer);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileDrawer.classList.contains('open')) {
        closeDrawer();
        menuToggle.focus();
      }
    });
  }

  /* Service prefill buttons */
  document.querySelectorAll('.service-cta').forEach((btn) => {
    btn.addEventListener('click', () => {
      const svc = btn.getAttribute('data-service') || 'General Inquiry';
      if (serviceSelect) serviceSelect.value = svc;
      contactSection?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => {
        if (messageInput && !messageInput.value.trim()) {
          messageInput.value = `Hi, I'm interested in your ${svc} work and would like to work with you.`;
        }
        document.getElementById('senderName')?.focus({ preventScroll: true });
      }, 450);
    });
  });

  /* Safe progressive scroll reveal */
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReduced && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-ready');
    const reveals = document.querySelectorAll('.reveal');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    reveals.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add('is-visible');
      } else {
        el.classList.add('will-reveal');
        io.observe(el);
      }
    });
  }

  /* Contact form -> WhatsApp */
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      formError.textContent = '';
      formStatus.textContent = '';

      const name = (document.getElementById('senderName')?.value || '').trim();
      const contact = (document.getElementById('senderEmail')?.value || '').trim();
      const service = (serviceSelect?.value || 'General Inquiry').trim();
      const message = (messageInput?.value || '').trim();

      if (!name) {
        formError.textContent = 'Please enter your name.';
        document.getElementById('senderName')?.focus();
        return;
      }
      if (!message) {
        formError.textContent = 'Please enter brief project details.';
        messageInput?.focus();
        return;
      }

      const lines = [
        "Hi, I'm interested in your work and would like to work with you",
        '',
        `Name: ${name}`,
      ];
      if (contact) lines.push(`Contact: ${contact}`);
      lines.push(`Service: ${service}`);
      lines.push(`Details: ${message}`);

      const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
      formStatus.textContent = 'Opening WhatsApp with your message...';
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    });
  }
})();
