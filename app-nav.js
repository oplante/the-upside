/* App tab bar for The Upside PWA. Light JS only: sliding pill, view switch,
   email jump. Honours prefers-reduced-motion. Does not touch feed data. */
(function () {
  "use strict";

  var bar = document.getElementById("app-tabbar");
  if (!bar) return;

  var pill = bar.querySelector(".app-tabbar-pill");
  var tabs = Array.prototype.slice.call(bar.querySelectorAll(".app-tab"));
  var reduce = false;
  try {
    reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) { /* ignore */ }

  function currentTab() {
    var path = (location.pathname.split("/").pop() || "").toLowerCase();
    if (path === "today.html") return "brief";
    if (path === "quiz.html" || path === "privacy.html") return "";
    var viewBtn = document.querySelector('#view-switch button[aria-pressed="true"]');
    if (viewBtn && viewBtn.getAttribute("data-view") === "videos") return "watch";
    if (location.hash === "#signup-end") return "email";
    return "today";
  }

  function setCurrent(name) {
    tabs.forEach(function (tab) {
      var on = tab.getAttribute("data-tab") === name;
      if (tab.tagName === "A") {
        if (on) tab.setAttribute("aria-current", "page");
        else tab.removeAttribute("aria-current");
      } else {
        tab.setAttribute("aria-pressed", on ? "true" : "false");
      }
    });
    movePill();
  }

  function movePill() {
    if (!pill) return;
    var active = bar.querySelector('.app-tab[aria-current="page"], .app-tab[aria-pressed="true"]');
    if (!active) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    var barBox = bar.getBoundingClientRect();
    var tabBox = active.getBoundingClientRect();
    var x = tabBox.left - barBox.left;
    pill.style.setProperty("--pill-x", x + "px");
    pill.style.setProperty("--pill-w", tabBox.width + "px");
    if (reduce) pill.style.transition = "none";
  }

  function clickView(view) {
    var btn = document.querySelector('#view-switch button[data-view="' + view + '"]');
    if (btn) btn.click();
  }

  function goEmail(event) {
    var target = document.getElementById("signup-end");
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    var input = target.querySelector(".signup-input");
    if (input) input.focus({ preventScroll: true });
    setCurrent("email");
    try { history.replaceState(null, "", "#signup-end"); } catch (e) { /* ignore */ }
  }

  bar.addEventListener("click", function (event) {
    var tab = event.target.closest && event.target.closest(".app-tab");
    if (!tab) return;
    var name = tab.getAttribute("data-tab");
    var onHome = Boolean(document.getElementById("view-switch"));

    if (name === "today" && onHome) {
      event.preventDefault();
      clickView("articles");
      setCurrent("today");
      window.scrollTo(0, 0);
      return;
    }
    if (name === "watch") {
      if (onHome) {
        event.preventDefault();
        clickView("videos");
        setCurrent("watch");
        window.scrollTo(0, 0);
      }
      return;
    }
    if (name === "email") goEmail(event);
  });

  var viewSwitch = document.getElementById("view-switch");
  if (viewSwitch) {
    viewSwitch.addEventListener("click", function () {
      window.setTimeout(function () { setCurrent(currentTab()); }, 0);
    });
  }

  window.addEventListener("resize", movePill);
  window.addEventListener("hashchange", function () { setCurrent(currentTab()); });

  setCurrent(currentTab());
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(movePill).catch(function () {});
  }
})();
