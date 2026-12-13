// Keeps the web app up to date by itself. It looks for a new version on start, whenever it comes back to the screen
// and every hour. A new version downloads in the background and takes over only away from a game: on the home
// screen, or while the app is in the background, so nobody loses a move and nobody has to visit the link again.
import { effect } from "@preact/signals";
import * as m from "./model";

const HOUR = 60 * 60 * 1000, FRESH_MS = 20_000;

export function keepFresh() {
  if (import.meta.env.MODE === "android" || !import.meta.env.PROD || !("serviceWorker" in navigator) || (window as any).GeodeApp) return;
  const sw = navigator.serviceWorker;
  let reg: ServiceWorkerRegistration | null = null, shown = performance.now(), going = false;
  // A page that already had a worker reloads once the new one takes over. The very first visit has nothing to swap.
  const had = !!sw.controller;
  sw.addEventListener("controllerchange", () => { if (had && !going) { going = true; location.reload(); } });

  const away = () => m.screen.value !== "play" && m.screen.value !== "game";
  /** Swap now if a new version is waiting and no game would be cut short. */
  function maybe(now = false) {
    const w = reg?.waiting; if (!w || !sw.controller || !away()) return;
    // On the home screen only just after opening, so the page doesn't jump while someone is choosing a game.
    if (document.visibilityState === "hidden" || performance.now() - shown < FRESH_MS || now) w.postMessage({ type: "SKIP_WAITING" });
  }
  const check = () => { if (reg && navigator.onLine !== false) reg.update().then(() => maybe(), () => {}); };

  sw.register("./sw.js", { scope: "./" }).then((r) => {
    reg = r; maybe();
    r.addEventListener("updatefound", () => { const w = r.installing; w?.addEventListener("statechange", () => { if (w.state === "installed") maybe(); }); });
    setInterval(check, HOUR);
  }, () => {});
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { shown = performance.now(); check(); } else maybe(); });
  addEventListener("online", check);
  // Leaving a game for the home screen is a good moment.
  let was = m.screen.peek();
  effect(() => { const s = m.screen.value; if (s !== was) { const left = was === "play" || was === "game"; was = s; maybe(left && s === "home"); } });
}
