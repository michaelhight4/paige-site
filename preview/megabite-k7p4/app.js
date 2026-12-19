(function () {
  const rates = {
    half: { "1-4": "$575", "5": "$675", "6": "$775" },
    value: { "1-4": "$775", "5": "$875", "6": "$975" },
    day: { "1-4": "$1,175", "5": "$1,275", "6": "$1,375" },
  };

  const toggle = document.querySelector(".guest-toggle");
  const priceNodes = document.querySelectorAll("[data-rate]");

  function setGuests(guests) {
    priceNodes.forEach(function (node) {
      const trip = node.getAttribute("data-rate");
      if (rates[trip] && rates[trip][guests]) {
        node.textContent = rates[trip][guests];
      }
    });
    toggle.querySelectorAll("button").forEach(function (btn) {
      const active = btn.getAttribute("data-guests") === guests;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  if (toggle) {
    toggle.addEventListener("click", function (event) {
      const btn = event.target.closest("button[data-guests]");
      if (!btn) return;
      setGuests(btn.getAttribute("data-guests"));
    });
  }

  const drawer = document.getElementById("mobile-drawer");
  const navToggle = document.querySelector(".nav-toggle");

  function closeDrawer() {
    if (!drawer || !navToggle) return;
    drawer.hidden = true;
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open menu");
  }

  if (navToggle && drawer) {
    navToggle.addEventListener("click", function () {
      const open = drawer.hidden;
      drawer.hidden = !open;
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeDrawer);
    });
  }

  document.querySelectorAll(".faq-item button").forEach(function (button) {
    button.addEventListener("click", function () {
      const expanded = button.getAttribute("aria-expanded") === "true";
      const panel = button.nextElementSibling;
      button.setAttribute("aria-expanded", expanded ? "false" : "true");
      if (panel) panel.hidden = expanded;
    });
  });
})();
