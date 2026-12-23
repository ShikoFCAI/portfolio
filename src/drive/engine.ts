import * as THREE from "three";
import {
  certifications,
  education,
  experiences,
  profile,
  projects,
  skillCategories,
} from "../data/resume";

/* ------------------------------------------------------------------ */
/*  Public types                                                       */
/* ------------------------------------------------------------------ */

export type Zone =
  | { kind: "welcome" }
  | { kind: "experience"; index: number }
  | { kind: "project"; index: number }
  | { kind: "skills" }
  | { kind: "education" }
  | { kind: "contact" };

export interface Telemetry {
  speed: number; // km/h-ish, for display
  boost: number; // 0..1 fuel
  boosting: boolean;
  drifting: boolean;
  airborne: boolean;
}

export interface DriveEvents {
  zone: (zone: Zone | null) => void;
  collect: (count: number, total: number) => void;
  telemetry: (t: Telemetry) => void;
  toast: (message: string) => void;
  finish: () => void;
  firstInput: () => void;
}

export type InputKey = "up" | "down" | "left" | "right" | "drift" | "boost";

/* ------------------------------------------------------------------ */
/*  World layout constants                                             */
/* ------------------------------------------------------------------ */

const WORLD = 170; // half-size of the playable square
const ROAD_HALF = 6;
const CROSS_Z = -55; // east-west road
const GATE_Z = -150; // "hire me" finish gate
const RAMP = { x0: -4, x1: 4, z0: 46, z1: 60, h: 3.2 };
const CAR_RADIUS = 1.3;
const GRAVITY = 22;

const FONT = '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif';

// Experience milestones placed chronologically up the career road.
const CAREER_STOPS = [
  { index: 2, z: -25, side: 1 }, // Augustus Media, 2022
  { index: 1, z: -92, side: -1 }, // Luftborn, 2024
  { index: 0, z: -124, side: 1 }, // NexGen, now
];

const PROJECT_XS = [35, 70, 105];
const SKILL_XS = [-35, -70, -105];

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function setFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  weight = 800,
) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (ctx.measureText(text).width > maxWidth && s > 10) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

interface CircleCollider {
  x: number;
  z: number;
  r: number;
}
interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Crate {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  awake: boolean;
  knocked: boolean;
}

interface Star {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  taken: boolean;
  phase: number;
}

interface ZoneArea {
  zone: Zone;
  x: number;
  z: number;
  r: number;
  color: string;
}

/* ------------------------------------------------------------------ */
/*  Tiny synth for engine hum + bleeps (opt-in)                        */
/* ------------------------------------------------------------------ */

class Sfx {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  enabled = false;

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on && !this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.osc = this.ctx.createOscillator();
      this.osc.type = "sawtooth";
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      this.osc.connect(filter).connect(this.gain).connect(this.ctx.destination);
      this.osc.start();
    }
    if (this.ctx) {
      if (on) void this.ctx.resume();
      this.gain?.gain.setTargetAtTime(on ? 0.045 : 0, this.ctx.currentTime, 0.05);
    }
  }

  engine(speed: number, throttle: number) {
    if (!this.ctx || !this.osc || !this.enabled) return;
    this.osc.frequency.setTargetAtTime(
      38 + Math.abs(speed) * 2.4 + throttle * 14,
      this.ctx.currentTime,
      0.06,
    );
  }

  blip(freq: number, dur = 0.12, type: OscillatorType = "sine", vol = 0.12) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 1.6, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  horn() {
    if (!this.ctx || !this.enabled) return;
    for (const f of [392, 494]) {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = "square";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.05, t);
      g.gain.setTargetAtTime(0, t + 0.28, 0.03);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + 0.45);
    }
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
  }
}

/* ------------------------------------------------------------------ */
/*  The game                                                           */
/* ------------------------------------------------------------------ */

export class DriveGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private raf = 0;
  private last = 0;
  private time = 0;
  private resizeObs: ResizeObserver;
  private sfx = new Sfx();

  private input: Record<InputKey, boolean> = {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    boost: false,
  };
  private gotFirstInput = false;

  // car state
  private car = {
    x: 0,
    y: 0,
    z: 10,
    heading: Math.PI,
    vx: 0,
    vz: 0,
    vy: 0,
    steer: 0,
    onGround: true,
    airTime: 0,
    fuel: 1,
    pitch: 0,
    roll: 0,
    bounce: 0,
  };
  private carRig!: {
    root: THREE.Group;
    body: THREE.Group;
    frontPivots: THREE.Object3D[];
    spinners: THREE.Object3D[];
    tail: THREE.MeshStandardMaterial;
    flame: THREE.Mesh;
    glow: THREE.Mesh;
  };

  private camMode = 0;
  private camPos = new THREE.Vector3(0, 6, 22);
  private camLook = new THREE.Vector3(0, 1, 0);
  private shake = 0;

  private circles: CircleCollider[] = [];
  private boxes: BoxCollider[] = [];
  private zones: ZoneArea[] = [];
  private currentZone: ZoneArea | null = null;
  private crates: Crate[] = [];
  private stars: Star[] = [];
  private collected = 0;
  private knocked = 0;
  private combo = 0;
  private comboTimer = 0;
  private pads: { mat: THREE.MeshBasicMaterial; phase: number }[] = [];

  private skid!: THREE.InstancedMesh;
  private skidIndex = 0;
  private skidTimer = 0;
  private dummy = new THREE.Object3D();

  private confetti!: THREE.Points;
  private confettiVel: Float32Array = new Float32Array(0);
  private confettiLife = 0;

  private minimap: HTMLCanvasElement;
  private mapCtx: CanvasRenderingContext2D | null;
  private mapTimer = 0;
  private telemetryTimer = 0;

  // adaptive quality: step down resolution, then shadows, on slow devices
  private perfFrames = 0;
  private perfTime = 0;
  private quality = 2;

  constructor(
    private container: HTMLElement,
    minimap: HTMLCanvasElement,
    private events: DriveEvents,
  ) {
    this.minimap = minimap;
    this.mapCtx = minimap.getContext("2d");

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);

    this.buildEnvironment();
    this.buildRoads();
    this.buildCar();
    this.buildWelcome();
    this.buildCareerRoad();
    this.buildProjects();
    this.buildSkills();
    this.buildCampus();
    this.buildFinish();
    this.buildRamp();
    this.buildScenery();
    this.buildStars();
    this.buildEffects();

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  /* ---------------- lifecycle ---------------- */

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min((now - this.last) / 1000, 1 / 20);
      this.last = now;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.adaptQuality(dt);
    };
    this.raf = requestAnimationFrame(loop);
    this.events.collect(0, this.stars.length);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.sfx.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
      for (const m of mats) {
        for (const v of Object.values(m)) {
          if (v instanceof THREE.Texture) v.dispose();
        }
        m.dispose();
      }
    });
    (this.scene.background as THREE.Texture | null)?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private adaptQuality(dt: number) {
    if (this.quality === 0 || document.hidden) return;
    this.perfFrames++;
    this.perfTime += dt;
    if (this.perfTime < 2.5) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfFrames = 0;
    this.perfTime = 0;
    if (fps >= 40) return;
    if (this.quality === 2) {
      this.renderer.setPixelRatio(1);
      this.resize();
    } else {
      this.renderer.shadowMap.enabled = false;
      this.moon.castShadow = false;
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m && !Array.isArray(m)) m.needsUpdate = true;
      });
    }
    this.quality--;
  }

  /* ---------------- public controls ---------------- */

  setInput(key: InputKey, on: boolean) {
    this.input[key] = on;
    if (on) this.markFirstInput();
  }

  setSound(on: boolean) {
    this.sfx.setEnabled(on);
  }

  horn() {
    this.sfx.horn();
  }

  toggleCamera() {
    this.camMode = (this.camMode + 1) % 3;
    return this.camMode;
  }

  resetCar() {
    Object.assign(this.car, {
      x: 0,
      y: 0,
      z: 10,
      heading: Math.PI,
      vx: 0,
      vz: 0,
      vy: 0,
      steer: 0,
      onGround: true,
      airTime: 0,
    });
  }

  teleport(zone: "career" | "projects" | "skills" | "campus" | "finish") {
    const spots = {
      career: { x: 0, z: -8, h: Math.PI },
      projects: { x: 18, z: CROSS_Z, h: Math.PI / 2 },
      skills: { x: -18, z: CROSS_Z, h: -Math.PI / 2 },
      campus: { x: 0, z: 14, h: 0 },
      finish: { x: 0, z: -128, h: Math.PI },
    };
    const s = spots[zone];
    this.resetCar();
    this.car.x = s.x;
    this.car.z = s.z;
    this.car.heading = s.h;
    this.camPos.set(s.x - Math.sin(s.h) * 10, 4.4, s.z - Math.cos(s.h) * 10);
    this.camLook.set(s.x + Math.sin(s.h) * 4, 1.2, s.z + Math.cos(s.h) * 4);
  }

  /* ---------------- input ---------------- */

  private keyMap: Record<string, InputKey> = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    Space: "drift",
    ShiftLeft: "boost",
    ShiftRight: "boost",
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const k = this.keyMap[e.code];
    if (k) {
      e.preventDefault();
      this.setInput(k, true);
      return;
    }
    if (e.code === "KeyR") this.resetCar();
    else if (e.code === "KeyC") this.toggleCamera();
    else if (e.code === "KeyH") this.horn();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const k = this.keyMap[e.code];
    if (k) {
      e.preventDefault();
      this.input[k] = false;
    }
  };

  private onBlur = () => {
    (Object.keys(this.input) as InputKey[]).forEach((k) => (this.input[k] = false));
  };

  private markFirstInput() {
    if (!this.gotFirstInput) {
      this.gotFirstInput = true;
      this.events.firstInput();
    }
  }

  private resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* ================================================================ */
  /*  World building                                                   */
  /* ================================================================ */

  private tex(
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    draw(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  private addCircle(x: number, z: number, r: number) {
    this.circles.push({ x, z, r });
  }

  private toWorld(x: number, z: number, rot: number, lx: number, lz: number) {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return { x: x + lx * c + lz * s, z: z - lx * s + lz * c };
  }

  private buildEnvironment() {
    // Dusk gradient sky as screen-space background
    this.scene.background = this.tex(16, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#050816");
      g.addColorStop(0.45, "#111842");
      g.addColorStop(0.68, "#3b1d6e");
      g.addColorStop(0.78, "#7c2d6b");
      g.addColorStop(1, "#1a1238");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    this.scene.fog = new THREE.Fog(0x241a4d, 90, 300);

    const hemi = new THREE.HemisphereLight(0x8b9cff, 0x1a1033, 1.35);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight(0xdcd6ff, 1.6);
    moon.position.set(-40, 80, 30);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera;
    sc.left = -45;
    sc.right = 45;
    sc.top = 45;
    sc.bottom = -45;
    sc.near = 1;
    sc.far = 220;
    moon.shadow.bias = -0.0005;
    this.scene.add(moon, moon.target);
    this.moon = moon;

    // Ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD * 2 + 200, WORLD * 2 + 200),
      new THREE.MeshStandardMaterial({ color: 0x141b33, roughness: 0.95 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new THREE.GridHelper(WORLD * 2, 68, 0x6d28d9, 0x312e81);
    const gm = grid.material as THREE.LineBasicMaterial;
    gm.transparent = true;
    gm.opacity = 0.22;
    grid.position.y = 0.005;
    this.scene.add(grid);

    // Stars in the sky
    const rand = mulberry32(7);
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(rand() * 0.85 + 0.12);
      const r = 520;
      pos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r + 20;
      pos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(
      sg,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 1.6,
        sizeAttenuation: false,
        fog: false,
        transparent: true,
        opacity: 0.8,
      }),
    );
    this.scene.add(stars);

    // Giant moon disc
    const moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(26, 48),
      new THREE.MeshBasicMaterial({ color: 0xf5d0fe, fog: false }),
    );
    moonDisc.position.set(-260, 150, -380);
    moonDisc.lookAt(0, 0, 0);
    this.scene.add(moonDisc);

    // Boundary: glowing posts
    const postGeo = new THREE.CylinderGeometry(0.25, 0.25, 3, 6);
    const postMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const per = Math.floor((WORLD * 2) / 10);
    const posts = new THREE.InstancedMesh(postGeo, postMat, per * 4);
    let k = 0;
    for (let i = 0; i < per; i++) {
      const t = -WORLD + i * 10;
      for (const [x, z] of [
        [t, -WORLD],
        [WORLD, t],
        [-t, WORLD],
        [-WORLD, -t],
      ]) {
        this.dummy.position.set(x, 1.5, z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        posts.setMatrixAt(k++, this.dummy.matrix);
      }
    }
    this.scene.add(posts);
  }

  private moon!: THREE.DirectionalLight;

  private buildRoads() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x1f2340,
      roughness: 0.8,
    });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const addStrip = (
      cx: number,
      cz: number,
      w: number,
      l: number,
      along: "z" | "x",
    ) => {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(cx, 0.02, cz);
      road.scale.set(along === "z" ? w : l, along === "z" ? l : w, 1);
      road.receiveShadow = true;
      this.scene.add(road);
      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), edgeMat);
        edge.rotation.x = -Math.PI / 2;
        if (along === "z") {
          edge.position.set(cx + side * (w / 2 - 0.2), 0.03, cz);
          edge.scale.set(0.18, l, 1);
        } else {
          edge.position.set(cx, 0.03, cz + side * (w / 2 - 0.2));
          edge.scale.set(l, 0.18, 1);
        }
        this.scene.add(edge);
      }
    };
    // North-south main road, z from -165 to 112
    addStrip(0, -26.5, ROAD_HALF * 2, 277, "z");
    // East-west road
    addStrip(0, CROSS_Z, ROAD_HALF * 2, 260, "x");

    // Dashed centre lines
    const dashGeo = new THREE.PlaneGeometry(0.3, 3);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const dashPositions: [number, number, number][] = [];
    for (let z = -162; z < 110; z += 7) {
      if (Math.abs(z - CROSS_Z) < 8) continue;
      if (z > RAMP.z0 - 3 && z < RAMP.z1 + 2) continue;
      dashPositions.push([0, z, 0]);
    }
    for (let x = -128; x < 128; x += 7) {
      if (Math.abs(x) < 8) continue;
      dashPositions.push([x, CROSS_Z, Math.PI / 2]);
    }
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashPositions.length);
    dashPositions.forEach(([x, z, r], i) => {
      this.dummy.position.set(x, 0.035, z);
      this.dummy.rotation.set(-Math.PI / 2, 0, r);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      dashes.setMatrixAt(i, this.dummy.matrix);
    });
    this.scene.add(dashes);

    // Painted road text
    this.roadText("CAREER ROAD", 0, 0, Math.PI, "#e2e8f0");
    this.roadText("2022", 0, -16, Math.PI, "#a78bfa");
    this.roadText("2024", 0, -80, Math.PI, "#f472b6");
    this.roadText("NOW", 0, -114, Math.PI, "#34d399");
    this.roadText("NEXT: YOU?", 0, -140, Math.PI, "#fbbf24");
    this.roadText("PROJECTS", 18, CROSS_Z, Math.PI / 2, "#a78bfa", 12);
    this.roadText("SKILLS", -18, CROSS_Z, -Math.PI / 2, "#fbbf24", 10);
    this.roadText("JUMP!", 0, 38, 0, "#f472b6");
  }

  private roadText(
    text: string,
    x: number,
    z: number,
    facing: number,
    color: string,
    width = 10,
  ) {
    const t = this.tex(512, 128, (ctx, w, h) => {
      ctx.fillStyle = color;
      setFont(ctx, text, w - 20, 96, 900);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = 0.85;
      ctx.fillText(text, w / 2, h / 2 + 4);
    });
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width / 4),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }),
    );
    m.rotation.order = "YXZ";
    // readable for a driver heading in direction `facing`
    m.rotation.set(-Math.PI / 2, facing + Math.PI, 0);
    m.position.set(x, 0.04, z);
    this.scene.add(m);
  }

  /* ---------------- car ---------------- */

  private buildCar() {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    root.rotation.order = "YXZ";

    const paint = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      metalness: 0.55,
      roughness: 0.28,
    });
    const dark = new THREE.MeshStandardMaterial({
      color: 0x0b1020,
      metalness: 0.3,
      roughness: 0.5,
    });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x0e1a3a,
      metalness: 0.9,
      roughness: 0.08,
      emissive: 0x0e7490,
      emissiveIntensity: 0.25,
    });
    const accent = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

    const add = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = body,
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // chassis + body shell
    add(new THREE.BoxGeometry(2.1, 0.45, 4.3), paint, 0, 0.62, 0);
    add(new THREE.BoxGeometry(2.0, 0.3, 1.5), paint, 0, 0.95, 1.25); // hood
    add(new THREE.BoxGeometry(1.7, 0.6, 2.0), glass, 0, 1.15, -0.35); // cabin
    add(new THREE.BoxGeometry(1.72, 0.08, 1.7), paint, 0, 1.48, -0.4); // roof
    // racing stripes
    add(new THREE.BoxGeometry(0.22, 0.02, 1.52), accent, -0.3, 1.11, 1.25);
    add(new THREE.BoxGeometry(0.22, 0.02, 1.52), accent, 0.3, 1.11, 1.25);
    // spoiler
    add(new THREE.BoxGeometry(2.1, 0.1, 0.55), dark, 0, 1.35, -2.0);
    add(new THREE.BoxGeometry(0.1, 0.4, 0.2), dark, -0.7, 1.12, -1.95);
    add(new THREE.BoxGeometry(0.1, 0.4, 0.2), dark, 0.7, 1.12, -1.95);
    // bumpers
    add(new THREE.BoxGeometry(2.15, 0.25, 0.3), dark, 0, 0.45, 2.15);
    add(new THREE.BoxGeometry(2.15, 0.25, 0.3), dark, 0, 0.45, -2.15);
    // headlights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
    add(new THREE.BoxGeometry(0.5, 0.16, 0.08), headMat, -0.65, 0.8, 2.16);
    add(new THREE.BoxGeometry(0.5, 0.16, 0.08), headMat, 0.65, 0.8, 2.16);
    // tail lights
    const tail = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xff1744,
      emissiveIntensity: 0.6,
    });
    add(new THREE.BoxGeometry(0.6, 0.14, 0.08), tail, -0.6, 0.8, -2.16);
    add(new THREE.BoxGeometry(0.6, 0.14, 0.08), tail, 0.6, 0.8, -2.16);

    // under-glow
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 5.6),
      new THREE.MeshBasicMaterial({
        map: this.tex(128, 128, (ctx, w, h) => {
          const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
          g.addColorStop(0, "rgba(34,211,238,0.9)");
          g.addColorStop(0.5, "rgba(139,92,246,0.35)");
          g.addColorStop(1, "rgba(139,92,246,0)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.06;
    root.add(glow);

    // boost flame
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 1.4, 10),
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      }),
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(0, 0.55, -2.9);
    flame.visible = false;
    body.add(flame);

    // wheels
    const tyreGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.38, 18);
    const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.4, 10);
    const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0f, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.25,
    });
    const frontPivots: THREE.Object3D[] = [];
    const spinners: THREE.Object3D[] = [];
    for (const [x, z] of [
      [-1.08, 1.38],
      [1.08, 1.38],
      [-1.08, -1.38],
      [1.08, -1.38],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.44, z);
      const spin = new THREE.Group();
      pivot.add(spin);
      const tyre = new THREE.Mesh(tyreGeo, tyreMat);
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      spin.add(tyre, rim);
      root.add(pivot);
      spinners.push(spin);
      if (z > 0) frontPivots.push(pivot);
    }

    // headlight beam
    const beam = new THREE.SpotLight(0xe0f2fe, 60, 55, Math.PI / 6, 0.45, 1.2);
    beam.position.set(0, 1, 1.8);
    const target = new THREE.Object3D();
    target.position.set(0, 0, 14);
    root.add(beam, target);
    beam.target = target;

    this.scene.add(root);
    this.carRig = { root, body, frontPivots, spinners, tail, flame, glow };
  }

  /* ---------------- billboards ---------------- */

  private billboard(opts: {
    x: number;
    z: number;
    rot: number;
    w: number;
    h: number;
    postH: number;
    front: THREE.Material;
    color: string;
    label?: THREE.Texture;
  }) {
    const { x, z, rot, w, h, postH, front, color, label } = opts;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    const frame = new THREE.MeshStandardMaterial({
      color: 0x1e1b3a,
      metalness: 0.6,
      roughness: 0.4,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), [
      frame,
      frame,
      frame,
      frame,
      front,
      frame,
    ]);
    board.position.y = postH + h / 2;
    board.castShadow = true;
    g.add(board);

    const neon = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.2),
      new THREE.MeshBasicMaterial({ color }),
    );
    neon.position.set(0, postH + h / 2, -0.15);
    g.add(neon);

    if (label) {
      const lm = new THREE.MeshBasicMaterial({ map: label });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, 0.35), [
        frame,
        frame,
        frame,
        frame,
        lm,
        frame,
      ]);
      strip.position.y = postH - 1.35;
      strip.castShadow = true;
      g.add(strip);
    }

    const postGeo = new THREE.CylinderGeometry(0.22, 0.3, postH + h * 0.6, 8);
    for (const side of [-1, 1]) {
      const lx = side * (w / 2 - 1.2);
      const p = new THREE.Mesh(postGeo, frame);
      p.position.set(lx, (postH + h * 0.6) / 2, -0.35);
      p.castShadow = true;
      g.add(p);
      const wpos = this.toWorld(x, z, rot, lx, -0.35);
      this.addCircle(wpos.x, wpos.z, 0.45);
    }
    this.scene.add(g);
    return g;
  }

  private pad(x: number, z: number, color: string, radius = 5.5) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.5, radius, 56), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.05, z);
    this.scene.add(ring);
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });
    const fill = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.5, 56), fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(x, 0.045, z);
    this.scene.add(fill);
    this.pads.push({ mat, phase: Math.random() * Math.PI * 2 });
  }

  private floatingTitle(text: string, x: number, y: number, z: number, color: string, scale = 1) {
    const t = this.tex(1024, 192, (ctx, w, h) => {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      setFont(ctx, text, w - 40, 120, 900);
      ctx.shadowColor = color;
      ctx.shadowBlur = 28;
      ctx.fillStyle = color;
      ctx.fillText(text, w / 2, h / 2);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText(text, w / 2, h / 2);
    });
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }),
    );
    s.scale.set(32 * scale, 6 * scale, 1);
    s.position.set(x, y, z);
    this.scene.add(s);
    return s;
  }

  /* ---------------- zones ---------------- */

  private buildWelcome() {
    // Arch over the road
    const archColor = "#22d3ee";
    const mat = new THREE.MeshStandardMaterial({ color: 0x1e1b3a, metalness: 0.6, roughness: 0.3 });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 1.2), mat);
      p.position.set(side * 8.5, 4.5, -6);
      p.castShadow = true;
      this.scene.add(p);
      this.addCircle(side * 8.5, -6, 1);
    }
    const sign = this.tex(2048, 400, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "#0b1026");
      g.addColorStop(1, "#1e1b4b");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const grad = ctx.createLinearGradient(400, 0, w - 400, 0);
      grad.addColorStop(0, "#22d3ee");
      grad.addColorStop(0.5, "#a78bfa");
      grad.addColorStop(1, "#f472b6");
      ctx.fillStyle = grad;
      setFont(ctx, profile.name.toUpperCase(), w - 200, 170, 900);
      ctx.fillText(profile.name.toUpperCase(), w / 2, h * 0.42);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = `600 64px ${FONT}`;
      ctx.fillText("FRONTEND DEVELOPER · VUE · NUXT · ANGULAR · REACT", w / 2, h * 0.8);
    });
    const top = new THREE.Mesh(new THREE.BoxGeometry(18.2, 3.6, 0.6), [
      mat,
      mat,
      mat,
      mat,
      new THREE.MeshBasicMaterial({ map: sign }),
      new THREE.MeshBasicMaterial({ map: sign }),
    ]);
    top.position.set(0, 9.2, -6);
    top.castShadow = true;
    this.scene.add(top);
    const neon = new THREE.Mesh(
      new THREE.BoxGeometry(18.8, 4.2, 0.3),
      new THREE.MeshBasicMaterial({ color: archColor }),
    );
    neon.position.set(0, 9.2, -6);
    this.scene.add(neon);

    this.zones.push({ zone: { kind: "welcome" }, x: 0, z: 4, r: 9, color: archColor });

    // Signpost near spawn
    const signTex = this.tex(1024, 640, (ctx, w, h) => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, w, h);
      const rows: [string, string][] = [
        ["↑  CAREER ROAD  →  HIRE ME", "#34d399"],
        ["↗  PROJECT DISTRICT", "#a78bfa"],
        ["↖  SKILLS PARK", "#fbbf24"],
        ["↓  CAMPUS  ·  RAMP", "#f472b6"],
      ];
      ctx.textBaseline = "middle";
      rows.forEach(([t, c], i) => {
        const y = 90 + i * 150;
        ctx.fillStyle = c;
        rr(ctx, 40, y - 55, w - 80, 110, 18);
        ctx.globalAlpha = 0.14;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.font = `800 64px ${FONT}`;
        ctx.fillText(t, 80, y + 4);
      });
    });
    this.billboard({
      x: 15,
      z: 0,
      rot: -0.5,
      w: 8,
      h: 5,
      postH: 1.6,
      front: new THREE.MeshBasicMaterial({ map: signTex }),
      color: "#22d3ee",
    });
  }

  private buildCareerRoad() {
    this.floatingTitle("CAREER ROAD", 0, 16, -70, "#34d399", 1);
    for (const stop of CAREER_STOPS) {
      const exp = experiences[stop.index];
      const tex = this.tex(1024, 560, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#0b1026");
        g.addColorStop(1, "#1e1b4b");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = exp.color;
        ctx.fillRect(0, 0, 18, h);
        // big faint year
        ctx.globalAlpha = 0.13;
        ctx.font = `900 260px ${FONT}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(stop.index === 0 ? "NOW" : exp.start, w - 30, h - 40);
        ctx.globalAlpha = 1;
        ctx.textAlign = "left";
        ctx.fillStyle = exp.color;
        ctx.font = `700 34px ${FONT}`;
        ctx.fillText(exp.period.toUpperCase(), 64, 90);
        ctx.fillStyle = "#ffffff";
        setFont(ctx, exp.company, w - 120, 96, 900);
        ctx.fillText(exp.company, 64, 195);
        ctx.fillStyle = "#cbd5e1";
        setFont(ctx, exp.role, w - 120, 48, 600);
        ctx.fillText(exp.role, 64, 262);
        ctx.fillStyle = "#94a3b8";
        ctx.font = `500 32px ${FONT}`;
        ctx.fillText(exp.location, 64, 315);
        // tech chips
        let cx = 64;
        let cy = 380;
        ctx.font = `700 30px ${FONT}`;
        for (const t of exp.technologies) {
          const tw = ctx.measureText(t).width + 40;
          if (cx + tw > w - 40) {
            cx = 64;
            cy += 62;
          }
          ctx.fillStyle = exp.color;
          ctx.globalAlpha = 0.18;
          rr(ctx, cx, cy, tw, 48, 24);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = exp.color;
          ctx.fillText(t, cx + 20, cy + 35);
          cx += tw + 14;
        }
      });
      const bx = stop.side * 17;
      this.billboard({
        x: bx,
        z: stop.z - 2,
        rot: stop.side > 0 ? -0.42 : 0.42,
        w: 14,
        h: 7.66,
        postH: 3.4,
        front: new THREE.MeshBasicMaterial({ map: tex }),
        color: exp.color,
      });
      this.pad(stop.side * 3, stop.z + 4, exp.color, 4.5);
      this.zones.push({
        zone: { kind: "experience", index: stop.index },
        x: stop.side * 6,
        z: stop.z + 2,
        r: 15,
        color: exp.color,
      });
    }
  }

  private buildProjects() {
    this.floatingTitle("PROJECT DISTRICT", 70, 16, CROSS_Z, "#a78bfa", 1);
    const loader = new THREE.TextureLoader();
    projects.forEach((p, i) => {
      const x = PROJECT_XS[i % 3];
      const north = i < 3;
      const padZ = north ? CROSS_Z - 15 : CROSS_Z + 15;
      const boardZ = north ? CROSS_Z - 25 : CROSS_Z + 25;
      const shot = loader.load(p.image);
      shot.colorSpace = THREE.SRGBColorSpace;
      shot.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      const label = this.tex(1024, 140, (ctx, w, h) => {
        ctx.fillStyle = "#0b1026";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = p.accentColor;
        ctx.fillRect(0, h - 10, w, 10);
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        setFont(ctx, p.name, 520, 64, 900);
        ctx.fillText(p.name, 30, h / 2 - 4);
        const nameW = ctx.measureText(p.name).width;
        ctx.fillStyle = p.accentColor;
        setFont(ctx, p.tagline, w - nameW - 90, 34, 600);
        ctx.fillText(p.tagline, nameW + 60, h / 2 - 2);
      });
      this.billboard({
        x,
        z: boardZ,
        rot: north ? 0 : Math.PI,
        w: 16,
        h: 9,
        postH: 5,
        front: new THREE.MeshBasicMaterial({ map: shot }),
        color: p.accentColor,
        label,
      });
      this.pad(x, padZ, p.accentColor);
      this.zones.push({
        zone: { kind: "project", index: i },
        x,
        z: north ? CROSS_Z - 8 : CROSS_Z + 8,
        r: 13,
        color: p.accentColor,
      });
    });
  }

  private buildSkills() {
    this.floatingTitle("SKILLS PARK", -70, 16, CROSS_Z, "#fbbf24", 1);
    this.zones.push({
      zone: { kind: "skills" },
      x: -76,
      z: CROSS_Z,
      r: 56,
      color: "#fbbf24",
    });
    const crateGeo = new THREE.BoxGeometry(2.2, 2.2, 2.2);
    const spots = [
      { x: SKILL_XS[0], north: true },
      { x: SKILL_XS[1], north: true },
      { x: SKILL_XS[2], north: true },
      { x: SKILL_XS[0], north: false },
      { x: SKILL_XS[1], north: false },
      { x: SKILL_XS[2], north: false },
    ];
    skillCategories.forEach((cat, ci) => {
      const spot = spots[ci];
      const signZ = spot.north ? CROSS_Z - 28 : CROSS_Z + 28;
      const crateZ = spot.north ? CROSS_Z - 15 : CROSS_Z + 15;
      const signTex = this.tex(1024, 512, (ctx, w, h) => {
        ctx.fillStyle = "#0f0b1e";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(0, 0, w, 14);
        ctx.font = `900 72px ${FONT}`;
        ctx.fillText(cat.title, 50, 110);
        ctx.font = `600 40px ${FONT}`;
        let y = 190;
        let x = 50;
        for (const s of cat.skills) {
          const tw = ctx.measureText(s.name).width + 44;
          if (x + tw > w - 40) {
            x = 50;
            y += 76;
          }
          ctx.fillStyle = s.color;
          ctx.globalAlpha = 0.2;
          rr(ctx, x, y - 44, tw, 62, 16);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(s.name, x + 22, y);
          x += tw + 14;
        }
      });
      this.billboard({
        x: spot.x,
        z: signZ,
        rot: spot.north ? 0 : Math.PI,
        w: 12,
        h: 6,
        postH: 2.6,
        front: new THREE.MeshBasicMaterial({ map: signTex }),
        color: "#fbbf24",
      });

      // Crate pyramid
      const n = cat.skills.length;
      const bottom = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2);
      let idx = 0;
      for (let row = 0; idx < n; row++) {
        const count = Math.min(bottom - row, n - idx);
        for (let c = 0; c < count; c++) {
          const skill = cat.skills[idx++];
          const t = this.tex(256, 256, (ctx, w, h) => {
            ctx.fillStyle = "#111827";
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = skill.color;
            ctx.lineWidth = 16;
            ctx.strokeRect(8, 8, w - 16, h - 16);
            ctx.fillStyle = skill.color;
            ctx.globalAlpha = 0.16;
            ctx.fillRect(16, 16, w - 32, h - 32);
            ctx.globalAlpha = 1;
            ctx.fillStyle = "#f8fafc";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.font = `800 40px ${FONT}`;
            const lines = wrap(ctx, skill.name, w - 50);
            const size = lines.length > 2 ? 32 : 40;
            ctx.font = `800 ${size}px ${FONT}`;
            const lh = size * 1.15;
            lines.forEach((l, li) =>
              ctx.fillText(l, w / 2, h / 2 + (li - (lines.length - 1) / 2) * lh),
            );
          });
          const mesh = new THREE.Mesh(
            crateGeo,
            new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }),
          );
          const px = spot.x + (c - (count - 1) / 2) * 2.35;
          const py = 1.1 + row * 2.2;
          mesh.position.set(px, py, crateZ);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.scene.add(mesh);
          this.crates.push({
            mesh,
            pos: mesh.position.clone(),
            vel: new THREE.Vector3(),
            spin: new THREE.Vector3(),
            awake: false,
            knocked: false,
          });
        }
      }
    });
  }

  private buildCampus() {
    // Education monument
    const stone = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.9,
      roughness: 0.25,
      emissive: 0x7c4a03,
      emissiveIntensity: 0.4,
    });
    const ex = -26;
    const ez = 30;
    const base = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 6), stone);
    base.position.set(ex, 0.5, ez);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 6, 16), stone);
    column.position.set(ex, 4, ez);
    const capBoard = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.25, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 }),
    );
    capBoard.position.set(ex, 7.9, ez);
    capBoard.rotation.y = Math.PI / 4;
    const capTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.4, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x111827 }),
    );
    capTop.position.set(ex, 7.35, ez);
    const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), gold);
    tassel.position.set(ex + 1.5, 7.3, ez + 1.5);
    for (const m of [base, column, capBoard, capTop, tassel]) {
      m.castShadow = true;
      this.scene.add(m);
    }
    this.capBoard = capBoard;
    this.boxes.push({ minX: ex - 3, maxX: ex + 3, minZ: ez - 3, maxZ: ez + 3 });

    const eduTex = this.tex(1024, 560, (ctx, w, h) => {
      ctx.fillStyle = "#0b1026";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(0, 0, w, 14);
      ctx.font = `700 34px ${FONT}`;
      ctx.fillText("EDUCATION", 56, 90);
      ctx.fillStyle = "#fff";
      setFont(ctx, education.school, w - 110, 96, 900);
      ctx.fillText(education.school, 56, 200);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = `600 36px ${FONT}`;
      wrap(ctx, education.faculty, w - 110).forEach((l, i) =>
        ctx.fillText(l, 56, 275 + i * 46),
      );
      ctx.fillStyle = "#38bdf8";
      ctx.font = `700 40px ${FONT}`;
      ctx.fillText(education.degree, 56, 420);
      ctx.fillStyle = "#94a3b8";
      ctx.font = `500 32px ${FONT}`;
      ctx.fillText(education.period, 56, 475);
    });
    this.billboard({
      x: ex - 9,
      z: ez - 2,
      rot: Math.PI - 0.5,
      w: 10,
      h: 5.47,
      postH: 2.2,
      front: new THREE.MeshBasicMaterial({ map: eduTex }),
      color: "#38bdf8",
    });
    this.pad(ex + 6, ez - 4, "#38bdf8", 4);

    // Certification trophies
    const cx = 26;
    const cz = 30;
    certifications.forEach((_, i) => {
      const px = cx - 2.5 + i * 5;
      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), stone);
      ped.position.set(px, 1.1, cz);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.35, 1.5, 18, 1, true), gold);
      cup.position.set(px, 3.2, cz);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.8, 8), gold);
      stem.position.set(px, 2.5, cz);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.2, 18), gold);
      foot.position.set(px, 2.3, cz);
      const handleGeo = new THREE.TorusGeometry(0.4, 0.08, 8, 16);
      for (const s of [-1, 1]) {
        const h = new THREE.Mesh(handleGeo, gold);
        h.position.set(px + s * 0.95, 3.3, cz);
        h.rotation.y = Math.PI / 2;
        h.castShadow = true;
        this.scene.add(h);
      }
      for (const m of [ped, cup, stem, foot]) {
        m.castShadow = true;
        this.scene.add(m);
      }
      this.trophies.push(cup);
      this.addCircle(px, cz, 1.6);
    });
    const certTex = this.tex(1024, 560, (ctx, w, h) => {
      ctx.fillStyle = "#0b1026";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(0, 0, w, 14);
      ctx.font = `700 34px ${FONT}`;
      ctx.fillText("CERTIFICATIONS", 56, 90);
      let y = 170;
      for (const c of certifications) {
        ctx.fillStyle = "#fff";
        setFont(ctx, c.name, w - 110, 56, 900);
        ctx.fillText(c.name, 56, y);
        ctx.fillStyle = "#94a3b8";
        ctx.font = `600 32px ${FONT}`;
        ctx.fillText(`${c.detail} · ${c.issuer}`, 56, y + 48);
        y += 135;
      }
      ctx.fillStyle = "#fbbf24";
      ctx.font = `700 32px ${FONT}`;
      ctx.fillText("English C2 · Arabic native · German basic", 56, h - 50);
    });
    this.billboard({
      x: cx + 9,
      z: cz - 2,
      rot: -(Math.PI - 0.5),
      w: 10,
      h: 5.47,
      postH: 2.2,
      front: new THREE.MeshBasicMaterial({ map: certTex }),
      color: "#fbbf24",
    });
    this.pad(cx - 6, cz - 4, "#fbbf24", 4);

    this.floatingTitle("CAMPUS", 0, 14, 32, "#38bdf8", 0.7);
    this.zones.push({ zone: { kind: "education" }, x: ex + 3, z: ez - 2, r: 13, color: "#38bdf8" });
    this.zones.push({ zone: { kind: "education" }, x: cx - 3, z: cz - 2, r: 13, color: "#fbbf24" });
  }

  private capBoard!: THREE.Mesh;
  private trophies: THREE.Mesh[] = [];

  private buildFinish() {
    // checkered banner gate
    const pillar = new THREE.MeshStandardMaterial({ color: 0x1e1b3a, metalness: 0.6, roughness: 0.3 });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 10, 1.2), pillar);
      p.position.set(side * 9, 5, GATE_Z);
      p.castShadow = true;
      this.scene.add(p);
      this.addCircle(side * 9, GATE_Z, 1);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0x34d399 }),
      );
      bulb.position.set(side * 9, 10.6, GATE_Z);
      this.scene.add(bulb);
    }
    const bannerTex = this.tex(2048, 420, (ctx, w, h) => {
      const sq = 35;
      for (let y = 0; y < h; y += sq)
        for (let x = 0; x < w; x += sq) {
          ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? "#0f172a" : "#e2e8f0";
          ctx.fillRect(x, y, sq, sq);
        }
      ctx.fillStyle = "rgba(11,16,38,0.92)";
      rr(ctx, 160, 50, w - 320, h - 100, 40);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const g = ctx.createLinearGradient(300, 0, w - 300, 0);
      g.addColorStop(0, "#34d399");
      g.addColorStop(1, "#22d3ee");
      ctx.fillStyle = g;
      ctx.font = `900 200px ${FONT}`;
      ctx.fillText("HIRE ME", w / 2, h / 2 + 10);
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(18, 3.8, 0.4), [
      pillar,
      pillar,
      pillar,
      pillar,
      new THREE.MeshBasicMaterial({ map: bannerTex }),
      new THREE.MeshBasicMaterial({ map: bannerTex }),
    ]);
    banner.position.set(0, 8.4, GATE_Z);
    banner.castShadow = true;
    this.scene.add(banner);

    // "your team" HQ beyond the gate
    const hqTex = this.tex(2048, 700, (ctx, w, h) => {
      ctx.fillStyle = "#0b1026";
      ctx.fillRect(0, 0, w, h);
      // windows
      for (let y = 360; y < h - 30; y += 70)
        for (let x = 60; x < w - 60; x += 110) {
          ctx.fillStyle = Math.random() > 0.35 ? "rgba(253,224,71,0.75)" : "rgba(30,41,59,0.9)";
          ctx.fillRect(x, y, 70, 40);
        }
      ctx.textAlign = "center";
      ctx.fillStyle = "#e2e8f0";
      ctx.font = `900 150px ${FONT}`;
      ctx.fillText("YOUR TEAM HQ", w / 2, 190);
      ctx.fillStyle = "#34d399";
      ctx.font = `700 64px ${FONT}`;
      ctx.fillText("Next stop: building something great together", w / 2, 290);
    });
    const hqMat = new THREE.MeshStandardMaterial({ color: 0x1e1b3a, roughness: 0.6 });
    const hq = new THREE.Mesh(new THREE.BoxGeometry(34, 12, 6), [
      hqMat,
      hqMat,
      hqMat,
      hqMat,
      new THREE.MeshBasicMaterial({ map: hqTex }),
      hqMat,
    ]);
    hq.position.set(0, 6, GATE_Z - 13);
    hq.castShadow = true;
    this.scene.add(hq);
    this.boxes.push({ minX: -17, maxX: 17, minZ: GATE_Z - 16, maxZ: GATE_Z - 10 });

    this.zones.push({ zone: { kind: "contact" }, x: 0, z: GATE_Z, r: 13, color: "#34d399" });
  }

  private buildRamp() {
    const { x0, x1, z0, z1, h } = RAMP;
    const w = x1 - x0;
    const l = z1 - z0;
    const cx = (x0 + x1) / 2;
    const tex = this.tex(256, 512, (ctx, cw, ch) => {
      ctx.fillStyle = "#2a2350";
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      // chevrons pointing uphill (towards the bottom of the canvas = +z)
      for (let y = 20; y < ch; y += 80) {
        ctx.beginPath();
        ctx.moveTo(cw * 0.22, y);
        ctx.lineTo(cw * 0.5, y + 40);
        ctx.lineTo(cw * 0.78, y);
        ctx.stroke();
      }
    });
    const angle = Math.atan2(h, l);
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(w, Math.hypot(l, h)),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }),
    );
    top.rotation.x = -Math.PI / 2 - angle;
    top.position.set(cx, h / 2, (z0 + z1) / 2);
    top.castShadow = true;
    top.receiveShadow = true;
    this.scene.add(top);

    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b3a,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(l, 0);
    shape.lineTo(l, h);
    shape.closePath();
    for (const sx of [x0, x1]) {
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateY(-Math.PI / 2); // shape x → world z
      geo.translate(sx, 0, z0);
      const side = new THREE.Mesh(geo, sideMat);
      side.castShadow = true;
      this.scene.add(side);
    }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sideMat);
    back.position.set(cx, h / 2, z1);
    this.scene.add(back);

    // neon side rails
    for (const sx of [x0 - 0.15, x1 + 0.15]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.25, Math.hypot(l, h)),
        new THREE.MeshBasicMaterial({ color: 0xf472b6 }),
      );
      rail.position.set(sx, h / 2 + 0.15, (z0 + z1) / 2);
      rail.rotation.x = -angle;
      this.scene.add(rail);
    }
  }

  private groundAt(x: number, z: number) {
    const { x0, x1, z0, z1, h } = RAMP;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return ((z - z0) / (z1 - z0)) * h;
    return 0;
  }

  private buildScenery() {
    const rand = mulberry32(42);
    const blocked = (x: number, z: number) => {
      if (Math.abs(x) < 14 && z > -170 && z < 116) return true;
      if (Math.abs(z - CROSS_Z) < 14 && Math.abs(x) < 134) return true;
      for (const zn of this.zones) if (Math.hypot(x - zn.x, z - zn.z) < zn.r + 6) return true;
      for (const c of this.circles) if (Math.hypot(x - c.x, z - c.z) < 5) return true;
      for (const b of this.boxes)
        if (x > b.minX - 5 && x < b.maxX + 5 && z > b.minZ - 5 && z < b.maxZ + 5) return true;
      // keep project / skill rows clear
      if (Math.abs(z - CROSS_Z) < 36 && Math.abs(x) > 20 && Math.abs(x) < 125) return true;
      if (Math.abs(x) < 48 && z > 14 && z < 52) return true;
      return false;
    };
    const trees: { x: number; z: number; s: number }[] = [];
    let guard = 0;
    while (trees.length < 190 && guard++ < 6000) {
      const x = (rand() * 2 - 1) * (WORLD - 6);
      const z = (rand() * 2 - 1) * (WORLD - 6);
      if (blocked(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 7)) continue;
      trees.push({ x, z, s: 0.8 + rand() * 0.9 });
    }
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.45, 2.2, 6);
    const leafGeo = new THREE.ConeGeometry(2.1, 5.2, 7);
    const trunks = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x3b2a4a, roughness: 0.9 }),
      trees.length,
    );
    const leaves = new THREE.InstancedMesh(
      leafGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }),
      trees.length,
    );
    const palette = [0x115e59, 0x134e4a, 0x1e3a8a, 0x4c1d95, 0x0f766e];
    const col = new THREE.Color();
    trees.forEach((t, i) => {
      this.dummy.rotation.set(0, rand() * Math.PI, 0);
      this.dummy.scale.set(t.s, t.s, t.s);
      this.dummy.position.set(t.x, 1.1 * t.s, t.z);
      this.dummy.updateMatrix();
      trunks.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(t.x, (2.2 + 2.4) * t.s, t.z);
      this.dummy.updateMatrix();
      leaves.setMatrixAt(i, this.dummy.matrix);
      leaves.setColorAt(i, col.setHex(palette[Math.floor(rand() * palette.length)]));
      this.addCircle(t.x, t.z, 0.6 * t.s);
    });
    trunks.castShadow = leaves.castShadow = true;
    this.scene.add(trunks, leaves);

    // Street lamps along the main road
    const lampSpots: [number, number][] = [];
    for (let z = -140; z <= 104; z += 22) {
      if (Math.abs(z - CROSS_Z) < 16) continue;
      if (z > RAMP.z0 - 6 && z < RAMP.z1 + 4) continue;
      if (CAREER_STOPS.some((s) => Math.abs(s.z - z) < 12)) continue;
      if (Math.abs(z + 6) < 6 || Math.abs(z - 14) < 6) continue;
      lampSpots.push([-8, z], [8, z]);
    }
    for (let x = -120; x <= 120; x += 30) {
      if (Math.abs(x) < 16) continue;
      lampSpots.push([x, CROSS_Z - 8], [x, CROSS_Z + 8]);
    }
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 6, 6);
    const bulbGeo = new THREE.SphereGeometry(0.4, 10, 8);
    const poles = new THREE.InstancedMesh(
      poleGeo,
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }),
      lampSpots.length,
    );
    const bulbs = new THREE.InstancedMesh(
      bulbGeo,
      new THREE.MeshBasicMaterial({ color: 0xfde68a }),
      lampSpots.length,
    );
    lampSpots.forEach(([x, z], i) => {
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.position.set(x, 3, z);
      this.dummy.updateMatrix();
      poles.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.set(x, 6.1, z);
      this.dummy.updateMatrix();
      bulbs.setMatrixAt(i, this.dummy.matrix);
      this.addCircle(x, z, 0.35);
    });
    poles.castShadow = true;
    this.scene.add(poles, bulbs);

    // Light pools under the lamps (cheap fake lighting)
    const poolTex = this.tex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(253,230,138,0.35)");
      g.addColorStop(1, "rgba(253,230,138,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const pools = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(9, 9),
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      lampSpots.length,
    );
    lampSpots.forEach(([x, z], i) => {
      this.dummy.rotation.set(-Math.PI / 2, 0, 0);
      this.dummy.position.set(x, 0.06, z);
      this.dummy.updateMatrix();
      pools.setMatrixAt(i, this.dummy.matrix);
    });
    this.scene.add(pools);
  }

  private buildStars() {
    const spots: [number, number, number][] = [
      [0, 1.8, -42],
      [-3, 1.8, -108],
      [3, 1.8, -138],
      [50, 1.8, CROSS_Z],
      [88, 1.8, CROSS_Z + 2],
      [122, 1.8, CROSS_Z],
      [-52, 1.8, CROSS_Z],
      [-88, 1.8, CROSS_Z - 2],
      [-122, 1.8, CROSS_Z],
      [0, 4.6, 72], // catch it mid-air off the ramp!
      [0, 1.8, 104],
      [-60, 1.8, 20],
      [60, 1.8, 20],
      [0, 1.8, 24],
    ];
    const geo = new THREE.OctahedronGeometry(0.85, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      metalness: 0.4,
      roughness: 0.2,
    });
    const haloTex = this.tex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(253,224,71,0.8)");
      g.addColorStop(1, "rgba(253,224,71,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const [x, y, z] of spots) {
      const g = new THREE.Group();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(4, 4, 1);
      g.add(m, halo);
      g.position.set(x, y, z);
      this.scene.add(g);
      this.stars.push({ mesh: g, pos: new THREE.Vector3(x, y, z), taken: false, phase: x + z });
    }
  }

  private buildEffects() {
    // skid marks
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.9), skidMat, 600);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < 600; i++) this.skid.setMatrixAt(i, this.dummy.matrix);
    this.dummy.scale.set(1, 1, 1);
    this.skid.frustumCulled = false;
    this.scene.add(this.skid);

    // confetti
    const n = 600;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const colors = new Float32Array(n * 3);
    const pal = [0x22d3ee, 0xa78bfa, 0xf472b6, 0xfbbf24, 0x34d399].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const c = pal[i % pal.length];
      colors.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.confetti = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.45, vertexColors: true, transparent: true }),
    );
    this.confetti.visible = false;
    this.confetti.frustumCulled = false;
    this.confettiVel = new Float32Array(n * 3);
    this.scene.add(this.confetti);
  }

  private burstConfetti(x: number, y: number, z: number) {
    const pos = this.confetti.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const n = arr.length / 3;
    for (let i = 0; i < n; i++) {
      arr[i * 3] = x + (Math.random() - 0.5) * 16;
      arr[i * 3 + 1] = y + Math.random() * 2;
      arr[i * 3 + 2] = z + (Math.random() - 0.5) * 2;
      this.confettiVel[i * 3] = (Math.random() - 0.5) * 18;
      this.confettiVel[i * 3 + 1] = Math.random() * 16 + 4;
      this.confettiVel[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    pos.needsUpdate = true;
    this.confetti.visible = true;
    this.confettiLife = 5;
  }

  /* ================================================================ */
  /*  Simulation                                                       */
  /* ================================================================ */

  private update(dt: number) {
    this.time += dt;
    const c = this.car;
    const inp = this.input;

    // ---- steering & heading ----
    const steerTarget = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
    c.steer += (steerTarget - c.steer) * Math.min(1, dt * 8);

    let fx = Math.sin(c.heading);
    let fz = Math.cos(c.heading);
    let fs = c.vx * fx + c.vz * fz;

    const boosting = inp.boost && inp.up && c.fuel > 0.02 && c.onGround;
    if (c.onGround) {
      const speedFactor = Math.max(-1, Math.min(1, fs / 9));
      const yawRate =
        c.steer * (inp.drift ? 2.7 : 2.1) * speedFactor * (1 - Math.min(0.4, Math.abs(fs) / 140));
      c.heading += yawRate * dt;
    }
    fx = Math.sin(c.heading);
    fz = Math.cos(c.heading);
    const lx = Math.cos(c.heading);
    const lz = -Math.sin(c.heading);
    fs = c.vx * fx + c.vz * fz;
    let ls = c.vx * lx + c.vz * lz;

    // ---- longitudinal ----
    if (c.onGround) {
      let accel = 0;
      if (inp.up) accel += boosting ? 50 : 27;
      if (inp.down) accel -= fs > 1 ? 45 : 18;
      fs += accel * dt;
      const coast = inp.up || inp.down ? 0.28 : 1.1;
      fs -= fs * coast * dt;
      if (inp.drift) fs -= fs * 0.5 * dt;
      const maxF = boosting ? 60 : 38;
      if (fs > maxF) fs += (maxF - fs) * Math.min(1, dt * 3);
      if (fs < -13) fs = -13;
      if (!inp.up && !inp.down && Math.abs(fs) < 0.3) fs = 0;
      // grip: low grip with the handbrake lets the car slide
      const grip = inp.drift ? 1.4 : 9;
      ls -= ls * Math.min(1, grip * dt);
      c.vx = fx * fs + lx * ls;
      c.vz = fz * fs + lz * ls;
    } else {
      c.vx *= 1 - 0.05 * dt;
      c.vz *= 1 - 0.05 * dt;
    }

    c.fuel = boosting
      ? Math.max(0, c.fuel - dt * 0.33)
      : Math.min(1, c.fuel + dt * (inp.boost ? 0.04 : 0.14));

    const drifting = c.onGround && Math.abs(ls) > 4.5 && Math.abs(fs) > 6;

    // ---- integrate position + collide ----
    const px = c.x;
    const pz = c.z;
    let nx = c.x + c.vx * dt;
    let nz = c.z + c.vz * dt;

    let impact = 0;
    // ramp walls (approached from the side or the tall end)
    const gNew = this.groundAt(nx, nz);
    if (gNew - c.y > 0.7) {
      nx = px;
      nz = pz;
      impact = Math.hypot(c.vx, c.vz);
      c.vx *= -0.3;
      c.vz *= -0.3;
    }
    if (c.y < 3) {
      for (const col of this.circles) {
        const dx = nx - col.x;
        const dz = nz - col.z;
        const min = col.r + CAR_RADIUS;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min) {
          const d = Math.sqrt(d2) || 0.001;
          const nxn = dx / d;
          const nzn = dz / d;
          nx = col.x + nxn * min;
          nz = col.z + nzn * min;
          const vn = c.vx * nxn + c.vz * nzn;
          if (vn < 0) {
            c.vx -= 1.4 * vn * nxn;
            c.vz -= 1.4 * vn * nzn;
            impact = Math.max(impact, -vn);
          }
        }
      }
    }
    if (c.y < 12) {
      for (const b of this.boxes) {
        const cx = Math.max(b.minX, Math.min(nx, b.maxX));
        const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
        const dx = nx - cx;
        const dz = nz - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < CAR_RADIUS * CAR_RADIUS) {
          const d = Math.sqrt(d2) || 0.001;
          const nxn = d2 > 0 ? dx / d : 0;
          const nzn = d2 > 0 ? dz / d : 1;
          nx = cx + nxn * CAR_RADIUS;
          nz = cz + nzn * CAR_RADIUS;
          const vn = c.vx * nxn + c.vz * nzn;
          if (vn < 0) {
            c.vx -= 1.4 * vn * nxn;
            c.vz -= 1.4 * vn * nzn;
            impact = Math.max(impact, -vn);
          }
        }
      }
    }
    const lim = WORLD - 2;
    if (Math.abs(nx) > lim) {
      nx = Math.sign(nx) * lim;
      impact = Math.max(impact, Math.abs(c.vx));
      c.vx *= -0.4;
    }
    if (Math.abs(nz) > lim) {
      nz = Math.sign(nz) * lim;
      impact = Math.max(impact, Math.abs(c.vz));
      c.vz *= -0.4;
    }
    if (impact > 7) {
      this.shake = Math.min(1, impact / 30);
      this.sfx.blip(90, 0.18, "square", 0.08);
    }
    c.x = nx;
    c.z = nz;

    // ---- vertical ----
    const g = this.groundAt(c.x, c.z);
    if (c.onGround) {
      if (g >= c.y - 0.05) {
        c.vy = (g - c.y) / Math.max(dt, 1e-4);
        c.y = g;
      } else if (c.vy > 2) {
        c.onGround = false;
        c.airTime = 0;
      } else {
        c.y = g;
        c.vy = 0;
      }
    } else {
      c.airTime += dt;
      c.vy -= GRAVITY * dt;
      c.y += c.vy * dt;
      if (c.y <= g) {
        const landing = -c.vy;
        c.y = g;
        c.vy = 0;
        c.onGround = true;
        c.bounce = Math.min(0.35, landing / 40);
        if (landing > 6) {
          this.shake = Math.min(1, landing / 25);
          this.sfx.blip(70, 0.2, "triangle", 0.12);
        }
        if (c.airTime > 0.55) this.events.toast(`AIR TIME ${c.airTime.toFixed(2)}s`);
      }
    }

    // ---- crossing the finish gate ----
    if (pz > GATE_Z && c.z <= GATE_Z && Math.abs(c.x) < 8.5) {
      this.burstConfetti(0, 9, GATE_Z);
      this.sfx.blip(523, 0.15);
      setTimeout(() => this.sfx.blip(659, 0.15), 120);
      setTimeout(() => this.sfx.blip(784, 0.3), 240);
      this.events.finish();
    }

    this.updateCrates(dt);
    this.updateStars(dt);
    this.updateZones();
    this.updateEffects(dt, drifting, fs);
    this.updateCarVisual(dt, fs, ls, boosting);
    this.updateCamera(dt, fs, boosting);

    this.sfx.engine(fs, inp.up ? 1 : 0);

    this.telemetryTimer -= dt;
    if (this.telemetryTimer <= 0) {
      this.telemetryTimer = 0.08;
      this.events.telemetry({
        speed: Math.round(Math.abs(fs) * 3.6),
        boost: c.fuel,
        boosting,
        drifting,
        airborne: !c.onGround,
      });
    }
    this.mapTimer -= dt;
    if (this.mapTimer <= 0) {
      this.mapTimer = 1 / 30;
      this.drawMinimap();
    }
  }

  private updateCrates(dt: number) {
    const c = this.car;
    const speed = Math.hypot(c.vx, c.vz);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;

    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    for (const cr of this.crates) {
      // car hit: oriented box test in the car's local frame (car ≈ 2.1 × 4.3, crate 2.2)
      const dx = cr.pos.x - c.x;
      const dz = cr.pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const along = dx * fx + dz * fz;
      const across = dx * fz - dz * fx;
      const overlapping = Math.abs(across) < 2.25 && Math.abs(along) < 3.3;
      if (overlapping && cr.pos.y - 1.1 < c.y + 1.6 && speed > 0.5) {
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        // hit unless the crate is already flying away faster than the car pushes it
        const carSep = c.vx * nx + c.vz * nz;
        const crateSep = cr.vel.x * nx + cr.vel.z * nz;
        if (crateSep <= carSep + 0.5) {
          cr.vel.set(
            c.vx * 0.95 + nx * (3 + speed * 0.2),
            3 + speed * 0.3,
            c.vz * 0.95 + nz * (3 + speed * 0.2),
          );
          cr.spin.set(
            (Math.random() - 0.5) * speed * 0.5,
            (Math.random() - 0.5) * speed * 0.3,
            (Math.random() - 0.5) * speed * 0.5,
          );
          this.knock(cr);
          c.vx *= 0.9;
          c.vz *= 0.9;
        }
      }
    }

    // crate vs crate: a flying crate bowls into its neighbours
    const R = 2.2;
    for (const a of this.crates) {
      if (!a.awake || a.vel.lengthSq() < 4) continue;
      for (const b of this.crates) {
        if (b === a) continue;
        const dx = b.pos.x - a.pos.x;
        const dy = b.pos.y - a.pos.y;
        const dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 0.001;
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        const rel = (a.vel.x - b.vel.x) * nx + (a.vel.y - b.vel.y) * ny + (a.vel.z - b.vel.z) * nz;
        if (rel <= 0) continue;
        const j = rel * 0.75;
        b.vel.x += nx * j;
        b.vel.y += Math.max(0, ny * j) + 1.5;
        b.vel.z += nz * j;
        a.vel.x -= nx * j * 0.6;
        a.vel.y -= ny * j * 0.6;
        a.vel.z -= nz * j * 0.6;
        b.spin.set((Math.random() - 0.5) * rel, (Math.random() - 0.5) * rel, (Math.random() - 0.5) * rel);
        this.knock(b);
        // separate
        const push = (R - d) * 0.5;
        a.pos.addScaledVector(new THREE.Vector3(nx, ny, nz), -push);
        b.pos.addScaledVector(new THREE.Vector3(nx, ny, nz), push);
      }
    }

    for (const cr of this.crates) {
      if (!cr.awake) continue;
      cr.vel.y -= 25 * dt;
      cr.pos.addScaledVector(cr.vel, dt);
      if (cr.pos.y <= 1.1) {
        cr.pos.y = 1.1;
        cr.vel.y = cr.vel.y < -3 ? -cr.vel.y * 0.3 : 0;
        cr.vel.x *= 1 - Math.min(1, 2.5 * dt);
        cr.vel.z *= 1 - Math.min(1, 2.5 * dt);
        cr.spin.multiplyScalar(1 - Math.min(1, 4 * dt));
        // settle flat
        const e = new THREE.Euler().setFromQuaternion(cr.mesh.quaternion, "YXZ");
        const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.y, 0, "YXZ"));
        cr.mesh.quaternion.slerp(flat, Math.min(1, dt * 5));
      }
      const lim = WORLD - 2;
      cr.pos.x = Math.max(-lim, Math.min(lim, cr.pos.x));
      cr.pos.z = Math.max(-lim, Math.min(lim, cr.pos.z));
      cr.mesh.position.copy(cr.pos);
      cr.mesh.rotation.x += cr.spin.x * dt;
      cr.mesh.rotation.y += cr.spin.y * dt;
      cr.mesh.rotation.z += cr.spin.z * dt;
      if (cr.pos.y <= 1.11 && cr.vel.lengthSq() < 0.05 && cr.spin.lengthSq() < 0.01) {
        cr.awake = false;
      }
    }
  }

  private knock(cr: Crate) {
    if (!cr.awake) this.wakeAbove(cr);
    cr.awake = true;
    if (cr.knocked) return;
    cr.knocked = true;
    this.knocked++;
    this.combo++;
    this.comboTimer = 1.2;
    this.sfx.blip(180 + Math.random() * 80, 0.1, "triangle", 0.1);
    if (this.combo === 4) this.events.toast("STRIKE! 💥");
    if (this.knocked === this.crates.length)
      this.events.toast("Entire tech stack deployed… everywhere 🙃");
  }

  private wakeAbove(cr: Crate) {
    for (const o of this.crates) {
      if (o === cr || o.awake) continue;
      if (o.pos.y > cr.pos.y + 0.5 && Math.hypot(o.pos.x - cr.pos.x, o.pos.z - cr.pos.z) < 2.6) {
        o.awake = true;
        o.vel.set((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2);
        this.wakeAbove(o);
      }
    }
  }

  private updateStars(dt: number) {
    const c = this.car;
    for (const s of this.stars) {
      if (s.taken) {
        if (s.mesh.visible) {
          s.mesh.scale.multiplyScalar(1 - Math.min(1, dt * 8));
          s.mesh.position.y += dt * 8;
          if (s.mesh.scale.x < 0.05) s.mesh.visible = false;
        }
        continue;
      }
      s.mesh.rotation.y += dt * 2.2;
      s.mesh.position.y = s.pos.y + Math.sin(this.time * 2.5 + s.phase) * 0.3;
      const dx = s.pos.x - c.x;
      const dy = s.pos.y - (c.y + 0.9);
      const dz = s.pos.z - c.z;
      if (dx * dx + dy * dy + dz * dz < 2.7 * 2.7) {
        s.taken = true;
        this.collected++;
        this.sfx.blip(880, 0.12);
        this.events.collect(this.collected, this.stars.length);
        if (this.collected === this.stars.length) {
          this.events.toast("All stars collected! You found every one ⭐");
          this.burstConfetti(c.x, c.y + 6, c.z);
        }
      }
    }
  }

  private updateZones() {
    const c = this.car;
    let best: ZoneArea | null = null;
    let bestScore = Infinity;
    for (const z of this.zones) {
      const d = Math.hypot(c.x - z.x, c.z - z.z);
      if (d < z.r) {
        const score = d / z.r;
        if (score < bestScore) {
          bestScore = score;
          best = z;
        }
      }
    }
    if (best !== this.currentZone) {
      const same =
        best &&
        this.currentZone &&
        JSON.stringify(best.zone) === JSON.stringify(this.currentZone.zone);
      this.currentZone = best;
      if (!same) {
        this.events.zone(best ? best.zone : null);
        if (best) this.sfx.blip(660, 0.08, "sine", 0.06);
      }
    }
  }

  private updateEffects(dt: number, drifting: boolean, fs: number) {
    const c = this.car;
    // pads pulse
    for (const p of this.pads) p.mat.opacity = 0.45 + Math.sin(this.time * 3 + p.phase) * 0.25;
    // monuments
    if (this.capBoard) this.capBoard.rotation.y += dt * 0.5;
    for (const t of this.trophies) t.rotation.y += dt * 1.5;

    // skid marks
    this.skidTimer -= dt;
    if ((drifting || (this.input.down && fs > 12)) && c.y < 0.05 && this.skidTimer <= 0) {
      this.skidTimer = 0.03;
      const fx = Math.sin(c.heading);
      const fz = Math.cos(c.heading);
      const lx = Math.cos(c.heading);
      const lz = -Math.sin(c.heading);
      for (const side of [-1, 1]) {
        const x = c.x - fx * 1.38 + lx * side * 1.08;
        const z = c.z - fz * 1.38 + lz * side * 1.08;
        this.dummy.position.set(x, 0.045, z);
        this.dummy.rotation.order = "YXZ";
        this.dummy.rotation.set(-Math.PI / 2, c.heading, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.skid.setMatrixAt(this.skidIndex, this.dummy.matrix);
        this.skidIndex = (this.skidIndex + 1) % 600;
      }
      this.dummy.rotation.order = "XYZ";
      this.skid.instanceMatrix.needsUpdate = true;
    }

    // confetti
    if (this.confettiLife > 0) {
      this.confettiLife -= dt;
      const pos = this.confetti.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        this.confettiVel[i + 1] -= 14 * dt;
        this.confettiVel[i] *= 1 - dt * 0.8;
        this.confettiVel[i + 2] *= 1 - dt * 0.8;
        arr[i] += this.confettiVel[i] * dt;
        arr[i + 1] = Math.max(0.1, arr[i + 1] + this.confettiVel[i + 1] * dt);
        arr[i + 2] += this.confettiVel[i + 2] * dt;
      }
      pos.needsUpdate = true;
      (this.confetti.material as THREE.PointsMaterial).opacity = Math.min(1, this.confettiLife);
      if (this.confettiLife <= 0) this.confetti.visible = false;
    }
  }

  private updateCarVisual(dt: number, fs: number, ls: number, boosting: boolean) {
    const c = this.car;
    const rig = this.carRig;
    rig.root.position.set(c.x, c.y, c.z);
    rig.root.rotation.y = c.heading;

    // pitch: follow ramp slope on ground, nose follows velocity in the air
    let targetPitch = 0;
    const onRamp = this.groundAt(c.x, c.z) > 0 && c.onGround;
    if (onRamp) targetPitch = Math.atan2(RAMP.h, RAMP.z1 - RAMP.z0) * Math.cos(c.heading);
    else if (!c.onGround) targetPitch = Math.atan2(c.vy, Math.max(8, Math.abs(fs))) * 0.8;
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 8);
    rig.root.rotation.x = -c.pitch;

    // body roll + squat
    const targetRoll = Math.max(-0.12, Math.min(0.12, -ls * 0.012 - c.steer * fs * 0.0022));
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 6);
    rig.body.rotation.z = c.roll;
    const accelPitch = this.input.up ? -0.025 : this.input.down && fs > 2 ? 0.04 : 0;
    rig.body.rotation.x += (accelPitch - rig.body.rotation.x) * Math.min(1, dt * 5);
    c.bounce *= 1 - Math.min(1, dt * 6);
    rig.body.position.y = -c.bounce * 0.5 + Math.sin(this.time * 30) * c.bounce * 0.15;

    for (const p of rig.frontPivots) p.rotation.y = c.steer * 0.45;
    for (const s of rig.spinners) s.rotation.x += (fs / 0.44) * dt;

    const braking = this.input.down && fs > 1;
    rig.tail.emissiveIntensity = braking ? 3 : 0.6;
    rig.flame.visible = boosting;
    if (boosting) rig.flame.scale.set(1, 0.8 + Math.random() * 0.6, 1);
    (rig.glow.material as THREE.MeshBasicMaterial).opacity = c.onGround ? 1 : 0.4;
  }

  private updateCamera(dt: number, fs: number, boosting: boolean) {
    const c = this.car;
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    const modes = [
      { back: 10, up: 4.4, look: 4 },
      { back: 18, up: 9, look: 6 },
      { back: 0.01, up: 55, look: 0 },
    ];
    const m = modes[this.camMode];
    const desired = new THREE.Vector3(
      c.x - fx * m.back,
      Math.max(c.y, 0) + m.up,
      c.z - fz * m.back,
    );
    if (this.camMode === 2) desired.set(c.x, 55, c.z + 18);
    this.camPos.lerp(desired, 1 - Math.exp(-dt * (this.camMode === 2 ? 3 : 4.5)));
    const look = new THREE.Vector3(c.x + fx * m.look, c.y + 1.2, c.z + fz * m.look);
    this.camLook.lerp(look, 1 - Math.exp(-dt * 10));

    this.shake *= 1 - Math.min(1, dt * 5);
    const s = this.shake;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * s,
      this.camPos.y + (Math.random() - 0.5) * s,
      this.camPos.z + (Math.random() - 0.5) * s,
    );
    this.camera.lookAt(this.camLook);

    const fov = 62 + Math.min(14, Math.abs(fs) * 0.28) + (boosting ? 5 : 0);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3);
      this.camera.updateProjectionMatrix();
    }

    // keep the shadow frustum centred on the car
    this.moon.position.set(c.x - 40, 80, c.z + 30);
    this.moon.target.position.set(c.x, 0, c.z);
  }

  /* ---------------- minimap ---------------- */

  private drawMinimap() {
    const ctx = this.mapCtx;
    if (!ctx) return;
    const cvs = this.minimap;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = cvs.clientWidth || 160;
    if (cvs.width !== Math.round(size * dpr)) {
      cvs.width = Math.round(size * dpr);
      cvs.height = Math.round(size * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = size / (WORLD * 2);
    const X = (x: number) => (x + WORLD) * s;
    const Z = (z: number) => (z + WORLD) * s;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "rgba(15,23,42,0.85)";
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = "rgba(148,163,184,0.55)";
    ctx.lineWidth = Math.max(2, ROAD_HALF * 2 * s);
    ctx.beginPath();
    ctx.moveTo(X(0), Z(-165));
    ctx.lineTo(X(0), Z(112));
    ctx.moveTo(X(-130), Z(CROSS_Z));
    ctx.lineTo(X(130), Z(CROSS_Z));
    ctx.stroke();

    const seen = new Set<string>();
    for (const z of this.zones) {
      if (z.zone.kind === "skills") {
        ctx.fillStyle = "rgba(251,191,36,0.15)";
        ctx.beginPath();
        ctx.arc(X(z.x), Z(z.z), z.r * s, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      const key = `${z.x},${z.z}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ctx.fillStyle = z.color;
      ctx.beginPath();
      ctx.arc(X(z.x), Z(z.z), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fde047";
    for (const st of this.stars) {
      if (st.taken) continue;
      ctx.fillRect(X(st.pos.x) - 1.5, Z(st.pos.z) - 1.5, 3, 3);
    }

    // car
    const c = this.car;
    ctx.save();
    ctx.translate(X(c.x), Z(c.z));
    ctx.rotate(-c.heading + Math.PI);
    ctx.fillStyle = "#22d3ee";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
