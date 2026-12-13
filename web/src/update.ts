// Keeps the web app up to date by itself. It looks for a new version on start, whenever it comes back to the screen
// and every hour. A new version takes over as soon as it has downloaded; the page then reloads straight away unless a
// game is open, in which case it reloads the moment the player leaves the game. Nobody has to visit the link again.
import { effect } from "@preact/signals";
import * as m from "./model";

const HOUR = 60 * 60 * 1000;

export function keepFresh() {
  // A game whose files have been replaced can't load from the old page: reload into the new one.
  addEventListener("vite:preloadError", (e) => { e.preventDefault(); location.reload(); });
  if (import.meta.env.MODE === "android" || !import.meta.env.PROD || !("serviceWorker" in navigator) || (window as any).GeodeApp) return;
  const sw = navigator.serviceWorker, had = !!sw.controller;
  let reg: ServiceWorkerRegistration | null = null, ready = false, going = false;
  const playing = () => m.screen.value === "play" || m.screen.value === "game";
  const reload = () => { if (!going) { going = true; location.reload(); } };
  /** Reload now, or as soon as no game is open. */
  const apply = () => { ready = true; if (!playing()) reload(); };
  // A page that already had a worker moves to the new one when it takes over. The very first visit has nothing to swap.
  sw.addEventListener("controllerchange", () => { if (had) apply(); });
  // The new version asks open pages whether they will move by themselves; this one will, so it answers.
  sw.addEventListener("message", (e) => { if (e.data?.type === "geode-new-version") { e.ports[0]?.postMessage("ok"); if (had) apply(); } });
  sw.startMessages();
  // A version left waiting by an older worker is told to take over.
  const nudge = () => { const w = reg?.waiting; if (w) w.postMessage({ type: "SKIP_WAITING" }); };
  const check = () => { if (reg && navigator.onLine !== false) reg.update().then(nudge, () => {}); };

  sw.register("./sw.js", { scope: "./" }).then((r) => {
    reg = r; nudge();
    r.addEventListener("updatefound", () => { const w = r.installing; w?.addEventListener("statechange", () => { if (w.state === "installed") nudge(); }); });
    check(); setInterval(check, HOUR);
  }, () => {});
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
  addEventListener("online", check); addEventListener("focus", check); addEventListener("pageshow", check);
  // Leaving a game with a new version in place: now is the moment.
  effect(() => { m.screen.value; if (ready && !playing()) reload(); });
}
