/* ZIP-style browser deterrent, not authentication or wallet security.
 * Preview frames and local development remain usable. */
(function () {
  "use strict";
  try {
    if (window.self !== window.top) return;
  } catch {
    return;
  }
  const host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return;

  let gone = false;
  function unlocked() {
    return document.body?.getAttribute("data-unlocked") === "1";
  }
  function kill() {
    if (gone || unlocked()) return;
    gone = true;
    location.replace("about:blank");
  }

  document.addEventListener("keydown", function (event) {
    if (unlocked()) return;
    const key = (event.key || "").toLowerCase();
    const mod = event.ctrlKey || event.metaKey;
    if (
      key === "f12" || event.keyCode === 123 ||
      (mod && event.shiftKey && ["i", "j", "c", "k"].includes(key)) ||
      (mod && event.altKey && ["i", "j", "c"].includes(key)) ||
      (mod && ["u", "s"].includes(key))
    ) {
      event.preventDefault();
      event.stopPropagation();
      kill();
    }
  }, true);

  document.addEventListener("contextmenu", function (event) {
    if (!unlocked()) event.preventDefault();
  }, true);

  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  function sizeCheck() {
    if (isTouch || unlocked()) return;
    if (window.outerWidth - window.innerWidth > 200 ||
        window.outerHeight - window.innerHeight > 250) kill();
  }
  // Do not pause execution with debugger or treat a slow device as an open console.
  setInterval(sizeCheck, 1000);
  window.addEventListener("resize", sizeCheck);
})();