// Registers the service worker (installable web app). Relative URL and scope,
// so it works under a subpath such as /the-upside/. Failure is silent: the
// site works the same without it.
// The mobile build used to live at ./preview/ with its own worker (retired
// 10 Dec 2026). A preview worker can never control this page (its scope is
// ./preview/), but any that is left over is removed here, so it cannot linger.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});
    const previewScope = new URL("preview/", window.location.href).href;
    if (navigator.serviceWorker.getRegistrations) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.filter((r) => r.scope === previewScope).forEach((r) => r.unregister().catch(() => {}));
      }).catch(() => {});
    }
  });
}
