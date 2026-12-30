/* cloudy, Site v8 */

/* Paste your Google Apps Script web-app URL here (see google-sheet/SETUP.md). */
const SHEET_ENDPOINT = "https://script.google.com/macros/s/AKfycbxvyr6vas-iMVZhOP2kSPppvXgDlliDZgzme4gzT0x3FjIrqMCA1_e-vcuUN8wVTX8-/exec";

(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  /* ---------- Sections dropdown ---------- */
  const header = document.querySelector(".site-header");
  const menuBtn = document.querySelector(".menu-btn");
  const setMenu = (open) => {
    header.classList.toggle("nav-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
  };
  menuBtn.addEventListener("click", () => setMenu(!header.classList.contains("nav-open")));
  document.querySelectorAll(".primary-nav a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("click", (e) => { if (header.classList.contains("nav-open") && !e.target.closest(".section-menu")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && header.classList.contains("nav-open")) { setMenu(false); menuBtn.focus(); } });

  /* ---------- Active section in the nav ---------- */
  const navLinks = new Map([...document.querySelectorAll(".primary-nav a")].map((a) => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navLinks.forEach((a) => a.removeAttribute("aria-current"));
      const link = navLinks.get(entry.target.id);
      if (link) link.setAttribute("aria-current", "true");
    });
  }, { rootMargin: "-50% 0px -50% 0px" });
  navLinks.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });

  /* ---------- Ripple on the blue buttons ---------- */
  const spawnRipple = (btn, x, y) => {
    if (reduceMotion.matches) return;
    const r = btn.getBoundingClientRect();
    const wave = document.createElement("span");
    wave.className = "ripple-wave";
    wave.style.left = `${x - r.left}px`;
    wave.style.top = `${y - r.top}px`;
    wave.style.setProperty("--ripple-scale", (Math.hypot(r.width, r.height) * 2.2) / 16);
    btn.appendChild(wave);
    wave.addEventListener("animationend", () => wave.remove());
  };
  document.querySelectorAll(".ripple").forEach((btn) => {
    btn.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") spawnRipple(btn, e.clientX, e.clientY); });
    btn.addEventListener("pointerdown", (e) => spawnRipple(btn, e.clientX, e.clientY));
  });

  /* ---------- Waitlist forms (Google Sheet) ---------- */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const isLocal = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  document.querySelectorAll("form.signup").forEach((form) => {
    const input = form.querySelector("input[type=email]");
    const btn = form.querySelector("button[type=submit]");
    const msg = form.querySelector(".form-msg");
    const say = (text, kind) => { msg.textContent = text; msg.className = `form-msg${kind ? " is-" + kind : ""}`; };

    input.addEventListener("blur", () => {
      if (input.value && !EMAIL_RE.test(input.value.trim())) {
        input.setAttribute("aria-invalid", "true");
        say("Enter an e-mail address like name@example.com.", "error");
      }
    });
    input.addEventListener("input", () => { if (input.getAttribute("aria-invalid")) { input.removeAttribute("aria-invalid"); say(""); } });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = input.value.trim();
      if (!EMAIL_RE.test(email)) {
        input.setAttribute("aria-invalid", "true");
        say(email ? "Enter an e-mail address like name@example.com." : "Enter your e-mail address to join.", "error");
        input.focus();
        return;
      }
      btn.setAttribute("aria-busy", "true");
      say("Adding you to the list…");
      try {
        if (SHEET_ENDPOINT) {
          await fetch(SHEET_ENDPOINT, {
            method: "POST",
            mode: "no-cors",
            body: new URLSearchParams({ email, source: form.dataset.source || "site", page: location.pathname }),
          });
        } else if (!isLocal) {
          throw new Error("Waitlist endpoint not set");
        } else {
          console.warn("[cloudy] SHEET_ENDPOINT is empty: sign-up simulated for local preview only.");
          await new Promise((r) => setTimeout(r, 500));
        }
        form.reset();
        say("You're on the list. We'll e-mail you at launch.", "success");
      } catch (err) {
        say("We couldn't add you just now. Check your connection and try again.", "error");
      } finally {
        btn.removeAttribute("aria-busy");
      }
    });
  });

  /* ---------- Lookbook: buttons, drag and keyboard ---------- */
  const track = document.getElementById("lookbook-track");
  if (track) {
    const [prev, next] = document.querySelectorAll(".lookbook-controls .chip-btn");
    const step = () => track.querySelector("li").getBoundingClientRect().width + 20;
    const update = () => {
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 4;
    };
    prev.addEventListener("click", () => track.scrollBy({ left: -step() }));
    next.addEventListener("click", () => track.scrollBy({ left: step() }));
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();

    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); track.scrollBy({ left: step() }); }
      if (e.key === "ArrowLeft") { e.preventDefault(); track.scrollBy({ left: -step() }); }
    });

    let startX = 0, startLeft = 0, dragging = false, moved = false;
    track.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.target.closest("a,button")) return;
      dragging = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 6) { moved = true; track.classList.add("is-dragging"); }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    window.addEventListener("pointerup", () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        const left = track.scrollLeft;
        track.classList.remove("is-dragging");
        track.scrollLeft = left;
        const s = step();
        track.scrollTo({ left: Math.round(left / s) * s });
      }
    });
  }

  /* ---------- Pinned bottle: leader lines, twist and powder ---------- */
  const wrap = document.getElementById("stage-wrap");
  const stage = wrap && wrap.querySelector(".stage");
  if (!stage) return;

  const bottle = document.getElementById("bottle");
  const imgA = bottle.querySelector(".bottle-a");
  const imgB = bottle.querySelector(".bottle-b");
  const glint = bottle.querySelector(".cap-glint");
  const canvas = document.getElementById("powder");
  const ctx = canvas.getContext("2d");
  const resultPanel = document.getElementById("result");
  const ingPanel = document.getElementById("ingredients");
  const resultCopy = resultPanel.querySelector(".copy");
  const ingCopy = ingPanel.querySelector(".copy");
  const L = {
    result: document.getElementById("leader-result"),
    ing: document.getElementById("leader-ing"),
    ra: document.getElementById("dot-result-a"), rb: document.getElementById("dot-result-b"),
    ia: document.getElementById("dot-ing-a"), ib: document.getElementById("dot-ing-b"),
  };

  /* Points on the render, as fractions of the 864×1536 image */
  const BODY_EDGE = { x: 0.69, y: 0.5 };    // right edge of the bottle body
  const NOZZLE = { x: 0.556, y: 0.135 };    // tip of the twisted-out nozzle (2F3)
  const CLOUD = { x: 0.668, y: 0.121 };      // where the powder cloud hangs

  let W = 0, H = 0, dpr = 1, geo = null, active = false;

  const layout = () => {
    if (getComputedStyle(stage).display === "none") { active = false; return; }
    active = true;
    const s = stage.getBoundingClientRect();
    W = s.width; H = s.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Measure the bottle without its scroll transform
    const prevT = bottle.style.transform; bottle.style.transform = "none";
    const b = bottle.getBoundingClientRect();
    bottle.style.transform = prevT;
    const pt = (p) => ({ x: b.left - s.left + p.x * b.width, y: b.top - s.top + p.y * b.height });
    const copyX = (el) => el.getBoundingClientRect().left - s.left - 20;
    geo = { body: pt(BODY_EDGE), nozzle: pt(NOZZLE), cloud: pt(CLOUD), endX: copyX(resultCopy), endXi: copyX(ingCopy), mid: H / 2 + 26, bw: b.width };
    // Result leader: straight out from the body to the copy
    const r = { x: geo.body.x + 14, y: geo.mid };
    L.result.setAttribute("d", `M${r.x} ${r.y} H${geo.endX}`);
    L.ra.setAttribute("cx", r.x); L.ra.setAttribute("cy", r.y);
    L.rb.setAttribute("cx", geo.endX); L.rb.setAttribute("cy", r.y);
    // Ingredients leader: from the powder cloud, down at 45°, then across to the copy
    const c = geo.cloud;
    const kneeX = Math.min(c.x + (geo.mid - c.y), geo.endXi - 40);
    L.ing.setAttribute("d", `M${c.x} ${c.y} L${kneeX} ${geo.mid} H${geo.endXi}`);
    L.ia.setAttribute("cx", c.x); L.ia.setAttribute("cy", c.y);
    L.ib.setAttribute("cx", geo.endXi); L.ib.setAttribute("cy", geo.mid);
  };

  /* How centred a block is in the viewport: 1 = centred, 0 = off screen */
  const centred = (el) => {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    return clamp(1 - Math.abs(r.top + r.height / 2 - vh / 2) / (vh * 0.6));
  };

  const draw = (path, a, b, k) => {
    path.style.strokeDashoffset = String(1 - k);
    a.style.opacity = k > 0.02 ? "1" : "0";
    b.style.opacity = k > 0.98 ? "1" : "0";
  };

  /* Powder particles */
  const particles = [];
  let twist = 0, lastTwist = 0, rafId = 0, lastT = 0;
  /* The twist is triggered by scrolling, then plays out over time, so it is
     seen in full however fast you scroll or jump there from the menu.
     dir: 1 = turning to 2F3, -1 = turning back to 2F, 0 = at rest */
  let twisted = false, dir = 0, animT = 0, burst = 0;
  const DUR_IN = 1.25, DUR_OUT = 0.6;     // seconds

  const emit = (n) => {
    if (!geo) return;
    const scale = geo.bw / 400;
    for (let i = 0; i < n; i++) {
      const puff = Math.random() < 0.12;                       // soft haze vs. fine grain
      const ang = -0.26 + (Math.random() - 0.5) * (puff ? 0.7 : 0.42);   // up and to the right
      const speed = (puff ? 120 + Math.random() * 200 : 220 + Math.random() * 380) * scale;
      particles.push({
        x: geo.nozzle.x + 4 * scale, y: geo.nozzle.y,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        life: 0, max: puff ? 1.6 + Math.random() * 1.6 : 0.9 + Math.random() * 1.4,
        r: puff ? (5 + Math.random() * 9) * scale : (0.35 + Math.random() * 0.8) * Math.max(scale, 0.8),
        grow: puff ? 14 * scale : 0.35,
        tone: puff ? (Math.random() < 0.5 ? 255 : 214) : 168 + Math.random() * 60,
        alpha: puff ? 0.1 : 0.55,
      });
    }
    if (particles.length > 2400) particles.splice(0, particles.length - 2400);
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;
    // Play the twist
    if (dir !== 0) {
      animT += dt / (dir > 0 ? DUR_IN : DUR_OUT);
      const p = Math.min(1, animT);
      paint(dir > 0 ? p : 1 - p, dir > 0);
      if (dir > 0 && p >= 0.5 && burst === 0) burst = 0.75;   // nozzle is out: release the powder
      if (p >= 1) dir = 0;
    }
    // A puff that tails off over ~0.75 s, plus extra powder while you keep scrolling down
    if (burst > 0) { emit(Math.round(60 * (burst / 0.75) + 5)); burst = Math.max(0, burst - dt); if (burst === 0) burst = -1; }
    const push = twist - lastTwist;
    lastTwist = twist;
    if (twisted && dir === 0 && push > 0 && twist < 1) emit(Math.min(120, Math.round(push * 2600)));

    ctx.clearRect(0, 0, W, H);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life > p.max) { particles.splice(i, 1); continue; }
      const drag = Math.pow(0.12, dt);                     // air slows the powder quickly
      p.vx *= drag; p.vy = p.vy * drag - 6 * dt;          // then it floats upward slightly
      p.vx += (Math.random() - 0.5) * 30 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.r += dt * p.grow;                                  // and spreads into a haze
      const k = p.life / p.max;
      const a = (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9) * p.alpha;
      ctx.fillStyle = `rgba(${p.tone | 0},${p.tone | 0},${Math.min(255, (p.tone | 0) + 4)},${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
    }
    if (particles.length || dir !== 0 || burst > 0) rafId = requestAnimationFrame(tick);
    else { rafId = 0; lastT = 0; ctx.clearRect(0, 0, W, H); }
  };

  /* k: 0 = 2F at rest, 1 = 2F3 at rest. The two renders swap in a short
     window under the brightest point of the glint, so only one bottle shows. */
  const paint = (k, forward) => {
    const fade = smooth(clamp((k - 0.4) / 0.14));
    imgA.style.opacity = String(1 - fade);
    imgB.style.opacity = String(fade);
    const g = forward ? smooth(clamp(k / 0.85)) : k;        // glint sweeps across the cap
    glint.style.opacity = String(Math.sin(Math.PI * g) * 0.85);
    glint.style.backgroundPosition = `${-60 + g * 220}% 0`;
    const wobble = reduceMotion.matches ? 0 : Math.sin(Math.PI * g) * -1.6;
    bottle.style.transform = `rotate(${wobble}deg)`;
  };

  const start = (d) => {
    twisted = d > 0;
    if (reduceMotion.matches) { paint(twisted ? 1 : 0, false); dir = 0; return; }
    // If a twist is already running, carry on from where it is
    animT = dir !== 0 && dir !== d ? 1 - Math.min(1, animT) : 0;
    dir = d; burst = 0; lastT = 0;
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  const onScroll = () => {
    if (!active || !geo) return;
    const vh = window.innerHeight;

    // Leader lines draw in while their copy sits beside the bottle
    draw(L.result, L.ra, L.rb, smooth(clamp((centred(resultCopy) - 0.35) / 0.5)));
    draw(L.ing, L.ia, L.ib, smooth(clamp((centred(ingCopy) - 0.35) / 0.5)));

    // Twist: 0 while Result is on screen, 1 once Ingredients has arrived
    const top = ingPanel.getBoundingClientRect().top;
    twist = clamp((vh * 0.95 - top) / (vh * 0.85));

    // Trigger the twist when Ingredients comes up, and undo it when you scroll back
    // (the gap between the two points stops it flickering at the boundary)
    if (!twisted && twist >= 0.3) start(1);
    else if (twisted && twist <= 0.12) start(-1);
    if (twisted && !rafId && !reduceMotion.matches) rafId = requestAnimationFrame(tick);
  };

  const refresh = () => { layout(); onScroll(); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", refresh);
  window.addEventListener("load", refresh);
  if (document.fonts) document.fonts.ready.then(refresh);
  refresh();
})();

/* ---------- Phone layout: the bottle twists and releases powder as it comes into view ---------- */
(() => {
  const fig = document.querySelector(".mobile-twist");
  if (!fig) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const box = fig.querySelector(".mt-bottle");
  const imgA = box.querySelector(".bottle-a");
  const imgB = box.querySelector(".bottle-b");
  const glint = box.querySelector(".cap-glint");
  const canvas = fig.querySelector(".mt-powder");
  const ctx = canvas.getContext("2d");
  const NOZZLE = { x: 0.556, y: 0.135 };   // same point as on desktop, in the 864x1536 render

  let W = 0, H = 0, noz = null, scale = 1;
  const layout = () => {
    const c = canvas.getBoundingClientRect();
    if (!c.width) { noz = null; return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = c.width; H = c.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const prev = box.style.transform; box.style.transform = "none";
    const r = box.getBoundingClientRect();
    box.style.transform = prev;
    noz = { x: r.left - c.left + NOZZLE.x * r.width, y: r.top - c.top + NOZZLE.y * r.height };
    scale = r.width / 400;
  };

  // k: 0 = 2F, 1 = 2F3. Same short swap under the glint as on desktop: one bottle at a time.
  const paint = (k) => {
    const fade = smooth(clamp((k - 0.4) / 0.14));
    imgA.style.opacity = String(1 - fade);
    imgB.style.opacity = String(fade);
    const g = smooth(clamp(k / 0.85));
    glint.style.opacity = String(Math.sin(Math.PI * g) * 0.85);
    glint.style.backgroundPosition = `${-60 + g * 220}% 0`;
    box.style.transform = reduce.matches ? "" : `rotate(${Math.sin(Math.PI * g) * -1.6}deg)`;
  };

  const particles = [];
  const emit = (n) => {
    if (!noz) return;
    for (let i = 0; i < n; i++) {
      const puff = Math.random() < 0.12;
      const ang = -0.26 + (Math.random() - 0.5) * (puff ? 0.7 : 0.42);
      const speed = (puff ? 120 + Math.random() * 200 : 220 + Math.random() * 380) * scale;
      particles.push({
        x: noz.x + 4 * scale, y: noz.y,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        life: 0, max: puff ? 1.6 + Math.random() * 1.6 : 0.9 + Math.random() * 1.4,
        r: puff ? (5 + Math.random() * 9) * scale : (0.35 + Math.random() * 0.8) * Math.max(scale, 0.8),
        grow: puff ? 14 * scale : 0.35,
        tone: puff ? (Math.random() < 0.5 ? 255 : 214) : 168 + Math.random() * 60,
        alpha: puff ? 0.1 : 0.55,
      });
    }
    if (particles.length > 1600) particles.splice(0, particles.length - 1600);
  };

  let twisted = false, animT = 0, playing = false, burst = 0, rafId = 0, lastT = 0;
  const DUR = 1.25;

  const tick = (now) => {
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000);
    lastT = now;
    if (playing) {
      animT = Math.min(1, animT + dt / DUR);
      paint(animT);
      if (animT >= 0.5 && burst === 0) burst = 0.75;
      if (animT >= 1) playing = false;
    }
    if (burst > 0) { emit(Math.round((45 * (burst / 0.75) + 4) * Math.min(1, scale + 0.25))); burst = Math.max(0, burst - dt); if (burst === 0) burst = -1; }

    ctx.clearRect(0, 0, W, H);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life > p.max) { particles.splice(i, 1); continue; }
      const drag = Math.pow(0.12, dt);
      p.vx *= drag; p.vy = p.vy * drag - 6 * dt;
      p.vx += (Math.random() - 0.5) * 30 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.r += dt * p.grow;
      const k = p.life / p.max;
      const a = (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9) * p.alpha;
      ctx.fillStyle = `rgba(${p.tone | 0},${p.tone | 0},${Math.min(255, (p.tone | 0) + 4)},${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
    }
    if (playing || burst > 0 || particles.length) rafId = requestAnimationFrame(tick);
    else { rafId = 0; lastT = 0; ctx.clearRect(0, 0, W, H); }
  };

  const play = () => {
    twisted = true;
    if (reduce.matches) { paint(1); return; }
    layout();
    animT = 0; burst = 0; playing = true; lastT = 0;
    if (!rafId) rafId = requestAnimationFrame(tick);
  };
  const reset = () => {
    twisted = false; playing = false; burst = 0; particles.length = 0;
    paint(0);
  };

  // Play once most of the bottle is on screen; reset when it drops back below the
  // screen (you scrolled up), so it plays again on the way down
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (getComputedStyle(fig).display === "none") return;
      if (!twisted && e.intersectionRatio >= 0.6) play();
      else if (twisted && !e.isIntersecting && e.boundingClientRect.top > 0) reset();
    });
  }, { threshold: [0, 0.6] });
  io.observe(box);
  window.addEventListener("resize", () => { if (noz || getComputedStyle(fig).display !== "none") layout(); });
})();
