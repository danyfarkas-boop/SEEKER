// Embedded verbatim, authorized by its SHA-256 CSP hash. No network, storage,
// credential values, form submission interception, or authenticated-game code.
(() => {
  const gate = document.querySelector(".beta-gate");
  const art = gate.querySelector(".beta-zapi-art");
  const layer = gate.querySelector(".beta-zapi-flight");
  const rest = gate.querySelector(".beta-zapi-rest");
  const targets = [...gate.querySelectorAll(".beta-target")];
  const pupils = [...gate.querySelectorAll(".beta-zapi-pupil")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const rtl = gate.dir === "rtl";
  let phase = "idle", frame = 0, timer = 0, start = 0;
  let submitted = false, composing = false, pressing = false;
  let position = { x: 0, y: 0 }, origin = position;
  let lastParticle = 0;
  const particles = [];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const focused = () => gate.contains(document.activeElement) &&
    document.activeElement.matches("input, select, button");
  const blocked = () => submitted || composing || pressing || focused() ||
    document.hidden || motion.matches || !gate.isConnected;
  function state(next) {
    phase = next;
    layer.dataset.phase = next;
  }
  function move(point) {
    position = point;
    art.style.left = point.x + "px";
    art.style.top = point.y + "px";
  }
  function corner() {
    const r = rest.getBoundingClientRect();
    const maxX = Math.max(0, innerWidth - 100);
    const maxY = Math.max(0, innerHeight - 105);
    const home = { x: clamp(rtl ? r.left : r.right - 100, 0, maxX),
      y: clamp(r.top, 0, maxY) };
    const controls = [...gate.querySelectorAll("select,input:not([type=hidden]),button")]
      .map(control => control.getBoundingClientRect());
    const candidates = [home, { x: rtl ? 4 : maxX - 4, y: 4 },
      { x: rtl ? maxX - 4 : 4, y: 4 },
      { x: rtl ? 4 : maxX - 4, y: maxY - 4 },
      { x: rtl ? maxX - 4 : 4, y: maxY - 4 }];
    // A translated error can fill a viewport corner. Check side positions in
    // the gaps between controls before ever falling back to the reserved slot.
    controls.forEach(c => {
      for (const y of [c.bottom + 4, c.top - 109]) {
        candidates.push({ x: rtl ? 4 : maxX - 4, y: clamp(y, 0, maxY) });
        candidates.push({ x: rtl ? maxX - 4 : 4, y: clamp(y, 0, maxY) });
      }
    });
    return candidates.find(p => controls.every(c =>
      p.x + 100 <= c.left || p.x >= c.right || p.y + 105 <= c.top || p.y >= c.bottom)) || home;
  }
  function contact(index) {
    const r = targets[index].getBoundingClientRect();
    // Wand tip is (222,348) in the 1000x1050 SVG; mirrored in LTR.
    return { x: (rtl ? r.left : r.right) - (rtl ? 22.2 : 77.8),
      y: r.top + 14 - 34.8 };
  }
  function routeVisible() {
    return [contact(0), contact(1)].every(p =>
      p.x >= 0 && p.x + 100 <= innerWidth && p.y >= 0 && p.y + 105 <= innerHeight);
  }
  function lights(index = -1) {
    targets.forEach((target, i) => target.classList.toggle("beta-contact", i === index));
  }
  function clearParticles() {
    particles.splice(0).forEach(p => p.node.remove());
  }
  function cancel() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    timer = frame = 0;
    lights();
    clearParticles();
    pupils.forEach(pupil => pupil.removeAttribute("transform"));
    state(motion.matches ? "reduced" : "idle");
    move(corner());
  }
  function schedule() {
    clearTimeout(timer);
    timer = 0;
    if (!blocked()) timer = setTimeout(begin, 10000);
  }
  function suspend() {
    cancel();
    schedule();
  }
  function dust(now, emitting) {
    if (emitting && now - lastParticle >= 45 && particles.length < 18) {
      const node = document.createElement("i");
      node.className = "beta-zapi-dust";
      layer.append(node);
      particles.push({ node, born: now, x: position.x + 50, y: position.y + 55 });
      lastParticle = now;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i], age = (now - p.born) / 700;
      if (age >= 1) { p.node.remove(); particles.splice(i, 1); continue; }
      p.node.style.cssText = "left:" + p.x + "px;top:" + (p.y + age * 18) +
        "px;opacity:" + (1 - age) + ";transform:scale(" + (1 - age * .7) + ")";
    }
  }
  function fly(from, to, progress) {
    const t = clamp(progress, 0, 1), eased = t * t * (3 - 2 * t);
    move({ x: from.x + (to.x - from.x) * eased - Math.sin(t * Math.PI) * (rtl ? -18 : 18),
      y: from.y + (to.y - from.y) * eased });
  }
  function tick(now) {
    if (blocked() || !routeVisible()) { suspend(); return; }
    const t = now - start;
    lights();
    if (t < 900) {
      state("approach");
      fly(origin, contact(0), t / 900);
    } else if (t < 2900) {
      state("language");
      move(contact(0));
      lights(0);
    } else if (t < 4300) {
      state("transit");
      fly(contact(0), contact(1), (t - 2900) / 1400);
    } else if (t < 5000) {
      state("password");
      move(contact(1));
      lights(1);
    } else if (t < 6000) {
      state("retreat");
      fly(contact(1), corner(), (t - 5000) / 1000);
    } else {
      cancel();
      schedule();
      return;
    }
    dust(now, phase === "transit" || phase === "retreat");
    frame = requestAnimationFrame(tick);
  }
  function begin() {
    timer = 0;
    // On a short/scrolled screen do not fly or light an off-screen control.
    // Scrolling/resizing parks her safely and starts a fresh inactivity period.
    if (blocked() || !routeVisible()) { schedule(); return; }
    origin = corner();
    start = performance.now();
    lastParticle = start;
    state("approach");
    frame = requestAnimationFrame(tick);
  }
  function gaze(event) {
    if (motion.matches || phase !== "idle" || document.hidden) return;
    const r = art.getBoundingClientRect();
    const dx = clamp((event.clientX - (r.left + r.width / 2)) / 70, -1, 1);
    const dy = clamp((event.clientY - (r.top + 38)) / 70, -1, 1);
    pupils.forEach(pupil => pupil.setAttribute("transform",
      "translate(" + dx * (rtl ? 24 : -24) + " " + dy * 18 + ")"));
  }
  // Pointer coordinates are used only for this visible decoration, never retained.
  document.addEventListener("pointermove", gaze, { passive: true });
  document.addEventListener("pointerdown", gaze, { passive: true });
  gate.addEventListener("focusin", suspend);
  gate.addEventListener("focusout", () => queueMicrotask(suspend));
  for (const name of ["input", "beforeinput", "change", "keydown", "select"]) {
    gate.addEventListener(name, suspend);
  }
  gate.addEventListener("compositionstart", () => { composing = true; suspend(); });
  gate.addEventListener("compositionend", () => { composing = false; suspend(); });
  gate.addEventListener("pointerdown", event => {
    if (!event.target.closest("form, input, select, button, label")) return;
    pressing = true;
    suspend();
  });
  for (const name of ["pointerup", "pointercancel"]) {
    document.addEventListener(name, () => {
      if (pressing) { pressing = false; suspend(); }
    });
  }
  gate.addEventListener("submit", () => { submitted = true; cancel(); state("submitted"); });
  document.addEventListener("visibilitychange", suspend);
  window.addEventListener("pagehide", () => { submitted = true; cancel(); });
  window.addEventListener("pageshow", event => {
    if (event.persisted) { submitted = false; composing = pressing = false; suspend(); }
  });
  motion.addEventListener("change", suspend);
  // Abort a demonstration on layout changes: never illuminate a stale location.
  const viewportKey = () => [innerWidth, innerHeight, scrollX, scrollY,
    window.visualViewport?.width, window.visualViewport?.height,
    window.visualViewport?.offsetTop, window.visualViewport?.offsetLeft].join(",");
  let layout = viewportKey();
  function layoutChanged() {
    const next = viewportKey();
    if (next === layout) return;
    layout = next;
    suspend();
  }
  window.addEventListener("resize", layoutChanged);
  window.addEventListener("scroll", layoutChanged, { passive: true });
  if (window.visualViewport) {
    visualViewport.addEventListener("resize", layoutChanged);
    visualViewport.addEventListener("scroll", layoutChanged);
  }
  const observer = new ResizeObserver(() => {
    if (phase === "idle" || phase === "reduced") move(corner());
  });
  observer.observe(gate);
  cancel();
  if (!blocked()) begin();
})();
