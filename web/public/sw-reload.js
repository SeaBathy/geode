// Added to the service worker. When a new version takes over, every open page is asked whether it will move to the
// new version itself (pages from 1.1.7 on answer). Pages too old to answer are reloaded, so nobody stays stuck on an
// old copy. The answering pages wait until no game is open.
// Only an update has old pages to move: on the very first install there is nothing to reload.
let updating = false;
self.addEventListener("install", () => { updating = !!self.registration.active; });
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    if (!updating) return;
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    await Promise.all(pages.map((page) => new Promise((done) => {
      const ch = new MessageChannel(), timer = setTimeout(() => { page.navigate(page.url).catch(() => {}); done(); }, 3000);
      ch.port1.onmessage = () => { clearTimeout(timer); done(); };
      try { page.postMessage({ type: "geode-new-version" }, [ch.port2]); } catch { clearTimeout(timer); page.navigate(page.url).catch(() => {}); done(); }
    })));
  })());
});
