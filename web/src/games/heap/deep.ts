// Trinket Heap in 3D: a real heap of things on a wooden table, held up by physics, so taking one out lets the rest
// tumble. Drag to turn the table, tap to take. The tray, clock, town and sheets are drawn on a flat layer on top.
import { frameNow } from "../../arcade/clock";
import * as CANNON from "cannon-es";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Lives, pay, wait, wallet, week } from "../../arcade/lives";
import { sfx } from "../../arcade/sfx";
import { Sparks } from "../../arcade/sparks";
import type { Api, Gesture, Handle } from "../../arcade/types";
import { mix, ramps } from "../../art";
import { things } from "./art";
import { model } from "./models";
import * as r from "./rules";
import { BUILD, CHEST, HUNT, load, save, SHOP, TOP, UPGRADE } from "./store";
import { drawPlace, places, wide } from "./town";

interface Saved { v: 2; s: r.State; log: r.State[]; helped: boolean; saves: number }
interface Flight { i: number; x0: number; y0: number; s0: number; t: number; d: number }
interface Set3 { ids: number[]; t: number }
interface Box { x: number; y: number; w: number; h: number }

const { min, max, floor, sin, cos, PI, sqrt } = Math;
const JOIN = 0.16, RB = 6, FOV = 34;
const glide = (t: number) => 1 - (1 - t) ** 3;
const clock = (sec: number) => { const t = max(0, Math.ceil(sec)); return `${floor(t / 60)}:${`${t % 60}`.padStart(2, "0")}`; };
const inBox = (b: Box, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function usable(v: any, L: r.Level): v is Saved {
  const n = L.items.length, ids = (a: any) => Array.isArray(a) && a.every((i: any) => Number.isInteger(i) && i >= 0 && i < n);
  const ok = (s: any) => s && ids(s.tray) && ids(s.gone) && s.tray.length <= r.TRAY && Number.isFinite(s.used) && Number.isFinite(s.extra) && Array.isArray(s.at) && new Set([...s.tray, ...s.gone]).size === s.tray.length + s.gone.length;
  return v && v.v === 2 && ok(v.s) && Array.isArray(v.log) && v.log.every(ok) && Number.isInteger(v.saves);
}
/** A wood grain picture for the table top. */
function woodTexture() {
  const e = document.createElement("canvas"); e.width = e.height = 512; const g = e.getContext("2d")!;
  g.fillStyle = "#A9693A"; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.04)"; g.fillRect(k * 64, 0, 64, 512); g.fillStyle = "rgba(40,18,6,.5)"; g.fillRect(k * 64, 0, 2, 512); }
  for (let k = 0; k < 90; k++) { const x = (k * 53) % 512; g.strokeStyle = `rgba(60,28,8,${0.08 + (k % 5) * 0.03})`; g.lineWidth = 1 + (k % 3); g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 512; y += 16) g.lineTo(x + sin(y * 0.02 + k) * 5, y); g.stroke(); }
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export function start(api: Api): Handle {
  const L = r.make(api.level, things.length, api.random), n = L.items.length, isNew = !usable(api.saved, L), gem = (i: number) => things[L.items[i].k][1];
  let { s, log, helped, saves }: Saved = isNew ? { v: 2, s: r.fresh(L), log: [], helped: false, saves: 0 } : structuredClone(api.saved);
  const my = load(places.length), daily = api.daily, lives = new Lives("geode.heap.lives"), wk = week(), featured = wk.n % things.length, REFILL = 60;
  if (my.hunt.week !== wk.n) my.hunt = { week: wk.n, n: 0, got: 0 };
  if (!daily && api.level - 1 > my.best) { const gain = (api.level - 1 - my.best) * 2; my.stars += gain; my.earned += gain; my.chests = floor(my.earned / CHEST); my.best = api.level - 1; save(my); }

  // ---- the two layers -------------------------------------------------------------------------

  const c3 = document.createElement("canvas"), top = document.createElement("canvas"), c = top.getContext("2d")!;
  c3.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; top.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none";
  const renderer = new THREE.WebGLRenderer({ canvas: c3, antialias: true, alpha: true, powerPreference: "high-performance" });
  api.host.append(c3, top);
  // A warm room behind the table.
  const room = () => { const L2 = !!api.look.scheme.light; c3.style.background = L2 ? "radial-gradient(ellipse at 50% 45%, #FFF3E0 0%, #F0D9B5 55%, #D9B88A 100%)" : "radial-gradient(ellipse at 50% 45%, #5A4030 0%, #2E2018 60%, #17100B 100%)"; }; room();
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  // A phone (or browser) that draws without a graphics chip gets a lighter picture: no shadows, a plainer finish.
  let low = false;
  try { const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info"), name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ""; low = /swiftshader|llvmpipe|software|basic render/i.test(name); } catch { /* keep full */ }
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = envTex;
  const sun = new THREE.DirectionalLight("#fff1dc", 2.3); sun.position.set(6, 16, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -RB * 1.4, right: RB * 1.4, top: RB * 1.4, bottom: -RB * 1.4, near: 1, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target, new THREE.HemisphereLight("#fff8ee", "#6b4a2e", 0.55));
  const wood = woodTexture(), woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5, metalness: 0.02 }), rimMat = new THREE.MeshStandardMaterial({ color: "#7A4522", roughness: 0.4 });
  const table = new THREE.Mesh(new THREE.CylinderGeometry(RB + 0.7, RB + 0.9, 0.6, 72), woodMat); table.position.y = -0.3; table.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RB + 0.55, 0.32, 16, 96), rimMat); rim.rotation.x = PI / 2; rim.position.y = 0.12; rim.castShadow = rim.receiveShadow = true;
  scene.add(table, rim);
  const itemMat: THREE.MeshStandardMaterial = low ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.03 }) : new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.03, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  function lighter() { if (low) return; low = true; renderer.shadowMap.enabled = false; sun.castShadow = false; renderer.setPixelRatio(0.75); renderer.setSize(W, H, false); itemMat.needsUpdate = true; dirty = true; }
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
  if (low) { renderer.shadowMap.enabled = false; sun.castShadow = false; }

  // ---- physics --------------------------------------------------------------------------------

  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -26, 0), allowSleep: true });
  world.broadphase = new CANNON.SAPBroadphase(world); (world.solver as CANNON.GSSolver).iterations = 8;
  world.defaultContactMaterial.friction = 0.42; world.defaultContactMaterial.restitution = 0.05;
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); ground.quaternion.setFromEuler(-PI / 2, 0, 0); world.addBody(ground);
  for (let k = 0; k < 28; k++) { const a = (k / 28) * PI * 2, wall = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3((PI * (RB + 1.4)) / 28 + 0.2, 30, 1)) }); wall.position.set(sin(a) * (RB + 1.4), 29.5, cos(a) * (RB + 1.4)); wall.quaternion.setFromEuler(0, a, 0); world.addBody(wall); }
  const meanR = L.items.reduce((a, t) => a + t.r, 0) / n, layers = 1.3 + n / 60, base = Math.max(0.55, min(1.5, sqrt((RB * RB * layers) / n)));
  const sizeOf = (i: number) => base * (L.items[i].r / meanR);
  const meshes = L.items.map((t, i) => { const m = new THREE.Mesh(model(t.k).geo, itemMat); m.scale.setScalar(sizeOf(i)); m.castShadow = m.receiveShadow = true; m.visible = false; m.userData.i = i; scene.add(m); return m; });
  const bodies: (CANNON.Body | null)[] = L.items.map(() => null);
  let rnd = (api.random() * 2 ** 31) | 0; const rand = () => { rnd = (rnd + 0x6d2b79f5) | 0; let t = Math.imul(rnd ^ (rnd >>> 15), 1 | rnd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function addBody(i: number, x: number, y: number, z: number) {
    const m = model(L.items[i].k), sz = sizeOf(i), shape = "ball" in m.shape ? new CANNON.Sphere(m.shape.ball * sz) : new CANNON.Box(new CANNON.Vec3(...(m.shape.box.map((v) => v * sz) as [number, number, number])));
    const b = new CANNON.Body({ mass: 1, shape, linearDamping: 0.22, angularDamping: "ball" in m.shape ? 0.55 : 0.35, allowSleep: true, sleepSpeedLimit: 0.7, sleepTimeLimit: 0.3 });
    b.position.set(x, y, z); b.quaternion.setFromEuler(rand() * 6.3, rand() * 6.3, rand() * 6.3); world.addBody(b); bodies[i] = b; meshes[i].visible = true; kicked = performance.now();
  }
  function dropBody(i: number) { const b = bodies[i]; if (b) { world.removeBody(b); bodies[i] = null; } meshes[i].visible = false; }
  /** When the heap was last disturbed. A heap left alone is put to rest soon after, so it can't jiggle forever. */
  let kicked = 0, slow = 0, slowFrames = 0; const born = performance.now();
  const wakeAll = () => { kicked = performance.now(); for (const b of bodies) b?.wakeUp(); };
  /** Drops what is on the heap into the bowl, deepest first, from a seeded spot each. */
  function fill(list: number[], from = 0.8) { list.forEach((i, j) => { const a = rand() * PI * 2, d = sqrt(rand()) * RB * 0.72; addBody(i, cos(a) * d, from + j * base * 0.32 + rand() * 0.3, sin(a) * d); }); }
  fill(r.heap(L, s).sort((a, b) => L.start[a * 3 + 2] - L.start[b * 3 + 2]));

  // ---- layout and camera ----------------------------------------------------------------------

  let d = 1, W = 360, H = 640, band = 60, slot = 50, tray: Box = { x: 0, y: 0, w: 0, h: 0 }, az = 0.5, el = 0.98, dist = 20, view = { top: 0, bottom: 0 };
  function layout() {
    W = api.width; H = api.height; d = min(devicePixelRatio || 1, 2); top.width = W * d; top.height = H * d;
    renderer.setPixelRatio(low ? 0.75 : min(devicePixelRatio || 1, 1.75)); renderer.setSize(W, H, false);
    band = Math.round(max(44, min(96, H * 0.11))); slot = min((min(W, 560) - 22) / 7, 62); tray = { w: slot * 7 + 10, h: slot + 10, x: 0, y: 0 }; tray.x = (W - tray.w) / 2; tray.y = H - tray.h - 8;
    view = { top: band + 4, bottom: tray.y - 6 }; aim(); icons.clear(); trayArt = null; bandArt = null; dirty = true; wake();
  }
  function aim() {
    const t = Math.tan((FOV * PI) / 360), vh = max(80, view.bottom - view.top), extent = (RB + 1.2) * 1.18;
    dist = max((extent * H) / (W * t), (extent * (sin(el) + 0.35) * H) / (vh * t)) * 1.02;
    cam.aspect = W / H; cam.setViewOffset(W, H, 0, H / 2 - (view.top + view.bottom) / 2, W, H);
    const tgt = new THREE.Vector3(0, 0.4, 0); cam.position.set(tgt.x + dist * cos(el) * sin(az), tgt.y + dist * sin(el), tgt.z + dist * cos(el) * cos(az)); cam.lookAt(tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); dirty = true; seen = null;
  }
  /** Where a point of the world shows on screen, in host pixels. */
  function screenOf(p: THREE.Vector3): [number, number] { const v = p.clone().project(cam); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; }
  const pixelsAt = (p: THREE.Vector3) => (H / 2) / (p.distanceTo(cam.position) * Math.tan((FOV * PI) / 360));

  // ---- pictures of things for the tray, made once by a small second renderer ------------------

  const icons = new Map<number, HTMLCanvasElement>();
  let iconMaker: THREE.WebGLRenderer | null = null, iconScene: THREE.Scene | null = null;
  function icon(k: number) {
    let e = icons.get(k); if (e) return e;
    const px = Math.ceil(slot * d); e = document.createElement("canvas"); e.width = e.height = px;
    try {
      if (!iconMaker) { iconMaker = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); iconMaker.outputColorSpace = THREE.SRGBColorSpace; iconMaker.toneMapping = THREE.ACESFilmicToneMapping; iconScene = new THREE.Scene(); iconScene.environment = envTex; const l = new THREE.DirectionalLight("#fff1dc", 2.2); l.position.set(2, 4, 5); iconScene.add(l, new THREE.HemisphereLight("#ffffff", "#6b4a2e", 0.6)); }
      iconMaker.setSize(px, px, false); iconMaker.setClearColor(0x000000, 0);
      const m = new THREE.Mesh(model(k).geo, itemMat); m.rotation.set(0.55, 0.5, 0); iconScene!.add(m);
      const ic = new THREE.PerspectiveCamera(30, 1, 0.1, 20); ic.position.set(0, 0, 4.2); iconMaker.render(iconScene!, ic); iconScene!.remove(m);
      e.getContext("2d")!.drawImage(iconMaker.domElement, 0, 0);
    } catch { const g = e.getContext("2d")!; g.fillStyle = ramps[things[k][1]][1]; g.beginPath(); g.arc(px / 2, px / 2, px * 0.4, 0, 7); g.fill(); }
    icons.set(k, e); return e;
  }

  // ---- the tray, the town band, sheets --------------------------------------------------------

  let trayArt: HTMLCanvasElement | null = null, bandArt: HTMLCanvasElement | null = null;
  function paintTray() {
    const e = document.createElement("canvas"); e.width = W * d; e.height = H * d; const b = e.getContext("2d")!; b.setTransform(d, 0, 0, d, 0, 0);
    b.fillStyle = "rgba(0,0,0,.35)"; b.beginPath(); b.roundRect(tray.x + 2, tray.y + 5, tray.w, tray.h, 16); b.fill();
    const sh = b.createLinearGradient(0, tray.y, 0, tray.y + tray.h); sh.addColorStop(0, "#E3B27A"); sh.addColorStop(1, "#8A5428"); b.fillStyle = sh; b.beginPath(); b.roundRect(tray.x, tray.y, tray.w, tray.h, 16); b.fill(); b.strokeStyle = "rgba(255,240,210,.6)"; b.lineWidth = 1.5; b.stroke();
    for (let j = 0; j < 7; j++) { const sx = tray.x + 6 + j * slot, sy = tray.y + 6, hol = b.createLinearGradient(0, sy, 0, sy + slot); hol.addColorStop(0, "rgba(40,20,6,.55)"); hol.addColorStop(1, "rgba(90,50,20,.25)"); b.fillStyle = hol; b.beginPath(); b.roundRect(sx, sy, slot - 2, slot - 2, 12); b.fill(); }
    return e;
  }
  function paintBand() {
    const e = document.createElement("canvas"); e.width = W * d; e.height = band * d; const b = e.getContext("2d")!, S = api.look.scheme; b.setTransform(d, 0, 0, d, 0, 0);
    const sky = b.createLinearGradient(0, 0, 0, band); sky.addColorStop(0, S.light ? "#BFE3F2" : "#2B4A66"); sky.addColorStop(1, S.light ? "#EAF6F2" : "#41677A"); b.fillStyle = sky; b.fillRect(0, 0, W, band);
    if (!S.light) { b.fillStyle = "rgba(255,255,255,.75)"; for (let k = 0; k < 16; k++) { b.beginPath(); b.arc((k * 89 + 17) % W, (k * 37) % (band * 0.55) + 3, (k % 3) * 0.4 + 0.5, 0, 7); b.fill(); } }
    b.fillStyle = S.light ? "rgba(255,255,255,.85)" : "rgba(170,190,220,.16)";
    for (const [cx0, cy0, k] of [[0.3, 0.28, 1], [0.62, 0.16, 0.7], [0.86, 0.4, 0.55]] as [number, number, number][]) { const x = W * cx0, y = band * cy0, rr = band * 0.11 * k; b.beginPath(); b.arc(x, y, rr, 0, 7); b.arc(x + rr * 1.1, y - rr * 0.4, rr * 1.2, 0, 7); b.arc(x + rr * 2.3, y, rr * 0.95, 0, 7); b.rect(x, y - rr * 0.2, rr * 2.3, rr * 1.1); b.fill(); }
    b.fillStyle = S.light ? "rgba(120,170,130,.6)" : "rgba(40,70,60,.7)"; b.beginPath(); b.moveTo(0, band); b.quadraticCurveTo(W * 0.25, band * 0.6, W * 0.5, band * 0.85); b.quadraticCurveTo(W * 0.75, band * 0.55, W, band * 0.8); b.lineTo(W, band); b.fill();
    b.fillStyle = S.light ? "#8CC084" : "#3E6B4A"; b.fillRect(0, band - 6, W, 6);
    town(b, 1);
    return e;
  }
  let newest = -1, rise = -1;
  function town(g: CanvasRenderingContext2D, up: number) {
    const h0 = band * 0.72, gap = h0 * 0.1, ground = band - 6, list: [number, number, number][] = [], built = my.town; let x = W - 104;
    for (let j = built.length - 1; j >= 0; j--) { const [p, lvl] = built[j], h = h0 * (0.62 + lvl * 0.14), w = wide(p) * h; if (x - w < 150 && list.length) break; list.push([j, x - w / 2, h]); x -= w + gap; }
    g.save(); g.beginPath(); g.rect(0, 0, W, ground); g.clip();
    for (const [j, at, h] of list) { const k = j === newest ? up : 1; drawPlace(g, built[j][0], at, ground + (1 - glide(k)) * h, h); }
    g.restore();
  }
  const levelOf = (k: number) => my.town.find((t) => t[0] === k)?.[1] ?? 0;
  const costOf = (k: number) => (levelOf(k) ? UPGRADE : BUILD);
  function buildPlace(k: number) {
    const lvl = levelOf(k), cost = costOf(k); if (lvl >= TOP || my.stars < cost) { sfx.nope(); return; }
    my.stars -= cost; if (lvl) my.town = my.town.map((t) => (t[0] === k ? [k, lvl + 1] : t)); else my.town.push([k, 1]);
    const at = my.town.findIndex((t) => t[0] === k), [t] = my.town.splice(at, 1); my.town.push(t); newest = my.town.length - 1; rise = 0; sheet = null;
    save(my); bandArt = null; sfx.build(); sp.smoke(W - 150, band - 10, 30, 8); sp.stars(W - 150, band - 20, 30, 8); api.buzz(20); api.say(lvl ? `${places[k][0]}: level ${lvl + 1}` : `Built: ${places[k][0]}`, W / 2, band + 26, 4); wake();
  }

  // ---- state of play --------------------------------------------------------------------------

  const sp = new Sparks(() => api.look.calm);
  let frame = 0, last = 0, time = 0, dead = false, over = false, hint = -1, chain = 0, merged = -9, flash = 0, banner = -1, frozen = 0, warned = 0, lastWarn = 0, settleT = 0, dirty = true;
  let dealt = !isNew || api.look.calm, line = [...s.tray], sets: Set3[] = [], flights: Flight[] = [], hops = new Map<number, number>(), seen: number[] | null = null;
  let intro = isNew && !daily, sheet: "town" | "shop" | "events" | null = null, boostTime = false, boostMagnet = false, drag: { x: number; y: number; az: number; el: number; moved: boolean } | null = null;

  const slotAt = (j: number): [number, number, number] => { const gap = line.length > 7 ? (slot * 6) / (line.length - 1) : slot; return [tray.x + 5 + slot / 2 + j * gap, tray.y + 5 + slot / 2, slot - 4]; };
  const awake = () => bodies.some((b) => b && b.sleepState !== CANNON.Body.SLEEPING);
  const busy = () => sets.length > 0 || flights.length > 0;

  // ---- drawing --------------------------------------------------------------------------------

  function drawIcon(i: number, x: number, y: number, size: number, hop = 0) { const k = hop > 0 ? sin(hop * PI) : 0, z = size * (1 + k * 0.12); c.drawImage(icon(L.items[i].k), x - z / 2, y - z / 2 - k * size * 0.12, z, z); }
  function drawTop() {
    const S = api.look.scheme; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, top.width, top.height); c.setTransform(d, 0, 0, d, 0, 0);
    bandArt ??= paintBand(); c.drawImage(bandArt, 0, 0, W, band);
    if (rise >= 0) { const sky = c.createLinearGradient(0, 0, 0, band); sky.addColorStop(0, S.light ? "#BFE3F2" : "#2B4A66"); sky.addColorStop(1, S.light ? "#EAF6F2" : "#41677A"); c.fillStyle = sky; c.fillRect(W - 150, 0, 150, band - 6); town(c, min(1, rise)); }
    // Lives, clock and stars on the sky.
    const left = L.time + s.extra - s.used, hurry = !over && dealt && !intro && left < 15 ? 0.5 + 0.5 * sin(time * 8) : 0, frac = max(0, min(1, left / max(1, L.time + s.extra)));
    c.fillStyle = "rgba(20,24,40,.65)"; c.beginPath(); c.roundRect(8, 6, lives.count || daily ? 54 : 92, 26, 13); c.fill(); heart(24, 19, 8); c.fillStyle = "#fff"; c.font = "800 13px Figtree"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(daily ? "∞" : lives.count ? `${lives.count}` : `0 ${wait(lives.next)}`, 36, 20);
    const cw = 80, cx = 8, cy = band - 6 - 32; c.fillStyle = frozen > 0 ? "#3E8FD8" : hurry ? mix("#1E2430", "#E0384E", hurry) : "rgba(20,30,40,.72)"; c.beginPath(); c.roundRect(cx, cy, cw, 26, 13); c.fill();
    c.fillStyle = "#fff"; c.font = "700 15px Figtree"; c.textAlign = "center"; c.fillText(`${frozen > 0 ? "❄" : "⏱"} ${clock(left)}`, cx + cw / 2, cy + 13); c.strokeStyle = frozen > 0 ? "#DFF3FF" : frac < 0.2 ? "#FF6A7A" : "#7FE08A"; c.lineWidth = 2.5; c.lineCap = "round"; c.beginPath(); c.moveTo(cx + 12, cy + 24); c.lineTo(cx + 12 + (cw - 24) * frac, cy + 24); c.stroke();
    if (!daily) { const bw = 92, bx = W - bw - 8, pulse = my.stars && !api.look.calm ? sin(time * 4) * 0.06 : 0; c.save(); c.translate(bx + bw / 2, 20); c.scale(1 + pulse, 1 + pulse); c.fillStyle = my.stars ? "#F2B33A" : "rgba(20,30,40,.6)"; c.beginPath(); c.roundRect(-bw / 2, -13, bw, 26, 13); c.fill(); c.fillStyle = my.stars ? "#3A2A08" : "#fff"; c.font = "800 12px Figtree"; c.fillText(`★ ${my.stars}  Build`, 0, 1); c.restore(); }
    // Shop and events, as small buttons under the stars.
    for (const q of sideBoxes()) { const g2 = c.createLinearGradient(0, q.y, 0, q.y + q.h); g2.addColorStop(0, q.k === "shop" ? "#8EE07A" : "#FFB86B"); g2.addColorStop(1, q.k === "shop" ? "#2E9E4A" : "#D9682A"); c.fillStyle = g2; c.beginPath(); c.roundRect(q.x, q.y, q.w, q.h, 10); c.fill(); c.fillStyle = "#fff"; c.font = "800 11px Figtree"; c.fillText(q.k === "shop" ? "Shop" : "Events", q.x + q.w / 2, q.y + q.h / 2 + 1); }
    // Frost over the table while frozen.
    if (frozen > 0) { const ice = c.createRadialGradient(W / 2, (view.top + view.bottom) / 2, min(W, view.bottom - view.top) * 0.3, W / 2, (view.top + view.bottom) / 2, max(W, view.bottom - view.top) * 0.7); ice.addColorStop(0, "rgba(180,225,255,0)"); ice.addColorStop(1, `rgba(200,235,255,${0.45 + 0.1 * sin(time * 3)})`); c.fillStyle = ice; c.fillRect(0, view.top, W, view.bottom - view.top); }
    // Hint: a ring round the thing to take.
    if (hint >= 0 && bodies[hint]) { const p = meshes[hint].position, [x, y] = screenOf(p), rr = sizeOf(hint) * pixelsAt(p) * 1.05; c.strokeStyle = "#FFB43A"; c.lineWidth = 4 + (api.look.calm ? 0 : sin(time * 7) * 1.5); c.beginPath(); c.arc(x, y, rr, 0, 7); c.stroke(); }
    // The tray and what is in it.
    trayArt ??= paintTray(); c.drawImage(trayArt, 0, 0, W, H);
    const heat = s.tray.length >= 6 ? 1 : s.tray.length === 5 ? 0.5 : 0; if (heat || flash > 0) { c.strokeStyle = flash > 0 ? "#FFE08A" : "#F0705A"; c.globalAlpha = flash > 0 ? flash : heat; c.lineWidth = 4; c.beginPath(); c.roundRect(tray.x, tray.y, tray.w, tray.h, 16); c.stroke(); c.globalAlpha = 1; }
    const flying = new Set(flights.map((f) => f.i));
    line.forEach((i, j) => { if (flying.has(i)) return; const q = sets.find((x) => x.ids.includes(i)); if (q && q.t > 0) return; const [x, y, z] = slotAt(j); drawIcon(i, x, y, z, hops.get(i) ?? 0); });
    for (const q of sets) { if (q.t <= 0) continue; const e = min(1, q.t / JOIN), mid = slotAt(line.indexOf(q.ids[1])); for (const i of q.ids) { const j = line.indexOf(i); if (j < 0) continue; const [x, y, z] = slotAt(j); drawIcon(i, x + (mid[0] - x) * e * e, y - sin(e * PI * 0.5) * z * 0.25, z * (1 + e * 0.2)); } }
    for (const f of flights) { const j = line.indexOf(f.i), [tx, ty, tz] = slotAt(max(0, j)), q = glide(min(1, max(0, f.t) / f.d)), up = sin(q * PI) * slot * 1.2; drawIcon(f.i, f.x0 + (tx - f.x0) * q, f.y0 + (ty - f.y0) * q - up, f.s0 + (tz - f.s0) * q); }
    sp.draw(c);
    if (banner >= 0) drawBanner();
    if (intro) drawIntro(); else if (sheet) drawSheet();
  }
  function heart(x: number, y: number, r0: number) { const hg = c.createLinearGradient(0, y - r0, 0, y + r0); hg.addColorStop(0, "#FF7A8A"); hg.addColorStop(1, "#C8203A"); c.fillStyle = hg; c.beginPath(); c.moveTo(x, y + r0 * 0.9); c.bezierCurveTo(x - r0 * 1.5, y - r0 * 0.1, x - r0 * 0.8, y - r0 * 1.2, x, y - r0 * 0.4); c.bezierCurveTo(x + r0 * 0.8, y - r0 * 1.2, x + r0 * 1.5, y - r0 * 0.1, x, y + r0 * 0.9); c.fill(); }
  function drawBanner() {
    const cy = (view.top + view.bottom) / 2, q = min(1, banner / 0.35), w = min(W - 30, 330) * (api.look.calm ? 1 : 0.6 + 0.4 * glide(q)), h = 64;
    c.save(); c.globalAlpha = min(1, banner * 4);
    const rib = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); rib.addColorStop(0, "#7FD7FF"); rib.addColorStop(0.5, "#2F8FD8"); rib.addColorStop(1, "#155A9A");
    c.fillStyle = "#0E3E70"; for (const s2 of [-1, 1]) { c.beginPath(); c.moveTo(W / 2 + s2 * (w / 2 - 10), cy - h / 2 + 12); c.lineTo(W / 2 + s2 * (w / 2 + 28), cy - h / 2 + 12); c.lineTo(W / 2 + s2 * (w / 2 + 14), cy + 6); c.lineTo(W / 2 + s2 * (w / 2 + 28), cy + h / 2 + 12); c.lineTo(W / 2 + s2 * (w / 2 - 10), cy + h / 2 + 12); c.fill(); }
    c.fillStyle = rib; c.beginPath(); c.roundRect(W / 2 - w / 2, cy - h / 2, w, h, 10); c.fill(); c.strokeStyle = "#FFE7A0"; c.lineWidth = 3; c.stroke();
    c.font = "900 28px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 6; c.strokeStyle = "#0A2E55"; c.strokeText("Heap cleared!", W / 2, cy + 1); c.fillStyle = "#FFFFFF"; c.fillText("Heap cleared!", W / 2, cy + 1); c.restore();
  }
  function sideBoxes(): (Box & { k: "shop" | "events" })[] { if (daily) return []; return [{ k: "shop", x: W - 100, y: band + 8, w: 44, h: 24 }, { k: "events", x: W - 52, y: band + 8, w: 46, h: 24 }]; }
  function card(x: number, y: number, w: number, h: number) { const S = api.look.scheme, cg = c.createLinearGradient(0, y, 0, y + h); cg.addColorStop(0, S.light ? "#FFF8EE" : "#4A3424"); cg.addColorStop(1, S.light ? "#F0DFC6" : "#2A1C12"); c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(0, 0, W, H); c.fillStyle = cg; c.strokeStyle = "#E3B27A"; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill(); c.stroke(); }
  function introBoxes() { const w = min(W - 24, 360), h = 330, x = (W - w) / 2, y = max(6, (H - h) / 2); return { card: { x, y, w, h }, time: { x: x + w / 2 - 128, y: y + 150, w: 120, h: 56 }, magnet: { x: x + w / 2 + 8, y: y + 150, w: 120, h: 56 }, play: { x: x + 24, y: y + h - 62, w: w - 48, h: 48 }, refill: { x: x + 24, y: y + h - 114, w: w - 48, h: 42 } }; }
  function drawIntro() {
    const S = api.look.scheme, q = introBoxes(), cx = W / 2; card(q.card.x, q.card.y, q.card.w, q.card.h);
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = S.text; c.font = "800 24px Figtree"; c.fillText(`Level ${api.level}`, cx, q.card.y + 30);
    c.fillStyle = S.soft; c.font = "600 13px Figtree"; c.fillText(`${n} things · ${clock(L.time)} on the clock`, cx, q.card.y + 56);
    heart(q.card.x + q.card.w - 44, q.card.y + 30, 10); c.fillStyle = S.text; c.font = "800 15px Figtree"; c.fillText(`${lives.count}`, q.card.x + q.card.w - 24, q.card.y + 31);
    const bonus = min(3, my.streak) * 10; c.fillStyle = S.soft; c.font = "600 12px Figtree"; c.fillText(bonus ? `Quick-win streak ×${my.streak}: +${bonus} s free` : "Take in with you", cx, q.card.y + 132);
    for (const [b, on, have, label] of [[q.time, boostTime, my.time, "+30 seconds"], [q.magnet, boostMagnet, my.magnet, "Magnet"]] as [Box, boolean, number, string][]) {
      c.fillStyle = on ? "#F2B33A" : S.light ? "rgba(0,0,0,.06)" : "rgba(255,255,255,.08)"; c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 12); c.fill();
      c.fillStyle = on ? "#3A2A08" : have ? S.text : S.soft; c.font = "800 14px Figtree"; c.fillText(label, b.x + b.w / 2, b.y + 22); c.font = "600 11px Figtree"; c.fillText(on ? "✓ chosen" : `you have ${have}`, b.x + b.w / 2, b.y + 40);
    }
    const none = !daily && lives.count === 0;
    if (none) { c.fillStyle = "#E0384E"; c.font = "700 13px Figtree"; c.fillText(`No lives left. Next life in ${wait(lives.next)}`, cx, q.refill.y - 12); const rg = c.createLinearGradient(0, q.refill.y, 0, q.refill.y + q.refill.h); rg.addColorStop(0, "#FF9AA8"); rg.addColorStop(1, "#C8203A"); c.fillStyle = rg; c.beginPath(); c.roundRect(q.refill.x, q.refill.y, q.refill.w, q.refill.h, 12); c.fill(); c.fillStyle = "#fff"; c.font = "800 14px Figtree"; c.fillText(`Refill lives: ${REFILL} gems (you have ${wallet()})`, cx, q.refill.y + q.refill.h / 2 + 1); }
    const pg = c.createLinearGradient(0, q.play.y, 0, q.play.y + q.play.h); pg.addColorStop(0, none ? "#9AA3B2" : "#8EE07A"); pg.addColorStop(1, none ? "#5B6474" : "#2E9E4A"); c.fillStyle = pg; c.beginPath(); c.roundRect(q.play.x, q.play.y, q.play.w, q.play.h, 14); c.fill(); c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#fff"; c.font = "800 20px Figtree"; c.fillText(none ? "Play (needs a life)" : "Play", cx, q.play.y + q.play.h / 2 + 1);
  }
  function sheetBoxes() {
    const w = min(W - 20, 420), rows = sheet === "town" ? 10 : sheet === "shop" ? SHOP.length : 4, rowH = sheet === "town" ? 36 : 50, h = 84 + rows * rowH, x = (W - w) / 2, y = max(8, (H - h) / 2), colW = (w - 24) / 3;
    return { card: { x, y, w, h }, close: { x: x + w - 44, y: y + 8, w: 36, h: 36 }, rows: Array.from({ length: rows }, (_, k) => ({ k, x: x + 12, y: y + 70 + k * rowH, w: w - 24, h: rowH - 6 })), places: places.map(([name], k) => ({ k, name, x: x + 12 + (k % 3) * colW, y: y + 66 + floor(k / 3) * 36, w: colW - 6, h: 30 })) };
  }
  function drawSheet() {
    const S = api.look.scheme, q = sheetBoxes(); card(q.card.x, q.card.y, q.card.w, q.card.h);
    c.fillStyle = S.soft; c.font = "800 22px Figtree"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("×", q.close.x + 18, q.close.y + 18);
    c.textAlign = "left"; c.fillStyle = S.text; c.font = "800 20px Figtree";
    if (sheet === "town") {
      c.fillText("Your town", q.card.x + 16, q.card.y + 24); c.fillStyle = "#C98A2A"; c.font = "800 13px Figtree"; c.fillText(`★ ${my.stars} to spend · build ★${BUILD}, upgrade ★${UPGRADE}`, q.card.x + 16, q.card.y + 46);
      for (const it of q.places) { const lvl = levelOf(it.k), done = lvl >= TOP, can = !done && my.stars >= costOf(it.k); c.fillStyle = done ? "rgba(79,195,106,.2)" : can ? "rgba(242,179,58,.25)" : "rgba(0,0,0,.06)"; c.beginPath(); c.roundRect(it.x, it.y, it.w, it.h, 8); c.fill(); c.fillStyle = done ? "#2F9E5B" : can ? S.text : S.soft; c.font = "700 11px Figtree"; c.textAlign = "left"; c.fillText(it.name, it.x + 6, it.y + it.h / 2 - 5); c.font = "600 10px Figtree"; c.fillStyle = done ? "#2F9E5B" : "#C98A2A"; c.fillText(done ? "Finished ✓" : lvl ? `Level ${lvl} · up ★${UPGRADE}` : `Build ★${BUILD}`, it.x + 6, it.y + it.h / 2 + 8); }
    } else if (sheet === "shop") {
      c.fillText("Shop", q.card.x + 16, q.card.y + 24); c.fillStyle = "#2E8FC8"; c.font = "700 13px Figtree"; c.fillText(`You have ${wallet()} gems, earned by playing. No money.`, q.card.x + 16, q.card.y + 46);
      q.rows.forEach((row) => { const [what, price, name, about] = SHOP[row.k], have = what === "lives" ? lives.count : my[what], can = wallet() >= price && !(what === "lives" && lives.count >= 5);
        c.fillStyle = "rgba(0,0,0,.06)"; c.beginPath(); c.roundRect(row.x, row.y, row.w, row.h, 10); c.fill(); c.fillStyle = S.text; c.font = "700 14px Figtree"; c.textAlign = "left"; c.fillText(`${name} (${have})`, row.x + 10, row.y + row.h / 2 - 7); c.fillStyle = S.soft; c.font = "600 11px Figtree"; c.fillText(about, row.x + 10, row.y + row.h / 2 + 9);
        const bx = row.x + row.w - 92; c.fillStyle = can ? "#2F9E5B" : "#7A8594"; c.beginPath(); c.roundRect(bx, row.y + 6, 84, row.h - 12, 10); c.fill(); c.fillStyle = "#fff"; c.font = "800 13px Figtree"; c.textAlign = "center"; c.fillText(`${price} gems`, bx + 42, row.y + row.h / 2 + 1); });
    } else {
      c.fillText("Events", q.card.x + 16, q.card.y + 24); c.fillStyle = S.soft; c.font = "600 12px Figtree"; c.fillText(`This week ends in ${Math.ceil((wk.ends - Date.now()) / 3600000)} hours`, q.card.x + 16, q.card.y + 46);
      const [r0, r1, r2, r3] = q.rows;
      c.fillStyle = S.text; c.font = "800 15px Figtree"; c.fillText(`Quick-win streak: ${my.streak}`, r0.x, r0.y + 10); c.fillStyle = S.soft; c.font = "600 12px Figtree"; c.fillText("Two stars or more in a row: +10 s a win, up to +30 s.", r0.x, r0.y + 30);
      c.fillStyle = S.text; c.font = "800 15px Figtree"; c.fillText(`Collect: ${things[featured][0]}`, r1.x, r1.y + 10); c.drawImage(icon(featured), r1.x + r1.w - 40, r1.y - 6, 38, 38); c.fillStyle = S.soft; c.font = "600 12px Figtree"; c.fillText(`${my.hunt.n} cleared this week`, r1.x, r1.y + 30);
      const topN = HUNT[HUNT.length - 1][0], f = min(1, my.hunt.n / topN); c.fillStyle = "rgba(0,0,0,.1)"; c.beginPath(); c.roundRect(r2.x, r2.y + 12, r2.w, 14, 7); c.fill(); c.fillStyle = "#F2B33A"; c.beginPath(); c.roundRect(r2.x, r2.y + 12, max(14, r2.w * f), 14, 7); c.fill();
      HUNT.forEach(([need, gifts, gems], k) => { const x = min(r2.x + (r2.w * need) / topN, r2.x + r2.w - 9), got = my.hunt.got > k; c.fillStyle = got ? "#4FC36A" : "#D9682A"; c.beginPath(); c.arc(x, r2.y + 19, 9, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = "800 10px Figtree"; c.textAlign = "center"; c.fillText(got ? "✓" : `${need}`, x, r2.y + 20); c.fillStyle = S.soft; c.font = "600 10px Figtree"; c.fillText(`${gifts.length} boost${gifts.length > 1 ? "s" : ""} + ${gems} gems`, min(max(x - 10, r3.x + 50), r3.x + r3.w - 50), r3.y + 6 + (k % 2) * 14); c.textAlign = "left"; });
    }
  }
  function buy(k: number) {
    const [what, price, name] = SHOP[k];
    if (what === "lives") { if (lives.refill(price)) sfx.magic(3); else sfx.nope(); }
    else if (pay(price)) { my[what]++; save(my); sfx.magic(0); api.say(`+1 ${name}`, W / 2, H / 2, 4); bar(); }
    else { sfx.nope(); api.say("Not enough gems yet", W / 2, H / 2, 2); }
    wake();
  }

  // ---- what shows, for hints and the computer player ------------------------------------------

  const ray = new THREE.Raycaster();
  /** Things a finger can see: a ray from the eye to their middle (or top) meets them first. */
  function visible(): number[] {
    if (seen) return seen;
    const list = r.heap(L, s).filter((i) => bodies[i]), objs = list.map((i) => meshes[i]), out: number[] = [];
    for (const i of list) {
      const p = meshes[i].position, sz = sizeOf(i), right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
      const tries = [p.clone(), p.clone().add(new THREE.Vector3(0, sz * 0.5, 0)), p.clone().addScaledVector(right, sz * 0.45), p.clone().addScaledVector(right, -sz * 0.45)];
      for (const q of tries) {
        const [sx, sy] = screenOf(q); if (sx < 10 || sx > W - 10 || sy < view.top + 4 || sy > view.bottom - 4) continue;
        ray.set(cam.position, q.clone().sub(cam.position).normalize()); const hit = ray.intersectObjects(objs, false)[0]; if (hit?.object === meshes[i]) { out.push(i); meshes[i].userData.aim = q; break; }
      }
    }
    return (seen = out);
  }
  function pick(px: number, py: number): number {
    ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), cam);
    const hit = ray.intersectObjects(meshes.filter((m) => m.visible), false)[0]; if (hit) return hit.object.userData.i as number;
    // A finger that just misses takes the nearest thing whose outline is under it.
    let best = -1, bd = 1e9; for (let i = 0; i < n; i++) { if (!bodies[i]) continue; const p = meshes[i].position, [x, y] = screenOf(p), rr = sizeOf(i) * pixelsAt(p) + 14, d2 = Math.hypot(x - px, y - py); if (d2 < rr && d2 < bd) { bd = d2; best = i; } }
    return best;
  }

  // ---- time -----------------------------------------------------------------------------------

  function wake() { if (!frame && !dead) { last = frameNow(); frame = requestAnimationFrame(step); } }
  const lively = () => busy() || flash > 0 || sp.busy || frozen > 0 || hops.size > 0 || (banner >= 0 && banner < 1.6) || (rise >= 0 && rise < 1.2) || (hint >= 0 && !api.look.calm) || (intro && !daily && lives.count === 0);
  /** How long frames take while things move, so a struggling phone's clock can slow with it. */
  let frameMs = 16, lastFrame = 0, lastWhole = 0;
  function step(now: number) {
    const real = max(0, now - last), dt = min(0.05, real / 1000); last = now; frame = 0; frameMs = frameMs * 0.8 + min(500, real) * 0.2; lastFrame = now;
    if (api.paused) { frame = window.setTimeout(() => { frame = 0; wake(); }, 250) as unknown as number; return; }
    time += dt; flash = max(0, flash - dt * 2.5); sp.step(dt); if (banner >= 0) banner += dt; if (rise >= 0) { rise += dt / 0.9; if (rise >= 1.2) { rise = -1; bandArt = null; } }
    for (const [i, h] of hops) if (h - dt * 4.5 <= 0) hops.delete(i); else hops.set(i, h - dt * 4.5);
    // Physics, while anything moves.
    // Settled enough: put everything to rest, and anything still stirring a little later.
    const quiet = performance.now() - kicked;
    if (quiet > (dealt ? 2200 : 4500) && awake()) for (const b of bodies) if (b && (b.velocity.lengthSquared() < 4 || quiet > 6000)) b.sleep();
    const moving = awake();
    if (moving) { world.step(1 / 60, dt, 4); settleT = 0; seen = null; dirty = true; for (let i = 0; i < n; i++) { const b = bodies[i]; if (!b) continue; const p = b.interpolatedPosition, q = b.interpolatedQuaternion; /* between two steps of the physics, or fast screens see it judder */ meshes[i].position.set(p.x, p.y, p.z); meshes[i].quaternion.set(q.x, q.y, q.z, q.w); if (b.position.y < -5) { b.position.set(0, 4, 0); b.velocity.setZero(); }
      // Nothing leaves the table: a stray is drawn back inside the rim.
      const rr = Math.hypot(b.position.x, b.position.z), room = RB - sizeOf(i) * 0.6; if (rr > room) { b.position.x *= room / rr; b.position.z *= room / rr; b.velocity.x *= -0.2; b.velocity.z *= -0.2; } } }
    else settleT += dt;
    if (!dealt && (!moving || performance.now() - born > 6500)) dealt = true;
    for (const f of flights) { f.t += dt; if (f.t >= f.d) landed(f.i); }
    flights = flights.filter((f) => f.t < f.d);
    for (const q of sets) if (q.t > 0 || q.ids.every((i) => !flights.some((f) => f.i === i))) { q.t += dt; if (q.t >= JOIN) merge(q); }
    sets = sets.filter((q) => q.t < JOIN);
    if (!busy()) still();
    if (dirty) { const t0 = performance.now(); renderer.render(scene, cam); dirty = false; const took = performance.now() - t0; slow = slow * 0.9 + took * 0.1; if (!low && slow > 38 && ++slowFrames > 15) lighter(); }
    drawTop();
    if ((moving || lively()) && !frame) frame = requestAnimationFrame(step);
  }
  const ticker = window.setInterval(() => {
    if (dead || api.paused || over || !dealt || intro || sheet) return;
    if (frozen > 0) { frozen -= 0.25; if (frozen <= 0) { sfx.tray(); bar(); } wake(); return; }
    // Fair to slow phones: while frames crawl, the clock slows to match.
    const lag = performance.now() - lastFrame < 600 && frameMs > 40 ? 40 / frameMs : 1;
    s.used += 0.25 * lag; const left = L.time + s.extra - s.used;
    const whole = Math.ceil(left); if (whole !== lastWhole) { lastWhole = whole; if (whole <= 10 && whole > 0) { sfx.tick(whole <= 5); if (whole === 10 && warned < 1) { warned = 1; api.say("10 seconds!", W / 2, band + 30, 2); } } }
    bar(); if (r.timeUp(L, s) && !busy()) still(); else wake();
  }, 250);

  function landed(i: number) { if (!line.includes(i)) return; const same = line.filter((t) => L.items[t].k === L.items[i].k); if (same.length === 2) same.forEach((t) => hops.set(t, 1)); else hops.set(i, 0.6); sfx.tray(same.length === 2); if (s.tray.length >= 5 && time - lastWarn > 1.5) { lastWarn = time; sfx.warn(); } }
  function merge(q: Set3) {
    const j = line.indexOf(q.ids[1]), [x, y] = slotAt(max(0, j)), g = gem(q.ids[0]), rp = ramps[g]; chain = time - merged < 2.4 ? chain + 1 : 1; merged = time; flash = 1;
    line = line.filter((i) => !q.ids.includes(i)); api.burst(x, y, g, min(2.2, 0.8 + chain * 0.22)); sfx.trio(chain - 1); sp.burst(x, y, [rp[1], rp[2], rp[3]], slot, 1 + chain * 0.15); sp.stars(x, y, slot, 6 + chain); sp.ring(x, y, slot * 1.2, mix(rp[2], "#ffffff", 0.5));
    api.buzz(min(20, 11 + chain * 2)); api.reward(g, chain > 2 ? 2 : 1, x, y);
    if (!daily && L.items[q.ids[0]].k === featured) { my.hunt.n += 3; claims(); }
    const praise = ["", "", "", "Quick!", "", "Super", "", "Lightning"][chain]; if (chain > 1) api.say(praise ? `${praise} ×${chain}` : `×${chain}`, max(70, min(W - 70, x)), y - slot, g); if (chain === 5) sfx.magic(7);
  }
  function claims() {
    while (my.hunt.got < HUNT.length && my.hunt.n >= HUNT[my.hunt.got][0]) { const [, gifts, gems] = HUNT[my.hunt.got]; my.hunt.got++; for (const k of gifts) my[k]++; api.reward(4, gems, W / 2, view.top + 60); api.say(`Collection reward: ${gifts.length} boost${gifts.length > 1 ? "s" : ""} + gems!`, W / 2, view.top + 40, 4); sfx.magic(7); }
    save(my);
  }
  function still() {
    if (over || intro) return;
    if (r.won(L, s)) {
      over = true; sfx.win(); banner = 0; sp.confetti(W / 2, view.top, W, api.look.calm ? 20 : 90); keep();
      const got = s.used <= L.time * 0.5 ? 3 : s.used <= L.time * 0.75 ? 2 : 1;
      if (!daily) { my.streak = got >= 2 ? my.streak + 1 : 0; save(my); }
      if (!daily && api.level > my.best) {
        my.best = api.level; my.stars += got; my.earned += got;
        window.setTimeout(() => { if (!dead) api.say(`★ +${got} star${got > 1 ? "s" : ""}: build your town!`, W / 2, band + 26, 4); }, 300);
        if (floor(my.earned / CHEST) > my.chests) { my.chests = floor(my.earned / CHEST); my.freeze++; window.setTimeout(() => { if (dead) return; api.say("Star chest: +1 Freeze and gems", W / 2, view.top + 80, 7); api.reward(4, 6, W / 2, view.top + 80); }, 900); }
        save(my); bandArt = null;
      }
      const used = s.used;
      window.setTimeout(() => { if (!dead) api.end({ won: true, perfect: !helped && !saves && used <= L.time * 0.75, figures: [["Time", clock(used)], ["Trios", `${n / 3}`]] }); }, 1700);
    } else if (r.full(s) || r.timeUp(L, s)) {
      const full = r.full(s); over = true; sfx.lose(); keep(); if (full) s.tray.forEach((i) => hops.set(i, 0.8));
      if (!daily) { lives.lose(); my.streak = 0; save(my); }
      const again = () => { over = false; if (!daily) lives.give(1); };
      window.setTimeout(() => { if (!dead) api.end(full ? { won: false, title: "The tray is full", text: `${n - s.gone.length} things to go.${daily ? "" : " A life was lost."}`, more: { label: "Put three back", act: () => { again(); putBack(); } } } : { won: false, title: "Time's up", text: `${n - s.gone.length} things to go.${daily ? "" : " A life was lost."}`, more: { label: "30 more seconds", act: () => { again(); s.extra += 30; helped = true; keep(); bar(); wake(); } } }); }, 650);
    }
  }

  // ---- moves ----------------------------------------------------------------------------------

  const keep = () => api.save(structuredClone({ v: 2, s, log, helped, saves }));
  /** Takes one thing off the heap and starts it flying to the tray. */
  function lift(i: number, wait0 = 0) {
    const p = meshes[i].position.clone(), [x, y] = screenOf(p), size = sizeOf(i) * pixelsAt(p) * 2;
    const [next, set] = r.take(L, s, i), k = L.items[i].k; s = next; dropBody(i); wakeAll(); seen = null; dirty = true;
    const gone = new Set(sets.flatMap((q) => q.ids)); let at = line.length; line.forEach((t, j) => { if (L.items[t].k === k && !gone.has(t)) at = j + 1; }); line.splice(at, 0, i);
    if (set.length) sets.push({ ids: line.filter((t) => set.includes(t)), t: 0 });
    flights.push({ i, x0: x, y0: y, s0: size, t: -wait0, d: api.look.calm ? 0.12 : 0.34 });
    sp.ring(x, y, size * 0.6, "rgba(255,240,200,1)", 0.3); sp.stars(x, y, size * 0.6, 4, "#FFF1C2");
  }
  let looks = 0;
  function tap(i: number) { looks = 0; log = [...log, s].slice(-10); hint = -1; lift(i); sfx.pick(L.items[i].k); api.buzz(7); keep(); bar(); wake(); }
  function putBack() { let out: number[]; [s, out] = r.rescue(L, s, saves * 7919 + api.level); line = line.filter((i) => !out.includes(i)); saves++; log = []; out.forEach((i, j) => addBody(i, (j - 1) * 1.6, 7 + j, 0)); seen = null; sfx.stir(); api.buzz(14); keep(); bar(); wake(); }
  function stir() { kicked = performance.now(); for (const b of bodies) { if (!b) continue; b.wakeUp(); b.applyImpulse(new CANNON.Vec3((rand() - 0.5) * 6 - b.position.x * 0.5, 9 + rand() * 6, (rand() - 0.5) * 6 - b.position.z * 0.5)); b.angularVelocity.set((rand() - 0.5) * 12, (rand() - 0.5) * 12, (rand() - 0.5) * 12); } seen = null; }
  function power() {
    api.power({ icon: "star", label: "Magnet", need: 15, act: (spend) => {
      if (over || intro || r.won(L, s) || sets.some((q) => q.t > 0)) return; const list = r.magnet(L, s, visible()); if (!list.length || s.tray.length + list.length > r.TRAY + 2) return;
      spend(); sfx.magnet(); log = [...log, s].slice(-10); hint = -1; list.forEach((i, j) => lift(i, j * 0.09)); keep(); bar(); wake();
    } });
  }
  function bar() {
    const left = n - s.gone.length; api.status(left ? `${left} left · ${clock(L.time + s.extra - s.used)}` : "");
    api.tools([
      { icon: "undo", label: "Undo", off: !log.length, act: () => { if (over || !log.length || busy()) return; const was = s; s = { ...log.at(-1)!, used: was.used, extra: was.extra }; log = log.slice(0, -1); helped = true; hint = -1; sets = []; line = [...s.tray]; const back = r.heap(L, s).filter((i) => !bodies[i]); back.forEach((i, j) => addBody(i, (rand() - 0.5) * 3, 6 + j, (rand() - 0.5) * 3)); seen = null; sfx.stir(); keep(); bar(); wake(); } },
      { icon: "shuffle", label: "Stir", act: () => { if (over || intro || sets.length) return; helped = true; hint = -1; stir(); sfx.stir(); keep(); bar(); wake(); } },
      { icon: "bolt", label: `Freeze ${my.freeze}`, off: !my.freeze || frozen > 0 || over, act: () => { if (over || intro || frozen > 0 || !my.freeze || !dealt) return; my.freeze--; save(my); frozen = 10; helped = true; sfx.freeze(); api.say("Clock frozen for 10 seconds", W / 2, band + 26, 6); bar(); wake(); } },
      { icon: "hint", label: "Hint", act: () => { if (over) return; if (intro) begin(); const i = r.best(L, s, visible()); if (i === null) return; hint = i; sfx.magic(9); api.hinted(); wake(); } },
    ]);
  }
  function begin() {
    intro = false; sfx.start();
    const bonus = min(3, my.streak) * 10; if (bonus) s.extra += bonus;
    if (boostTime && my.time > 0) { my.time--; s.extra += 30; }
    if (boostMagnet && my.magnet > 0) { my.magnet--; window.setTimeout(() => { if (dead || over) return; const list = r.magnet(L, s, visible()); if (list.length) { sfx.magnet(); list.forEach((i, j) => lift(i, j * 0.09)); keep(); bar(); wake(); } }, 1200); }
    save(my); keep(); bar(); wake();
  }

  // ---- touch ----------------------------------------------------------------------------------

  top.addEventListener("pointerdown", (e) => {
    const q = top.getBoundingClientRect(), x = e.clientX - q.x, y = e.clientY - q.y;
    if (intro) {
      const b = introBoxes(), none = !daily && lives.count === 0;
      if (none && inBox(b.refill, x, y)) { if (lives.refill(REFILL)) sfx.magic(3); else { sfx.nope(); api.say("Not enough gems yet", W / 2, b.refill.y - 30, 2); } wake(); return; }
      if (inBox(b.play, x, y)) { if (none) sfx.nope(); else begin(); return; }
      if (inBox(b.time, x, y)) { if (boostTime) boostTime = false; else if (my.time > 0) boostTime = true; else sfx.nope(); sfx.swap(); wake(); }
      if (inBox(b.magnet, x, y)) { if (boostMagnet) boostMagnet = false; else if (my.magnet > 0) boostMagnet = true; else sfx.nope(); sfx.swap(); wake(); }
      return;
    }
    if (sheet) {
      const p = sheetBoxes(); if (inBox(p.close, x, y) || !inBox(p.card, x, y)) { sheet = null; wake(); return; }
      if (sheet === "town") { for (const it of p.places) if (inBox(it, x, y)) buildPlace(it.k); }
      else if (sheet === "shop") { for (const row of p.rows) if (inBox(row, x, y) && x > row.x + row.w - 96) buy(row.k); }
      return;
    }
    for (const b of sideBoxes()) if (inBox(b, x, y)) { sheet = b.k; sfx.swap(); wake(); return; }
    if (y < band) { if (!daily) { sheet = "town"; sfx.swap(); wake(); } return; }
    if (y > tray.y - 4) return;
    top.setPointerCapture?.(e.pointerId); drag = { x, y, az, el, moved: false };
  });
  top.addEventListener("pointermove", (e) => {
    if (!drag) return; const q = top.getBoundingClientRect(), dx = e.clientX - q.x - drag.x, dy = e.clientY - q.y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 9) return; drag.moved = true;
    // Turning the table: sideways spins it, up and down tilts the view.
    az = drag.az - dx * 0.012; el = max(0.55, min(1.35, drag.el + dy * 0.006)); aim(); wake();
  });
  const up = (e: PointerEvent) => {
    const g = drag; drag = null; if (!g || g.moved || over || !dealt || r.full(s)) return;
    const q = top.getBoundingClientRect(), i = pick(e.clientX - q.x, e.clientY - q.y); if (i >= 0 && r.onHeap(s, i)) tap(i);
  };
  top.addEventListener("pointerup", up); top.addEventListener("pointercancel", () => (drag = null));

  layout(); bar(); power();
  if (!isNew || api.look.calm) { for (let k = 0; k < 600 && awake(); k++) world.step(1 / 60); for (let i = 0; i < n; i++) { const b = bodies[i]; if (b) { meshes[i].position.set(b.position.x, b.position.y, b.position.z); meshes[i].quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); } } dirty = true; }

  wake();

  return {
    destroy() { dead = true; cancelAnimationFrame(frame); clearTimeout(frame); clearInterval(ticker); renderer.dispose(); renderer.forceContextLoss(); iconMaker?.dispose(); pm.dispose(); c3.remove(); top.remove(); },
    resize: layout, relook: () => { room(); bandArt = null; trayArt = null; wake(); },
    demo(): Gesture | null {
      if (intro) { if (!daily && lives.count === 0) return null; const p = introBoxes().play; return [[p.x + p.w / 2, p.y + p.h / 2]]; }
      if (sheet) { const p = sheetBoxes().close; return [[p.x + p.w / 2, p.y + p.h / 2]]; }
      if (over || !dealt || performance.now() - kicked < 500 || r.won(L, s) || r.full(s) || sets.some((q) => q.t > 0)) return null;
      const list = visible(), i = r.best(L, s, list);
      // Nothing safe to take from this side: turn the table a little and look again, as a person would.
      const room = r.TRAY - s.tray.length, count = (k: number) => list.filter((j) => L.items[j].k === k).length + s.tray.filter((j) => L.items[j].k === k).length;
      const safe = i !== null && (s.tray.length <= 2 || count(L.items[i].k) >= 3 && 3 - s.tray.filter((j) => L.items[j].k === L.items[i].k).length <= room);
      if (!safe && looks < 8) { looks++; const y = (view.top + view.bottom) / 2; return [[W * 0.5, y], [W * 0.58, y + 4], [W * 0.66, y + 8]]; }
      if (i === null) return null; const aimAt = (meshes[i].userData.aim as THREE.Vector3 | undefined) ?? meshes[i].position;
      const [x, y] = screenOf(aimAt); return [[x, y]];
    },
  };
}
