// About Us: live team logos.
// Each personal logo is loaded into the page as SVG so its parts can move.
//
// Rules this follows, so a logo never looks broken:
// 1. Nothing inside the logo is edited. Every shape is wrapped in an empty <g>,
//    and only that wrapper is moved; the shape's own position, colour and detail stay as drawn.
// 2. Shapes move in a few large groups (halves, quarters, rings, columns), never one by one.
//    Small details sitting on a larger shape (counters, highlights, outlines) move with that shape.
// 3. Groups only move, turn and scale evenly. Nothing is stretched, skewed or faded,
//    so overlapping parts never show through each other.
// 4. The photo's logo-shaped opening is drawn above the logo and covers the parts as they move.
// 5. One eased timeline runs forward to reveal and backward to return,
//    so leaving and coming back mirror each other exactly. At rest every wrapper has
//    no transform at all, which is the logo exactly as designed.
//
// If a logo can't be loaded (for example when the page is opened straight from a file),
// the normal <img> stays and the simpler whole-logo transition is used.
(() => {
  const tiles = document.querySelectorAll(".flip[data-fx]");
  if (!tiles.length || !window.fetch || !window.DOMMatrix) return;

  // Order of events, so the logo is seen transforming before the photo covers it:
  // reveal  = logo transforms (DURATION), and the photo starts opening near its end (LEAD, set in CSS too)
  // return  = the photo closes first, then the logo reassembles
  const DURATION = 520; // ms for the logo's own transformation
  const LEAD = 420;     // ms before the photo starts opening (matches --lead in css/style.css)
  const REVEAL = 560;   // ms the photo takes to open or close (matches --reveal)
  const SHAPES = "path, circle, ellipse, rect, polygon, polyline, line";
  const canHover = matchMedia("(hover: hover) and (pointer: fine)");
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // Each design: how shapes are grouped (group) and how each group moves (move).
  // Positions px/py run 0 to 1 across the logo; moves are in fractions of the logo size.
  // delay (0 to 0.4) staggers a group within the shared timeline.
  const DESIGNS = {
    // Babaran, the diamond: the centre holds while four quarters part diagonally, like the diamond opening
    diamond: {
      // The diamond has four faces (top, right, bottom, left) around the sphere.
      // Each shape belongs to the face in whose direction it lies, and each face slides
      // straight out along its own axis by the same distance, so the opening stays symmetrical.
      group: (p) => {
        const nx = p.px - 0.5, ny = p.py - 0.5;
        if (Math.hypot(nx, ny) < 0.12) return "core";
        return Math.abs(nx) > Math.abs(ny) ? (nx < 0 ? "left" : "right") : (ny < 0 ? "top" : "bottom");
      },
      move: (key) => ({
        core: { s: 0.86 },
        top: { y: -0.2 }, bottom: { y: 0.2 }, left: { x: -0.2 }, right: { x: 0.2 },
      })[key],
    },
    // Cagalawan, the star: the star turns one point (72 degrees) and grows; the letters ease away from it
    star: {
      group: (p, i, focus) => (p === focus ? "star" : `s${i}`),
      move: (key, g) => {
        if (key === "star") return { r: 72, s: 1.6 };
        const ax = g.cx - 0.62, ay = g.cy - 0.37, len = Math.hypot(ax, ay) || 1;
        return { x: (ax / len) * 0.13, y: (ay / len) * 0.13, s: 0.92, delay: 0.08 };
      },
    },
    // Canoy, the flower: five petal-like sectors around the flower head open outward evenly
    bloom: {
      group: (p) => {
        const a = Math.atan2(p.py - 0.28, p.px - 0.58);
        return `petal${Math.floor(((a + Math.PI) / (2 * Math.PI)) * 5) % 5}`;
      },
      move: (key) => {
        const k = +key.slice(5), a = -Math.PI + (k + 0.5) * (2 * Math.PI) / 5;
        return { x: Math.cos(a) * 0.12, y: Math.sin(a) * 0.12, r: 14, s: 0.95, ox: 0.58, oy: 0.28 };
      },
    },
    // Guatno, the rising arrow: four columns lift in turn, left to right, like the bars
    rise: {
      group: (p) => `col${Math.min(3, Math.floor(p.px * 4))}`,
      move: (key) => {
        const c = +key.slice(3);
        return { y: -0.13 - c * 0.05, delay: c * 0.1 };
      },
    },
    // Moorhead, the script: three bands sweep right in reading order, following the pen stroke
    script: {
      group: (p) => `band${Math.min(2, Math.floor(p.px * 3))}`,
      move: (key) => {
        const c = +key.slice(4);
        return { x: 0.14, y: -0.03, r: -4, delay: c * 0.12 };
      },
    },
    // Saludes, the circuit ring: the outer ring turns about the centre as the core draws in
    circuit: {
      group: (p) => (Math.hypot(p.px - 0.5, p.py - 0.5) > 0.3 ? "ring" : "core"),
      move: (key) => (key === "ring" ? { r: 60, s: 1.06, ox: 0.5, oy: 0.5 } : { s: 0.8, delay: 0.06 }),
    },
  };

  const prefixIds = (svg, prefix) => {
    svg.querySelectorAll("[id]").forEach((el) => { el.id = prefix + el.id; });
    svg.querySelectorAll("*").forEach((el) => {
      for (const attr of ["fill", "stroke", "clip-path", "mask", "filter", "style"]) {
        const v = el.getAttribute(attr);
        if (v && v.includes("url(#")) el.setAttribute(attr, v.replace(/url\(#/g, `url(#${prefix}`));
      }
      for (const attr of ["href", "xlink:href"]) {
        const v = el.getAttribute(attr);
        if (v && v.startsWith("#")) el.setAttribute(attr, `#${prefix}${v.slice(1)}`);
      }
    });
  };

  const setup = async (tile) => {
    const img = tile.querySelector("img.flip-logo");
    const design = DESIGNS[tile.dataset.fx];
    if (!img || !design) return;
    const text = await logoText(img.src);
    if (!text) return;
    const svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
    if (svg.nodeName !== "svg") return;
    prefixIds(svg, `${tile.dataset.fx}-`);
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("class", "flip-logo logo-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", img.alt);
    svg.setAttribute("focusable", "false");
    img.replaceWith(svg);

    const vb = svg.viewBox.baseVal;
    const unit = Math.max(vb.width, vb.height);
    // SVG matrices are converted to standard DOMMatrix so they can be combined with the motion matrices
    const asDOM = (m) => new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]);
    const rootCTM = svg.getScreenCTM();
    const rootInv = rootCTM ? asDOM(rootCTM).inverse() : null;
    if (!rootInv || !vb.width) return;

    // Wrap every shape, and find where it sits in the logo (in the logo's own units)
    const shapes = [...svg.querySelectorAll(SHAPES)].filter((el) => !el.closest("defs, clipPath, mask, pattern, linearGradient, radialGradient, symbol"));
    const toRoot = (x, y) => new DOMPoint(x, y).matrixTransform(rootInv);
    const pieces = shapes.map((el) => {
      const r = el.getBoundingClientRect();
      const a = toRoot(r.left, r.top), b = toRoot(r.right, r.bottom);
      const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
      const wrap = document.createElementNS("http://www.w3.org/2000/svg", "g");
      el.parentNode.insertBefore(wrap, el);
      wrap.appendChild(el);
      return {
        wrap, x0, x1, y0, y1, area: (x1 - x0) * (y1 - y0),
        px: ((x0 + x1) / 2 - vb.x) / vb.width, py: ((y0 + y1) / 2 - vb.y) / vb.height,
      };
    });

    // Cagalawan: the star is the small shape closest to where the star sits
    const logoArea = vb.width * vb.height;
    const focus = tile.dataset.fx === "star"
      ? pieces.filter((p) => p.area < logoArea * 0.2).sort((a, b) => Math.hypot(a.px - 0.62, a.py - 0.37) - Math.hypot(b.px - 0.62, b.py - 0.37))[0]
      : null;
    pieces.forEach((p, i) => { p.key = design.group(p, i, focus); });

    // Details travel with the shape they sit on: a small piece (under 15% of the shape's size)
    // lying inside a larger, not background-sized shape joins that shape's group.
    // Bigger overlapping shapes (like the faces of Babaran's diamond) keep their own group.
    const bySize = [...pieces].sort((a, b) => a.area - b.area);
    bySize.forEach((p) => {
      if (p === focus) return;
      const host = bySize.find((q) => q !== p && p.area < q.area * 0.15 && q.area < logoArea * 0.35 &&
        q.x0 <= p.x0 + 0.5 && q.x1 >= p.x1 - 0.5 && q.y0 <= p.y0 + 0.5 && q.y1 >= p.y1 - 0.5);
      if (host) p.key = host.key;
    });

    // One motion per group, centred on the group itself unless the design names a centre
    const groups = new Map();
    pieces.forEach((p) => {
      const g = groups.get(p.key) || { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, pieces: [] };
      g.x0 = Math.min(g.x0, p.x0); g.y0 = Math.min(g.y0, p.y0); g.x1 = Math.max(g.x1, p.x1); g.y1 = Math.max(g.y1, p.y1);
      g.pieces.push(p);
      groups.set(p.key, g);
    });
    groups.forEach((g, key) => {
      g.cx = ((g.x0 + g.x1) / 2 - vb.x) / vb.width;
      g.cy = ((g.y0 + g.y1) / 2 - vb.y) / vb.height;
      const m = { x: 0, y: 0, r: 0, s: 1, delay: 0, ...design.move(key, g) };
      g.move = m;
      g.ox = vb.x + (m.ox ?? g.cx) * vb.width;
      g.oy = vb.y + (m.oy ?? g.cy) * vb.height;
    });
    const maxDelay = Math.max(...[...groups.values()].map((g) => g.move.delay), 0);

    // Each wrapper's parent coordinates, so a move in logo units can be written in the wrapper's own units
    pieces.forEach((p) => {
      const parentCTM = asDOM(p.wrap.parentNode.getScreenCTM());
      p.toLogo = rootInv.multiply(parentCTM);
      p.fromLogo = p.toLogo.inverse();
    });

    // Timeline: t runs 0 to 1 when revealing and back to 1 to 0 when returning
    let t = 0, target = 0, last = 0, raf = 0;
    const render = () => {
      groups.forEach((g) => {
        const m = g.move;
        const span = 1 - maxDelay;
        const local = easeInOut(Math.min(1, Math.max(0, (t - m.delay) / span)));
        if (local === 0) { g.pieces.forEach((p) => p.wrap.removeAttribute("transform")); return; }
        const M = new DOMMatrix()
          .translate(m.x * unit * local, m.y * unit * local)
          .translate(g.ox, g.oy)
          .rotate(m.r * local)
          .scale(1 + (m.s - 1) * local)
          .translate(-g.ox, -g.oy);
        g.pieces.forEach((p) => {
          const L = p.fromLogo.multiply(M).multiply(p.toLogo);
          p.wrap.setAttribute("transform", `matrix(${L.a} ${L.b} ${L.c} ${L.d} ${L.e} ${L.f})`);
        });
      });
    };
    const step = (now) => {
      const dt = last ? now - last : 16;
      last = now;
      const d = window.LOGO_DURATION || DURATION; // LOGO_DURATION: set in the console to watch it slowly
      t = target > t ? Math.min(target, t + dt / d) : Math.max(target, t - dt / d);
      render();
      if (t !== target) raf = requestAnimationFrame(step);
      else { raf = 0; last = 0; }
    };
    let openedAt = 0, wait = 0;
    const run = (next) => {
      target = next;
      if (!raf) raf = requestAnimationFrame(step);
    };
    const update = () => {
      const want = tile.classList.contains("is-flipped") || (canHover.matches && tile.matches(":hover")) ? 1 : 0;
      clearTimeout(wait);
      if (want) {
        if (target !== 1) openedAt = performance.now();
        run(1);
        return;
      }
      if (target === 0) return;
      // Let the photo close first: wait for as much of it as had opened
      const opened = Math.min(1, Math.max(0, (performance.now() - openedAt - LEAD) / REVEAL));
      wait = setTimeout(() => run(0), opened * REVEAL * 0.85);
    };
    tile.addEventListener("pointerenter", update);
    tile.addEventListener("pointerleave", update);
    new MutationObserver(update).observe(tile, { attributes: true, attributeFilter: ["class"] });
    tile.classList.add("is-live");
    update();
  };

  // Opened straight from disk (file://), browsers block fetch(), so the logo files
  // come from js/team-logos-offline.js instead (the same SVGs stored as text).
  const offline = location.protocol === "file:";
  const offlineReady = !offline ? Promise.resolve() : new Promise((done) => {
    const script = document.createElement("script");
    script.src = "js/team-logos-offline.js";
    script.onload = script.onerror = done;
    document.head.append(script);
  });
  const logoText = async (src) => {
    if (!offline) return (await fetch(src)).text();
    await offlineReady;
    return (window.TEAM_LOGO_SVGS || {})[src.split("/").pop()];
  };

  tiles.forEach((tile) => setup(tile).catch(() => {}));
})();
