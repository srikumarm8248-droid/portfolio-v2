/* =========================================================
   Particle Portrait Canvas Engine
   - Mobile (<= 768px): 6,000 particles
   - Desktop (> 768px): 15,000 particles
   - Suppresses flat crimson background from assets/me.jpg
   - Assembles over 8.5s–12.0s; scatters on pointer/touch
     and springs cleanly back into portrait
   - Respects prefers-reduced-motion
   ========================================================= */

(function () {
  'use strict';

  const BUCKET_COLORS = [
    'rgba(105, 118, 140, 0.42)',
    'rgba(138, 151, 173, 0.56)',
    'rgba(168, 180, 199, 0.68)',
    'rgba(198, 208, 224, 0.78)',
    'rgba(222, 229, 240, 0.86)',
    'rgba(236, 241, 248, 0.92)',
    'rgba(246, 248, 252, 0.96)',
    'rgba(255, 255, 255, 1)'
  ];

  function createParticlePortrait(canvas, imageSrc, options) {
    const opts = options || {};
    const ctx = canvas.getContext('2d', { alpha: true });
    const reducedMotion = Boolean(opts.reducedMotion);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let count = 0;

    // Typed arrays for 60fps performance
    let x, y, vx, vy, tx, ty, sx, sy, bucket, size, delay;
    let sourceImg = null;
    let imageReady = false;

    let rafId = null;
    let active = false;
    let assembled = false;
    let assemblyStart = 0;
    let assemblyDuration = 3500;
    let mode = 'idle'; // 'idle' | 'assembling' | 'interactive' | 'static'

    // Pointer state
    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
      radius: 110
    };

    function targetParticleCount() {
      return window.innerWidth <= 768 ? 6000 : 15000;
    }

    function publishDebug() {
      window.__PORTRAIT_PARTICLES__ = {
        count,
        mode,
        assembled,
        reducedMotion,
        imageReady,
        viewportWidth: window.innerWidth
      };
    }

    function sizeCanvas() {
      const rect = canvas.parentElement.getBoundingClientRect();
      width = Math.max(300, Math.round(rect.width));
      height = Math.max(400, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pointer.radius = width <= 768 ? 84 : 132;
    }

    function sampleFallback(n) {
      // Graceful procedural head-and-shoulders silhouette if image fails
      const cx = width * 0.5;
      const cy = height * (width <= 768 ? 0.36 : 0.41);
      const scale = Math.min(width * 0.72, height * 0.56);
      const outTx = new Float32Array(n);
      const outTy = new Float32Array(n);
      const outB = new Uint8Array(n);
      const outS = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const isHead = i < n * 0.55;
        const angle = Math.random() * Math.PI * 2;
        const rad = Math.pow(Math.random(), 0.65);
        if (isHead) {
          outTx[i] = cx + Math.cos(angle) * rad * scale * 0.24;
          outTy[i] = cy - scale * 0.1 + Math.sin(angle) * rad * scale * 0.31;
          outB[i] = Math.min(7, Math.floor((1 - rad * 0.55) * 7));
        } else {
          outTx[i] = cx + (Math.random() - 0.5) * scale * 0.78;
          outTy[i] = cy + scale * 0.18 + Math.random() * scale * 0.42;
          outB[i] = Math.floor(Math.random() * 4);
        }
        outS[i] = width <= 768 ? 1.25 : 1.35;
      }
      return { outTx, outTy, outB, outS };
    }

    function samplePortraitImage(img, n) {
      // Work at crisp sampling grid while keeping startup instantaneous
      const sw = 192;
      const sh = 256;
      const off = document.createElement('canvas');
      off.width = sw;
      off.height = sh;
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.drawImage(img, 0, 0, sw, sh);
      const data = octx.getImageData(0, 0, sw, sh).data;

      // Build weighted candidate pixels (suppressing flat crimson backdrop + watermark corner)
      const candidates = [];
      let totalWeight = 0;

      for (let py = 0; py < sh; py++) {
        const ny = py / sh;
        for (let px = 0; px < sw; px++) {
          const nx = px / sw;

          // Ignore bottom-right watermark area
          if (nx > 0.84 && ny > 0.86) continue;

          const idx = (py * sw + px) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          // Perceptual luminance
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;

          // Detect crimson studio background: strongly red-dominant, low green/blue
          const redExcess = r - Math.max(g, b);
          const isCrimsonBg = redExcess > 38 && r > 55 && g < 65 && b < 72;
          if (isCrimsonBg) continue;

          // Mild red fringe suppression around hair/ear edges
          const isRedFringe = redExcess > 24 && luma < 75 && g < 50 && b < 55;
          if (isRedFringe) continue;

          // Local gradient magnitude (edge detail boost for hair, eyes, collar, watch)
          let edge = 0;
          if (px > 0 && px < sw - 1 && py > 0 && py < sh - 1) {
            const idxR = idx + 4;
            const idxL = idx - 4;
            const idxD = idx + sw * 4;
            const idxU = idx - sw * 4;
            const lR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
            const lL = 0.299 * data[idxL] + 0.587 * data[idxL + 1] + 0.114 * data[idxL + 2];
            const lD = 0.299 * data[idxD] + 0.587 * data[idxD + 1] + 0.114 * data[idxD + 2];
            const lU = 0.299 * data[idxU] + 0.587 * data[idxU + 1] + 0.114 * data[idxU + 2];
            edge = Math.min(255, Math.abs(lR - lL) + Math.abs(lD - lU));
          }

          // Focus extra clarity on the head/face/upper torso region
          const faceBoost = ny > 0.05 && ny < 0.55 && nx > 0.2 && nx < 0.8 ? 1.55 : 0.85;

          // Soft fade near bottom edge so torso dissolves naturally behind title
          const bottomFade = ny > 0.84 ? Math.max(0.08, (0.98 - ny) / 0.14) : 1.0;

          // Subtle boost for dark sweater/hair so silhouette stays rich against #050508
          const silhouetteBase = luma < 28 ? 0.28 + edge * 0.015 : 0;
          const lightBoost = Math.pow(luma / 255, 1.15) * 2.45;
          const edgeBoost = (edge / 255) * 1.9;
          const weight = (silhouetteBase + lightBoost + edgeBoost) * faceBoost * bottomFade;

          if (weight < 0.14) continue;

          // Brightness bucket (0..7)
          const rawShade = Math.min(1, (luma / 228) * 0.86 + (edge / 255) * 0.28);
          // Slight emphasis on blue watch dial highlight so it shimmers subtly
          const isWatch = b > r + 24 && b > 65 && ny > 0.7;
          const shade = isWatch ? Math.min(1, rawShade + 0.22) : rawShade;
          const bIdx = Math.max(0, Math.min(7, Math.floor(shade * 7.99)));

          totalWeight += weight;
          candidates.push(nx, ny, bIdx, totalWeight, edge);
        }
      }

      if (candidates.length < 250) {
        return sampleFallback(n);
      }

      // Compute portrait bounding box inside the viewport
      // Placed high enough so it frames right behind the lower-third PORTFOLIO title
      const aspect = sw / sh; // 0.75
      const maxH = width <= 768 ? height * 0.74 : height * 0.86;
      const maxW = width <= 768 ? width * 0.96 : width * 0.56;
      let drawH = maxH;
      let drawW = drawH * aspect;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = drawW / aspect;
      }

      const offsetX = (width - drawW) * 0.5;
      const offsetY = width <= 768
        ? Math.max(18, (height - drawH) * 0.22)
        : Math.max(16, (height - drawH) * 0.28);

      const outTx = new Float32Array(n);
      const outTy = new Float32Array(n);
      const outB = new Uint8Array(n);
      const outS = new Float32Array(n);
      const stride = 5;
      const totalItems = candidates.length / stride;
      const jitter = Math.max(0.9, drawW / sw * 0.95);

      for (let i = 0; i < n; i++) {
        // Stratified binary search over cumulative weights for crisp even coverage
        const r = ((i + Math.random()) / n) * totalWeight;
        let lo = 0;
        let hi = totalItems - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (candidates[mid * stride + 3] < r) lo = mid + 1;
          else hi = mid;
        }
        const base = lo * stride;
        const nx = candidates[base];
        const ny = candidates[base + 1];
        const bIdx = candidates[base + 2];
        const edgeVal = candidates[base + 4];

        outTx[i] = offsetX + nx * drawW + (Math.random() - 0.5) * jitter;
        outTy[i] = offsetY + ny * drawH + (Math.random() - 0.5) * jitter;
        outB[i] = bIdx;

        // Slightly finer dots on desktop, crisper legible dots on 360px mobile
        const baseSize = width <= 768 ? 1.15 : 1.25;
        const brightBonus = bIdx >= 5 ? 0.55 : bIdx >= 3 ? 0.25 : 0;
        const edgeBonus = edgeVal > 40 ? 0.2 : 0;
        outS[i] = baseSize + brightBonus + edgeBonus;
      }

      return { outTx, outTy, outB, outS };
    }

    function buildParticles(preservePositions) {
      sizeCanvas();
      const nextCount = targetParticleCount();
      const sampled = imageReady && sourceImg
        ? samplePortraitImage(sourceImg, nextCount)
        : sampleFallback(nextCount);

      count = nextCount;
      tx = sampled.outTx;
      ty = sampled.outTy;
      bucket = sampled.outB;
      size = sampled.outS;

      x = new Float32Array(count);
      y = new Float32Array(count);
      vx = new Float32Array(count);
      vy = new Float32Array(count);
      sx = new Float32Array(count);
      sy = new Float32Array(count);
      delay = new Float32Array(count);

      const cx = width * 0.5;
      const cy = height * 0.44;
      const maxDist = Math.hypot(cx, cy) || 1;

      for (let i = 0; i < count; i++) {
        // Organic outer scatter start positions
        const angle = Math.random() * Math.PI * 2;
        const dist = (0.35 + Math.random() * 0.95) * Math.max(width, height) * 0.58;
        sx[i] = cx + Math.cos(angle) * dist;
        sy[i] = cy + Math.sin(angle) * dist;

        // Center face locks in slightly earlier than outer shoulders
        const dRatio = Math.min(1, Math.hypot(tx[i] - cx, ty[i] - cy) / maxDist);
        delay[i] = dRatio * 0.34 + Math.random() * 0.14;

        if (preservePositions || assembled || mode === 'static') {
          x[i] = tx[i];
          y[i] = ty[i];
        } else {
          x[i] = sx[i];
          y[i] = sy[i];
        }
        vx[i] = 0;
        vy[i] = 0;
      }

      publishDebug();
    }

    function easeOutCubic(t) {
      return 1 - Math.pow(1 - t, 3);
    }

    function drawParticles() {
      ctx.clearRect(0, 0, width, height);

      // Draw particles grouped by brightness bucket to minimize canvas state changes
      for (let b = 0; b < 8; b++) {
        ctx.fillStyle = BUCKET_COLORS[b];
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          if (bucket[i] !== b) continue;
          const s = size[i];
          ctx.rect(x[i], y[i], s, s);
        }
        ctx.fill();
      }
    }

    function stepFrame(now) {
      if (!active) return;

      if (mode === 'assembling') {
        const elapsed = (now - assemblyStart) / assemblyDuration;
        let allDone = true;

        for (let i = 0; i < count; i++) {
          const local = (elapsed - delay[i]) / (1 - delay[i]);
          if (local <= 0) {
            // Subtle floating drift before sweeping in
            x[i] = sx[i] + Math.sin(now * 0.001 + i) * 3;
            y[i] = sy[i] + Math.cos(now * 0.001 + i * 0.5) * 3;
            allDone = false;
          } else if (local >= 1) {
            x[i] = tx[i];
            y[i] = ty[i];
          } else {
            const e = easeOutCubic(local);
            // Gentle spiral swirl as particles lock onto the portrait
            const swirl = (1 - e) * 18 * Math.sin(local * Math.PI + i * 0.13);
            x[i] = sx[i] + (tx[i] - sx[i]) * e + swirl;
            y[i] = sy[i] + (ty[i] - sy[i]) * e - swirl * 0.45;
            allDone = false;
          }
        }

        drawParticles();

        if (allDone || elapsed >= 1.02) {
          for (let i = 0; i < count; i++) {
            x[i] = tx[i];
            y[i] = ty[i];
          }
          assembled = true;
          mode = 'interactive';
          publishDebug();
        }
      } else if (mode === 'interactive') {
        const pActive = pointer.active;
        const px = pointer.x;
        const py = pointer.y;
        const rad = pointer.radius;
        const radSq = rad * rad;

        for (let i = 0; i < count; i++) {
          let ix = x[i];
          let iy = y[i];
          let ivx = vx[i];
          let ivy = vy[i];

          // Spring pull back toward portrait target
          const dxHome = tx[i] - ix;
          const dyHome = ty[i] - iy;
          ivx += dxHome * 0.072;
          ivy += dyHome * 0.072;

          // Repel on mouse / touch
          if (pActive) {
            const dx = ix - px;
            const dy = iy - py;
            const distSq = dx * dx + dy * dy;
            if (distSq < radSq && distSq > 0.01) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / rad);
              const push = force * force * 16.5;
              const inv = 1 / dist;
              ivx += dx * inv * push;
              ivy += dy * inv * push;
            }
          }

          // Smooth damping
          ivx *= 0.80;
          ivy *= 0.80;
          ix += ivx;
          iy += ivy;

          x[i] = ix;
          y[i] = iy;
          vx[i] = ivx;
          vy[i] = ivy;
        }

        drawParticles();
      }

      rafId = window.requestAnimationFrame(stepFrame);
    }

    function ensureLoop() {
      if (reducedMotion) {
        drawParticles();
        return;
      }
      if (!active) {
        active = true;
        rafId = window.requestAnimationFrame(stepFrame);
      }
    }

    function setPointerFromEvent(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        pointer.x = clientX - rect.left;
        pointer.y = clientY - rect.top;
        pointer.active = true;
      } else {
        pointer.active = false;
      }
    }

    function bindEvents() {
      const hero = canvas.parentElement;

      hero.addEventListener('pointermove', (e) => {
        if (mode !== 'interactive' || reducedMotion) return;
        setPointerFromEvent(e.clientX, e.clientY);
      }, { passive: true });

      hero.addEventListener('pointerdown', (e) => {
        if (mode !== 'interactive' || reducedMotion) return;
        setPointerFromEvent(e.clientX, e.clientY);
      }, { passive: true });

      hero.addEventListener('pointerup', () => {
        pointer.active = false;
      }, { passive: true });

      hero.addEventListener('pointerleave', () => {
        pointer.active = false;
      }, { passive: true });

      hero.addEventListener('touchmove', (e) => {
        if (mode !== 'interactive' || reducedMotion) return;
        if (e.touches && e.touches.length > 0) {
          setPointerFromEvent(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: true });

      hero.addEventListener('touchend', () => {
        pointer.active = false;
      }, { passive: true });

      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          const prevW = width;
          const nextW = Math.round(canvas.parentElement.getBoundingClientRect().width);
          if (Math.abs(nextW - prevW) < 4) return;
          buildParticles(assembled || mode === 'static');
          if (reducedMotion || mode === 'static') {
            drawParticles();
          }
        }, 160);
      });
    }

    function loadImage() {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        sourceImg = img;
        imageReady = true;
        buildParticles(assembled || mode === 'static');
        if (mode === 'static' || reducedMotion) {
          drawParticles();
        }
      };
      img.onerror = () => {
        imageReady = false;
        buildParticles(assembled || mode === 'static');
        if (mode === 'static' || reducedMotion) {
          drawParticles();
        }
      };
      img.src = imageSrc;
    }

    // Initialize immediately with fallback layout ready, swap smoothly when image loads
    buildParticles(false);
    bindEvents();
    loadImage();

    return {
      startAssembly(durationMs) {
        canvas.classList.add('active');
        if (reducedMotion) {
          this.showStatic();
          return;
        }
        assemblyDuration = durationMs || 3500;
        assembled = false;
        mode = 'assembling';
        // Scatter particles out before starting sweep
        for (let i = 0; i < count; i++) {
          x[i] = sx[i];
          y[i] = sy[i];
          vx[i] = 0;
          vy[i] = 0;
        }
        assemblyStart = performance.now();
        publishDebug();
        ensureLoop();
      },

      showInstant() {
        canvas.classList.add('active');
        assembled = true;
        for (let i = 0; i < count; i++) {
          x[i] = tx[i];
          y[i] = ty[i];
          vx[i] = 0;
          vy[i] = 0;
        }
        if (reducedMotion) {
          mode = 'static';
          publishDebug();
          drawParticles();
          return;
        }
        mode = 'interactive';
        publishDebug();
        ensureLoop();
      },

      showStatic() {
        canvas.classList.add('active');
        assembled = true;
        mode = 'static';
        for (let i = 0; i < count; i++) {
          x[i] = tx[i];
          y[i] = ty[i];
        }
        publishDebug();
        drawParticles();
      },

      scatterPulse(originX, originY, strength) {
        if (reducedMotion || mode !== 'interactive') return;
        const cx = typeof originX === 'number' ? originX : width * 0.5;
        const cy = typeof originY === 'number' ? originY : height * 0.42;
        const mag = strength || 22;
        const rad = pointer.radius * 1.4;
        for (let i = 0; i < count; i++) {
          const dx = x[i] - cx;
          const dy = y[i] - cy;
          const d = Math.hypot(dx, dy);
          if (d < rad && d > 0.1) {
            const f = (1 - d / rad) * mag;
            vx[i] += (dx / d) * f;
            vy[i] += (dy / d) * f;
          }
        }
      }
    };
  }

  window.createParticlePortrait = createParticlePortrait;
})();
