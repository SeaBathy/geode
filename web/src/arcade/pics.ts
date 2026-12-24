// Small rendered pictures (cars, rocks and the like), each shrunk once to the size it is drawn at and copied from then on.
// Handing the browser a full picture to shrink in every frame costs far more than a copy.
const raw = new Map<string, HTMLImageElement | null>(), sized = new Map<string, HTMLCanvasElement>();
/** Fetches pictures ahead of time; then() runs as each is ready to draw. */
export function fetchPics(urls: string[], then: () => void) {
  for (const u of urls) {
    if (raw.has(u)) continue; raw.set(u, null); const i = new Image(); i.src = u;
    i.decode().then(() => { raw.set(u, i); then(); }, () => { raw.delete(u); });
  }
}
/** The picture px pixels wide, or null while it is still on its way. */
export function pic(url: string, px: number): HTMLCanvasElement | null {
  const w = Math.max(4, Math.ceil(px / 6) * 6), key = `${url} ${w}`, have = sized.get(key); if (have) return have;
  const i = raw.get(url); if (!i) return null;
  if (sized.size > 60) sized.clear();
  const e = document.createElement("canvas"); e.width = w; e.height = Math.round((w * i.naturalHeight) / i.naturalWidth);
  const c = e.getContext("2d")!; c.imageSmoothingQuality = "high"; c.drawImage(i, 0, 0, e.width, e.height); sized.set(key, e); return e;
}
