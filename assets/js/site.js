/* Landing page interactions */
(function () {
  "use strict";

  const nav = document.getElementById("siteNav");
  const links = Array.prototype.slice.call(document.querySelectorAll('.site-nav .nav-link[href^="#"]'));
  const sections = links
    .map(function (link) { return document.querySelector(link.getAttribute("href")); })
    .filter(Boolean);

  function onScroll() {
    if (nav) nav.classList.toggle("scrolled", window.scrollY > 12);

    let current = sections[0];
    sections.forEach(function (section) {
      if (section.getBoundingClientRect().top <= 140) current = section;
    });
    if (!current) return;
    links.forEach(function (link) {
      link.classList.toggle("active", link.getAttribute("href") === "#" + current.id);
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Close the mobile menu after tapping a link
  const collapse = document.getElementById("navMenu");
  if (collapse && typeof bootstrap !== "undefined") {
    const instance = bootstrap.Collapse.getOrCreateInstance(collapse, { toggle: false });
    collapse.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        if (collapse.classList.contains("show")) instance.hide();
      });
    });
  }
})();
