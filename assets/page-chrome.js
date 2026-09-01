/* Shared behaviour for the project and case-study pages.
   Mirrors the inline script on the Lumora case study: footer year, reveals,
   read-progress, auto-hiding top bar, and the veil transition between pages.
   Every part is optional — it no-ops when an element is not on the page. */
(function () {
  "use strict";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* Reveals. threshold 0 — a ratio-based threshold can never be met by an
     element taller than the viewport, which would hide it forever. */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry, i) {
        if (entry.isIntersecting) {
          entry.target.style.transitionDelay = Math.min(i * 50, 200) + "ms";
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -5% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  var bar = document.getElementById("csBar");
  var progress = document.getElementById("csProgress");
  var lastY = window.scrollY;
  var ticking = false;

  function update() {
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = "scaleX(" + (max > 0 ? Math.min(y / max, 1) : 0) + ")";
    if (bar) {
      if (y > lastY && y > 200) bar.classList.add("is-hidden");
      else bar.classList.remove("is-hidden");
    }
    lastY = y;
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { window.requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
  update();

  /* Veil transition, so moving between pages feels like one site. */
  if (!reduceMotion) {
    var veil = document.createElement("div");
    veil.className = "page-veil";
    veil.setAttribute("aria-hidden", "true");
    document.body.appendChild(veil);

    document.querySelectorAll("a[data-portfolio-link]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        var href = link.getAttribute("href");
        var done = false;
        /* Guarded: transitionend and the safety net must not both navigate,
           or the second assignment aborts the first. */
        var go = function () {
          if (done) return;
          done = true;
          window.location.href = href;
        };
        veil.classList.add("is-active");
        veil.addEventListener("transitionend", go, { once: true });
        setTimeout(go, 500);
      });
    });
  }
})();
