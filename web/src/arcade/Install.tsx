// Offers to put Geode on the home screen: a real Install button where the browser allows it (Chrome on Android),
// and the Share, Add to Home Screen steps on iPhone and iPad, where Safari only does it by hand.
import { signal } from "@preact/signals";

const KEY = "geode.installHint";
let prompt: any = null;
const can = signal(false);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); prompt = e; can.value = true; });
addEventListener("appinstalled", () => { can.value = false; prompt = null; });

const installed = () => matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
const inApp = () => !!(globalThis as any).GeodeApp;
const apple = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const hidden = signal((() => { try { return localStorage.getItem(KEY) === "no"; } catch { return false; } })());

export function Install() {
  if (installed() || inApp() || hidden.value) return null;
  const close = () => { hidden.value = true; try { localStorage.setItem(KEY, "no"); } catch { /* private mode */ } };
  if (can.value) return (
    <section class="panel install"><div class="row"><span class="grow"><b>Play offline from your home screen</b><br /><small>Install Geode: it opens like an app and works with no connection.</small></span>
      <button class="pill" onClick={async () => { prompt?.prompt(); const r = await prompt?.userChoice; if (r?.outcome === "accepted") close(); can.value = false; }}>Install</button>
      <button class="pill" aria-label="Not now" onClick={close}>✕</button></div></section>
  );
  if (apple()) return (
    <section class="panel install"><div class="row"><span class="grow"><b>Put Geode on your home screen</b><br /><small>In Safari, tap the Share button, then <b>Add to Home Screen</b>. It then opens like an app and works with no connection.</small></span>
      <button class="pill" aria-label="Not now" onClick={close}>✕</button></div></section>
  );
  return null;
}
