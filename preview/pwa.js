// Registers the service worker (installable web app). Relative URL and scope,
// so it works under a subpath such as /the-upside/. Failure is silent: the
// site works the same without it.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});
  });
}
