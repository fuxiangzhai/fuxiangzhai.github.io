(function () {
  var STORAGE_KEY = "site-theme";
  var root = document.documentElement;
  var ICONS = {
    // Shown in light mode: switch to dark.
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    // Shown in dark mode: switch to light.
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  };

  function getPreferredTheme() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (error) {
      // Ignore storage access errors.
    }

    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  function renderToggles(theme) {
    var toggles = document.querySelectorAll("[data-theme-toggle]");
    toggles.forEach(function (button) {
      var label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
      button.innerHTML = theme === "dark" ? ICONS.sun : ICONS.moon;
    });
  }

  function setTheme(theme, persist) {
    root.setAttribute("data-theme", theme);
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch (error) {
        // Ignore storage access errors.
      }
    }
    renderToggles(theme);
  }

  function toggleTheme() {
    var current = root.getAttribute("data-theme") || "light";
    setTheme(current === "dark" ? "light" : "dark", true);
  }

  function setupScrollNav() {
    var nav = document.querySelector(".site-nav");
    if (!nav) return;

    function updateNav() {
      if (window.scrollY > 20) {
        nav.classList.add("scrolled");
      } else {
        nav.classList.remove("scrolled");
      }
    }

    window.addEventListener("scroll", updateNav, { passive: true });
    updateNav();
  }

  function setupReveal() {
    var targets = document.querySelectorAll(".section-block, .page-header, .paper-card, .interest-card");
    if (!("IntersectionObserver" in window)) return;

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 });

    targets.forEach(function (el) {
      el.classList.add("reveal");
      observer.observe(el);
    });
  }

  function setupSpotlight() {
    if (!window.matchMedia || !window.matchMedia("(hover: hover)").matches) return;
    document.querySelectorAll(".paper-card, .interest-card").forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", event.clientX - rect.left + "px");
        card.style.setProperty("--my", event.clientY - rect.top + "px");
      });
      card.addEventListener("pointerleave", function () {
        card.style.removeProperty("--mx");
        card.style.removeProperty("--my");
      });
    });
  }

  function setupLightbox() {
    var triggers = document.querySelectorAll("[data-lightbox]");
    if (!triggers.length) return;

    var dialog = document.createElement("dialog");
    dialog.className = "lightbox";
    dialog.innerHTML = '<button class="lightbox-close" type="button" aria-label="Close">&times;</button><div class="lightbox-stage"><img alt="" /></div>';
    document.body.appendChild(dialog);
    var image = dialog.querySelector("img");

    triggers.forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var source = trigger.querySelector("img");
        var src = trigger.dataset.lightbox || source.currentSrc || source.src;
        if (typeof dialog.showModal !== "function") {
          window.open(src, "_blank", "noopener");
          return;
        }
        image.src = src;
        image.alt = trigger.dataset.lightboxAlt || source.alt;
        dialog.showModal();
      });
    });

    // Any click inside the overlay (image, backdrop or close button) dismisses it.
    dialog.addEventListener("click", function () {
      dialog.close();
    });
  }

  function setupNewsToggle() {
    var list = document.querySelector("[data-news-list]");
    var toggle = document.querySelector("[data-news-toggle]");
    if (!list || !toggle) return;

    var limit = parseInt(list.getAttribute("data-visible"), 10) || 3;
    var items = Array.prototype.slice.call(list.querySelectorAll(".timeline-item"));
    if (items.length <= limit) return;

    var expanded = false;
    function sync() {
      items.forEach(function (item, index) {
        item.classList.toggle("is-collapsed", !expanded && index >= limit);
      });
      toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
      toggle.textContent = expanded ? "Show less" : "Show all (" + items.length + ")";
    }

    toggle.hidden = false;
    sync();
    toggle.addEventListener("click", function () {
      expanded = !expanded;
      sync();
    });
  }

  function setupGitHubStars() {
    var links = document.querySelectorAll("a[data-gh-repo]");
    if (!links.length || typeof fetch !== "function") return;

    var TTL = 30 * 60 * 1000;
    function appendBadge(link, value) {
      if (!value || link.querySelector(".gh-stars")) return;
      var badge = document.createElement("span");
      badge.className = "gh-stars";
      badge.setAttribute("aria-label", value + " GitHub stars");
      badge.textContent = "★ " + value;
      link.appendChild(badge);
    }

    function readCache(repo) {
      try {
        var raw = sessionStorage.getItem("gh-stars:" + repo);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        if (Date.now() - parsed.ts < TTL) return parsed.value;
      } catch (error) {
        // Ignore storage errors.
      }
      return null;
    }

    function writeCache(repo, value) {
      try {
        sessionStorage.setItem("gh-stars:" + repo, JSON.stringify({ value: value, ts: Date.now() }));
      } catch (error) {
        // Ignore storage errors.
      }
    }

    function fetchStars(repo) {
      return fetch("https://img.shields.io/github/stars/" + repo + ".json")
        .then(function (res) { return res.ok ? res.json() : Promise.reject(); })
        .then(function (data) {
          if (data && data.value && !/not found|invalid|error/i.test(data.value)) return String(data.value);
          return Promise.reject();
        })
        .catch(function () {
          return fetch("https://api.github.com/repos/" + repo)
            .then(function (res) { return res.ok ? res.json() : Promise.reject(); })
            .then(function (data) {
              if (data && typeof data.stargazers_count === "number") return data.stargazers_count.toLocaleString("en");
              return null;
            })
            .catch(function () { return null; });
        });
    }

    links.forEach(function (link) {
      var repo = link.getAttribute("data-gh-repo");
      if (!repo) return;
      var cached = readCache(repo);
      if (cached) {
        appendBadge(link, cached);
        return;
      }
      fetchStars(repo).then(function (value) {
        if (!value) return;
        writeCache(repo, value);
        appendBadge(link, value);
      });
    });
  }

  // Apply the theme immediately (this script loads in <head>) to avoid a light flash in dark mode.
  root.setAttribute("data-theme", getPreferredTheme());
  if ("IntersectionObserver" in window) root.classList.add("js");

  function init() {
    setTheme(getPreferredTheme(), false);
    setupScrollNav();
    setupReveal();
    setupSpotlight();
    setupLightbox();
    setupNewsToggle();
    setupGitHubStars();

    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-theme-toggle]");
      if (!trigger) return;
      event.preventDefault();
      toggleTheme();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
