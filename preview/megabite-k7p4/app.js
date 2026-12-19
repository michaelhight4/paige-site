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

  document.querySelectorAll("[data-tabs]").forEach(function (group) {
    const tabs = group.querySelectorAll("[role='tab']");
    const panels = group.querySelectorAll("[data-panel]");

    function activate(name) {
      tabs.forEach(function (tab) {
        const selected = tab.getAttribute("data-tab") === name;
        tab.setAttribute("aria-selected", selected ? "true" : "false");
      });
      panels.forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-panel") !== name;
      });
    }

    group.querySelector(".tab-list").addEventListener("click", function (event) {
      const tab = event.target.closest("[role='tab']");
      if (!tab) return;
      activate(tab.getAttribute("data-tab"));
    });

    const hashMap = {
      "#fish-species": "species",
      "#fish-limits": "limits",
    };
    if (group.getAttribute("data-tabs") === "fish" && hashMap[location.hash]) {
      activate(hashMap[location.hash]);
    }
  });

  const tideWidget = document.getElementById("tide-widget");
  if (tideWidget) {
    const station = tideWidget.getAttribute("data-station") || "8743735";
    const statusNode = document.getElementById("tide-status");
    const directionNode = document.getElementById("tide-direction");
    const listNode = document.getElementById("tide-list");
    const chartUrl = "https://www.tideschart.com/United-States/Mississippi/Harrison-County/Biloxi-(Cadet-Point)/";

    function chicagoStamp(date) {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Chicago",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(date);
      const pick = function (type) {
        return parts.find(function (part) { return part.type === type; }).value;
      };
      return pick("year") + "-" + pick("month") + "-" + pick("day") + " " + pick("hour") + ":" + pick("minute");
    }

    function formatTideTime(stamp) {
      const time = stamp.split(" ")[1];
      const bits = time.split(":");
      let hour = Number(bits[0]);
      const minute = bits[1];
      const suffix = hour >= 12 ? "PM" : "AM";
      hour = hour % 12;
      if (hour === 0) hour = 12;
      return hour + ":" + minute + " " + suffix + " CT";
    }

    function showFallback(message) {
      statusNode.textContent = message;
      directionNode.hidden = true;
      listNode.hidden = true;
    }

    const today = chicagoStamp(new Date()).slice(0, 10).replace(/-/g, "");
    const tomorrowDate = new Date(Date.now() + 36 * 60 * 60 * 1000);
    const tomorrow = chicagoStamp(tomorrowDate).slice(0, 10).replace(/-/g, "");
    const url = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?station=" + station +
      "&product=predictions&datum=MLLW&time_zone=lst_ldt&interval=hilo&units=english&format=json" +
      "&begin_date=" + today + "&end_date=" + tomorrow;

    fetch(url)
      .then(function (response) {
        if (!response.ok) throw new Error("tide fetch failed");
        return response.json();
      })
      .then(function (data) {
        const predictions = data && data.predictions;
        if (!predictions || !predictions.length) throw new Error("no predictions");
        const now = chicagoStamp(new Date());
        const todayKey = now.slice(0, 10);
        const todays = predictions.filter(function (item) {
          return item.t.slice(0, 10) === todayKey;
        });
        const next = predictions.find(function (item) {
          return item.t >= now;
        });
        if (!todays.length || !next) throw new Error("no upcoming tide");

        const rising = next.type === "H";
        directionNode.hidden = false;
        directionNode.textContent = rising
          ? "Rising toward next High"
          : "Falling toward next Low";
        statusNode.textContent = "Next " + (rising ? "high" : "low") + " tide at " + formatTideTime(next.t) +
          " · " + Number(next.v).toFixed(2) + " ft MLLW";

        listNode.hidden = false;
        listNode.innerHTML = "";
        todays.forEach(function (item) {
          const li = document.createElement("li");
          const label = document.createElement("strong");
          label.textContent = item.type === "H" ? "High tide" : "Low tide";
          const detail = document.createElement("span");
          detail.textContent = formatTideTime(item.t) + " · " + Number(item.v).toFixed(2) + " ft";
          li.appendChild(label);
          li.appendChild(detail);
          listNode.appendChild(li);
        });
      })
      .catch(function () {
        showFallback("Live tide predictions could not be loaded. Use the Biloxi Tide Chart link.");
      });
  }

  document.querySelectorAll('.jump-links a[href^="#fish-"]').forEach(function (link) {
    link.addEventListener("click", function () {
      const group = document.querySelector('[data-tabs="fish"]');
      if (!group) return;
      const map = {
        "#fish-species": "species",
        "#fish-limits": "limits",
      };
      const name = map[link.getAttribute("href")];
      const tab = group.querySelector('[data-tab="' + name + '"]');
      if (tab) tab.click();
    });
  });
})();
