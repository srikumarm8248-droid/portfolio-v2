const WHATSAPP_NUMBER = "918248128329";
const INTRO_KEY = "skm_v2_intro_done";
const WORD_1 = "SRI KUMAR";
const WORD_2 = "PORTFOLIO";

const body = document.body;
const root = document.documentElement;
const siteHeader = document.getElementById("site-header");
const menuToggle = document.getElementById("menu-toggle");
const siteNav = document.getElementById("site-nav");
const bangStage = document.getElementById("bang-stage");
const bangDot = document.getElementById("bang-dot");
const bangBar = document.getElementById("bang-bar");
const introStage = document.getElementById("intro-stage");
const titleLine = document.getElementById("title-line");
const heroMeta = document.getElementById("hero-meta");
const skipBtn = document.getElementById("skip-intro");
const yearEl = document.getElementById("year");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

/* Build character spans for 3D tumble & one-by-one flip */
function renderChars(text, className) {
  if (!titleLine) return [];
  titleLine.textContent = "";
  const spans = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const span = document.createElement("span");
    span.className = "title-char" + (ch === " " ? " is-space" : "") + (className ? ` ${className}` : "");
    span.textContent = ch === " " ? "\u00a0" : ch;
    titleLine.appendChild(span);
    spans.push(span);
  }
  return spans;
}

let introTimers = [];
let introFinished = false;

function schedule(fn, ms) {
  const id = window.setTimeout(fn, ms);
  introTimers.push(id);
}

function clearIntroTimers() {
  introTimers.forEach((id) => window.clearTimeout(id));
  introTimers = [];
}

function markIntroDone() {
  try {
    sessionStorage.setItem(INTRO_KEY, "1");
  } catch {
    /* ignore restricted storage */
  }
}

function hasSeenIntro() {
  try {
    return sessionStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

function finishIntro(instantParticles) {
  if (introFinished) return;
  introFinished = true;
  clearIntroTimers();
  markIntroDone();

  body.classList.remove("intro-active");
  bangStage?.classList.remove("is-active");
  bangStage?.classList.add("is-gone");
  renderChars(WORD_2, "is-tumbled");
  introStage?.classList.add("is-lower");
  heroMeta?.classList.add("is-visible");
  siteHeader?.classList.add("is-visible");
  skipBtn?.classList.add("is-hidden");

  if (window.SKParticles) {
    window.SKParticles.start(Boolean(instantParticles));
  }
}

/* 0-12s intro timeline */
function playIntro() {
  // 0.0 - 1.5s: glowing dot drops and bounces
  bangStage?.classList.add("is-active");
  bangDot?.classList.add("is-dropping");

  // 1.5 - 2.0s: bar falls above it forming "!"
  schedule(() => {
    bangBar?.classList.add("is-falling");
  }, 1480);

  // 2.0 - 4.5s: "!" exits, 3D letters tumble out to form "SRI KUMAR"
  schedule(() => {
    bangStage?.classList.add("is-gone");
    const chars = renderChars(WORD_1, "");
    chars.forEach((span, idx) => {
      schedule(() => {
        span.classList.add("is-tumbled");
      }, idx * 95 + 40);
    });
  }, 2050);

  // 4.5 - 6.5s: letters flip one by one into "PORTFOLIO"
  schedule(() => {
    const chars = Array.from(titleLine?.querySelectorAll(".title-char") || []);
    chars.forEach((span, idx) => {
      schedule(() => {
        span.classList.add("is-flip-out");
        schedule(() => {
          const nextChar = WORD_2[idx] || "";
          span.classList.remove("is-space", "is-flip-out");
          span.textContent = nextChar === " " ? "\u00a0" : nextChar;
          span.classList.add("is-flip-in");
        }, 220);
      }, idx * 140);
    });
  }, 4500);

  // 6.5 - 7.5s: title slides to lower third; name, role and Contact fade in
  schedule(() => {
    introStage?.classList.add("is-lower");
    heroMeta?.classList.add("is-visible");
  }, 6500);

  // 7.5 - 8.5s: nav fades in & scroll unlocks
  schedule(() => {
    siteHeader?.classList.add("is-visible");
    body.classList.remove("intro-active");
  }, 7500);

  // 8.5 - 12.0s: particles assemble SK (or portrait if assets/me.jpg exists)
  schedule(() => {
    window.SKParticles?.start(false);
  }, 8500);

  // Mark complete at 12.0s
  schedule(() => {
    introFinished = true;
    markIntroDone();
    skipBtn?.classList.add("is-hidden");
  }, 12000);
}

skipBtn?.addEventListener("click", () => finishIntro(true));

if (reducedMotion.matches || hasSeenIntro()) {
  finishIntro(true);
} else {
  const startTimeline = () => playIntro();
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]).then(startTimeline);
  } else {
    startTimeline();
  }
}

/* Mobile menu */
function setMenuOpen(open) {
  if (!menuToggle || !siteNav) return;
  siteNav.classList.toggle("is-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  const label = menuToggle.querySelector(".menu-text");
  if (label) label.textContent = open ? "Close" : "Menu";
}

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", () => {
    setMenuOpen(!siteNav.classList.contains("is-open"));
  });

  siteNav.addEventListener("click", (event) => {
    if (event.target instanceof HTMLAnchorElement && siteNav.classList.contains("is-open")) {
      setMenuOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && siteNav.classList.contains("is-open")) {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (
      siteNav.classList.contains("is-open") &&
      siteHeader &&
      !siteHeader.contains(event.target)
    ) {
      setMenuOpen(false);
    }
  });
}

/* Scroll reveals */
const revealEls = Array.from(document.querySelectorAll("[data-reveal]"));
if (!reducedMotion.matches && "IntersectionObserver" in window && revealEls.length > 0) {
  root.classList.add("reveal-ready");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -24px 0px" }
  );
  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("is-visible"));
}

/* Service card -> Contact with preselected service */
const serviceSelect = document.getElementById("contact-service");
document.querySelectorAll("[data-select-service]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const svc = btn.getAttribute("data-select-service");
    if (!svc || !serviceSelect) return;
    serviceSelect.value = svc;
    serviceSelect.classList.remove("is-preselected");
    void serviceSelect.offsetWidth;
    serviceSelect.classList.add("is-preselected");
    clearError(serviceSelect, errorEls.service);
    window.setTimeout(() => serviceSelect.classList.remove("is-preselected"), 1500);
  });
});

/* Contact form -> same-tab WhatsApp redirect (no popup) */
const contactForm = document.getElementById("contact-form");
const nameInput = document.getElementById("contact-name");
const emailInput = document.getElementById("contact-email");
const messageInput = document.getElementById("contact-message");
const clearBtn = document.getElementById("clear-form-btn");

const errorEls = {
  name: document.getElementById("error-name"),
  email: document.getElementById("error-email"),
  service: document.getElementById("error-service"),
  message: document.getElementById("error-message"),
};

function setError(input, el, msg) {
  input?.setAttribute("aria-invalid", "true");
  if (el) {
    el.textContent = msg;
    el.hidden = false;
  }
}

function clearError(input, el) {
  input?.removeAttribute("aria-invalid");
  if (el) {
    el.textContent = "";
    el.hidden = true;
  }
}

[
  [nameInput, errorEls.name],
  [emailInput, errorEls.email],
  [serviceSelect, errorEls.service],
  [messageInput, errorEls.message],
].forEach(([input, el]) => {
  input?.addEventListener("input", () => clearError(input, el));
  input?.addEventListener("change", () => clearError(input, el));
});

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

contactForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  let firstInvalid = null;

  const name = nameInput?.value.trim() || "";
  if (name.length < 2) {
    setError(nameInput, errorEls.name, "Please enter at least 2 characters for your name.");
    firstInvalid = firstInvalid || nameInput;
  } else {
    clearError(nameInput, errorEls.name);
  }

  const email = emailInput?.value.trim() || "";
  if (!emailRe.test(email)) {
    setError(emailInput, errorEls.email, "Please enter a valid email address.");
    firstInvalid = firstInvalid || emailInput;
  } else {
    clearError(emailInput, errorEls.email);
  }

  const service = serviceSelect?.value || "";
  if (!service) {
    setError(serviceSelect, errorEls.service, "Please choose a service.");
    firstInvalid = firstInvalid || serviceSelect;
  } else {
    clearError(serviceSelect, errorEls.service);
  }

  const message = messageInput?.value.trim() || "";
  if (message.length < 10) {
    setError(messageInput, errorEls.message, "Please share at least 10 characters about your project.");
    firstInvalid = firstInvalid || messageInput;
  } else {
    clearError(messageInput, errorEls.message);
  }

  if (firstInvalid) {
    firstInvalid.closest(".form-field")?.scrollIntoView({
      behavior: reducedMotion.matches ? "auto" : "smooth",
      block: "center",
    });
    firstInvalid.focus({ preventScroll: true });
    return;
  }

  const text =
    `Hi Sri Kumar, I'm ${name}.\n` +
    `Service: ${service}\n` +
    `Email: ${email}\n\n` +
    `${message}`;
  const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

  window.location.href = waUrl;
});

clearBtn?.addEventListener("click", () => {
  contactForm?.reset();
  clearError(nameInput, errorEls.name);
  clearError(emailInput, errorEls.email);
  clearError(serviceSelect, errorEls.service);
  clearError(messageInput, errorEls.message);
});
