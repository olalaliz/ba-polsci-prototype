// Skeleton loading screen. Shows on first open and on refresh,
// but not when clicking between Homepage and About Us.
(() => {
  const SKELETON_MS = 2000; // how long the skeleton stays, in milliseconds
  const root = document.documentElement;
  const FLAG = "skipSkeleton";

  // Opened straight from disk (double-clicking the .html file): browsers refuse to load
  // font files there, so a copy of css/fonts.css with the fonts built in is used instead.
  if (location.protocol === "file:") {
    const fonts = document.createElement("link");
    fonts.rel = "stylesheet";
    fonts.href = "css/fonts-offline.css";
    document.head.append(fonts);
  }
  let skip = false;
  try {
    skip = sessionStorage.getItem(FLAG) === "1";
    sessionStorage.removeItem(FLAG);
  } catch {}
  const [entry] = performance.getEntriesByType("navigation");
  if (entry && entry.type === "reload") skip = false;
  if (entry && entry.type === "back_forward") skip = true;

  // Remember when the next page is opened from inside the site
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (link.pathname === location.pathname && link.hash) return;
    try { sessionStorage.setItem(FLAG, "1"); } catch {}
  });

  // Tells js/main.js to start the build-in animation
  const ready = () => {
    root.classList.add("ready");
    document.dispatchEvent(new Event("site:ready"));
  };

  if (skip) {
    // No skeleton: hide the page for the moment before the build starts,
    // with a safety net in case the main script never runs
    root.classList.add("pre-build");
    setTimeout(() => root.classList.remove("pre-build"), 1500);
    ready();
    return;
  }
  let loading = true;
  root.classList.add("loading");
  root.setAttribute("aria-busy", "true");
  // Nothing can be clicked or tabbed to until the content is visible
  document.addEventListener("DOMContentLoaded", () => {
    if (loading) document.body.inert = true;
  });

  setTimeout(() => {
    loading = false;
    if (document.body) document.body.inert = false;
    root.removeAttribute("aria-busy");
    root.classList.remove("loading");
    ready();
  }, SKELETON_MS);
})();
