/* Logo viewer for the Brand Identity page.
   Same shape as the artwork viewer on the homepage: open, prev/next, Escape,
   backdrop click. Adds a light/dark toggle because a logo has to hold up on
   both — the images themselves are never altered. */
(function () {
  "use strict";

  var buttons = Array.prototype.slice.call(document.querySelectorAll(".brand-zoom"));
  if (!buttons.length) return;

  var viewer = document.getElementById("brandViewer");
  var img = document.getElementById("brandViewerImg");
  var cap = document.getElementById("brandViewerCap");
  var stage = document.getElementById("brandStage");
  var btnClose = document.getElementById("brandClose");
  var btnPrev = document.getElementById("brandPrev");
  var btnNext = document.getElementById("brandNext");
  var btnBg = document.getElementById("brandBg");
  if (!viewer || !img) return;

  var items = buttons.map(function (b) {
    return {
      src: b.dataset.full,
      caption: b.dataset.caption || "",
      // a logo supplied with its background baked in can't be re-grounded
      toggleable: /\.png$/i.test(b.dataset.full || "")
    };
  });

  var i = 0, lastFocus = null;

  function show(n) {
    i = (n + items.length) % items.length;
    var it = items[i];
    img.src = it.src;
    img.alt = it.caption;
    cap.textContent = it.caption + "  ·  " + (i + 1) + " / " + items.length;
    btnBg.hidden = !it.toggleable;
    if (!it.toggleable) stage.classList.remove("on-dark");
  }

  function open(n) {
    lastFocus = document.activeElement;
    show(n);
    viewer.classList.add("is-open");
    viewer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    btnClose.focus();
  }

  function close() {
    viewer.classList.remove("is-open");
    viewer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  buttons.forEach(function (b, n) {
    b.addEventListener("click", function () { open(n); });
  });

  btnClose.addEventListener("click", close);
  btnPrev.addEventListener("click", function () { show(i - 1); });
  btnNext.addEventListener("click", function () { show(i + 1); });
  btnBg.addEventListener("click", function () { stage.classList.toggle("on-dark"); });

  viewer.addEventListener("click", function (e) {
    if (e.target === viewer) close();
  });

  document.addEventListener("keydown", function (e) {
    if (!viewer.classList.contains("is-open")) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") show(i - 1);
    else if (e.key === "ArrowRight") show(i + 1);
  });
})();
