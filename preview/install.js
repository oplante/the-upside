// Install banner (preview only, 10 Dec 2026). A slim strip above the masthead
// that invites the reader to add The Upside to their home screen. It is hidden
// in the HTML and shown only when the device can install:
//   - iOS Safari: "Tap Share, then Add to Home Screen" (Safari has no prompt);
//   - Chrome / Edge / Samsung on phones and tablets: only after the browser
//     fires beforeinstallprompt (the event is kept; Install calls prompt());
//   - never when already installed (standalone), never on desktop, never after
//     the reader closed it.
// The dismissal is saved in localStorage on this device only.
(function () {
  "use strict";
  var DISMISS_KEY = "upside-install-dismissed";
  var banner = document.getElementById("install-banner");
  if (!banner) return;

  var nav = window.navigator;
  var ua = String(nav.userAgent || "");
  var deferred = null;
  var installed = false;

  function storageGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function storageSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } }

  var closedNow = false; // this page only, when storage is blocked
  function dismissed() { return closedNow || storageGet(DISMISS_KEY) === "1"; }

  function isStandalone() {
    if (nav.standalone === true) return true;
    try { return Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches); } catch (e) { return false; }
  }

  // iPhone / iPod, or iPad (older UA says iPad; iPadOS 13+ says MacIntel with touch).
  function isIOS() {
    if (/iPhone|iPod|iPad/.test(ua)) return true;
    return nav.platform === "MacIntel" && (nav.maxTouchPoints || 0) > 1;
  }

  // Other iOS browsers and in-app browsers cannot add to the home screen.
  var OTHER_IOS_BROWSERS = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo/i;
  var IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|MicroMessenger|GSA\/|Snapchat|LinkedInApp|Pinterest/i;
  function isIOSSafari() {
    return isIOS() && /Safari\//.test(ua) && /Version\//.test(ua) &&
      !OTHER_IOS_BROWSERS.test(ua) && !IN_APP.test(ua);
  }

  // Android / Chrome-family phones and tablets: the only other place an install prompt exists.
  function isMobileChromium() {
    var mobile = nav.userAgentData ? nav.userAgentData.mobile === true : /Android|Mobile/i.test(ua);
    return mobile && /Chrome\/|Chromium\/|EdgA\/|SamsungBrowser\//.test(ua) && !isIOS();
  }

  function kind() {
    if (installed || isStandalone() || dismissed()) return "";
    if (deferred && isMobileChromium()) return "prompt";
    if (isIOSSafari()) return "ios";
    return ""; // Android before the prompt event, desktop, other browsers
  }

  function render() {
    var k = kind();
    banner.setAttribute("data-kind", k);
    if (!k) {
      banner.hidden = true;
      return;
    }
    var iosHint = document.getElementById("install-ios-hint");
    var action = document.getElementById("install-action");
    if (iosHint) iosHint.hidden = k !== "ios";
    if (action) action.hidden = k !== "prompt";
    banner.hidden = false;
  }

  function hideForGood() {
    closedNow = true;
    storageSet(DISMISS_KEY, "1");
    deferred = null;
    render();
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferred = event;
    render();
  });

  window.addEventListener("appinstalled", function () {
    installed = true;
    deferred = null;
    render();
  });

  var action = document.getElementById("install-action");
  if (action) {
    action.addEventListener("click", function () {
      var e = deferred;
      if (!e) return;
      deferred = null;
      render();
      try {
        e.prompt();
        Promise.resolve(e.userChoice).then(function (choice) {
          // Accepted: the browser installs and fires appinstalled. Either way
          // the saved prompt is used up, so the banner stays hidden.
          if (choice && choice.outcome === "accepted") installed = true;
          render();
        }, function () {});
      } catch (err) { /* prompt refused: banner stays hidden */ }
    });
  }

  var close = document.getElementById("install-close");
  if (close) close.addEventListener("click", hideForGood);

  try {
    var mq = window.matchMedia && window.matchMedia("(display-mode: standalone)");
    if (mq && mq.addEventListener) mq.addEventListener("change", render);
  } catch (e) { /* ignore */ }

  render();
})();
