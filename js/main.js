// Navigation: mobile menu, sticky-bar shadow, current-section highlight
document.documentElement.classList.add("js");
const root = document.documentElement;
const masthead = document.querySelector(".masthead");
const navbar = document.querySelector("#main-nav");
const toggle = document.querySelector(".menu-toggle");
const toggleLabel = toggle.querySelector(".menu-label");
const phone = matchMedia("(max-width: 60em)");

// The mobile menu drops down right under the logo band, so it needs its height
const measure = () => root.style.setProperty("--mast-h", `${masthead.offsetHeight}px`);
measure();
addEventListener("resize", measure);

const setMenu = (open) => {
  navbar.classList.toggle("is-open", open);
  toggle.setAttribute("aria-expanded", open);
  toggleLabel.textContent = open ? "Close" : "Menu";
};
toggle.addEventListener("click", () => setMenu(!navbar.classList.contains("is-open")));
navbar.addEventListener("click", (event) => {
  if (event.target.closest("a, button")) setMenu(false);
});
document.addEventListener("click", (event) => {
  if (navbar.classList.contains("is-open") && !event.target.closest("#main-nav, .menu-toggle")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navbar.classList.contains("is-open")) {
    setMenu(false);
    toggle.focus();
  }
});
phone.addEventListener("change", () => setMenu(false));

// Desktop: once the logo band scrolls away, the bar gets a soft shadow and a small title
new IntersectionObserver(([entry]) => {
  navbar.classList.toggle("is-stuck", !entry.isIntersecting);
}).observe(masthead);

// Homepage: underline the menu item for the section being read
const sectionLinks = [...navbar.querySelectorAll('.nav-links a[href^="#"]')];
if (sectionLinks.length) {
  const byId = new Map(sectionLinks.map((link) => [link.hash.slice(1), link]));
  const mark = (id) => sectionLinks.forEach((link) => {
    if (link === byId.get(id)) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  const watched = [...document.querySelectorAll("main > section")];
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) mark(byId.has(entry.target.id) ? entry.target.id : null);
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  watched.forEach((section) => spy.observe(section));
}

// Apply Now dialog. Prototype only: nothing is sent or saved.
// Only pages with an Apply Now form (not About Us) run this part.
const dialog = document.querySelector("#apply");
if (dialog) {
  const form = dialog.querySelector("form");
  const done = dialog.querySelector(".apply-done");

  document.querySelectorAll("[data-open-apply]").forEach((button) =>
    button.addEventListener("click", () => {
      form.reset();
      form.hidden = false;
      done.hidden = true;
      dialog.showModal();
    })
  );

  dialog.querySelectorAll("[data-close-apply]").forEach((button) =>
    button.addEventListener("click", () => dialog.close())
  );

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.hidden = true;
    done.hidden = false;
    done.querySelector("button").focus();
  });
}

// About Us: each member's box swaps their personal logo for their photo.
// Mouse / trackpad: hovering reveals the photo (CSS), so a mouse click does nothing extra.
// Touch screens and keyboards: tapping the box or pressing the arrow button toggles it.
// The photo loads the first time it is wanted; if it isn't uploaded yet, a placeholder stays.
const canHover = matchMedia("(hover: hover) and (pointer: fine)");
document.querySelectorAll(".flip").forEach((tile) => {
  const button = tile.querySelector(".flip-btn");
  const photo = tile.querySelector(".flip-photo");
  const name = tile.dataset.name;
  let requested = false;

  const loadPhoto = () => {
    if (requested) return;
    requested = true;
    const img = new Image();
    img.alt = `Photo of ${name}`;
    img.onload = () => photo.replaceChildren(img);
    img.src = tile.dataset.photo;
  };
  tile.addEventListener("pointerenter", loadPhoto);
  button.addEventListener("focus", loadPhoto);

  tile.addEventListener("click", (event) => {
    if (canHover.matches && event.detail > 0) return; // a real mouse click: hover already shows it
    const showPhoto = !tile.classList.contains("is-flipped");
    tile.classList.toggle("is-flipped", showPhoto);
    button.setAttribute("aria-pressed", String(showPhoto));
    button.setAttribute("aria-label", showPhoto ? `Show ${name}'s logo` : `Show ${name}'s photo`);
    if (showPhoto) loadPhoto();
  });
});

// Arrival: the page builds itself in once the skeleton clears.
// Pieces on screen come in one after another in reading order;
// pieces further down build in as they scroll into view.
const BUILD = [
  [".masthead-inner > *", "bar"],
  [".navbar-inner > *", "bar"],
  [".hero-copy > *"],
  [".hero-photo", "photo"],
  [".section-head, .overview-copy > p, .facts > div"],
  [".pillars > li"],
  [".careers-photo", "photo"],
  [".career-list > li, .industries"],
  [".closing-copy > *, .closing .btn"],
  [".agency-logo, .agency-copy > *"],
  [".team > li"],
  [".footer-grid > *, .footer-base > *"],
];
const startBuild = () => {
  root.classList.remove("pre-build");
  BUILD.forEach(([selector, kind]) =>
    document.querySelectorAll(selector).forEach((el) => { el.dataset.b = kind || ""; })
  );
  root.classList.add("build");
  const pieces = [...document.querySelectorAll("[data-b]")];
  const io = new IntersectionObserver((entries) => {
    const arriving = entries
      .filter((entry) => entry.isIntersecting)
      .map((entry) => entry.target)
      .sort((x, y) => pieces.indexOf(x) - pieces.indexOf(y));
    arriving.forEach((el, i) => {
      el.style.setProperty("--d", `${Math.min(i * 90, 1100)}ms`);
      el.classList.add("in");
      io.unobserve(el);
      // Hand control back to the normal hover transitions once it has landed
      el.addEventListener("animationend", () => el.removeAttribute("data-b"), { once: true });
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  pieces.forEach((el) => io.observe(el));
};
if (root.classList.contains("ready")) startBuild();
else document.addEventListener("site:ready", startBuild, { once: true });
