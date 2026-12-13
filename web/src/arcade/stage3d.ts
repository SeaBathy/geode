// A 3D layer for games drawn on the arcade stage. A camera looks straight down onto the stage's world, so a point on
// the playing surface lands exactly where the flat stage would draw it (touch keeps working unchanged), while things
// with height (mallets, pins, walls) show their sides and cast soft shadows. Use at(x, y, z) to place things: x and
// y are the stage's (y down the screen), z is height above the surface.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Stage } from "./stage";

export class Stage3D {
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
  readonly sun: THREE.DirectionalLight; readonly canvas: HTMLCanvasElement; private ren: THREE.WebGLRenderer;
  private worldW: number; private worldH: number;
  static make(host: HTMLElement, under: HTMLElement, worldW: number, worldH: number) {
    try { const t = document.createElement("canvas"); if (!(t.getContext("webgl2") || t.getContext("webgl"))) return null; return new Stage3D(host, under, worldW, worldH); } catch { return null; }
  }
  private constructor(host: HTMLElement, under: HTMLElement, w: number, h: number) {
    this.worldW = w; this.worldH = h;
    this.canvas = document.createElement("canvas"); this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none"; host.insertBefore(this.canvas, under);
    under.style.position = "absolute"; under.style.inset = "0";
    const ren = (this.ren = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true })); ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(ren).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.45;
    this.scene.add(new THREE.HemisphereLight("#ffffff", "#40506a", 0.7));
    const sun = (this.sun = new THREE.DirectionalLight("#fff4e4", 2)); sun.position.set(w * 0.3, h * 0.2, Math.max(w, h) * 1.4); sun.target.position.set(w / 2, -h / 2, 0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -w * 1.5, right: w * 1.5, top: h * 1.5, bottom: -h * 1.5, near: 0.1, far: Math.max(w, h) * 4 }); sun.shadow.bias = -0.0005; this.scene.add(sun, sun.target);
  }
  /** Matches the stage: the world's rectangle on screen, from the stage's scale and offset. */
  fit(st: Pick<Stage, "scale" | "left" | "top">, W: number, H: number) {
    this.ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.ren.setSize(W, H, false);
    // A camera straight above the middle of the screen, high enough that the surface scale is the stage's.
    const height = H / 2 / st.scale / Math.tan((this.cam.fov * Math.PI) / 360), mx = (W / 2 - st.left) / st.scale, my = (H / 2 - st.top) / st.scale;
    this.cam.aspect = W / H; this.cam.position.set(mx, -my, height); this.cam.up.set(0, 1, 0); this.cam.lookAt(mx, -my, 0); this.cam.far = height * 3; this.cam.updateProjectionMatrix();
    void this.worldW; void this.worldH;
  }
  /** A point of the stage's world, at a height. */
  at(x: number, y: number, z = 0) { return new THREE.Vector3(x, -y, z); }
  place(o: THREE.Object3D, x: number, y: number, z = 0) { o.position.set(x, -y, z); }
  render() { this.ren.render(this.scene, this.cam); }
  destroy() { this.ren.dispose(); this.canvas.remove(); }
}
/** A material with a little shine, for things made of plastic or paint. */
export const glossy = (color: string, rough = 0.3) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.15 });
