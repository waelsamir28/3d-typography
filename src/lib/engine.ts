// ALGAMMAL 3D engine — Three.js/WebGL scene manager (PBR, IBL, shadows, post FX, export)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import type { CameraState, EnvPreset, Layer, ProjectData, SceneSettings, Vec3 } from './types';
import { buildExtruded, deformPoint, hasDeform, makeCasing, makePrimitive, makeShapes, type Built } from './geometry';
import { getLogoImage, isLogoReady, logoAspect, logoShapes, logoTextureAsync, texCacheGet } from './logo';
import { ensureFont, findFont, fontsAvailable, fontsRevision, layoutText, nearestWeight } from './fonts';
import { concreteTexture, drawBackground, fadeTexture, getCustomAlbedo, getCustomNormal, getPattern, glowTexture, gradientTexture, marbleTexture, starTexture } from './textures';
import { ensurePbr, pbrDef, pbrMaps } from './pbr';
import { iconShapes } from './icons';

export type Tool = 'orbit' | 'move';
export interface EngineEvents {
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, pos: Vec3) => void;
  onStats?: (s: { fps: number; tris: number; draws: number }) => void;
  onCamera?: (c: CameraState) => void;
}

type Panel = [Vec3, [number, number], string, number];
const ENV: Record<EnvPreset, { top: string; bottom: string; panels: Panel[] }> = {
  studio: { top: '#2c2e33', bottom: '#0a0a0c', panels: [[[0, 12, 2], [16, 8], '#ffffff', 3.2], [[-12, 3, 8], [4, 14], '#ffffff', 2.4], [[12, 2, 7], [4, 14], '#fff3e0', 2], [[0, -3, -14], [22, 3], '#ffffff', 1.2], [[0, 4, 16], [18, 3], '#ffffff', 0.9]] },
  luxury: { top: '#2a2118', bottom: '#080604', panels: [[[0, 12, 3], [18, 7], '#ffe4b0', 3.4], [[-13, 3, 7], [3.5, 14], '#fff0d0', 2.8], [[13, 1, 6], [3.5, 14], '#ffd08a', 2.4], [[0, 5, 17], [22, 2.5], '#fff4e0', 1.4], [[0, -2, -15], [24, 3], '#ffb860', 1.6]] },
  warm: { top: '#2b1a10', bottom: '#0b0603', panels: [[[0, 12, 3], [16, 7], '#ffcf9a', 3], [[-13, 2, 7], [3.5, 14], '#ff9d5c', 2.4], [[13, 2, 6], [3.5, 14], '#ffe3c2', 2.4], [[0, -2, -15], [24, 3], '#ff7a3c', 1.8]] },
  cool: { top: '#1b2230', bottom: '#06080c', panels: [[[0, 12, 2], [16, 7], '#dcecff', 3], [[-12, 3, 8], [4, 14], '#9fc7ff', 2.2], [[12, 2, 7], [4, 14], '#ffffff', 2], [[0, -3, -14], [22, 3], '#6aa5ff', 1.4]] },
  neon: { top: '#0a0618', bottom: '#030208', panels: [[[-12, 2, 8], [2, 16], '#ff2bd6', 4.5], [[12, 2, 8], [2, 16], '#22d3ff', 4.5], [[0, 10, 0], [14, 2], '#8b5cff', 3.5], [[0, -3, -14], [22, 3], '#ff2bd6', 2.5], [[0, 4, 16], [20, 1.5], '#22d3ff', 2]] },
  crystal: { top: '#7fa3c9', bottom: '#223244', panels: [[[0, 12, 2], [16, 8], '#ffffff', 3.5], [[-12, 4, 6], [3, 12], '#ffd1f3', 3], [[12, 3, 6], [3, 12], '#c8f0ff', 3], [[-8, -2, 10], [4, 2], '#fff5b0', 3], [[8, 8, -10], [5, 5], '#ffffff', 3], [[0, 4, 16], [22, 3], '#ffffff', 1.6]] },
  white: { top: '#ffffff', bottom: '#9a9a9a', panels: [[[0, 12, 2], [20, 10], '#ffffff', 2], [[-12, 3, 8], [5, 14], '#ffffff', 1.4], [[12, 3, 8], [5, 14], '#ffffff', 1.4]] },
  dark: { top: '#14141a', bottom: '#040405', panels: [[[0, 12, 2], [10, 5], '#ffffff', 2.2], [[-12, 2, 8], [2.2, 14], '#ffffff', 1.8], [[12, 2, 8], [2.2, 14], '#ffffff', 1.8], [[0, -3, -14], [18, 2], '#ffffff', 1]] },
  tunnel: { top: '#05050f', bottom: '#05050f', panels: Array.from({ length: 8 }, (_, k): Panel => { const a = (k / 8) * Math.PI * 2; return [[Math.cos(a) * 11, Math.sin(a) * 11, -2], [1.6, 12], k % 2 ? '#a855f7' : '#22d3ff', 4]; }) },
};

const rad = (d: number) => (d * Math.PI) / 180;
const TONES: Record<string, THREE.ToneMapping> = { neutral: THREE.NeutralToneMapping, aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, cineon: THREE.CineonToneMapping, linear: THREE.LinearToneMapping };
const LIGHT_NAMES = ['key', 'fill', 'rim', 'back', 'top', 'bounce'] as const;
const FINISH_SHADER = {
  uniforms: { tDiffuse: { value: null }, vig: { value: 0 }, grain: { value: 0 }, aber: { value: 0 }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig; uniform float grain; uniform float aber; uniform float time; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec2 c = vUv - 0.5; float r = length(c); vec2 off = c * aber * r; vec4 col = texture2D(tDiffuse, vUv);
      col.r = texture2D(tDiffuse, vUv + off).r; col.b = texture2D(tDiffuse, vUv - off).b;
      col.rgb *= 1.0 - vig * smoothstep(0.3, 0.95, r * 1.25);
      col.rgb += (rnd(vUv * 1500.0 + time) - 0.5) * grain; gl_FragColor = col; }`,
};
const mulColor = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k);
const srcTail = (s: string | null) => (s ? s.length + ':' + s.slice(-24) : '');
function seeded(seed: number) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

interface LayerObj {
  id: string; group: THREE.Group; mesh?: THREE.Mesh; casing?: THREE.Mesh; extra?: THREE.Object3D;
  mats: THREE.MeshPhysicalMaterial[]; casingMat: THREE.MeshPhysicalMaterial;
  built?: Built; geoSig: string; matSig: string; pending: boolean; kind: Layer['kind'];
  normalTex?: THREE.Texture; roughTex?: THREE.Texture; texKey: string;
  artMat?: THREE.MeshPhysicalMaterial; artTexKey?: string;
}

export class Engine {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1.6, 0.1, 500);
  controls: OrbitControls | null = null;
  events: EngineEvents = {};
  project: ProjectData | null = null;
  tool: Tool = 'orbit';
  w = 800; h = 500; pr = 1;
  private world = new THREE.Group();
  private decor = new THREE.Group();
  private mirror = new THREE.Group();
  private helpers = new THREE.Group();
  private objs = new Map<string, LayerObj>();
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private lights: Record<'key' | 'fill' | 'rim' | 'back' | 'top' | 'bounce' | 'contact', THREE.DirectionalLight>;
  private hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.15);
  private sweepLight = new THREE.PointLight(0xffffff, 0, 0, 2);
  private glowSprites: THREE.Sprite[] = [];
  private floor: THREE.Mesh;
  private floorMat: THREE.Material | null = null;
  private podium = new THREE.Group();
  private grid: THREE.GridHelper;
  private selBox: THREE.Box3Helper;
  private composer: EffectComposer | null = null;
  private passes!: { render: RenderPass; ao: GTAOPass; bloom: UnrealBloomPass; neon: UnrealBloomPass; finish: ShaderPass; out: OutputPass };
  private sig: Record<string, string> = {};
  private bgImg: HTMLImageElement | null = null; private bgImgSrc = '';
  private bbox = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  private floorY = -1;
  private dirty = true; private animating = false; private raf = 0; private disposed = false;
  private selected: string | null = null; private exporting = false;
  private frames = 0; private lastStat = performance.now(); fps = 0;
  autoRotate = false; showGrid = false;
  private dragging: { id: string; plane: THREE.Plane; off: THREE.Vector3; start: Vec3 } | null = null;
  private downXY: [number, number] | null = null; private moved = false;
  private ray = new THREE.Raycaster();
  private time0 = performance.now();

  constructor(public interactive = true) {
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.pr = Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.info.autoReset = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.add(this.world, this.decor, this.mirror, this.helpers, this.hemi, this.sweepLight, this.podium);
    const mk = (cast: boolean) => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = cast; this.scene.add(l, l.target); return l; };
    this.lights = { key: mk(true), fill: mk(false), rim: mk(false), back: mk(false), top: mk(false), bounce: mk(false), contact: mk(true) };
    this.lights.key.shadow.mapSize.set(2048, 2048); this.lights.contact.shadow.mapSize.set(1024, 1024);
    for (const l of [this.lights.key, this.lights.contact]) { l.shadow.bias = -0.0004; l.shadow.blurSamples = 20; }
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial());
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.floor.visible = false;
    this.scene.add(this.floor);
    this.grid = new THREE.GridHelper(40, 40, 0x9a9a9a, 0x555555);
    (this.grid.material as THREE.Material).transparent = true; (this.grid.material as THREE.Material).opacity = 0.35;
    this.grid.visible = false; this.helpers.add(this.grid);
    this.selBox = new THREE.Box3Helper(new THREE.Box3(), new THREE.Color('#38bdf8')); this.selBox.visible = false; this.helpers.add(this.selBox);
    this.camera.position.set(0, 1.5, 12);
    if (interactive) {
      this.controls = new OrbitControls(this.camera, this.canvas);
      this.controls.enableDamping = true; this.controls.dampingFactor = 0.08; this.controls.maxDistance = 120; this.controls.minDistance = 1;
      this.controls.addEventListener('change', () => { this.dirty = true; });
      this.controls.addEventListener('end', () => this.events.onCamera?.(this.getCamera()));
      this.canvas.addEventListener('pointerdown', this.onDown);
      window.addEventListener('pointermove', this.onMove);
      window.addEventListener('pointerup', this.onUp);
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  // ---------- public API ----------
  invalidate() { this.dirty = true; }
  setSize(w: number, h: number, pr?: number) {
    this.w = Math.max(2, Math.floor(w)); this.h = Math.max(2, Math.floor(h));
    if (pr) { this.pr = pr; this.renderer.setPixelRatio(pr); }
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
    this.composer?.setPixelRatio(this.pr); this.composer?.setSize(this.w, this.h);
    this.sig.bg = ''; if (this.project) this.updateBackground();
    this.dirty = true;
  }
  setSelected(id: string | null) { this.selected = id; this.updateSelection(); this.dirty = true; }
  setTool(t: Tool) { this.tool = t; }
  setGrid(v: boolean) { this.showGrid = v; this.grid.visible = v; this.dirty = true; }
  setAutoRotate(v: boolean) { this.autoRotate = v; this.dirty = true; }
  getCamera(): CameraState {
    return { fov: this.camera.fov, pos: this.camera.position.toArray() as Vec3, target: this.controls ? (this.controls.target.toArray() as Vec3) : [0, 0, 0] };
  }
  setCamera(c: CameraState) {
    this.camera.fov = c.fov; this.camera.updateProjectionMatrix();
    if (c.pos && c.target) { this.camera.position.fromArray(c.pos); this.controls?.target.fromArray(c.target); this.camera.lookAt(...c.target); this.controls?.update(); }
    this.dirty = true;
  }
  setFov(f: number) { this.camera.fov = f; this.camera.updateProjectionMatrix(); this.dirty = true; }

  fit(margin = 1.18, dir: THREE.Vector3 = new THREE.Vector3(0, 0.1, 1)) {
    this.computeBounds();
    const b = this.bbox; const size = b.getSize(new THREE.Vector3()); const c = b.getCenter(new THREE.Vector3());
    const t = Math.tan(rad(this.camera.fov) / 2);
    const dist = Math.max(size.y / 2 / t, size.x / 2 / (t * this.camera.aspect)) * margin + size.z / 2 + 0.5;
    this.camera.position.copy(c).add(dir.clone().normalize().multiplyScalar(dist));
    this.controls?.target.copy(c); this.camera.lookAt(c); this.controls?.update();
    this.camera.near = 0.1; this.camera.far = Math.max(300, dist * 20); this.camera.updateProjectionMatrix();
    this.dirty = true;
  }
  view(name: 'front' | 'back' | 'left' | 'right' | 'top' | 'iso') {
    const d: Record<string, THREE.Vector3> = { front: new THREE.Vector3(0, 0.1, 1), back: new THREE.Vector3(0, 0.1, -1), left: new THREE.Vector3(-1, 0.05, 0.001), right: new THREE.Vector3(1, 0.05, 0.001), top: new THREE.Vector3(0, 1, 0.001), iso: new THREE.Vector3(0.7, 0.45, 1) };
    this.fit(1.18, d[name]); this.events.onCamera?.(this.getCamera());
  }

  async ensureProjectFonts(p: ProjectData) {
    await Promise.all(p.layers.filter((l) => l.kind === 'text').map((l) => ensureFont(l.text.fontId, l.text.weight)));
  }

  setProject(p: ProjectData) {
    this.project = p;
    const s = p.scene;
    this.applyScene(s);
    const ids = new Set(p.layers.map((l) => l.id));
    for (const [id, lo] of this.objs) if (!ids.has(id)) { this.removeObj(lo); this.objs.delete(id); }
    p.layers.forEach((l, i) => {
      let lo = this.objs.get(l.id);
      if (!lo) { lo = this.createObj(l); this.objs.set(l.id, lo); this.world.add(lo.group); }
      this.updateObj(lo, l, i);
    });
    this.afterLayers(s);
    if (Math.abs(this.camera.fov - p.camera.fov) > 0.01) this.setFov(p.camera.fov);
    this.dirty = true;
  }

  // ---------- scene ----------
  private S(k: string, v: unknown) { const s = JSON.stringify(v); if (this.sig[k] === s) return false; this.sig[k] = s; return true; }

  private applyScene(s: SceneSettings) {
    this.renderer.toneMapping = TONES[s.tone] ?? THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = s.exposure;
    if (this.S('bg', [s.bg, s.bgVisible])) this.updateBackground();
    if (this.S('env', [s.env, s.lights, s.lightsOn, s.bg.color, s.bg.color2, s.bg.type, s.envRotation, s.envBlur])) this.rebuildEnv(s);
    this.updateLights(s);
    this.updateFx(s);
    if (this.S('decor', [s.decor, s.decorColor, s.decorColor2])) this.buildDecor(s);
  }

  private updateBackground() {
    const s = this.project?.scene; if (!s) return;
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    if (!s.bgVisible || s.bg.type === 'transparent' || this.exporting && this.transparentExport) { this.scene.background = null; this.renderer.setClearColor(0x000000, 0); this.dirty = true; return; }
    const src = s.bg.image ?? '';
    if (s.bg.type === 'image' && src && this.bgImgSrc !== src) {
      this.bgImgSrc = src; const img = new Image(); img.onload = () => { this.bgImg = img; this.sig.bg = ''; this.updateBackground(); }; img.src = src;
    }
    const sc = Math.min(1, 2048 / Math.max(this.w, this.h));
    const cv = drawBackground(s.bg, this.w * sc, this.h * sc, this.bgImg);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = t; this.renderer.setClearColor(0x000000, 1); this.dirty = true;
  }

  private rebuildEnv(s: SceneSettings) {
    const preset = ENV[s.env];
    const es = new THREE.Scene();
    const geo = new THREE.SphereGeometry(60, 32, 16);
    const top = new THREE.Color(preset.top).lerp(new THREE.Color(s.bg.color), 0.28), bot = new THREE.Color(preset.bottom).lerp(new THREE.Color(s.bg.color2), 0.2);
    const cols: number[] = []; const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const t = (pa.getY(i) / 60) * 0.5 + 0.5; const c = bot.clone().lerp(top, Math.pow(t, 0.8)); cols.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    es.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const addPanel = (pos: Vec3, size: [number, number], color: string, k: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ color: mulColor(color, k), side: THREE.DoubleSide }));
      m.position.fromArray(pos); m.lookAt(0, 0, 0); es.add(m);
    };
    preset.panels.forEach((p) => addPanel(...p));
    if (s.lightsOn) LIGHT_NAMES.forEach((n) => {
      const L = s.lights[n]; if (!L.on) return;
      const dir = new THREE.Vector3(...L.pos).normalize().multiplyScalar(18);
      const sz = (n === 'key' ? 9 : n === 'fill' ? 7 : n === 'top' ? 10 : 5) * (L.size || 1);
      addPanel(dir.toArray() as Vec3, [sz, sz * 0.7], L.color, Math.min(6, 1 + L.intensity * 0.9));
    });
    es.rotation.y = rad(s.envRotation || 0);
    const rt = this.pmrem.fromScene(es, Math.max(0.012, s.envBlur || 0), 0.1, 200);
    this.envRT?.dispose(); this.envRT = rt;
    es.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    for (const lo of this.objs.values()) this.setEnv(lo);
    this.dirty = true;
  }
  private setEnv(lo: LayerObj) { const t = this.envRT?.texture ?? null; for (const m of [...lo.mats, lo.casingMat]) { m.envMap = t; m.needsUpdate = true; } }

  private updateLights(s: SceneSettings) {
    const hl = s.fx.highlights;
    LIGHT_NAMES.forEach((n) => {
      const L = s.lights[n], l = this.lights[n];
      l.visible = s.lightsOn && L.on; l.color.set(L.color); l.intensity = L.intensity * (n === 'key' || n === 'rim' ? hl : 1);
      l.position.fromArray(L.pos); l.target.position.set(0, 0, 0);
    });
    this.lights.key.castShadow = s.shadow.on; this.lights.key.shadow.radius = Math.max(1, s.shadow.softness * 1.4);
    const hi = s.shadow.quality === 'high';
    if (this.shadowHi !== hi) {
      this.shadowHi = hi;
      for (const l of [this.lights.key, this.lights.contact]) {
        l.shadow.mapSize.set(hi ? 4096 : 2048, hi ? 4096 : 2048);
        l.shadow.blurSamples = hi ? 32 : 20;
        l.shadow.map?.dispose(); l.shadow.map = null;
      }
      this.dirty = true;
    }
    const c = this.lights.contact; c.intensity = 0; c.castShadow = s.shadow.on && s.shadow.contact; c.position.set(0, 20, 0.001); c.shadow.radius = 2.5;
    this.hemi.intensity = s.ambient; this.hemi.color.set(s.bg.color).lerp(new THREE.Color('#ffffff'), 0.5); this.hemi.groundColor.set(s.bg.color2);
  }

  private updateFx(s: SceneSettings) {
    this.sweepLight.visible = s.fx.sweep.on; this.sweepLight.color.set(s.fx.sweep.color); this.sweepLight.intensity = s.fx.sweep.intensity * s.fx.highlights;
    this.animating = s.fx.sweep.on && s.fx.sweep.speed > 0;
    for (const sp of this.glowSprites) { this.scene.remove(sp); (sp.material as THREE.Material).dispose(); }
    this.glowSprites = [];
    if (s.fx.lensGlow.on) {
      for (const [tex, k] of [[glowTexture(), 1], [starTexture(), 1.6]] as const) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: s.fx.lensGlow.color, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: Math.min(1, s.fx.lensGlow.intensity) }));
        sp.userData.k = k; sp.renderOrder = 999; this.scene.add(sp); this.glowSprites.push(sp);
      }
    }
    this.positionFx(s);
    const f = s.fx;
    if (this.composer || f.bloom.on || f.neon.on || f.ao.on || f.vignette?.on || f.grain?.on || f.aberration?.on) this.ensureComposer();
    if (this.composer) {
      const p = this.passes;
      const alphaBg = !this.project?.scene.bgVisible || this.project?.scene.bg.type === 'transparent';
      const allowGlow = !alphaBg || this.transparentExport;
      p.bloom.enabled = f.bloom.on && allowGlow; p.bloom.strength = f.bloom.strength; p.bloom.radius = f.bloom.radius; p.bloom.threshold = f.bloom.threshold;
      p.neon.enabled = f.neon.on && allowGlow; p.neon.strength = f.neon.strength; p.neon.radius = f.neon.radius; p.neon.threshold = f.neon.threshold;
      p.ao.enabled = f.ao.on; p.ao.blendIntensity = f.ao.intensity;
      const aok = `${f.ao.radius ?? 0.45}|${f.ao.samples ?? 16}`;
      if (this.sig.aoq !== aok) {
        this.sig.aoq = aok;
        const r0 = f.ao.radius ?? 0.45, smp = Math.max(4, Math.min(32, Math.round(f.ao.samples ?? 16)));
        type AOP = { updateGtaoMaterial?: (o: Record<string, number>) => void; updatePdMaterial?: (o: Record<string, number>) => void; gtaoMaterial?: { defines: Record<string, number>; needsUpdate: boolean }; pdMaterial?: { defines: Record<string, number>; needsUpdate: boolean } };
        const ao = p.ao as unknown as AOP;
        ao.updateGtaoMaterial?.({ radius: r0, samples: smp, distanceExponent: 1.4, thickness: 1.2, scale: 1.15 });
        ao.updatePdMaterial?.({ samples: smp });
        if (ao.gtaoMaterial) ao.gtaoMaterial.needsUpdate = true;
        if (ao.pdMaterial) ao.pdMaterial.needsUpdate = true;
      }
      const fu = p.finish.uniforms; fu.vig.value = f.vignette?.on ? f.vignette.strength : 0; fu.grain.value = f.grain?.on ? f.grain.strength * 0.12 : 0; fu.aber.value = f.aberration?.on ? f.aberration.strength * 0.02 : 0;
      p.finish.enabled = !!(f.vignette?.on || f.grain?.on || f.aberration?.on);
    }
  }
  private positionFx(s: SceneSettings) {
    const b = this.bbox, size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const t = this.animating && !this.exporting ? (((performance.now() - this.time0) / 1000) * s.fx.sweep.speed) % 1 : s.fx.sweep.pos;
    const x = c.x + (t - 0.5) * size.x * 1.5;
    this.sweepLight.position.set(x, c.y + size.y * 0.25, b.max.z + 2.4);
    this.glowSprites.forEach((sp) => {
      const k = sp.userData.k as number; const base = Math.max(size.x, size.y) * 0.45 * k * (0.6 + s.fx.lensGlow.intensity);
      sp.scale.set(base, base, 1);
      if (s.fx.sweep.on) sp.position.set(x, c.y + size.y * 0.25, b.max.z + 0.5); else sp.position.set(c.x - size.x * 0.34, c.y + size.y * 0.36, b.max.z + 0.4);
    });
  }

  private ensureComposer() {
    if (this.composer) return;
    const rt = new THREE.WebGLRenderTarget(this.w * this.pr, this.h * this.pr, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(this.renderer, rt);
    c.setPixelRatio(this.pr); c.setSize(this.w, this.h);
    const render = new RenderPass(this.scene, this.camera);
    const ao = new GTAOPass(this.scene, this.camera, this.w, this.h); ao.enabled = false;
    const mkBloom = () => {
      const b = new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.3, 0.5, 0.9);
      const m = b.blendMaterial; // keep the original alpha so transparent exports / viewports stay clean
      m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
      m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
      return b;
    };
    const bloom = mkBloom(), neon = mkBloom(), out = new OutputPass();
    const finish = new ShaderPass(FINISH_SHADER); finish.enabled = false;
    c.addPass(render); c.addPass(ao); c.addPass(bloom); c.addPass(neon); c.addPass(finish); c.addPass(out);
    this.composer = c; this.passes = { render, ao, bloom, neon, finish, out };
  }

  // ---------- decor / floor ----------
  private buildDecor(s: SceneSettings) {
    this.decor.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.Material | undefined; mt?.dispose?.(); });
    this.decor.clear();
    const r = seeded(5); const c1 = s.decorColor, c2 = s.decorColor2;
    const glow = (c: string, k = 1.6) => new THREE.MeshBasicMaterial({ color: mulColor(c, k), toneMapped: true });
    switch (s.decor) {
      case 'tunnel':
        for (let i = 0; i < 22; i++) {
          const m = new THREE.Mesh(new THREE.TorusGeometry(7 + i * 0.12, 0.05, 8, 96), glow(i % 2 ? c1 : c2, 2.2));
          m.position.z = -3 - i * 2.4; m.scale.set(1.45, 0.85, 1); this.decor.add(m);
        } break;
      case 'abstract':
        for (let i = 0; i < 18; i++) {
          const g = [new THREE.SphereGeometry(1, 32, 24), new THREE.TorusGeometry(0.9, 0.35, 24, 48), new THREE.IcosahedronGeometry(1, 0), new THREE.TorusKnotGeometry(0.7, 0.22, 100, 16)][i % 4];
          const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: i % 2 ? c1 : c2, metalness: 0.7, roughness: 0.2, clearcoat: 1, envMap: this.envRT?.texture ?? null }));
          const sc = 0.5 + r() * 1.1; m.scale.setScalar(sc);
          m.position.set((r() - 0.5) * 26, (r() - 0.35) * 12, -4 - r() * 14); m.rotation.set(r() * 3, r() * 3, 0); this.decor.add(m);
        } break;
      case 'cyber':
        for (let i = -9; i <= 9; i++) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 9 + r() * 7, 0.08), glow(i % 2 ? c1 : c2, 2.4)); m.position.set(i * 2.2, 4, -9 - (i % 3)); this.decor.add(m);
        }
        const sun = new THREE.Mesh(new THREE.CircleGeometry(4.5, 64), glow(c2, 1.5)); sun.position.set(0, 4.5, -16); this.decor.add(sun);
        break;
      case 'crystal':
        for (let i = 0; i < 16; i++) {
          const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ color: i % 2 ? c1 : c2, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1, envMapIntensity: 2, flatShading: true, envMap: this.envRT?.texture ?? null }));
          m.scale.set(0.5 + r() * 0.8, 1.2 + r() * 2.2, 0.5 + r() * 0.8); m.position.set((r() - 0.5) * 24, r() * 6 - 1, -3 - r() * 10); m.rotation.set(r() - 0.5, r() * 3, r() - 0.5); this.decor.add(m);
        } break;
      case 'stars': {
        const pts: number[] = []; for (let i = 0; i < 1400; i++) { const th = r() * 6.28, ph = Math.acos(2 * r() - 1), rr = 30 + r() * 20; pts.push(rr * Math.sin(ph) * Math.cos(th), rr * Math.cos(ph) * 0.6, -Math.abs(rr * Math.sin(ph) * Math.sin(th)) - 5); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        this.decor.add(new THREE.Points(g, new THREE.PointsMaterial({ color: c1, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 0.9, map: glowTexture(), depthWrite: false, blending: THREE.AdditiveBlending })));
        break;
      }
      case 'spotlight': {
        const m = new THREE.Mesh(new THREE.ConeGeometry(5.5, 16, 64, 1, true), new THREE.MeshBasicMaterial({ color: mulColor(c1, 1), transparent: true, opacity: 0.08, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.position.set(0, 7, -1); this.decor.add(m); break;
      }
    }
  }

  private rebuildFloor(s: SceneSettings) {
    const f = s.floor;
    this.podium.clear();
    this.floorMat?.dispose(); this.floorMat = null;
    this.floor.visible = f.type !== 'none'; this.floor.position.y = this.floorY;
    const env = this.envRT?.texture ?? null;
    const reflective = (f.type === 'glossy' || f.type === 'marble') && !this.transparentExport;
    if (f.type === 'none') { this.mirror.visible = false; return; }
    if (f.type === 'shadow' || this.transparentExport) {
      this.floorMat = new THREE.ShadowMaterial({ opacity: s.shadow.on ? s.shadow.opacity : 0, color: s.shadow.color || '#000000' });
    } else if (f.type === 'podium') {
      this.floorMat = new THREE.ShadowMaterial({ opacity: s.shadow.on ? s.shadow.opacity : 0, color: s.shadow.color || '#000000' });
      const size = this.bbox.getSize(new THREE.Vector3()); const R = Math.max(2.4, size.x * 0.52);
      const mat = new THREE.MeshPhysicalMaterial({ color: f.color, metalness: 1, roughness: f.roughness, clearcoat: 0.5, envMap: env, envMapIntensity: 1.5 });
      const tier = (r: number, h: number, y: number) => {
        const prof = [[0, 0], [r, 0], [r + 0.02, 0.04], [r + 0.02, h - 0.06], [r - 0.04, h], [0, h]].map(([x, yy]) => new THREE.Vector2(x, yy));
        const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 128), mat); m.position.y = y; m.castShadow = true; m.receiveShadow = true; this.podium.add(m);
      };
      tier(R * 1.2, 0.35, this.floorY - 0.7); tier(R, 0.35, this.floorY - 0.35);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.94, R * 0.94, 0.02, 128), new THREE.MeshPhysicalMaterial({ color: f.color, metalness: 1, roughness: Math.max(0.05, f.roughness * 0.5), envMap: env, clearcoat: 1 }));
      top.position.y = this.floorY - 0.01; top.receiveShadow = true; this.podium.add(top);
    } else {
      const refl = reflective ? f.reflect : 0;
      const m = new THREE.MeshPhysicalMaterial({
        color: f.color, roughness: f.roughness, metalness: f.type === 'concrete' ? 0 : 0.15, envMap: env, envMapIntensity: f.type === 'concrete' ? 0.25 : 1,
        transparent: true, opacity: Math.max(0.05, 1 - refl * 0.9), alphaMap: fadeTexture(), clearcoat: f.type === 'concrete' ? 0 : 0.6,
      });
      if (f.type === 'marble') { const t = marbleTexture().clone(); t.repeat.set(5, 5); t.needsUpdate = true; m.map = t; }
      if (f.type === 'concrete') { const t = concreteTexture().clone(); t.repeat.set(7, 7); t.needsUpdate = true; m.map = t; m.bumpMap = t; m.bumpScale = 2; m.opacity = 1; }
      this.floorMat = m;
    }
    this.floor.material = this.floorMat!; this.floor.visible = true;
    // mirror reflections
    this.mirror.clear();
    this.mirror.visible = reflective && f.reflect > 0.02;
    if (this.mirror.visible) {
      for (const lo of this.objs.values()) if (lo.group.visible && (lo.kind === 'text' || lo.kind === 'shape' || lo.kind === 'object' || lo.kind === 'logo')) {
        const cl = lo.group.clone(true);
        cl.traverse((o) => {
          o.castShadow = false; o.receiveShadow = false;
          const m = o as THREE.Mesh; if (!m.isMesh) return;
          const orig = m.material as THREE.Material | THREE.Material[];
          const conv = (mt: THREE.Material) => {
            const c = mt.clone() as THREE.MeshPhysicalMaterial;
            c.envMapIntensity = (c.envMapIntensity ?? 1) * 0.35; c.roughness = Math.max(0.3, c.roughness ?? 0.5);
            c.transparent = true; c.opacity = (c.opacity ?? 1) * 0.42; c.depthWrite = false;
            return c;
          };
          m.material = Array.isArray(orig) ? orig.map(conv) : conv(orig);
        });
        this.mirror.add(cl);
      }
      this.mirror.position.y = 2 * this.floorY - 0.001; this.mirror.scale.y = -1;
    }
  }

  // ---------- layers ----------
  private createObj(l: Layer): LayerObj {
    const mk = () => new THREE.MeshPhysicalMaterial();
    const casingMat = new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, roughness: 0.04, metalness: 0, clearcoat: 1 });
    return { id: l.id, group: new THREE.Group(), mats: [mk(), mk(), mk()], casingMat, geoSig: '', matSig: '', pending: false, kind: l.kind, texKey: '' };
  }
  private removeObj(lo: LayerObj) {
    this.world.remove(lo.group);
    lo.mesh?.geometry.dispose(); lo.casing?.geometry.dispose();
    lo.mats.forEach((m) => m.dispose()); lo.casingMat.dispose(); lo.artMat?.dispose();
    lo.extra?.traverse((o) => { const sp = o as THREE.Sprite; (sp.material as THREE.Material | undefined)?.dispose?.(); });
  }

  private geoSig(l: Layer): string {
    switch (l.kind) {
      case 'text': { const d = findFont(l.text.fontId); return JSON.stringify([l.text, nearestWeight(d, l.text.weight), l.geo, l.deform, fontsRevision]); }
      case 'shape': return JSON.stringify([l.iconId ?? l.shapeType, l.geo, l.deform]);
      case 'logo': return JSON.stringify([l.logo.src?.length ?? 0, l.logo.mode, l.logo.threshold, l.logo.detail, l.logo.simplify, l.logo.smooth, l.logo.bgKey, l.geo, l.deform, l.text.size]);
      case 'object': return l.objectType;
      case 'decoration': return JSON.stringify(l.deco);
      default: return l.light.type;
    }
  }

  private rebuildGeometry(lo: LayerObj, l: Layer) {
    lo.pending = false;
    lo.mesh?.geometry.dispose(); lo.casing?.geometry.dispose();
    if (lo.mesh) lo.group.remove(lo.mesh); if (lo.casing) lo.group.remove(lo.casing); if (lo.extra) lo.group.remove(lo.extra);
    lo.mesh = lo.casing = lo.extra = undefined; lo.built = undefined; lo.artTexKey = undefined;
    try {
      if (l.kind === 'text' || l.kind === 'shape') {
        let shapes: THREE.Shape[]; let size = 1;
        if (l.kind === 'text') {
          if (!fontsAvailable(l.text.fontId, l.text.weight)) {
            lo.pending = true;
            ensureFont(l.text.fontId, l.text.weight).then(() => { if (this.project && !this.disposed) { this.sig = { ...this.sig }; this.setProject(this.project); } });
            return;
          }
          shapes = layoutText(l.text).shapes; size = l.text.size;
        } else shapes = l.iconId ? iconShapes(l.iconId) : makeShapes(l.shapeType);
        if (l.kind === 'shape' && !shapes.length) return;
        if (!shapes.length) return;
        const b = buildExtruded(shapes, l.geo, l.deform, size);
        lo.built = b;
        const mesh = new THREE.Mesh(b.geometry, lo.mats); mesh.castShadow = true; mesh.userData.layerId = l.id; lo.mesh = mesh; lo.group.add(mesh);
        if (l.geo.casing) { const cm = new THREE.Mesh(makeCasing(b.geometry, l.geo.casingThickness * size), lo.casingMat); cm.userData.layerId = l.id; lo.casing = cm; lo.group.add(cm); }
      } else if (l.kind === 'logo') {
        const lg = l.logo;
        if (!lg.src) return;
        if (lg.mode === 'flat') {
          if (!getLogoImage(lg.src, () => { if (this.project && !this.disposed) { this.sig = { ...this.sig }; this.setProject(this.project!); } })) { lo.pending = true; return; }
          if (!lo.artMat) lo.artMat = new THREE.MeshPhysicalMaterial();
          const asp = logoAspect(lg.src);
          const k0 = l.text.size / 2;
          const geo = new THREE.PlaneGeometry(2 * k0, (2 * k0) / asp);
          const mesh = new THREE.Mesh(geo, lo.artMat);
          mesh.castShadow = true; mesh.userData.layerId = l.id; lo.mesh = mesh; lo.group.add(mesh);
          lo.built = { geometry: geo, width: 2 * k0, height: (2 * k0) / asp, depth: 0.01, tris: 2, contours: [] };
          lo.artTexKey = 'flat:' + lg.src.slice(-28) + ':' + lg.src.length;
          return;
        }
        const shapes = logoShapes(lg, () => { if (this.project && !this.disposed) { this.sig = { ...this.sig }; this.setProject(this.project!); } });
        if (shapes === null) { lo.pending = true; return; }
        if (!shapes.length) return;
        const size = l.text.size;
        const b = buildExtruded(shapes, l.geo, l.deform, size);
        // logoShapes() are authored at a base of 2 units; scale to the text size so depth/bevel match text layers
        const k = size / 2;
        b.geometry.scale(k, k, 1);
        b.width *= k; b.height *= k;
        b.contours = b.contours.map((c) => c.map((p) => p.clone().multiplyScalar(k)));
        lo.built = b;
        const useArt = lg.artFace;
        if (useArt && !lo.artMat) lo.artMat = new THREE.MeshPhysicalMaterial();
        const mesh = new THREE.Mesh(b.geometry, useArt ? lo.mats[1] : lo.mats);
        mesh.castShadow = true; mesh.userData.layerId = l.id; lo.mesh = mesh; lo.group.add(mesh);
        if (l.geo.casing) { const cm = new THREE.Mesh(makeCasing(b.geometry, l.geo.casingThickness * size), lo.casingMat); cm.userData.layerId = l.id; lo.casing = cm; lo.group.add(cm); }
      } else if (l.kind === 'object') {
        const mesh = new THREE.Mesh(makePrimitive(l.objectType), lo.mats[0]); mesh.castShadow = true; mesh.userData.layerId = l.id; lo.mesh = mesh; lo.group.add(mesh);
      } else if (l.kind === 'decoration') {
        const g = new THREE.Group(); const r = seeded(l.deco.seed); const d = l.deco;
        const tex = d.type === 'sparkles' ? starTexture() : glowTexture();
        const mat = new THREE.SpriteMaterial({ map: tex, color: d.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: d.type === 'bokeh' ? 0.4 : d.type === 'dust' ? 0.6 : 1 });
        for (let i = 0; i < d.count; i++) {
          const sp = new THREE.Sprite(mat); const k = d.type === 'dust' ? 0.15 : d.type === 'bokeh' ? 0.5 + r() * 1.4 : 0.4 + r() * 0.9;
          sp.scale.setScalar(d.size * k); sp.position.set((r() - 0.5) * d.spread * 1.8, (r() - 0.5) * d.spread * 0.9, (r() - 0.3) * d.spread * 0.5); sp.userData.layerId = l.id; g.add(sp);
        }
        lo.extra = g; lo.group.add(g);
      } else {
        const light = l.light.type === 'spot' ? new THREE.SpotLight(l.light.color, l.light.intensity, 0, 0.6, 0.5, 2) : new THREE.PointLight(l.light.color, l.light.intensity, 0, 2);
        lo.extra = light; lo.group.add(light);
        if (light instanceof THREE.SpotLight) { light.target.position.set(0, 0, -5); lo.group.add(light.target); }
      }
    } catch (e) { console.error('geometry build failed', e); }
    lo.matSig = ''; lo.texKey = '';
  }

  /** 3D logo: the artwork is mapped onto the front faces (uv0 = normalised bounding box), metallic material on the extruded walls */
  private applyLogoArt(lo: LayerObj, l: Layer, s: SceneSettings) {
    const lg = l.logo; if (!lg.src) return;
    if (!lo.artMat) lo.artMat = new THREE.MeshPhysicalMaterial();
    const m = l.mat; const env = s.envIntensity; const op = m.opacity * l.opacity;
    let am = lo.artMat;
    if (am.map && am.map.userData.src !== lg.src) { am.map = null; }
    const cached = texCacheGet(lg.src);
    if (cached) { cached.userData.src = lg.src; am.map = cached; }
    else {
      logoTextureAsync(lg.src).then((t) => {
        if (!t || this.disposed) return;
        t.userData.src = lg.src;
        const lo2 = this.objs.get(l.id); if (!lo2?.artMat) return;
        lo2.artMat.map = t; lo2.artMat.needsUpdate = true; this.dirty = true;
      });
    }
    am.color.set('#ffffff'); am.metalness = lg.mode === 'flat' ? Math.min(m.metalness, 0.35) : 0.25;
    am.roughness = Math.max(0.12, m.roughness); am.clearcoat = Math.max(m.clearcoat, m.shine ?? 0); am.clearcoatRoughness = m.clearcoatRoughness;
    am.envMapIntensity = m.reflection * env * 0.8; am.envMap = this.envRT?.texture ?? null;
    am.transparent = op < 0.999 || lg.mode === 'flat'; am.opacity = op; am.side = lg.mode === 'flat' ? THREE.DoubleSide : THREE.FrontSide;
    am.iridescence = m.iridescence; am.sheen = m.sheen; am.sheenColor.set(m.sheenColor); am.specularIntensity = m.specular;
    am.emissive.set(m.emissive); am.emissiveIntensity = m.emissiveIntensity * 0.6;
    am.needsUpdate = true;
    if (lo.mesh) {
      if (lg.mode === 'flat') lo.mesh.material = am;
      else { lo.mesh.material = [am, lo.mats[1], lo.mats[2]]; }
    }
  }

  private updateObj(lo: LayerObj, l: Layer, idx: number) {
    lo.kind = l.kind;
    const gs = this.geoSig(l);
    if (lo.pending && l.kind === 'text' && !fontsAvailable(l.text.fontId, l.text.weight)) void ensureFont(l.text.fontId, l.text.weight); // nudge a stalled font fetch
    if (gs !== lo.geoSig || (lo.pending && (l.kind === 'logo' ? isLogoReady(l.logo) : fontsAvailable(l.text.fontId, l.text.weight)))) { lo.geoSig = gs; this.rebuildGeometry(lo, l); this.setEnv(lo); }
    const s = this.project!.scene;
    const ms = JSON.stringify([l.mat, l.opacity, s.envIntensity, l.geo.casing, l.geo.casingColor, l.geo.casingOpacity, l.kind === 'logo' ? [srcTail(l.logo.src), l.logo.mode, l.logo.artFace] : 0, l.kind === 'shape' ? l.iconId : 0]);
    if (ms !== lo.matSig) { lo.matSig = ms; this.applyMaterials(lo, l, s); if (l.kind === 'logo') this.applyLogoArt(lo, l, s); }
    if (l.kind === 'light' && lo.extra) { const li = lo.extra as THREE.PointLight; li.color.set(l.light.color); li.intensity = l.light.intensity * l.opacity; }
    if (l.kind === 'decoration' && lo.extra) lo.extra.traverse((o) => { const sp = o as THREE.Sprite; if (sp.isSprite) { sp.material.color.set(l.deco.color); } });
    lo.group.position.fromArray(l.pos); lo.group.rotation.set(rad(l.rot[0]), rad(l.rot[1]), rad(l.rot[2]), 'XYZ'); lo.group.scale.fromArray(l.scale);
    lo.group.visible = l.visible;
    if (lo.mesh) lo.mesh.renderOrder = idx;
  }

  private applyMaterials(lo: LayerObj, l: Layer, s: SceneSettings) {
    const m = l.mat; const env = s.envIntensity;
    const op = m.opacity * l.opacity; const transparent = op < 0.999;
    const pat = m.texture === 'custom' && m.customNormal ? 'custom:' + m.customNormal : m.texture;
    if (pat !== lo.texKey) {
      lo.texKey = pat; lo.normalTex = lo.roughTex = undefined;
      if (m.texture === 'custom' && m.customNormal) lo.normalTex = getCustomNormal(m.customNormal, () => { this.dirty = true; }).clone();
      else { const ps = getPattern(m.texture); if (ps) { lo.normalTex = ps.normal.clone(); if (ps.rough) lo.roughTex = ps.rough.clone(); } }
      for (const t of [lo.normalTex, lo.roughTex]) if (t) { t.channel = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
    }
    const rep = Math.max(0.05, m.textureScale) * 2;
    lo.normalTex?.repeat.set(rep, rep); lo.roughTex?.repeat.set(rep, rep);
    const gradMap = m.gradientOn ? gradientTexture(m.gradient, m.gradientAngle) : null;
    let albedo = m.customAlbedo ? getCustomAlbedo(m.customAlbedo, () => { this.dirty = true; }).clone() : null;
    // real photo-scanned PBR sets: albedo + normal + roughness replace the procedural maps
    const pbrId = m.pbr ?? null;
    if (pbrId) ensurePbr(pbrId, () => { this.dirty = true; });
    const pm = pbrMaps(pbrId);
    if (pbrId && !pm) { lo.normalTex = lo.roughTex = undefined; albedo = null; }
    if (pm && pbrId) {
      const def = pbrDef(pbrId)!;
      const r2 = rep * (def.repeat || 1) * 0.5;
      if (pm.albedo) { albedo = pm.albedo.clone(); albedo.needsUpdate = true; }
      if (pm.normal) { lo.normalTex = pm.normal.clone(); lo.normalTex.channel = 1; lo.normalTex.needsUpdate = true; lo.normalTex.repeat.set(r2, r2); }
      if (pm.rough) { lo.roughTex = pm.rough.clone(); lo.roughTex.channel = 1; lo.roughTex.needsUpdate = true; lo.roughTex.repeat.set(r2, r2); }
    }
    if (albedo) { const ar = pm && pbrId ? rep * (pbrDef(pbrId)!.repeat || 1) * 0.5 : rep; albedo.channel = 0; albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping; albedo.needsUpdate = true; albedo.repeat.set(ar, ar); }
    const cols = [m.faceColor, m.sideColor, m.rimColor];
    lo.mats.forEach((mt, i) => {
      mt.color.set(albedo ? '#ffffff' : m.gradientOn && i !== 1 ? '#ffffff' : cols[i]);
      mt.map = albedo ?? (i === 1 ? null : gradMap);
      const sh = m.shine ?? 0; mt.metalness = m.metalness; mt.roughness = m.roughness; mt.clearcoat = Math.max(m.clearcoat, sh); mt.clearcoatRoughness = m.clearcoatRoughness * (1 - sh * 0.7);
      mt.envMapIntensity = m.reflection * env; mt.specularIntensity = m.specular;
      mt.transmission = m.transmission; mt.ior = m.ior; mt.thickness = m.thickness * 2;
      mt.iridescence = m.iridescence; mt.iridescenceIOR = 1.3; mt.iridescenceThicknessRange = [120, 120 + 520 * m.iridescence];
      mt.sheen = m.sheen ?? 0; mt.sheenColor.set(m.sheenColor ?? '#ffffff'); mt.sheenRoughness = m.sheenRoughness ?? 0.5;
      mt.anisotropy = m.anisotropy ?? 0; mt.anisotropyRotation = rad(m.anisotropyRotation ?? 0);
      mt.specularColor.set(m.specularTint ?? '#ffffff'); mt.dispersion = m.dispersion ?? 0;
      mt.attenuationColor.set(m.tint ?? '#ffffff'); mt.attenuationDistance = (m.tintDistance ?? 0) > 0 ? m.tintDistance : Infinity;
      mt.opacity = op; mt.transparent = transparent; mt.depthWrite = op > 0.6;
      if (i === 0) { mt.emissive.set(m.emissive); mt.emissiveIntensity = m.emissiveIntensity; }
      else { mt.emissive.set(i === 1 ? m.sideColor : m.rimColor); mt.emissiveIntensity = m.emissiveIntensity * m.sideGlow; if (m.emissiveIntensity <= 0) mt.emissive.set('#000000'); }
      mt.normalMap = lo.normalTex ?? null; mt.normalScale.set(m.textureStrength * 1.4, m.textureStrength * 1.4);
      mt.roughnessMap = lo.roughTex ?? null;
      mt.needsUpdate = true;
    });
    const cm = lo.casingMat; cm.color.set(l.geo.casingColor); cm.opacity = l.geo.casingOpacity * l.opacity; cm.envMapIntensity = 2 * env; cm.needsUpdate = true;
  }

  private computeBounds() {
    const b = new THREE.Box3(); let any = false;
    for (const lo of this.objs.values()) if (lo.group.visible && (lo.kind === 'text' || lo.kind === 'shape' || lo.kind === 'object' || lo.kind === 'logo') && lo.mesh) {
      lo.group.updateMatrixWorld(true); b.expandByObject(lo.group); any = true;
    }
    if (!any || b.isEmpty()) { b.set(new THREE.Vector3(-3, -1, -0.5), new THREE.Vector3(3, 1, 0.5)); }
    this.bbox.copy(b); this.floorY = b.min.y - 0.04;
  }

  private afterLayers(s: SceneSettings) {
    this.computeBounds();
    const sph = this.bbox.getBoundingSphere(new THREE.Sphere()); const r = sph.radius * 1.5 + 2;
    for (const l of [this.lights.key, this.lights.contact]) {
      const cam = l.shadow.camera; cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 1; cam.far = 80; cam.updateProjectionMatrix();
    }
    this.lights.key.target.position.copy(sph.center); this.lights.contact.target.position.copy(sph.center);
    this.lights.contact.position.set(sph.center.x, 20, sph.center.z + 0.001);
    this.grid.position.y = this.floorY;
    this.rebuildFloor(s);
    this.decor.position.y = this.floorY + 1; this.decor.position.x = sph.center.x;
    this.positionFx(s);
    this.updateSelection();
  }

  private updateSelection() {
    const lo = this.selected ? this.objs.get(this.selected) : undefined;
    if (!lo || !lo.group.visible || this.exporting) { this.selBox.visible = false; return; }
    lo.group.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(lo.group);
    if (b.isEmpty()) { this.selBox.visible = false; return; }
    this.selBox.box.copy(b); this.selBox.visible = true;
  }

  // ---------- interaction ----------
  private pick(e: PointerEvent): { id: string; point: THREE.Vector3 } | null {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const targets: THREE.Object3D[] = [];
    for (const lo of this.objs.values()) if (lo.group.visible) targets.push(lo.group);
    const hits = this.ray.intersectObjects(targets, true);
    for (const h of hits) { let o: THREE.Object3D | null = h.object; while (o && !o.userData.layerId) o = o.parent; if (o) return { id: o.userData.layerId as string, point: h.point }; }
    return null;
  }
  private onDown = (e: PointerEvent) => {
    this.downXY = [e.clientX, e.clientY]; this.moved = false;
    if (this.tool === 'move' && e.button === 0) {
      const hit = this.pick(e); const l = hit && this.project?.layers.find((x) => x.id === hit.id);
      if (hit && l && !l.locked) {
        this.events.onSelect?.(hit.id);
        const n = this.camera.getWorldDirection(new THREE.Vector3());
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, hit.point);
        this.dragging = { id: hit.id, plane, off: hit.point.clone().sub(new THREE.Vector3(...l.pos)), start: [...l.pos] as Vec3 };
        if (this.controls) this.controls.enabled = false;
      }
    }
  };
  private onMove = (e: PointerEvent) => {
    if (this.downXY && Math.hypot(e.clientX - this.downXY[0], e.clientY - this.downXY[1]) > 4) this.moved = true;
    if (!this.dragging) return;
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const p = new THREE.Vector3();
    if (this.ray.ray.intersectPlane(this.dragging.plane, p)) {
      p.sub(this.dragging.off);
      this.events.onMove?.(this.dragging.id, [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]);
    }
  };
  private onUp = (e: PointerEvent) => {
    if (this.dragging) { this.dragging = null; if (this.controls) this.controls.enabled = true; }
    else if (this.downXY && !this.moved && e.target === this.canvas) { const hit = this.pick(e); if (hit) this.events.onSelect?.(hit.id); }
    this.downXY = null;
  };

  // ---------- render ----------
  private usePost() { const f = this.project?.scene.fx; return !!f && (f.bloom.on || f.neon.on || f.ao.on || !!f.vignette?.on || !!f.grain?.on || !!f.aberration?.on); }
  renderNow() {
    const s = this.project?.scene;
    if (s && s.fx.sweep.on) this.positionFx(s);
    if (this.composer && this.passes?.finish) this.passes.finish.uniforms.time.value = (performance.now() * 0.001) % 100;
    if (this.autoRotate) this.world.rotation.y += 0.006; else if (!this.exporting && this.world.rotation.y !== 0 && !this.keepRotation) this.world.rotation.y = 0;
    this.renderer.info.reset();
    if (this.usePost() && this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }
  private keepRotation = false;
  private shadowHi = false;
  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (this.controls?.update()) this.dirty = true;
    if (!this.dirty && !this.animating && !this.autoRotate) return;
    this.dirty = false; this.renderNow();
    this.frames++; const now = performance.now();
    if (now - this.lastStat > 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.lastStat)); this.frames = 0; this.lastStat = now;
      this.events.onStats?.({ fps: this.fps, tris: this.renderer.info.render.triangles, draws: this.renderer.info.render.calls });
    }
  };

  /** Rendered PNG data URL (used for thumbnails) */
  snapshot(w: number, h: number): string {
    this.setSize(w, h, 1); this.fit(1.12); this.renderNow();
    return this.canvas.toDataURL('image/png');
  }

  // ---------- export ----------
  private transparentExport = false;
  maxSize(): number { const gl = this.renderer.getContext(); return Math.min(this.renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, 8192); }

  private msaa = 4;
  private setMSAA(n: number) {
    if (!this.composer || this.msaa === n) return;
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) { rt.samples = n; rt.dispose(); }
    this.msaa = n;
  }
  private checkGL() { if (this.renderer.getContext().isContextLost()) throw new Error('The GPU ran out of memory for this size — choose a smaller export size.'); }

  private beginExport(w: number, h: number, transparent: boolean) {
    const saved = { w: this.w, h: this.h, pr: this.pr, fov: this.camera.fov, aspect: this.camera.aspect };
    this.exporting = true; this.transparentExport = transparent;
    const tanH = Math.tan(rad(this.camera.fov) / 2) * this.camera.aspect;
    this.camera.fov = (Math.atan(tanH / (w / h)) * 2 * 180) / Math.PI;
    this.helpers.visible = false; this.selBox.visible = false;
    this.w = w; this.h = h; this.pr = 1;
    this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (w * h > 3.5e6) this.setMSAA(0); // large frames are already sharp — keeps GPU memory bounded
    if (this.composer) { this.composer.setPixelRatio(1); this.composer.setSize(w, h); }
    this.sig.bg = ''; this.updateBackground();
    if (this.project) this.rebuildFloor(this.project.scene);
    return saved;
  }
  private endExport(saved: { w: number; h: number; pr: number; fov: number; aspect: number }) {
    this.exporting = false; this.transparentExport = false; this.helpers.visible = true; this.setMSAA(4);
    this.camera.fov = saved.fov; this.pr = saved.pr; this.renderer.setPixelRatio(saved.pr);
    this.setSize(saved.w, saved.h, saved.pr);
    this.sig.bg = ''; this.updateBackground();
    if (this.project) { this.rebuildFloor(this.project.scene); this.positionFx(this.project.scene); }
    this.updateSelection(); this.dirty = true;
  }

  private copyCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(this.canvas, 0, 0); return c;
  }

  /** Renders with real alpha: pass A (glow over black) + pass B (pure coverage) → un-premultiplied RGBA, no white fringes */
  private captureTransparent(only?: string): HTMLCanvasElement {
    const hidden: THREE.Object3D[] = [];
    if (only) for (const [id, lo] of this.objs) if (id !== only && lo.group.visible) { lo.group.visible = false; hidden.push(lo.group); }
    this.decor.visible = false; this.mirror.visible = false;
    const bgPrev = this.scene.background;
    this.scene.background = new THREE.Color(0x000000); this.renderer.setClearColor(0x000000, 1);
    this.keepRotation = true;
    const fin = this.composer ? this.passes.finish : null; const finWas = fin ? fin.enabled : false; if (fin) fin.enabled = false; // grain/vignette would pollute alpha
    if (this.usePost() && this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    if (fin) fin.enabled = finWas;
    const A = this.copyCanvas();
    this.scene.background = null; this.renderer.setClearColor(0x000000, 0);
    this.renderer.render(this.scene, this.camera);
    const B = this.copyCanvas();
    this.scene.background = bgPrev; this.keepRotation = false;
    hidden.forEach((g) => { g.visible = true; }); this.decor.visible = true;
    const ctxA = A.getContext('2d')!, ctxB = B.getContext('2d')!;
    const a = ctxA.getImageData(0, 0, this.w, this.h), b = ctxB.getImageData(0, 0, this.w, this.h);
    const ad = a.data, bd = b.data;
    for (let i = 0; i < ad.length; i += 4) {
      const m = Math.max(ad[i], ad[i + 1], ad[i + 2]) / 255; const alpha = Math.max(bd[i + 3] / 255, m);
      if (alpha <= 0.0005) { ad[i] = ad[i + 1] = ad[i + 2] = ad[i + 3] = 0; continue; }
      ad[i] = Math.min(255, ad[i] / alpha); ad[i + 1] = Math.min(255, ad[i + 1] / alpha); ad[i + 2] = Math.min(255, ad[i + 2] / alpha); ad[i + 3] = alpha * 255;
    }
    ctxA.putImageData(a, 0, 0);
    return A;
  }

  // ---------- staged (async) export: yields to the UI between passes so a progress bar / cancel button stays live ----------
  async renderCanvasStaged(w: number, h: number, transparent: boolean, only?: string, stage?: (pct: number, label: string) => Promise<void>): Promise<HTMLCanvasElement> {
    const lim = this.maxSize(); w = Math.min(w, lim); h = Math.min(h, lim);
    await stage?.(6, 'Preparing render target…');
    const saved = this.beginExport(w, h, transparent);
    try {
      if (transparent) { const c = await this.captureTransparentStaged(only, stage); this.checkGL(); return c; }
      await stage?.(30, 'Rendering 3D frame…');
      this.keepRotation = true;
      if (this.scene.background === null) { this.scene.background = new THREE.Color('#0d0d12'); this.renderer.setClearColor(0x0d0d12, 1); }
      this.renderNow(); this.keepRotation = false; this.checkGL();
      await stage?.(88, 'Copying pixels…');
      return this.copyCanvas();
    } finally { this.endExport(saved); }
  }
  async captureTransparentStaged(only?: string, stage?: (pct: number, label: string) => Promise<void>): Promise<HTMLCanvasElement> {
    const hidden: THREE.Object3D[] = [];
    if (only) for (const [id, lo] of this.objs) if (id !== only && lo.group.visible) { lo.group.visible = false; hidden.push(lo.group); }
    this.decor.visible = false; this.mirror.visible = false;
    const bgPrev = this.scene.background;
    this.scene.background = new THREE.Color(0x000000); this.renderer.setClearColor(0x000000, 1);
    this.keepRotation = true;
    const fin = this.composer ? this.passes.finish : null; const finWas = fin ? fin.enabled : false; if (fin) fin.enabled = false;
    await stage?.(24, 'Pass 1/2 · lighting & glow…');
    if (this.usePost() && this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    if (fin) fin.enabled = finWas;
    const A = this.copyCanvas();
    await stage?.(58, 'Pass 2/2 · alpha matte…');
    this.scene.background = null; this.renderer.setClearColor(0x000000, 0);
    this.renderer.render(this.scene, this.camera);
    const B = this.copyCanvas();
    this.scene.background = bgPrev; this.keepRotation = false;
    hidden.forEach((g) => { g.visible = true; }); this.decor.visible = true;
    await stage?.(80, 'Un-premultiplying true alpha…');
    const ctxA = A.getContext('2d')!, ctxB = B.getContext('2d')!;
    const a = ctxA.getImageData(0, 0, this.w, this.h), b = ctxB.getImageData(0, 0, this.w, this.h);
    const ad = a.data, bd = b.data;
    for (let i = 0; i < ad.length; i += 4) {
      const m = Math.max(ad[i], ad[i + 1], ad[i + 2]) / 255; const alpha = Math.max(bd[i + 3] / 255, m);
      if (alpha <= 0.0005) { ad[i] = ad[i + 1] = ad[i + 2] = ad[i + 3] = 0; continue; }
      ad[i] = Math.min(255, ad[i] / alpha); ad[i + 1] = Math.min(255, ad[i + 1] / alpha); ad[i + 2] = Math.min(255, ad[i + 2] / alpha); ad[i + 3] = alpha * 255;
    }
    ctxA.putImageData(a, 0, 0);
    return A;
  }
  async turntableStaged(frames: number, cell: number, stage?: (pct: number, label: string) => Promise<void>): Promise<HTMLCanvasElement> {
    const cols = Math.ceil(Math.sqrt(frames)), rows = Math.ceil(frames / cols);
    const out = document.createElement('canvas'); out.width = cols * cell; out.height = rows * cell;
    const ctx = out.getContext('2d')!;
    const saved = this.beginExport(cell, cell, true);
    const rot0 = this.world.rotation.y;
    try {
      for (let i = 0; i < frames; i++) {
        this.world.rotation.y = (i / frames) * Math.PI * 2;
        await stage?.(8 + (i / frames) * 86, `Rendering turntable frame ${i + 1}/${frames}…`);
        const f = await this.captureTransparentStaged();
        ctx.drawImage(f, (i % cols) * cell, Math.floor(i / cols) * cell);
      }
    } finally { this.world.rotation.y = rot0; this.endExport(saved); }
    return out;
  }

  renderCanvas(w: number, h: number, transparent: boolean, only?: string): HTMLCanvasElement {
    const lim = this.maxSize(); w = Math.min(w, lim); h = Math.min(h, lim);
    const saved = this.beginExport(w, h, transparent);
    try {
      if (transparent) { const c = this.captureTransparent(only); this.checkGL(); return c; }
      this.keepRotation = true;
      if (this.scene.background === null) { this.scene.background = new THREE.Color('#0d0d12'); this.renderer.setClearColor(0x0d0d12, 1); }
      this.renderNow(); this.keepRotation = false; this.checkGL();
      return this.copyCanvas();
    } finally { this.endExport(saved); }
  }

  layerList(): { id: string; name: string }[] { return (this.project?.layers ?? []).filter((l) => l.visible && l.kind !== 'light').map((l) => ({ id: l.id, name: l.name })); }

  /** Turntable: N frames around Y, transparent, laid out in a grid */
  turntable(frames: number, cell: number): HTMLCanvasElement {
    const cols = Math.ceil(Math.sqrt(frames)), rows = Math.ceil(frames / cols);
    const out = document.createElement('canvas'); out.width = cols * cell; out.height = rows * cell;
    const ctx = out.getContext('2d')!;
    const saved = this.beginExport(cell, cell, true);
    const rot0 = this.world.rotation.y;
    try {
      for (let i = 0; i < frames; i++) {
        this.world.rotation.y = (i / frames) * Math.PI * 2;
        const f = this.captureTransparent();
        ctx.drawImage(f, (i % cols) * cell, Math.floor(i / cols) * cell);
      }
    } finally { this.world.rotation.y = rot0; this.endExport(saved); }
    return out;
  }

  exportOBJ(): string { this.world.updateMatrixWorld(true); const g = new THREE.Group(); this.world.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.parent && o.parent.visible) g.add((o as THREE.Mesh).clone()); }); g.children.forEach((c, i) => { c.name = 'part_' + i; });
    const tmp = new THREE.Group(); this.world.children.forEach((lg) => { if (!lg.visible) return; lg.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const c = new THREE.Mesh(m.geometry); c.name = (this.project?.layers.find((l) => l.id === m.userData.layerId)?.name ?? 'layer').replace(/\s+/g, '_'); m.updateWorldMatrix(true, false); c.applyMatrix4(m.matrixWorld); tmp.add(c); } }); });
    return new OBJExporter().parse(tmp); }

  /** Flat vector outlines of the front faces projected through the current camera */
  vectorPaths(w: number, h: number): { d: string; fill: string; stroke: string; opacity: number }[] {
    const out: { d: string; fill: string; stroke: string; opacity: number }[] = [];
    this.camera.updateMatrixWorld(); const v = new THREE.Vector3();
    for (const l of this.project?.layers ?? []) {
      const lo = this.objs.get(l.id); if (!lo?.built || !l.visible) continue;
      lo.group.updateMatrixWorld(true);
      const zf = lo.built.depth / 2; let d = '';
      for (const c of lo.built.contours) {
        c.forEach((p, i) => {
          v.set(p.x, p.y, zf);
          if (hasDeform(l.deform)) deformPoint(v, l.deform, lo.built!.width, l.kind === 'text' || l.kind === 'logo' ? l.text.size : 1);
          v.applyMatrix4(lo.group.matrixWorld).project(this.camera);
          d += `${i ? 'L' : 'M'}${((v.x * 0.5 + 0.5) * w).toFixed(2)},${((-v.y * 0.5 + 0.5) * h).toFixed(2)}`;
        });
        d += 'Z';
      }
      out.push({ d, fill: l.mat.gradientOn ? l.mat.gradient[1] : l.mat.faceColor, stroke: l.mat.rimColor, opacity: l.opacity * l.mat.opacity });
    }
    return out;
  }

  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this.onMove); window.removeEventListener('pointerup', this.onUp);
    this.controls?.dispose(); this.renderer.dispose();
  }
}
