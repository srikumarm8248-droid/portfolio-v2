/* Particle field: uses assets/me.jpg portrait if present, otherwise monumental "SK" letters.
 * Mobile (<768px): ~6,000 particles | Desktop (>=768px): ~15,000 particles.
 * Pointer/touch scatters nearby particles and they smoothly spring back.
 */
(function () {
  const canvas = document.getElementById("particle-canvas");
  const hero = document.getElementById("home");
  if (!canvas || !hero) return;

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let rafId = null;
  let running = false;
  let active = false;
  let assembled = false;
  let pointer = { x: -9999, y: -9999, down: false, active: false };
  let portraitImg = null;
  let mode = "sk";

  function targetCount() {
    return window.innerWidth < 768 ? 6000 : 15000;
  }

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(300, Math.round(rect.width));
    height = Math.max(420, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function buildPointsFromSK(count) {
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const octx = off.getContext("2d");
    const fontSize = Math.min(width * 0.58, height * 0.43, 370);
    const centerY = height * (width < 768 ? 0.37 : 0.34);

    octx.clearRect(0, 0, width, height);
    octx.fillStyle = "#ffffff";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.font = `900 ${fontSize}px "Archivo Black", Impact, "Arial Black", sans-serif`;
    octx.fillText("SK", width / 2, centerY);

    const img = octx.getImageData(0, 0, width, height).data;
    const candidates = [];
    const step = width < 768 ? 2 : 3;

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const a = img[(y * width + x) * 4 + 3];
        if (a > 120) {
          candidates.push(x, y, a / 255);
        }
      }
    }

    const totalAvail = candidates.length / 3;
    const pts = [];
    if (totalAvail === 0) return pts;

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * totalAvail) * 3;
      const jitter = step * 0.7;
      const tx = candidates[idx] + (Math.random() - 0.5) * jitter;
      const ty = candidates[idx + 1] + (Math.random() - 0.5) * jitter;
      const shade = candidates[idx + 2];
      const bright = Math.round(175 + shade * 80);
      const blue = Math.min(255, bright + 14);
      pts.push({ tx, ty, color: `rgba(${bright},${bright + 4},${blue},${0.52 + Math.random() * 0.38})` });
    }
    return pts;
  }

  function buildPointsFromPortrait(img, count) {
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const octx = off.getContext("2d");

    const maxW = width * (width < 768 ? 0.78 : 0.42);
    const maxH = height * (width < 768 ? 0.52 : 0.68);
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = (width - dw) / 2;
    const dy = height * (width < 768 ? 0.36 : 0.42) - dh / 2;

    octx.drawImage(img, dx, dy, dw, dh);
    const data = octx.getImageData(0, 0, width, height).data;
    const candidates = [];
    const step = width < 768 ? 2 : 3;

    for (let y = Math.max(0, Math.floor(dy)); y < Math.min(height, Math.ceil(dy + dh)); y += step) {
      for (let x = Math.max(0, Math.floor(dx)); x < Math.min(width, Math.ceil(dx + dw)); x += step) {
        const i = (y * width + x) * 4;
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (lum > 38) {
          candidates.push(x, y, lum);
        }
      }
    }

    const totalAvail = candidates.length / 3;
    const pts = [];
    if (totalAvail === 0) return buildPointsFromSK(count);

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * totalAvail) * 3;
      const lum = candidates[idx + 2];
      const alpha = Math.min(0.95, 0.25 + (lum / 255) * 0.7);
      const b = Math.round(120 + (lum / 255) * 135);
      pts.push({
        tx: candidates[idx] + (Math.random() - 0.5) * step,
        ty: candidates[idx + 1] + (Math.random() - 0.5) * step,
        color: `rgba(${b},${b + 2},${Math.min(255, b + 10)},${alpha.toFixed(2)})`,
      });
    }
    return pts;
  }

  function createParticles(instant) {
    resize();
    const count = targetCount();
    const pts = portraitImg
      ? buildPointsFromPortrait(portraitImg, count)
      : buildPointsFromSK(count);
    mode = portraitImg ? "portrait" : "sk";

    particles = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.max(width, height) * (0.28 + Math.random() * 0.55);
      particles[i] = {
        x: instant ? p.tx : width / 2 + Math.cos(angle) * dist,
        y: instant ? p.ty : height * 0.4 + Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
        tx: p.tx,
        ty: p.ty,
        size: width < 768 ? 1.15 : 1.25,
        color: p.color,
      };
    }

    canvas.dataset.particleCount = String(particles.length);
    canvas.dataset.particleMode = mode;
    assembled = instant;
  }

  function drawFrame() {
    ctx.clearRect(0, 0, width, height);
    const radius = width < 768 ? 78 : 115;
    const radiusSq = radius * radius;
    const spring = assembled ? 0.065 : 0.032;
    const damping = 0.84;
    let settled = 0;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      let fx = (p.tx - p.x) * spring;
      let fy = (p.ty - p.y) * spring;

      if (pointer.active && !reducedMotion.matches) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < radiusSq && dSq > 0.01) {
          const d = Math.sqrt(dSq);
          const push = ((radius - d) / radius) * (pointer.down ? 16 : 9);
          fx += (dx / d) * push;
          fy += (dy / d) * push;
        }
      }

      p.vx = (p.vx + fx) * damping;
      p.vy = (p.vy + fy) * damping;
      p.x += p.vx;
      p.y += p.vy;

      if (Math.abs(p.tx - p.x) < 1.2 && Math.abs(p.ty - p.y) < 1.2) {
        settled++;
      }

      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }

    if (!assembled && settled > particles.length * 0.7) {
      assembled = true;
    }
  }

  function loop() {
    if (!running) return;
    drawFrame();
    rafId = window.requestAnimationFrame(loop);
  }

  function start(instant) {
    active = true;
    createParticles(Boolean(instant || reducedMotion.matches));
    drawFrame();
    if (!reducedMotion.matches && !running) {
      running = true;
      loop();
    }
  }

  function tryLoadPortrait(onReady) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (img.naturalWidth > 0) {
        portraitImg = img;
      }
      onReady();
    };
    img.onerror = () => {
      portraitImg = null;
      onReady();
    };
    img.src = "assets/me.jpg";
  }

  function updatePointer(clientX, clientY) {
    const rect = hero.getBoundingClientRect();
    pointer.x = clientX - rect.left;
    pointer.y = clientY - rect.top;
    pointer.active = pointer.y >= 0 && pointer.y <= rect.height;
  }

  hero.addEventListener("pointermove", (e) => updatePointer(e.clientX, e.clientY), { passive: true });
  hero.addEventListener("pointerdown", (e) => {
    pointer.down = true;
    updatePointer(e.clientX, e.clientY);
  }, { passive: true });
  window.addEventListener("pointerup", () => {
    pointer.down = false;
  }, { passive: true });
  hero.addEventListener("pointerleave", () => {
    pointer.active = false;
    pointer.down = false;
  });

  hero.addEventListener("touchmove", (e) => {
    if (e.touches[0]) {
      pointer.down = true;
      updatePointer(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });
  hero.addEventListener("touchend", () => {
    pointer.down = false;
    window.setTimeout(() => {
      pointer.active = false;
    }, 180);
  }, { passive: true });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (active) {
        createParticles(true);
        drawFrame();
      }
    }, 200);
  });

  let readyToStart = false;
  let pendingStart = null;
  tryLoadPortrait(() => {
    readyToStart = true;
    if (pendingStart !== null) {
      start(pendingStart);
      pendingStart = null;
    }
  });

  window.SKParticles = {
    start(instant) {
      if (readyToStart) {
        start(instant);
      } else {
        pendingStart = Boolean(instant);
      }
    },
    getState() {
      return { active, mode, count: particles.length, assembled };
    },
  };
})();
