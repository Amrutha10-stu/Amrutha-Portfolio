(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var pointerFine = window.matchMedia("(pointer: fine)").matches;

  /* ---------- Footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Sticky / intelligently-persistent nav ---------- */
  var nav = document.getElementById("siteNav");
  var lastY = window.scrollY;
  var navTicking = false;

  function updateNav() {
    var y = window.scrollY;
    if (y > 24) nav.classList.add("is-scrolled");
    else nav.classList.remove("is-scrolled");

    if (y > lastY && y > 160) {
      nav.classList.add("is-hidden");
    } else {
      nav.classList.remove("is-hidden");
    }
    lastY = y;
    navTicking = false;
  }
  window.addEventListener(
    "scroll",
    function () {
      if (!navTicking) {
        window.requestAnimationFrame(updateNav);
        navTicking = true;
      }
    },
    { passive: true }
  );
  updateNav();

  /* ---------- Mobile menu ---------- */
  var toggle = document.getElementById("navToggle");
  var links = document.getElementById("navLinks");

  function closeMenu() {
    links.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
  }
  function openMenu() {
    links.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
    var firstLink = links.querySelector("a");
    if (firstLink) firstLink.focus();
  }
  if (toggle) {
    toggle.addEventListener("click", function () {
      if (links.classList.contains("is-open")) closeMenu();
      else openMenu();
    });
    links.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", closeMenu);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && links.classList.contains("is-open")) {
        closeMenu();
        toggle.focus();
      }
    });
  }

  /* ---------- Scroll reveals ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry, i) {
          if (entry.isIntersecting) {
            entry.target.style.transitionDelay = Math.min(i * 50, 200) + "ms";
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Hero word reveal ---------- */
  var heroWords = document.getElementById("heroWords");
  if (heroWords) {
    var words = heroWords.querySelectorAll("span");
    if (reduceMotion) {
      words.forEach(function (w) { w.classList.add("is-visible"); });
    } else {
      words.forEach(function (w, i) {
        setTimeout(function () { w.classList.add("is-visible"); }, 150 + i * 120);
      });
    }
  }

  /* ---------- Cursor follower (single deliberate hotspot moment) ---------- */
  var follower = document.getElementById("cursorFollower");
  var followerLabel = document.getElementById("cursorFollowerLabel");
  if (follower && pointerFine && !reduceMotion) {
    var fx = 0, fy = 0, tx = 0, ty = 0;
    var following = false;

    function loop() {
      fx += (tx - fx) * 0.18;
      fy += (ty - fy) * 0.18;
      follower.style.transform = "translate(" + fx + "px," + fy + "px) scale(" + (follower.classList.contains("is-active") ? 1 : 0.4) + ")";
      if (following) window.requestAnimationFrame(loop);
    }

    window.addEventListener(
      "mousemove",
      function (e) {
        tx = e.clientX;
        ty = e.clientY;
        if (!following) {
          following = true;
          window.requestAnimationFrame(loop);
        }
      },
      { passive: true }
    );

    document.querySelectorAll(".hotspot").forEach(function (el) {
      el.addEventListener("mouseenter", function () {
        follower.classList.add("is-active");
        if (followerLabel) followerLabel.textContent = el.dataset.cursorLabel || "View";
      });
      el.addEventListener("mouseleave", function () {
        follower.classList.remove("is-active");
      });
    });
  }

  /* ---------- Hero portrait subtle tilt + scroll parallax ---------- */
  if (!reduceMotion) {
    var portrait = document.getElementById("heroPortrait");
    if (portrait) {
      var img = portrait.querySelector("img");
      if (pointerFine && img) {
        var rect = null;
        portrait.addEventListener("mouseenter", function () { rect = portrait.getBoundingClientRect(); });
        portrait.addEventListener("mousemove", function (e) {
          if (!rect) rect = portrait.getBoundingClientRect();
          var relX = (e.clientX - rect.left) / rect.width - 0.5;
          var relY = (e.clientY - rect.top) / rect.height - 0.5;
          img.style.transform = "scale(1.05) translate(" + relX * -8 + "px, " + relY * -8 + "px)";
        });
        portrait.addEventListener("mouseleave", function () { img.style.transform = ""; });
      }

      var wrap = portrait.closest(".hero-portrait-wrap");
      var ticking2 = false;
      window.addEventListener(
        "scroll",
        function () {
          if (!ticking2) {
            window.requestAnimationFrame(function () {
              var r = wrap.getBoundingClientRect();
              var vh = window.innerHeight || document.documentElement.clientHeight;
              var progress = 1 - Math.min(Math.max(r.top / vh, -1), 1);
              var shift = (progress - 0.5) * 14;
              wrap.style.transform = "translateY(" + (shift * -1).toFixed(2) + "px)";
              ticking2 = false;
            });
            ticking2 = true;
          }
        },
        { passive: true }
      );
    }
  }

  /* ---------- Playground: thinker → artist reveal, sketchbook, lightbox ---------- */
  (function () {
    var stage = document.getElementById("playgroundStage");
    var trigger = document.getElementById("personaTrigger");
    var figure = document.getElementById("personaFigure");
    var imgThinker = document.getElementById("personaImgThinker");
    var imgArtist = document.getElementById("personaImgArtist");
    var liveRegion = document.getElementById("personaLiveRegion");
    if (!stage || !trigger) return;

    var fallbackLabels = { thinker: "Thinking Amrutha", artist: "Artist Amrutha" };
    var missing = { thinker: false, artist: false };

    function handleImgFallback(img, persona) {
      img.addEventListener("error", function () {
        img.classList.add("img-missing");
        missing[persona] = true;
        refreshFallback();
      });
    }
    function refreshFallback() {
      var revealed = stage.classList.contains("is-revealed") || stage.matches(":hover") || stage.matches(":focus-within");
      var activePersona = revealed ? "artist" : "thinker";
      figure.classList.toggle("has-fallback", !!missing[activePersona]);
      figure.setAttribute("data-fallback-label", fallbackLabels[activePersona]);
    }
    if (imgThinker) handleImgFallback(imgThinker, "thinker");
    if (imgArtist) handleImgFallback(imgArtist, "artist");

    /* Tap/keyboard toggle — hover and :focus-within cover the pointer + keyboard-tab cases via CSS;
       this click handler pins the revealed state open for touch devices (and re-collapses on a second tap). */
    trigger.addEventListener("click", function () {
      var revealed = stage.classList.toggle("is-revealed");
      trigger.setAttribute("aria-expanded", revealed ? "true" : "false");
      trigger.setAttribute(
        "aria-label",
        revealed
          ? "Amrutha, the artist. Her sketchbook is open. Activate to return to her thinking side."
          : "Amrutha, thinking. Activate to reveal her artist side and sketchbook."
      );
      if (liveRegion) {
        liveRegion.textContent = revealed
          ? "Artist Amrutha revealed. Her sketchbook has opened around her."
          : "Back to Thinking Amrutha.";
      }
      refreshFallback();
    });
    stage.addEventListener("mouseenter", refreshFallback);
    stage.addEventListener("mouseleave", refreshFallback);
    stage.addEventListener("focusin", refreshFallback);
    stage.addEventListener("focusout", refreshFallback);

    /* ---------- Artwork viewer ----------
       The collection comes from assets/gallery/gallery-data.js, which
       tools/build-gallery.py regenerates from the art/ folder. The scattered
       pieces around the character open into it, and prev/next walks the rest. */
    var collection = Array.isArray(window.ART_GALLERY) ? window.ART_GALLERY : [];

    var lightbox = document.getElementById("lightbox");
    var lightboxImg = document.getElementById("lightboxImg");
    var lightboxMedium = document.getElementById("lightboxMedium");
    var lightboxClose = document.getElementById("lightboxClose");
    var lightboxPrev = document.getElementById("lightboxPrev");
    var lightboxNext = document.getElementById("lightboxNext");
    var lastFocused = null;
    var current = -1;

    function show(i) {
      if (!collection.length) return;
      current = (i + collection.length) % collection.length;   /* wraps both ways */
      var art = collection[current];
      lightboxImg.src = art.full;
      lightboxImg.alt = art.alt || "";
      /* Reserving the true ratio stops the panel jumping while the image loads. */
      lightboxImg.width = art.fullW;
      lightboxImg.height = art.fullH;
      var caption = art.title || (current + 1) + " / " + collection.length;
      lightboxMedium.textContent = caption;
      lightboxMedium.style.display = "";
      lightbox.setAttribute("aria-label", art.alt || "Artwork preview");
      var multiple = collection.length > 1;
      lightboxPrev.hidden = !multiple;
      lightboxNext.hidden = !multiple;
    }

    function openAt(i, origin) {
      if (!lightbox || !collection.length) return;
      lastFocused = origin || null;
      show(i);
      lightbox.classList.add("is-open");
      lightbox.setAttribute("aria-hidden", "false");
      lightboxClose.focus();
      document.body.style.overflow = "hidden";
    }
    function closeLightbox() {
      if (!lightbox) return;
      lightbox.classList.remove("is-open");
      lightbox.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocused) lastFocused.focus();
    }

    /* The scattered pieces around the character are the same artworks — match them
       to the collection by source file so prev/next works from there too. */
    function indexForSource(src) {
      var decoded = decodeURIComponent(src);
      for (var i = 0; i < collection.length; i++) {
        var tail = collection[i].source.split("/").pop();
        if (decoded.indexOf(tail) !== -1) return i;
      }
      return -1;
    }
    document.querySelectorAll(".art-piece").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var img = btn.querySelector("img");
        if (!img) return;
        var i = indexForSource(img.getAttribute("src") || "");
        if (i >= 0) openAt(i, btn);
      });
    });

    if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
    if (lightboxPrev) lightboxPrev.addEventListener("click", function () { show(current - 1); });
    if (lightboxNext) lightboxNext.addEventListener("click", function () { show(current + 1); });
    document.querySelectorAll("[data-lightbox-close]").forEach(function (el) {
      el.addEventListener("click", closeLightbox);
    });

    document.addEventListener("keydown", function (e) {
      if (!lightbox || !lightbox.classList.contains("is-open")) return;
      if (e.key === "Escape") {
        closeLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        show(current - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        show(current + 1);
      } else if (e.key === "Tab") {
        /* Keep focus cycling inside the viewer. */
        e.preventDefault();
        var stops = [lightboxClose, lightboxPrev, lightboxNext].filter(function (el) {
          return el && !el.hidden;
        });
        var at = stops.indexOf(document.activeElement);
        var next = e.shiftKey ? at - 1 : at + 1;
        stops[(next + stops.length) % stops.length].focus();
      }
    });
  })();

  /* ---------- Internal page transition (portfolio ⇄ case study) ----------
     Same-site navigation, no new tab. The veil only exists when JS runs, so
     the plain link remains a working fallback. */
  (function () {
    var links = document.querySelectorAll("a[data-case-study]");
    if (!links.length || reduceMotion) return;

    var veil = document.createElement("div");
    veil.className = "page-veil";
    veil.setAttribute("aria-hidden", "true");
    document.body.appendChild(veil);

    links.forEach(function (link) {
      link.addEventListener("click", function (e) {
        /* Let modified clicks (new tab/window, middle click) behave normally. */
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
        setTimeout(go, 500); /* safety net if transitionend never fires */
      });
    });
  })();

  /* ---------- Magnetic primary buttons ---------- */
  if (!reduceMotion && pointerFine) {
    document.querySelectorAll(".btn-primary").forEach(function (btn) {
      var bounds;
      btn.addEventListener("mouseenter", function () { bounds = btn.getBoundingClientRect(); });
      btn.addEventListener("mousemove", function (e) {
        if (!bounds) bounds = btn.getBoundingClientRect();
        var x = e.clientX - bounds.left - bounds.width / 2;
        var y = e.clientY - bounds.top - bounds.height / 2;
        var max = 6;
        btn.style.transform = "translate(" + Math.max(Math.min(x * 0.18, max), -max) + "px, " + Math.max(Math.min(y * 0.28, max), -max) + "px)";
      });
      btn.addEventListener("mouseleave", function () { btn.style.transform = ""; });
    });
  }
})();
