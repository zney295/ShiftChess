import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Color, Move, Piece, PieceSymbol, Square } from "chess.js";
import {
  box,
  contactShadowSize,
  furniture,
  illuminate,
  mesh,
  pieceModel,
  satin,
  softContactTexture,
  studioEnvironment,
  worldBackdrop,
  type Setting,
} from "./models";
import { movesShiftPair, type Shift } from "./rules";
import { StageCamera, type CameraShot } from "./stage-camera";
import {
  boardTileTextures,
  flatPieceMaterial,
  glowDiscTexture,
  impactFlashTexture,
  moveDotTexture,
  shiftPortalTexture,
  shockwaveRingTexture,
  softSmokeTexture,
  sparkGeometry,
} from "./stage-textures";
export type { CameraShot } from "./stage-camera";

const alphabet = "abcdefgh";
const shiftColors = ["#f97316", "#7c3aed"] as const;
const boardHeight = 0.004;
const captureHoldMs = 45;
const touchSlop = 12;
const touchTargetMargin = 0.16;
const squareAt = (x: number, z: number) => (alphabet[x] + (8 - z)) as Square;
const point = (s: Square) =>
  new T.Vector3(alphabet.indexOf(s[0]) - 3.5, boardHeight, 4.5 - Number(s[1]));
const smooth = (x: number) => x * x * (3 - 2 * x);
const flip = (side: Color) => (side === "w" ? 1 : -1);

let cachedPillarMap: T.CanvasTexture | undefined;
function pillarGradientTexture() {
  if (cachedPillarMap) return cachedPillarMap;
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, "rgba(255, 250, 238, 0.95)");
  g.addColorStop(0.18, "rgba(255, 238, 205, 0.68)");
  g.addColorStop(0.55, "rgba(255, 220, 175, 0.22)");
  g.addColorStop(1, "rgba(255, 210, 160, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);
  cachedPillarMap = new T.CanvasTexture(canvas);
  cachedPillarMap.colorSpace = T.SRGBColorSpace;
  cachedPillarMap.userData.shared = true;
  return cachedPillarMap;
}

type Board = (({ square: Square } & Piece) | null)[][];
type PieceMesh = T.Group & { userData: Piece & { square: Square; restScale?: T.Vector3; symbol?: T.Sprite } };
type BoardPress = {
  id: number;
  x: number;
  y: number;
};
const pressAt = (event: PointerEvent): BoardPress => ({ id: event.pointerId, x: event.clientX, y: event.clientY });
const pressDistance = (press: BoardPress, event: PointerEvent) => Math.hypot(event.clientX - press.x, event.clientY - press.y);
type Drag = BoardPress & {
  piece: PieceMesh;
  active: boolean;
  wasSelected: boolean;
  movedAt: number;
  tilt: T.Vector2;
};
type Animation = {
  duration: number;
  start: number;
  render: (progress: number) => void;
};
type Tween = Animation & { end: (completed: boolean) => void };
type AppliedShift = { event: Shift; pairs: ReadonlySet<number> };

export class Stage {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: T.WebGLRenderer;
  private readonly environment: T.WebGLRenderTarget;
  private readonly scene = new T.Scene();
  private readonly rig = new StageCamera();
  private readonly light = new T.DirectionalLight();
  private readonly sky = new T.HemisphereLight();
  private readonly rim = new T.DirectionalLight();
  private readonly meshes = new Map<Square, PieceMesh>();
  private readonly pieceLayer = new T.Group();
  private readonly flatPieces = new T.Group();
  private readonly flatMaterials = new Map<string, T.SpriteMaterial>();
  private readonly contactShadows = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: softContactTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    32,
  );
  private readonly contactMatrix = new T.Matrix4();
  private readonly legalTargets = new Set<Square>();
  private inputEnabled = true;
  private activeSide: Color = "w";
  private readonly hoverMarker = new T.Mesh(
    new T.RingGeometry(0.34, 0.43, 40),
    new T.MeshBasicMaterial({
      color: "#fbf5ea",
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  private readonly dots = new T.Group();
  private readonly selectionRing = new T.Mesh(
    new T.RingGeometry(0.625, 0.672, 4, 1, Math.PI / 4),
    new T.MeshBasicMaterial({
      color: "#14b8a6",
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  private readonly legalDots = new Map<Square, T.Mesh>();
  private readonly dotGeometry = new T.PlaneGeometry(0.42, 0.42);
  private readonly captureGeometry = new T.RingGeometry(0.39, 0.46, 36);
  private readonly dotMaterial = new T.MeshBasicMaterial({
    map: moveDotTexture(),
    transparent: true,
    opacity: 0.98,
    toneMapped: false,
    depthWrite: false,
    side: T.DoubleSide,
  });
  private readonly captureMaterial = new T.MeshBasicMaterial({
    color: "#e11d48",
    transparent: true,
    opacity: 0.98,
    toneMapped: false,
    depthWrite: false,
  });
  private readonly markers = new Map<Square, T.Mesh>();
  private readonly models = new Map<
    string,
    { template: T.Group; pool: PieceMesh[] }
  >();
  private readonly links = new T.Group();
  private readonly labels = { w: new T.Group(), b: new T.Group() };
  private linkKey?: string;
  private pendingShift: Shift | null = null;
  private recentShift?: AppliedShift;
  private shifting = false;
  private readonly raycaster = new T.Raycaster();
  private readonly pointer = new T.Vector2();
  private readonly hitPoint = new T.Vector3();
  private readonly groundPlane = new T.Plane(new T.Vector3(0, 1, 0), -boardHeight);
  private readonly dragPlane = new T.Plane(new T.Vector3(0, 1, 0), -0.34);
  private drag?: Drag;
  private touchTap?: BoardPress & { square: Square };
  private dropped?: { from: Square; to: Square };
  private selected?: Square;
  private checked?: Square;
  private checkStarted = 0;
  private hovered?: Square;
  private room?: T.Group;
  private scenery?: T.Group;
  private setting?: Setting;
  private overhead = false;
  private touchControls = false;
  private presentation = false;
  private speed: "normal" | "fast" = "normal";
  private cameraShake = true;
  private showHints = true;
  private viewportHeight = 720;
  private readonly tiles: T.InstancedMesh[] = [];
  private readonly tileMatrix = new T.Matrix4();
  private readonly effects = new T.Group();
  private readonly shiftTrails = new T.Group();
  private readonly particleGeometry = new T.IcosahedronGeometry(0.044, 0);
  private readonly sparkGeometry = sparkGeometry();
  private readonly chipGeometry = new T.TetrahedronGeometry(0.068);
  private readonly pulseBeadGeometry = new T.SphereGeometry(0.042, 12, 10);
  private readonly arrowHeadGeometry = new T.ConeGeometry(0.072, 0.21, 4).scale(1.15, 1, 0.52);
  private readonly shockwaveGeometry = new T.PlaneGeometry(1.15, 1.15);
  private readonly effectMaterials = ["#f97316", "#e11d48", "#8b5cf6", "#fff8ec", "#14b8a6"].map(color =>
    new T.MeshBasicMaterial({ color, side: T.DoubleSide, depthWrite: false, toneMapped: false }));
  private readonly smokeMap = softSmokeTexture();
  private readonly flashMap = impactFlashTexture();
  private readonly shockwaveMap = shockwaveRingTexture();
  private readonly haloMaterials = shiftColors.map(color =>
    new T.SpriteMaterial({
      map: glowDiscTexture(),
      color,
      transparent: true,
      opacity: 0.48,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
  private particles: {
    object: T.Object3D;
    velocity: T.Vector3;
    born: number;
    life: number;
    disposeMaterial?: boolean;
  }[] = [];
  private shiftPulses: { bead: T.Mesh; halo: T.Sprite; curve: T.QuadraticBezierCurve3; phase: number }[] = [];
  private selectedAt = 0;
  private shakeUntil = 0;
  private shakeDuration = 180;
  private shakeIntensity = 0.065;
  private shakeDir?: [number, number];
  private lastTick = 0;
  private readonly motes = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(
      Array.from({ length: 22 }, (_, index) => [
        Math.sin(index * 2.399) * (4.0 + index % 4 * 0.85),
        0.45 + index % 7 * 0.42,
        Math.cos(index * 2.399) * (4.0 + index % 4 * 0.85),
      ]).flat(), 3)),
    new T.PointsMaterial({ color: "#bca171", size: 0.048, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  private readonly markGeometry = new T.PlaneGeometry(1, 1);
  private readonly moveMarker = new T.MeshBasicMaterial({
    color: "#4a92a7",
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: T.DoubleSide,
  });
  private readonly shiftMarkers = shiftColors.map(color =>
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  private readonly zoneMarker = new T.MeshBasicMaterial({
    color: "#f59a42",
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: T.DoubleSide,
  });
  private readonly checkMarker = new T.MeshBasicMaterial({
    color: "#e11d48",
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    side: T.DoubleSide,
  });
  private readonly checkRipple = new T.Mesh(this.captureGeometry, new T.MeshBasicMaterial({
    color: "#ff9f1c", transparent: true, depthWrite: false, toneMapped: false,
  }));
  private readonly alarmAmber = new T.Color("#ff9f1c");
  private readonly alarmCoral = new T.Color("#e11d48");
  private readonly linkMaterials = shiftColors.map(color =>
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  private readonly linkAuraMaterials = shiftColors.map(color =>
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      blending: T.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  private readonly portalMap = shiftPortalTexture();
  private readonly glowMap = glowDiscTexture();
  private readonly shiftEffects = this.shiftMarkers.map(({ color }) => {
    const geometry = new T.PlaneGeometry(1.16, 1.16);
    const material = new T.MeshBasicMaterial({
      color,
      map: this.portalMap,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const rings = [new T.Mesh(geometry, material), new T.Mesh(geometry, material.clone())];
    rings.forEach((ring) => {
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 3;
      ring.visible = false;
    });
    return rings;
  });
  private readonly underGlows = shiftColors.map((color) => {
    const geometry = new T.PlaneGeometry(1.28, 1.28);
    const material = new T.MeshBasicMaterial({
      color,
      map: this.glowMap,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const discs = [new T.Mesh(geometry, material), new T.Mesh(geometry, material.clone())];
    discs.forEach((disc) => {
      disc.rotation.x = -Math.PI / 2;
      disc.renderOrder = 2;
      disc.visible = false;
    });
    return discs;
  });
  private readonly pillarGeometry = new T.CylinderGeometry(0.38, 0.47, 1.85, 24, 1, true).translate(0, 0.925, 0);
  private readonly shiftPillars = shiftColors.map((color) => {
    const material = new T.MeshBasicMaterial({
      color,
       alphaMap: pillarGradientTexture(),
      transparent: true,
      opacity: 0,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const beams = [
      new T.Mesh(this.pillarGeometry, material),
      new T.Mesh(this.pillarGeometry, material.clone()),
    ];
    beams.forEach((beam) => {
      beam.renderOrder = 6;
      beam.visible = false;
    });
    return beams;
  });
  private readonly tileMaterials = [satin("#ffffff", 0.68, 0.02), satin("#ffffff", 0.68, 0.02)].map((surface) => {
    surface.fog = false;
    return surface;
  });
  private readonly badgeGeometry = new T.PlaneGeometry(1, 1);
  private readonly pairBadges = [this.pairBadge("A", "#a83708"), this.pairBadge("B", "#6d28d9")];
  private arrival?: Animation;
  private tween?: Tween;
  private side: Color = "w";
  private facingAngle?: number;
  private rotateVersion = 0;
  private needsRender = true;
  private readonly motion = matchMedia("(prefers-reduced-motion: reduce)");
  onSquare?: (square: Square, keepSelected?: boolean) => void;

  constructor(host: HTMLElement) {
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.environment = studioEnvironment(this.renderer, this.scene);
    this.canvas = this.renderer.domElement;
    this.effects.add(this.shiftTrails);
    host.append(this.canvas);
    this.contactShadows.count = 0;
    this.contactShadows.frustumCulled = false;
    this.contactShadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.scene.add(this.sky, this.light, this.rim, this.links, this.contactShadows, this.pieceLayer, this.flatPieces);
    this.flatPieces.visible = false;
    this.scene.add(this.labels.w, this.labels.b, this.effects, this.motes);
    this.scene.add(...this.shiftEffects.flat(), ...this.underGlows.flat(), ...this.shiftPillars.flat());
    this.hoverMarker.rotation.x = -Math.PI / 2;
    this.hoverMarker.visible = false;
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.visible = false;
    this.checkRipple.rotation.x = -Math.PI / 2;
    this.checkRipple.visible = false;
    this.scene.add(this.hoverMarker, this.selectionRing, this.checkRipple, this.dots);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    Object.assign(this.light.shadow.camera, {
      left: -6.4,
      right: 6.4,
      top: 6.4,
      bottom: -6.4,
      near: 0.8,
      far: 23,
    });
    this.light.shadow.radius = 2.0;
    this.light.shadow.normalBias = 0.014;
    this.light.shadow.bias = -0.00017;
    const base = box(8.02, 0.08, 8.02, satin("#2b3e54"), 0, -0.052, 0);
    base.castShadow = false;
    this.scene.add(base);
    const tileGeometry = new RoundedBoxGeometry(0.987, 0.084, 0.987, 2, 0.033);
    const tiles = this.tileMaterials.map((surface) => {
      const tile = new T.InstancedMesh(tileGeometry, surface, 32);
      tile.receiveShadow = true;
      this.scene.add(tile);
      return tile;
    });
    this.tiles.push(...tiles);
    const matrix = new T.Matrix4();
    for (let z = 0; z < 8; z++)
      for (let x = 0; x < 8; x++) {
        tiles[(x + z) % 2].setMatrixAt(
          z * 4 + Math.floor(x / 2),
          matrix.makeTranslation(x - 3.5, -0.042, z - 3.5),
        );
        const marker = mesh(
          this.markGeometry,
          this.moveMarker,
          x - 3.5,
          0.004,
          z - 3.5,
        );
        marker.rotation.x = -Math.PI / 2;
        marker.castShadow = marker.receiveShadow = marker.visible = false;
        this.markers.set(squareAt(x, z), marker);
        this.scene.add(marker);
      }
    for (let i = 0; i < 8; i++) {
      this.labels.w.add(
        this.label(alphabet[i], i - 3.5, 4.13, 0),
        this.label(String(8 - i), -4.12, i - 3.5, 0),
      );
      this.labels.b.add(
        this.label(alphabet[i], i - 3.5, -4.13, Math.PI),
        this.label(String(8 - i), 4.12, i - 3.5, Math.PI),
      );
    }
    // Let pointer events own the board gesture so a native drag cannot consume the next tap.
    this.canvas.addEventListener("touchstart", (event) => {
      if (this.inputEnabled && event.cancelable) event.preventDefault();
    }, { passive: false });
    this.canvas.addEventListener("pointerdown", (event) => this.press(event));
    this.canvas.addEventListener("pointermove", (event) => this.pointAt(event));
    this.canvas.addEventListener("pointerup", (event) => this.drop(event));
    const cancelPointer = (event: PointerEvent) => {
      if (event.pointerId === this.drag?.id) this.cancelDrag();
      if (event.pointerId === this.touchTap?.id) this.cancelTouchTap();
    };
    this.canvas.addEventListener("pointercancel", cancelPointer);
    this.canvas.addEventListener("lostpointercapture", cancelPointer);
    this.canvas.addEventListener("pointerleave", () => this.clearHover());
    const renderSize = new T.Vector2();
    const layout = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      this.renderer.getSize(renderSize);
      if (renderSize.x !== w || renderSize.y !== h) this.renderer.setSize(w, h, false);
      if (this.rig.camera.aspect !== w / h) {
        this.rig.camera.aspect = w / h;
        this.rig.camera.updateProjectionMatrix();
        this.updateScenery();
      }
      this.viewportHeight = h;
      this.needsRender = true;
    };
    const observer = new ResizeObserver(layout);
    observer.observe(host);
    this.motion.addEventListener("change", () => { this.needsRender = true; });
    layout();
    this.setSetting("park");
    this.frame("w");
    this.renderer.setAnimationLoop((ms) => this.tick(ms));
  }

  private aimPointer(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    this.raycaster.setFromCamera(this.pointer, this.viewCamera);
  }

  private press(event: PointerEvent) {
    const touch = event.pointerType === "touch";
    if (!this.inputEnabled || this.drag || this.touchTap || event.button !== 0 || (touch && !event.isPrimary)) return;
    this.dropped = undefined;
    this.finishArrival();
    this.scene.updateMatrixWorld(true);
    this.aimPointer(event);
    const square = this.pickSquare(touch);
    if (!square) return;
    const piece = this.meshes.get(square);
    if (!piece || piece.userData.color !== this.activeSide) {
      if (!touch) this.onSquare?.(square);
      else if (this.legalTargets.has(square)) {
        this.touchTap = { ...pressAt(event), square };
        this.canvas.setPointerCapture(event.pointerId);
      }
      return;
    }
    const wasSelected = square === this.selected;
    if (!touch) this.onSquare?.(square, true);
    this.drag = {
      ...pressAt(event),
      piece,
      active: false,
      wasSelected,
      movedAt: performance.now(),
      tilt: new T.Vector2(),
    };
    this.canvas.setPointerCapture(event.pointerId);
  }

  private pointAt(event: PointerEvent) {
    if (!this.inputEnabled) return;
    const tap = this.touchTap;
    if (tap) {
      if (tap.id === event.pointerId && pressDistance(tap, event) >= touchSlop) this.cancelTouchTap();
      return;
    }
    const drag = this.drag;
    if (drag && drag.id !== event.pointerId) return;
    const touch = event.pointerType === "touch";
    this.aimPointer(event);
    if (drag && !drag.active && pressDistance(drag, event) >= (touch ? touchSlop : 7)) {
      drag.active = true;
      this.clearHover();
      this.onSquare?.(drag.piece.userData.square, true);
      this.canvas.style.cursor = "grabbing";
    }
    if (drag?.active) {
      this.showHover(this.legalDrop(this.floorSquare(), touch));
      const { position, rotation } = drag.piece;
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.hitPoint) && !position.equals(this.hitPoint)) {
        const now = performance.now();
        const seconds = T.MathUtils.clamp((now - drag.movedAt) / 1000, 0.008, 0.05);
        const vx = (this.hitPoint.x - position.x) / seconds;
        const vz = (this.hitPoint.z - position.z) / seconds;
        drag.tilt.set(T.MathUtils.clamp(vz * 0.015, -0.24, 0.24), T.MathUtils.clamp(-vx * 0.015, -0.24, 0.24));
        drag.movedAt = now;
        position.copy(this.hitPoint);
        if (!this.motion.matches) {
          rotation.set(T.MathUtils.lerp(rotation.x, drag.tilt.x, 0.45), 0,
            T.MathUtils.lerp(rotation.z, drag.tilt.y, 0.45));
        }
        this.invalidateShadows();
      }
      return;
    }
    if (touch) return;
    const square = this.pickSquare();
    const piece = square && this.meshes.get(square);
    const movable = piece && piece.userData.color === this.activeSide;
    const hover = square && (movable || this.legalTargets.has(square)) ? square : undefined;
    this.showHover(hover);
    this.canvas.style.cursor = movable ? "grab" : hover ? "pointer" : "default";
  }

  private drop(event: PointerEvent) {
    const tap = this.touchTap;
    if (tap?.id === event.pointerId) {
      this.cancelTouchTap();
      if (pressDistance(tap, event) < touchSlop && this.legalTargets.has(tap.square)) this.onSquare?.(tap.square);
      return;
    }
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    const touch = event.pointerType === "touch";
    this.aimPointer(event);
    if (drag.active) {
      const tile = this.legalDrop(this.floorSquare(), touch);
      const from = drag.piece.userData.square;
      this.cancelDrag();
      if (tile) {
        this.dropped = { from, to: tile };
        this.onSquare?.(tile);
      }
      return;
    }
    this.cancelDrag();
    if (touch ? pressDistance(drag, event) < touchSlop : drag.wasSelected) this.onSquare?.(drag.piece.userData.square);
  }

  private cancelTouchTap() {
    const tap = this.touchTap;
    this.touchTap = undefined;
    if (tap && this.canvas.hasPointerCapture(tap.id)) this.canvas.releasePointerCapture(tap.id);
  }

  private cancelDrag() {
    const drag = this.drag;
    if (!drag) return;
    this.drag = undefined;
    if (drag.active) {
      this.place(drag.piece.userData.square, drag.piece);
      this.clearHover();
      this.invalidateShadows();
    }
    if (this.canvas.hasPointerCapture(drag.id)) this.canvas.releasePointerCapture(drag.id);
  }

  private pickSquare(touch = false) {
    const floor = this.floorSquare();
    if (floor && this.selected && this.legalTargets.has(floor)) return floor;
    const piece = this.overhead ? undefined : this.hitPiece();
    if (!touch || piece) return piece ?? floor;
    return this.legalDrop(floor, true) ?? floor;
  }

  private legalDrop(floor: Square | undefined, touch: boolean) {
    if (floor && this.legalTargets.has(floor)) return floor;
    if (!touch || !floor || this.meshes.has(floor)) return;
    const contact = this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint);
    if (!contact) return;
    // Only forgive a near miss on an empty square when exactly one destination is close.
    const reach = 0.5 + touchTargetMargin;
    let target: Square | undefined;
    for (const square of this.legalTargets) {
      const center = point(square);
      if (Math.abs(contact.x - center.x) > reach || Math.abs(contact.z - center.z) > reach) continue;
      if (target) return;
      target = square;
    }
    return target;
  }

  private floorSquare() {
    const p = this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint);
    if (p && Math.abs(p.x) < 4 && Math.abs(p.z) < 4)
      return squareAt(Math.floor(p.x + 4), Math.floor(p.z + 4));
  }

  private hitPiece(): Square | undefined {
    const hit = this.raycaster.intersectObjects(this.pieceLayer.children, true)[0];
    if (!hit) return;
    let root = hit.object;
    while (root.parent && root.parent !== this.pieceLayer) root = root.parent;
    return root.userData.square;
  }

  private showHover(square?: Square) {
    if (square === this.hoverMarker.userData.square) return;
    this.hoverMarker.userData.square = square;
    this.hovered = square;
    this.hoverMarker.visible = Boolean(square);
    if (square) this.hoverMarker.position.copy(point(square)).setY(0.019);
    this.needsRender = true;
  }

  private clearHover() {
    this.showHover();
    this.canvas.style.cursor = "default";
  }

  private readonly labelMaterials = new Map<string, T.MeshBasicMaterial>();
  private readonly labelGeometry = new T.PlaneGeometry(0.28, 0.28);

  private label(value: string, x: number, z: number, angle: number) {
    let mat = this.labelMaterials.get(value);
    if (!mat) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const c = canvas.getContext("2d", { willReadFrequently: true })!;
      c.font = "900 43px Nunito, system-ui";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineWidth = 5;
      c.strokeStyle = "#15162d";
      c.strokeText(value, 32, 33);
      c.fillStyle = "#fff9eb";
      c.fillText(value, 32, 33);
      const texture = new T.CanvasTexture(canvas);
      texture.colorSpace = T.SRGBColorSpace;
      mat = new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
      });
      this.labelMaterials.set(value, mat);
    }
    const item = new T.Mesh(this.labelGeometry, mat);
    item.position.set(x, 0.013, z);
    item.rotation.set(-Math.PI / 2, 0, angle);
    return item;
  }

  private pairBadge(letter: string, color: string) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(83, 13, 42, 42, 12);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(85, 15, 38, 38, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "850 26px Nunito, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(letter, 104, 34);

    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  setSetting(setting: Setting) {
    if (this.setting === setting) return;
    this.setting = setting;
    if (this.room) {
      this.scene.remove(this.room);
      const geometries = new Set<T.BufferGeometry>();
      const materials = new Set<T.Material>();
      this.room.traverse(object => {
        if (!(object instanceof T.Mesh)) return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material])
          materials.add(material);
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => {
        if (material.userData?.shared) return;
        const map = (material as T.MeshStandardMaterial).map;
        if (map && !map.userData?.shared) map.dispose();
        material.dispose();
      });
    }
    const { group, scenery } = furniture(setting);
    this.room = group;
    this.scenery = scenery;
    this.updateScenery();
    this.scene.add(this.room);
    const tiles = boardTileTextures(setting);
    this.tileMaterials.forEach((tile, i) => {
      tile.map = tiles[i];
      tile.needsUpdate = true;
    });
    illuminate(setting, this.light, this.sky, this.rim);
    this.invalidateShadows();
  }

  setPresentation(enabled: boolean) {
    this.presentation = enabled;
    if (!enabled) this.rig.setShot();
    this.updateScenery();
    if (!enabled && this.rig.camera.view?.enabled) this.rig.camera.clearViewOffset();
    this.setInteraction(!enabled, this.activeSide);
    this.needsRender = true;
  }

  private updateScenery() {
    if (!this.setting) return;
    if (this.scenery) this.scenery.visible = !this.presentation || this.rig.camera.aspect >= 1.1;
    this.scene.background = worldBackdrop(this.setting);
    this.scene.fog = new T.Fog(this.setting === "park" ? "#cbdedb" : "#d9c8b5", 19, 40);
  }

  suspend() {
    this.cancelAnimations();
    this.setInteraction(false);
    this.renderer.setAnimationLoop(null);
    this.scene.environment = null;
    this.environment.dispose();
    this.canvas.hidden = true;
  }

  setShot(shot?: CameraShot) {
    this.rig.setShot(shot);
    this.invalidateShadows();
  }

  preferences(options: { speed?: "normal" | "fast"; cameraShake?: boolean; showHints?: boolean }) {
    this.speed = options.speed ?? this.speed;
    this.cameraShake = options.cameraShake ?? this.cameraShake;
    if (!this.cameraShake) this.shakeUntil = 0;
    this.showHints = options.showHints ?? this.showHints;
    this.dots.visible = this.showHints;
    this.needsRender = true;
  }

  sync(board: Board) {
    let changed = false;
    for (const [square, object] of this.meshes) {
      const cell = board[8 - Number(square[1])][alphabet.indexOf(square[0])];
      if (cell?.color === object.userData.color && cell.type === object.userData.type)
        continue;
      this.finishArrival();
      this.release(square, object);
      changed = true;
    }
    for (const row of board) {
      for (const cell of row) {
        if (!cell || this.meshes.has(cell.square)) continue;
        this.finishArrival();
        const { color, type, square } = cell;
        const key = color + type;
        let models = this.models.get(key);
        if (!models) {
          models = { template: pieceModel(type, color), pool: [] };
          this.models.set(key, models);
        }
        const object = models.pool.pop() ?? Object.assign(models.template.clone(), {
          userData: { color, type, square },
        });
        object.userData.restScale ??= object.scale.clone();
        this.pieceLayer.add(object);
        this.place(square, object);
        if (this.overhead) this.addFlatPiece(object);
        changed = true;
      }
    }
    if (changed) this.invalidateShadows();
  }

  private place(square: Square, object: PieceMesh) {
    object.position.copy(point(square));
    object.rotation.set(0, 0, 0);
    if (object.userData.restScale) object.scale.copy(object.userData.restScale);
    object.userData.square = square;
    this.meshes.set(square, object);
  }

  private release(square: Square, object: PieceMesh) {
    this.meshes.delete(square);
    this.pieceLayer.remove(object);
    if (object.userData.symbol) this.flatPieces.remove(object.userData.symbol);
    this.models.get(object.userData.color + object.userData.type)!.pool.push(object);
  }

  private addFlatPiece(piece: PieceMesh) {
    const data = piece.userData;
    if (!data.symbol) {
      const key = data.color + data.type;
      let surface = this.flatMaterials.get(key);
      if (!surface) {
        surface = flatPieceMaterial(data);
        this.flatMaterials.set(key, surface);
      }
      data.symbol = new T.Sprite(surface);
    }
    this.flatPieces.add(data.symbol);
  }

  revealPieces() {
    if (this.motion.matches || this.arrival || this.tween || !this.meshes.size)
      return;
    const arrivals = Array.from(this.meshes.values(), (object) => ({
      object,
      scale: object.scale.clone(),
      delay:
        (Math.abs(object.position.x) - 0.5) * 38 +
        (3.5 - Math.abs(object.position.z)) * 30,
    }));
    const duration = 540;
    const render = (progress: number) => {
      for (const { object, scale, delay } of arrivals) {
        const t = T.MathUtils.clamp((progress * duration - delay) / 350, 0, 1);
        const pop = T.MathUtils.smoothstep(t, 0, 0.72);
        const settle = T.MathUtils.smoothstep(t, 0.72, 1);
        const size = 1 - 0.42 * (1 - pop) + 0.05 * (pop - settle);
        object.scale.copy(scale).multiplyScalar(size);
        object.position.y = boardHeight + 0.38 * (1 - smooth(t));
      }
    };
    this.arrival = { duration, start: performance.now(), render };
    render(0);
  }

  private finishArrival() {
    if (!this.arrival) return;
    this.arrival.render(1);
    this.arrival = undefined;
    this.invalidateShadows();
  }

  indicate(
    shift: Shift | null,
    chosen?: Square,
    legal: Square[] = [],
    checked?: Square,
    lastMove?: Move,
    showRecent = false,
    zoneSquares: Square[] = [],
  ) {
    if (this.shifting) return;
    this.pendingShift = shift;
    if (chosen && chosen !== this.selected) this.selectedAt = performance.now();
    this.selected = chosen;
    if (checked && checked !== this.checked) this.checkStarted = performance.now();
    this.checked = checked;
    this.checkRipple.visible = Boolean(checked);
    if (checked) this.checkRipple.position.copy(point(checked)).setY(0.031);
    this.selectionRing.visible = Boolean(chosen);
    if (chosen) this.selectionRing.position.copy(point(chosen)).setY(0.025);
    const recent = showRecent ? this.recentShift : undefined;
    const displayed = shift ?? recent?.event;
    const pairs = shift ? undefined : recent?.pairs;
    this.colorShift(displayed?.effect);
    if (!showRecent) this.recentShift = undefined;
    const zoneSet = new Set(displayed ? [] : zoneSquares);
    this.legalTargets.clear();
    for (const dot of this.legalDots.values()) dot.visible = false;
    for (const square of legal) {
      this.legalTargets.add(square);
      const capture = this.meshes.has(square);
      let dot = this.legalDots.get(square);
      if (!dot) {
        dot = new T.Mesh(this.dotGeometry, this.dotMaterial);
        dot.rotation.x = -Math.PI / 2;
        dot.position.copy(point(square)).setY(0.045);
        this.legalDots.set(square, dot);
        this.dots.add(dot);
      }
      dot.visible = true;
      dot.geometry = capture ? this.captureGeometry : this.dotGeometry;
      dot.scale.setScalar(this.touchControls && !capture ? 1.45 : 1);
      dot.position.y = capture ? 0.045 : 0.022;
      dot.material = capture ? this.captureMaterial : this.dotMaterial;
    }
    for (const [square, marker] of this.markers) {
      const index =
        displayed?.pairs.findIndex(
          (pair, index) => (!pairs || pairs.has(index)) && pair.includes(square),
        ) ?? -1;
      const inZone = zoneSet.has(square);
      marker.visible =
        index >= 0 ||
        inZone ||
        (square !== chosen && (square === lastMove?.from || square === lastMove?.to)) ||
        square === checked;
      marker.material =
        square === checked
          ? this.checkMarker
          : index >= 0
            ? this.shiftMarkers[index]
            : inZone
              ? this.zoneMarker
              : this.moveMarker;
      this.elevateTile(square, index >= 0 && Boolean(shift) ? 0.024 : 0);
    }
    // Keep the portal and its pair pin visible with reduced motion enabled.
    for (let pairIdx = 0; pairIdx < this.shiftEffects.length; pairIdx++) {
      const pair = shift?.pairs[pairIdx];
      const [ringA, ringB] = this.shiftEffects[pairIdx];
      const [glowA, glowB] = this.underGlows[pairIdx];
      if (pair) {
        const pA = point(pair[0]);
        const pB = point(pair[1]);
        ringA.position.copy(pA).setY(0.036);
        ringB.position.copy(pB).setY(0.036);
        ringA.rotation.z = ringB.rotation.z = 0;
        ringA.scale.setScalar(0.95);
        ringB.scale.setScalar(0.95);
        glowA.position.copy(pA).setY(0.008);
        glowB.position.copy(pB).setY(0.008);
        ringA.visible = ringB.visible = true;
        ringA.material.opacity = ringB.material.opacity = 0.88;
        glowA.visible = glowB.visible = !this.motion.matches;
      } else {
        ringA.visible = ringB.visible = false;
        glowA.visible = glowB.visible = false;
      }
    }
    this.needsRender = true;
    this.showShift(displayed, Boolean(shift), pairs);
  }

  private showShift(shift: Shift | undefined, arrows: boolean, pairs?: ReadonlySet<number>) {
    const linkKey = shift
      ? [this.side, this.overhead, shift.effect, arrows, ...shift.pairs.map((pair, index) =>
          (!pairs || pairs.has(index)) && [pair, ...pair.map((square) => this.meshes.has(square))].join(":"),
        )].join("|")
      : "";
    if (this.linkKey === linkKey) return;
    this.linkKey = linkKey;
    this.shiftPulses = [];
    while (this.links.children.length) {
      const item = this.links.children[0];
      this.links.remove(item);
      if (
        item instanceof T.Mesh &&
        item.geometry !== this.badgeGeometry &&
        item.geometry !== this.pulseBeadGeometry &&
        item.geometry !== this.arrowHeadGeometry
      ) {
        item.geometry.dispose();
      }
    }
    shift?.pairs.forEach(([a, b], index) => {
      if (pairs && !pairs.has(index)) return;
      for (const square of [a, b]) {
        const badge = new T.Mesh(this.badgeGeometry, this.pairBadges[index]);
        badge.position.copy(point(square)).setY(0.041);
        badge.rotation.set(-Math.PI / 2, 0, this.side === "w" ? 0 : Math.PI);
        badge.renderOrder = 5;
        this.links.add(badge);
      }
      if (!arrows) return;
      const first = this.meshes.get(a);
      const second = this.meshes.get(b);
      if (!movesShiftPair(shift.effect, first?.userData, second?.userData)) return;
      if (first) this.addShiftArrow(a, b, index, Boolean(second), 0);
      if (second) this.addShiftArrow(b, a, index, Boolean(first), 0.25);
    });
  }

  private colorShift(effect?: Shift["effect"]) {
    const color = effect === "slide" ? "#0d9488" : shiftColors[0];
    this.shiftMarkers[0].color.set(color);
    this.linkMaterials[0].color.set(color);
    this.linkAuraMaterials[0].color.set(color);
    this.haloMaterials[0].color.set(color);
    for (const layer of [this.shiftEffects[0], this.underGlows[0], this.shiftPillars[0]]) {
      layer.forEach((plane) => plane.material.color.set(color));
    }
  }

  private addShiftArrow(a: Square, b: Square, pair: number, twoWay: boolean, phaseOffset: number) {
    const start = point(a);
    const end = point(b);
    const dist = start.distanceTo(end);
    const direction = end.clone().sub(start).normalize();
    const perpX = -direction.z;
    const perpZ = direction.x;
    // Adaptive smooth tactical arc: cleanly bows around pieces without cutting across silhouettes
    const sideOffset = twoWay ? Math.min(0.24, 0.14 + dist * 0.025) : 0;
    const bend = twoWay ? Math.min(0.68, 0.36 + dist * 0.09) : (dist < 2.2 ? 0.0 : 0.10);
    const baseY = this.overhead ? 0.08 : 0.14;
    const arcY = this.overhead ? 0.02 : Math.min(0.95, 0.48 + dist * 0.13);

    const from = start.clone()
      .addScaledVector(direction, 0.28)
      .add(new T.Vector3(perpX * sideOffset, baseY, perpZ * sideOffset));
    const to = end.clone()
      .addScaledVector(direction, -0.30)
      .add(new T.Vector3(perpX * sideOffset, baseY, perpZ * sideOffset));
    const middle = from.clone().lerp(to, 0.5)
      .add(new T.Vector3(perpX * bend, arcY, perpZ * bend));

    const curve = new T.QuadraticBezierCurve3(from, middle, to);
    const material = this.linkMaterials[pair];
    const auraMaterial = this.linkAuraMaterials[pair];

    // Smooth precision ribbon tube (no noisy zigzag squiggle)
    const core = new T.Mesh(new T.TubeGeometry(curve, 36, 0.020, 8, false), material);
    const aura = new T.Mesh(new T.TubeGeometry(curve, 28, 0.048, 8, false), auraMaterial);
    aura.renderOrder = 3;
    core.renderOrder = 4;
    this.links.add(aura, core);

    // Directional tactical chevrons showing flow clearly at a glance
    const arrowStops = dist >= 2.2 ? [0.52, 0.84] : [0.76];
    for (const stop of arrowStops) {
      const head = new T.Mesh(this.arrowHeadGeometry, material);
      head.position.copy(curve.getPoint(stop));
      head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), curve.getTangent(stop).normalize());
      head.renderOrder = 5;
      this.links.add(head);
    }

    // Twin staggered energy comets gliding cleanly along the tactical arc
    for (const subPhase of [0.24, 0.74]) {
      const phase = pair * 0.35 + phaseOffset + subPhase;
      const initT = ((phase % 1) + 1) % 1;
      const initPos = curve.getPoint(initT);
      const initEnv = Math.sin(Math.PI * initT);
      const bead = new T.Mesh(this.pulseBeadGeometry, material);
      const halo = new T.Sprite(this.haloMaterials[pair]);
      bead.position.copy(initPos);
      bead.scale.setScalar(0.55 + initEnv * 0.48);
      halo.position.copy(initPos);
      const initHalo = 0.14 + initEnv * 0.12;
      halo.scale.set(initHalo, initHalo, 1);
      bead.renderOrder = 6;
      halo.renderOrder = 5;
      this.shiftPulses.push({ bead, halo, curve, phase });
      this.links.add(halo, bead);
    }
  }

  frame(side: Color, overhead = false, pitch = 55, touchControls = false) {
    this.rotateVersion++;
    this.facingAngle = undefined;
    this.side = side;
    this.rig.playPitch = pitch;
    this.overhead = overhead;
    this.touchControls = touchControls;
    for (const [square, dot] of this.legalDots) {
      dot.scale.setScalar(touchControls && !this.meshes.has(square) ? 1.45 : 1);
    }
    this.pieceLayer.visible = this.contactShadows.visible = !overhead;
    this.flatPieces.visible = overhead;
    if (overhead) for (const piece of this.meshes.values()) this.addFlatPiece(piece);
    this.labels.w.visible = side === "w";
    this.labels.b.visible = side === "b";
    this.linkKey = undefined;
    this.invalidateShadows();
  }

  setBoardFocus(focused: boolean) {
    if (this.rig.boardFocus === focused) return;
    this.rig.boardFocus = focused;
    this.needsRender = true;
  }

  async rotateTo(side: Color) {
    if (this.side === side && this.facingAngle === undefined) return;
    const version = ++this.rotateVersion;
    const fromAngle = this.facingAngle ?? (this.side === "w" ? 0 : Math.PI);
    const toAngle = side === "w" ? 0 : Math.PI;
    this.facingAngle = fromAngle;
    this.labels.w.visible = this.labels.b.visible = false;
    try {
      await this.animate(460, (progress) => {
        if (version !== this.rotateVersion) return;
        this.facingAngle = fromAngle + (toAngle - fromAngle) * smooth(progress);
        this.needsRender = true;
      });
    } finally {
      if (version === this.rotateVersion) this.frame(side, this.overhead, this.rig.playPitch, this.touchControls);
    }
  }

  setInteraction(enabled: boolean, side: Color = "w") {
    this.inputEnabled = enabled;
    this.activeSide = side;
    if (!enabled) {
      this.cancelDrag();
      this.cancelTouchTap();
      this.clearHover();
    }
  }

  quality(high: boolean) {
    const ratio = high ? Math.min(Math.max(devicePixelRatio, 1.35), 2) : 1;
    if (this.renderer.getPixelRatio() === ratio && this.renderer.shadowMap.enabled === high) return;
    this.renderer.setPixelRatio(ratio);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w > 0 && h > 0) this.renderer.setSize(w, h, false);
    this.renderer.shadowMap.enabled = high;
    this.invalidateShadows();
  }

  private invalidateShadows() {
    if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.needsUpdate = true;
    this.needsRender = true;
  }

  private animate(duration: number, render: Tween["render"]) {
    this.tween?.end(false);
    return new Promise<boolean>((resolve) => {
      this.tween = {
        duration: this.motion.matches ? 1 : duration * this.motionScale,
        start: performance.now(),
        render,
        end: resolve,
      };
    });
  }

  private get motionScale() { return this.speed === "fast" ? 0.58 : 1; }

  cancelAnimations() {
    this.finishArrival();
    this.cancelDrag();
    this.cancelTouchTap();
    this.dropped = undefined;
    this.shifting = false;
    this.pendingShift = null;
    this.selectedAt = 0;
    this.shiftEffects.flat().forEach(ring => { ring.visible = false; });
    this.underGlows.flat().forEach(disc => { disc.visible = false; });
    this.shiftPillars.flat().forEach(beam => { beam.visible = false; });
    this.clearShiftTrails();
    this.particles.forEach(({ object }) => this.effects.remove(object));
    this.particles = [];
    this.shakeUntil = 0;
    this.resetTiles();
    if (!this.tween) return;
    const { end } = this.tween;
    this.tween = undefined;
    for (const [square, object] of this.meshes) this.place(square, object);
    this.invalidateShadows();
    end(false);
  }

  async move(move: Move, impact: () => void) {
    this.finishArrival();
    const object = this.meshes.get(move.from);
    const dragged = this.dropped?.from === move.from && this.dropped.to === move.to;
    this.dropped = undefined;
    if (!object) return;
    const from = point(move.from);
    const to = point(move.to);
    const capturedSquare = move.isEnPassant()
      ? ((move.to[0] + move.from[1]) as Square)
      : move.to;
    const enemy = move.captured ? this.meshes.get(capturedSquare) : undefined;
    let castle: { rook: PieceMesh; from: Square; to: Square } | undefined;
    const kingSide = move.isKingsideCastle();
    if (kingSide || move.isQueensideCastle()) {
      const rank = move.from[1];
      const corner = ((kingSide ? "h" : "a") + rank) as Square;
      const rook = this.meshes.get(corner);
      if (rook) castle = { rook, from: corner, to: ((kingSide ? "f" : "d") + rank) as Square };
    }
    const heavyPiece = move.piece === "r" || move.piece === "q" || move.piece === "k";
    if (!this.motion.matches && !document.hidden) {
      const rookFrom = castle && point(castle.from);
      const rookTo = castle && point(castle.to);
      const direction = to.clone().sub(from).normalize();
      const contact = enemy ? 0.40 : dragged ? 0.12 : 0.64;
      const impactPoint = enemy ? point(capturedSquare).lerp(to, 0.35) : to;
      const duration = enemy ? 650 : dragged ? 165 : 360;
      const release = enemy ? contact + captureHoldMs / (duration * this.motionScale) : contact;
      const strike = enemy && !dragged ? to.clone().addScaledVector(direction, -0.16) : to;
      let hit = false;
      let lastTrail = 0;
      const completed = await this.animate(duration, (progress) => {
        const travel = T.MathUtils.smoothstep(progress, 0.11, contact);
        object.position.lerpVectors(from, strike, dragged ? 1 : travel);
        if (enemy && !dragged) object.position.lerp(to, T.MathUtils.smoothstep(progress, release, release + 0.13));
        const arc = Math.sin(Math.PI * travel);
        if (!dragged) object.position.y += arc * (move.piece === "n" ? 1.05 : enemy ? 0.42 : 0.30);
        object.rotation.y = !dragged && move.piece === "n" ? arc * 0.32 : 0;
        if (!dragged && travel > 0.14 && travel < 0.88 && travel - lastTrail >= 0.16) {
          lastTrail = travel;
          this.trailMote(object.position, enemy ? 1 : 0);
        }
        const settle = T.MathUtils.clamp((progress - release) / (dragged ? 0.76 : 0.36), 0, 1);
        const anticipates = !dragged && progress < 0.11;
        const held = enemy && progress >= contact && progress < release;
        const squash = anticipates ? -Math.sin(progress / 0.11 * Math.PI) * 0.17
          : held ? -0.13
            : arc * 0.15 - Math.sin(settle * 2.75 * Math.PI) * (1 - settle) * (enemy ? 0.30 : 0.24);
        const rest = object.userData.restScale!;
        object.scale.set(rest.x * (1 - squash * 0.5), rest.y * (1 + squash), rest.z * (1 - squash * 0.5));
        if (castle && rookFrom && rookTo) castle.rook.position.lerpVectors(rookFrom, rookTo, travel);
        if (!hit && progress >= contact) {
          hit = true;
          impact();
          this.burst(impactPoint, enemy ? 28 : heavyPiece ? 12 : 9, enemy ? direction : undefined);
          if (enemy) this.comicImpact(impactPoint, "capture");
          if (enemy) this.shake(240, 0.09);
          else if (heavyPiece) this.shake(95, 0.022);
        }
        if (enemy && progress >= contact) {
          const flight = T.MathUtils.clamp((progress - release) / (1 - release), 0, 1);
          enemy.position.copy(point(capturedSquare)).addScaledVector(direction, flight * 5.9);
          enemy.position.y += Math.sin(Math.PI * flight) * 2.6 - flight * flight * 2.55;
          enemy.rotation.set(flight * Math.PI * 3.2, flight * 4.2, flight * Math.PI * 2.1);
        }
      });
      if (!completed) return;
      if (!hit) impact();
    } else impact();
    if (enemy) this.release(capturedSquare, enemy);
    if (castle) {
      this.meshes.delete(castle.from);
      this.place(castle.to, castle.rook);
    }
    this.meshes.delete(move.from);
    this.place(move.to, object);
    this.invalidateShadows();
  }

  async promote(square: Square) {
    const piece = this.meshes.get(square);
    if (!piece || this.motion.matches || document.hidden) return;
    const rest = piece.userData.restScale!;
    const pos = point(square);
    this.burst(pos, 20);
    this.shake(170, 0.05);
    const beam = this.shiftPillars[0][0];
    beam.position.copy(pos).setY(0.01);
    beam.visible = true;
    const completed = await this.animate(320, (progress) => {
      const lift = Math.sin(progress * Math.PI);
      piece.position.y = boardHeight + lift * 0.36;
      piece.rotation.y = progress * Math.PI * 2;
      piece.scale.copy(rest).multiplyScalar(0.76 + progress * 0.24 + lift * 0.21);
      beam.scale.set(0.75 + progress * 0.45, 0.65 + lift * 0.65, 0.75 + progress * 0.45);
      beam.material.opacity = Math.sin(progress * Math.PI) * 0.55;
      this.invalidateShadows();
    });
    beam.visible = false;
    if (completed) this.place(square, piece);
  }

  async morphAt(squares: Square[]) {
    if (!squares.length || this.motion.matches || document.hidden) return;
    const pieces = squares
      .map((square) => ({ square, piece: this.meshes.get(square) }))
      .filter((entry): entry is { square: Square; piece: PieceMesh } => Boolean(entry.piece));
    if (!pieces.length) return;
    const allPillars = this.shiftPillars.flat();
    const swirls = pieces.map(({ square }, idx) => {
      const pos = point(square);
      this.burst(pos, 22);
      this.comicImpact(pos, "morph");
      const beam = allPillars[idx % allPillars.length];
      beam.position.copy(pos).setY(0.01);
      beam.visible = true;
      const points = Array.from({ length: 28 }, (_, i) => {
        const t = i / 27;
        const a = t * Math.PI * 4.5;
        const r = 0.42 - 0.25 * t;
        return new T.Vector3(Math.cos(a) * r, 0.04 + t * 1.55, Math.sin(a) * r);
      });
      const ribbon = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 36, 0.020, 8, false), this.linkMaterials[1]);
      ribbon.position.copy(pos);
      this.shiftTrails.add(ribbon);
      return ribbon;
    });
    if (pieces.length) this.rig.pulseFocus(point(pieces[0].square), 0.055, 620);
    this.shake(190, 0.055);
    const completed = await this.animate(420, (progress) => {
      const lift = Math.sin(progress * Math.PI);
      pieces.forEach(({ piece }, idx) => {
        const rest = piece.userData.restScale!;
        piece.position.y = boardHeight + lift * 0.44;
        piece.rotation.y = smooth(progress) * Math.PI * 2;
        piece.scale.set(rest.x * (0.69 + progress * 0.31), rest.y * (0.75 + progress * 0.25 + lift * 0.29),
          rest.z * (0.69 + progress * 0.31));
        swirls[idx].rotation.y = -progress * Math.PI * 5;
        swirls[idx].scale.setScalar(0.55 + lift * 0.79);
        const beam = allPillars[idx % allPillars.length];
        beam.scale.set(0.7 + progress * 0.55, 0.6 + lift * 0.85, 0.7 + progress * 0.55);
        beam.material.opacity = lift * 0.62;
      });
      this.invalidateShadows();
    });
    allPillars.forEach((beam) => { beam.visible = false; });
    this.clearShiftTrails();
    if (completed) {
      for (const { square, piece } of pieces) this.place(square, piece);
    }
  }

  async moveSimultaneous(
    whiteMove: Move,
    blackMove: Move,
    clash: boolean,
    clashSquare: Square | undefined,
    clashMidpoint: [Square, Square] | undefined,
    onImpact: () => void,
  ) {
    this.finishArrival();
    const wObj = this.meshes.get(whiteMove.from);
    const bObj = this.meshes.get(blackMove.from);
    const wFrom = point(whiteMove.from);
    const wTo = point(whiteMove.to);
    const bFrom = point(blackMove.from);
    const bTo = point(blackMove.to);
    const impactPoint = clash
      ? clashSquare
        ? point(clashSquare)
        : clashMidpoint
          ? point(clashMidpoint[0]).lerp(point(clashMidpoint[1]), 0.5)
          : wTo.clone().lerp(bTo, 0.5)
      : wTo.clone();

    if (!this.motion.matches && !document.hidden && (wObj || bObj)) {
      const wDir = impactPoint.clone().sub(wFrom).normalize();
      const bDir = impactPoint.clone().sub(bFrom).normalize();
      if (wDir.lengthSq() < 0.001) wDir.set(1, 0, 0);
      if (bDir.lengthSq() < 0.001) bDir.set(-1, 0, 0);
      const wEject = wDir.clone().negate().add(new T.Vector3(0.4, 0, -0.35)).normalize();
      const bEject = bDir.clone().negate().add(new T.Vector3(-0.4, 0, 0.35)).normalize();
      const contact = clash ? 0.43 : 0.72;
      const duration = clash ? 780 : 420;
      const release = contact + captureHoldMs / (duration * this.motionScale);
      const clashBeam = this.shiftPillars[0][0];
      let hit = false;
      const completed = await this.animate(duration, (progress) => {
        if (clash) {
          const rush = T.MathUtils.smoothstep(progress, 0.05, contact);
          if (progress < contact) {
            if (wObj) {
              wObj.position.lerpVectors(wFrom, impactPoint, rush);
              wObj.position.y += Math.sin(Math.PI * rush) * (whiteMove.piece === "n" ? 0.78 : 0.24);
            }
            if (bObj) {
              bObj.position.lerpVectors(bFrom, impactPoint, rush);
              bObj.position.y += Math.sin(Math.PI * rush) * (blackMove.piece === "n" ? 0.78 : 0.24);
            }
          } else {
            if (!hit) {
              hit = true;
              onImpact();
              this.rig.pulseFocus(impactPoint, 0.078, 780);
              this.shake(360, 0.14, [wDir.x, wDir.z]);
              this.comicImpact(impactPoint, "clash");
              this.burst(impactPoint, 24, wEject);
              this.burst(impactPoint, 20, bEject);
              clashBeam.position.copy(impactPoint).setY(0.01);
              clashBeam.visible = true;
            }
            const flight = T.MathUtils.clamp((progress - release) / (1 - release), 0, 1);
            clashBeam.scale.set(0.85 + flight * 0.9, 1.15 - flight * 0.45, 0.85 + flight * 0.9);
            clashBeam.material.opacity = (1 - flight) * 0.72;
            if (wObj) {
              wObj.position.copy(impactPoint).addScaledVector(wEject, 0.13 + flight * 6.4);
              wObj.position.y += Math.sin(Math.PI * flight) * 2.9 - flight * flight * 2.65;
              wObj.rotation.set(flight * Math.PI * 3.4, flight * 4.6, flight * Math.PI * 2.3);
            }
            if (bObj) {
              bObj.position.copy(impactPoint).addScaledVector(bEject, 0.13 + flight * 6.4);
              bObj.position.y += Math.sin(Math.PI * flight) * 2.9 - flight * flight * 2.65;
              bObj.rotation.set(-flight * Math.PI * 3.4, -flight * 4.6, -flight * Math.PI * 2.3);
            }
          }
        } else {
          const travel = T.MathUtils.smoothstep(progress, 0.08, contact);
          const arc = Math.sin(Math.PI * travel);
          if (wObj) {
            wObj.position.lerpVectors(wFrom, wTo, travel);
            wObj.position.y += arc * (whiteMove.piece === "n" ? 0.85 : 0.24);
          }
          if (bObj) {
            bObj.position.lerpVectors(bFrom, bTo, travel);
            bObj.position.y += arc * (blackMove.piece === "n" ? 0.85 : 0.24);
          }
          if (!hit && progress >= contact) {
            hit = true;
            onImpact();
            this.burst(wTo, 10);
            this.burst(bTo, 10);
            this.shake(110, 0.03);
          }
        }
      });
      clashBeam.visible = false;
      if (!completed) return;
      if (!hit) onImpact();
    } else {
      onImpact();
    }
    this.invalidateShadows();
  }

  async shift(event: Shift, onLand?: (pair: number) => void) {
    const motions: {
      object: PieceMesh;
      origin: Square;
      destination: Square;
      from: T.Vector3;
      to: T.Vector3;
      sideX: number;
      sideZ: number;
      height: number;
      pair: number;
      lastSpark: number;
    }[] = [];
    const activePairs: number[] = [];
    const reduced = this.motion.matches || document.hidden;
    event.pairs.forEach(([a, b], pair) => {
      const first = this.meshes.get(a),
        second = this.meshes.get(b);
      if (!movesShiftPair(event.effect, first?.userData, second?.userData))
        return;
      const from = point(a);
      const to = point(b);
      const dx = to.x - from.x;
      const dz = to.z - from.z;
      const distance = Math.hypot(dx, dz);
      const bend = first && second ? 0.60 : 0.14;
      const height = Math.min(1.06, 0.50 + distance * 0.135);
      const sideX = (-dz / distance) * bend;
      const sideZ = (dx / distance) * bend;
      if (first) {
        motions.push({
          object: first, origin: a, destination: b, from, to, sideX, sideZ, height, pair, lastSpark: 0,
        });
      }
      if (second) {
        motions.push({
          object: second, origin: b, destination: a, from: to, to: from,
          sideX: -sideX, sideZ: -sideZ, height, pair, lastSpark: 0,
        });
      }
      if (reduced) return;
      const [startRing, endRing] = this.shiftEffects[pair];
      const [startGlow, endGlow] = this.underGlows[pair];
      const [startBeam, endBeam] = this.shiftPillars[pair];
      startRing.position.copy(from).setY(0.024);
      endRing.position.copy(to).setY(0.024);
      startGlow.position.copy(from).setY(0.009);
      endGlow.position.copy(to).setY(0.009);
      startBeam.position.copy(from).setY(0.01);
      endBeam.position.copy(to).setY(0.01);
      activePairs.push(pair);
    });
    if (!motions.length) return;
    this.indicate(null);
    this.colorShift(event.effect);
    const applied = { event, pairs: new Set(motions.map(({ pair }) => pair)) };
    this.shifting = true;
    this.showShift(event, false, applied.pairs);
    if (!reduced) {
      const paired = activePairs.length > 1;
      const localTime = (p: number, pair: number) =>
        paired ? (p - pair * 0.19) / 0.81 : p;
      const trailSegments = 28;
      const trailSides = 8;
      const indicesPerSegment = trailSides * 6;
      const trails = motions.map(({ from, to, sideX, sideZ, height, pair }) => {
        const points = Array.from({ length: trailSegments + 1 }, (_, index) => {
          const t = index / trailSegments;
          const arc = Math.sin(Math.PI * t);
          return from.clone().lerp(to, t).add(new T.Vector3(sideX * arc, 0.36 + height * arc, sideZ * arc));
        });
        const curve = new T.CatmullRomCurve3(points);
        const coreGeo = new T.TubeGeometry(curve, trailSegments, 0.026, trailSides, false);
        const auraGeo = new T.TubeGeometry(curve, trailSegments, 0.062, trailSides, false);
        coreGeo.setDrawRange(0, 0);
        auraGeo.setDrawRange(0, 0);
        const core = new T.Mesh(coreGeo, this.linkMaterials[pair]);
        const aura = new T.Mesh(auraGeo, this.linkAuraMaterials[pair]);
        aura.renderOrder = 6;
        core.renderOrder = 7;
        this.shiftTrails.add(aura, core);
        return { coreGeo, auraGeo };
      });
      // Subtle cinematic focus pull toward the SHIFT action center
      const focusCenter = motions.reduce((acc, m) => acc.add(m.from).add(m.to), new T.Vector3())
        .divideScalar(motions.length * 2);
      this.rig.pulseFocus(focusCenter, 0.052, paired ? 1280 : 1060);
      // Subtle launch rumble as clockwork unlatches
      this.shake(140, 0.035);
      const landed = new Set<number>();
      const completed = await this.animate(paired ? 1320 : 1100, (p) => {
        for (const [index, pair] of event.pairs.entries()) {
          if (!applied.pairs.has(index)) continue;
          const t = T.MathUtils.clamp(localTime(p, index), 0, 1);
          // Mechanical unlatch dip (-0.026) followed by levitation surge (+0.13)
          const tileOffset = t < 0.16
            ? -Math.sin((t / 0.16) * Math.PI) * 0.026
            : Math.sin(T.MathUtils.clamp((t - 0.16) / 0.72, 0, 1) * Math.PI) * 0.13;
          for (const square of pair) this.elevateTile(square, tileOffset);
          if (t >= 0.79 && !landed.has(index)) {
            landed.add(index);
            this.shake(300, 0.11);
            onLand?.(index);
            for (const { pair: motionPair, from, to } of motions) {
              if (motionPair === index) this.burst(to, 24, to.clone().sub(from).normalize());
            }
          }
        }
        for (const [index, motion] of motions.entries()) {
          const { object, from, to, sideX, sideZ, height, pair } = motion;
          const t = localTime(p, pair);
          const k = T.MathUtils.smoothstep(t, 0.18, 0.80);
          const arc = Math.sin(Math.PI * k);
          object.position.lerpVectors(from, to, k);
          object.position.x += sideX * arc;
          object.position.y += height * arc;
          object.position.z += sideZ * arc;
          object.rotation.y = smooth(k) * Math.PI * 2;
          object.rotation.z = Math.sin(Math.PI * k * 2) * 0.15;
          const settle = T.MathUtils.clamp((t - 0.80) / 0.2, 0, 1);
          const snap = arc * 0.19 - Math.sin(settle * 2.5 * Math.PI) * (1 - settle) * 0.25;
          const rest = object.userData.restScale!;
          object.scale.set(rest.x * (1 - snap * 0.42), rest.y * (1 + snap), rest.z * (1 - snap * 0.42));
          if (k > 0.08 && k < 0.92 && k - motion.lastSpark >= 0.11) {
            motion.lastSpark = k;
            this.trailMote(object.position, pair === 0 ? 0 : 2);
          }
          const end = Math.floor(k * trailSegments);
          const start = Math.max(0, end - 14 + Math.floor(T.MathUtils.smoothstep(t, 0.79, 0.98) * 14));
          const count = Math.max(0, (end - start) * indicesPerSegment);
          trails[index].coreGeo.setDrawRange(start * indicesPerSegment, count);
          trails[index].auraGeo.setDrawRange(start * indicesPerSegment, count);
        }
        for (const pair of activePairs) {
          const t = localTime(p, pair);
          const active = t > 0 && t < 1;
          const grow = T.MathUtils.smoothstep(t, 0, 0.20);
          const land = T.MathUtils.smoothstep(t, 0.76, 1);
          const [first, second] = this.shiftEffects[pair];
          const [glowA, glowB] = this.underGlows[pair];
          const [beamA, beamB] = this.shiftPillars[pair];
          first.visible = second.visible = glowA.visible = glowB.visible = beamA.visible = beamB.visible = active;
          first.scale.setScalar(0.88 + 0.14 * grow + 0.18 * land);
          second.scale.setScalar(0.90 + 0.14 * grow + 0.36 * land);
          first.rotation.z = 0;
          second.rotation.z = 0;
          first.material.opacity = grow * (1 - T.MathUtils.smoothstep(t, 0.42, 0.90));
          second.material.opacity = (0.52 * grow + 0.56 * Math.sin(Math.PI * land)) * (1 - land);

          const glowPulse = Math.sin(T.MathUtils.clamp(t, 0, 1) * Math.PI);
          glowA.scale.setScalar(0.85 + glowPulse * 0.45);
          glowB.scale.setScalar(0.85 + glowPulse * 0.55);
          glowA.material.opacity = glowPulse * 0.65;
          glowB.material.opacity = glowPulse * 0.72;

          // Launch pillar flare (0..0.42) + touchdown pillar flare (0.72..1.0)
          const launchFlare = Math.sin(T.MathUtils.clamp(t / 0.42, 0, 1) * Math.PI);
          const landFlare = Math.sin(T.MathUtils.clamp((t - 0.72) / 0.28, 0, 1) * Math.PI);
          beamA.scale.set(0.75 + launchFlare * 0.35, 0.55 + launchFlare * 0.75, 0.75 + launchFlare * 0.35);
          beamA.material.opacity = launchFlare * 0.58;
          beamB.scale.set(0.75 + landFlare * 0.48, 0.55 + landFlare * 0.90, 0.75 + landFlare * 0.48);
          beamB.material.opacity = Math.max(launchFlare * 0.32, landFlare * 0.68);
        }
      });
      if (!completed) return;
      this.clearShiftTrails();
      for (const pair of activePairs) {
        this.shiftEffects[pair].forEach(r => { r.visible = false; });
        this.underGlows[pair].forEach(g => { g.visible = false; });
        this.shiftPillars[pair].forEach(b => { b.visible = false; });
      }
    } else {
      applied.pairs.forEach(pair => onLand?.(pair));
    }
    this.shifting = false;
    this.resetTiles();
    for (const { origin } of motions) this.meshes.delete(origin);
    for (const { object, destination } of motions) this.place(destination, object);
    this.recentShift = applied;
    this.invalidateShadows();
  }

  private clearShiftTrails() {
    for (const trail of this.shiftTrails.children) (trail as T.Mesh).geometry.dispose();
    this.shiftTrails.clear();
  }

  private elevateTile(square: Square, elevation: number) {
    const x = alphabet.indexOf(square[0]);
    const z = 8 - Number(square[1]);
    this.tiles[(x + z) % 2].setMatrixAt(z * 4 + Math.floor(x / 2),
      this.tileMatrix.makeTranslation(x - 3.5, -0.04 + elevation, z - 3.5));
    this.tiles[(x + z) % 2].instanceMatrix.needsUpdate = true;
  }

  private resetTiles() {
    for (const square of this.markers.keys()) this.elevateTile(square, 0);
  }

  private shake(duration = 180, intensity = 0.065, dir?: [number, number]) {
    if (this.cameraShake && !this.motion.matches) {
      this.shakeDuration = duration;
      this.shakeIntensity = intensity;
      this.shakeDir = dir;
      this.shakeUntil = performance.now() + duration;
    }
  }

  celebrate() {
    if (this.motion.matches || document.hidden) return;
    const spots: [number, number][] = [
      [0, 0], [-2.1, -1.7], [2.1, 1.7], [-2.1, 1.7], [2.1, -1.7], [0, -2.5], [0, 2.5],
    ];
    spots.forEach(([x, z], index) => {
      const origin = new T.Vector3(x, boardHeight + 0.14, z);
      this.burst(origin, index === 0 ? 30 : 18);
    });
    this.shake(260, 0.075);
    this.needsRender = true;
  }

  private trailMote(position: T.Vector3, materialIndex = 0) {
    if (this.motion.matches) return;
    const born = performance.now();
    const mote = new T.Mesh(this.sparkGeometry, this.effectMaterials[materialIndex % this.effectMaterials.length]);
    mote.position.copy(position);
    mote.scale.setScalar(0.68);
    mote.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    this.effects.add(mote);
    this.particles.push({
      object: mote,
      velocity: new T.Vector3((Math.random() - 0.5) * 0.42, 0.52, (Math.random() - 0.5) * 0.42),
      born,
      life: 320,
    });
  }

  private comicImpact(position: T.Vector3, kind: "capture" | "clash" | "morph") {
    if (this.motion.matches) return;
    const born = performance.now();
    const morph = kind === "morph";
    const clash = kind === "clash";
    // Layer 1: Soft alpha-fading volumetric dust/mist billboards hugging the board (no solid plastic balls)
    const count = clash ? 10 : morph ? 7 : 5;
    const tintPalette = morph
      ? ["#e9d5ff", "#ddd6fe", "#f5f3ff"]
      : ["#f7efe2", "#e8e2d8", "#dce4ee"];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.25;
      const radius = clash ? 0.22 + (i % 3) * 0.12 : 0.16 + (i % 2) * 0.08;
      const mat = new T.SpriteMaterial({
        map: this.smokeMap,
        color: tintPalette[i % tintPalette.length],
        transparent: true,
        opacity: clash ? 0.62 : 0.48,
        depthWrite: false,
        toneMapped: false,
      });
      const puff = new T.Sprite(mat);
      puff.position.copy(position).add(new T.Vector3(
        Math.cos(angle) * radius,
        0.14 + (i % 3) * 0.07,
        Math.sin(angle) * radius,
      ));
      puff.userData.smokeSize = (clash ? 0.58 : 0.42) + (i % 3) * 0.16;
      puff.userData.baseOpacity = mat.opacity;
      puff.scale.setScalar(0.16);
      puff.renderOrder = 6;
      this.effects.add(puff);
      const speed = clash ? 1.05 + (i % 3) * 0.24 : 0.68;
      const velocity = new T.Vector3(Math.cos(angle) * speed, morph ? 0.85 : 0.28 + (i % 2) * 0.14, Math.sin(angle) * speed);
      this.particles.push({ object: puff, velocity, born: born + (i % 3) * 18, life: 480 + (i % 3) * 85, disposeMaterial: true });
    }
    if (kind === "capture") return;
    // Layer 2: Crisp additive luminance core flash (replaces harsh black-outlined cartoon sticker)
    const flashMat = new T.SpriteMaterial({
      map: this.flashMap,
      color: morph ? "#c4b5fd" : "#ffd699",
      transparent: true,
      opacity: 0.96,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const flash = new T.Sprite(flashMat);
    flash.position.copy(position).y += morph ? 0.95 : 0.68;
    flash.userData.flashSize = morph ? 1.45 : 2.15;
    flash.scale.setScalar(0.2);
    flash.renderOrder = 9;
    this.effects.add(flash);
    this.particles.push({
      object: flash,
      velocity: new T.Vector3(0, morph ? 0.35 : 0.15, 0),
      born,
      life: morph ? 420 : 360,
      disposeMaterial: true,
    });
  }

  private burst(position: T.Vector3, count: number, direction?: T.Vector3) {
    if (this.motion.matches) return;
    const born = performance.now();
    // Layer 3: Feathered ground shockwave planes expanding & fading smoothly
    const waveCount = count >= 22 ? 2 : 1;
    for (let w = 0; w < waveCount; w++) {
      const waveMat = new T.MeshBasicMaterial({
        map: this.shockwaveMap,
        color: w === 0 ? "#fb923c" : "#f43f5e",
        transparent: true,
        opacity: w === 0 ? 0.88 : 0.65,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        toneMapped: false,
      });
      const ring = new T.Mesh(this.shockwaveGeometry, waveMat);
      ring.position.copy(position).setY(0.022 + w * 0.005);
      ring.rotation.x = -Math.PI / 2;
      ring.userData.shockwave = true;
      ring.userData.baseOpacity = waveMat.opacity;
      ring.renderOrder = 5;
      this.effects.add(ring);
      this.particles.push({
        object: ring,
        velocity: new T.Vector3(),
        born: born + w * 65,
        life: 410 + w * 75,
        disposeMaterial: true,
      });
    }
    // Layer 4: Velocity-oriented directional energy streaks & subtle micro debris
    const total = Math.round(count * 0.92);
    const up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < total; i++) {
      const angle = i * 2.399;
      const isStreak = i % 3 !== 0;
      const geometry = isStreak ? this.sparkGeometry : direction ? this.chipGeometry : this.particleGeometry;
      const object = new T.Mesh(geometry, this.effectMaterials[i % this.effectMaterials.length]);
      object.position.copy(position).y += direction ? 0.34 : 0.18;
      const speed = (direction ? 1.75 : 1.0) * (0.9 + (i % 3) * 0.65);
      const velocity = new T.Vector3(Math.cos(angle) * speed, 1.55 + (i % 4) * 0.42, Math.sin(angle) * speed);
      if (direction) velocity.addScaledVector(direction, 1.35);
      if (isStreak) {
        object.userData.streak = true;
        object.quaternion.setFromUnitVectors(up, velocity.clone().normalize());
      } else {
        object.rotation.set(angle * 0.13, angle * 0.7, angle);
      }
      this.effects.add(object);
      this.particles.push({ object, born, life: 390 + (i % 4) * 75, velocity });
    }
  }

  private get viewCamera() { return this.overhead ? this.rig.flatCamera : this.rig.camera; }

  private updateContactShadows() {
    let index = 0;
    for (const piece of this.meshes.values()) {
      const { x, y, z } = piece.position;
      if (Math.abs(x) >= 4 || Math.abs(z) >= 4 || y < -0.07) continue;
      const size = contactShadowSize * piece.scale.x + Math.max(0, y - boardHeight) * 0.07;
      this.contactMatrix.makeScale(size, 1, size).setPosition(x, 0.009, z);
      this.contactShadows.setMatrixAt(index++, this.contactMatrix);
    }
    this.contactShadows.count = index;
    this.contactShadows.instanceMatrix.needsUpdate = true;
  }

  private tick(ms: number) {
    if (document.hidden) return;
    if (this.rig.shot && !this.needsRender && ms - this.lastTick < 32) return;
    const dt = Math.min(0.05, (ms - (this.lastTick || ms)) / 1000);
    this.lastTick = ms;
    const reduced = this.motion.matches || (this.presentation && !this.rig.shot);
    if (reduced && !this.needsRender && !this.arrival && !this.tween && !this.particles.length) return;
    this.rig.place(ms, reduced, {
      height: this.viewportHeight,
      side: this.side,
      overhead: this.overhead,
      presentation: this.presentation,
      shakeUntil: reduced || !this.cameraShake ? 0 : this.shakeUntil,
      shakeDuration: this.shakeDuration,
      shakeIntensity: this.shakeIntensity,
      shakeDir: this.shakeDir,
      facingAngle: this.facingAngle,
    });
    this.motes.visible = !reduced;
    this.motes.rotation.y = ms * 0.000045;
    this.motes.position.y = Math.sin(ms * 0.0006) * 0.16;
    this.canvas.dataset.cameraPosition = JSON.stringify(this.viewCamera.position.toArray());
    this.canvas.dataset.coordinateSide = this.labels.w.visible ? "w" : this.labels.b.visible ? "b" : "";
    this.canvas.dataset.presenting = String(this.presentation);
    this.canvas.toggleAttribute("data-cinematic", Boolean(this.rig.shot));
    this.canvas.dataset.cameraTarget = JSON.stringify(this.rig.cameraTarget.toArray());
    this.canvas.dataset.cameraFov = String(this.rig.camera.fov);
    if (this.overhead) {
      this.canvas.dataset.flatHeight = String(this.rig.flatCamera.top);
      this.canvas.dataset.flatSide = this.side;
    } else {
      delete this.canvas.dataset.flatHeight;
    }
    const checkPhase = reduced ? 0.3 : Math.max(0, ms - this.checkStarted) % 1100 / 1100;
    if (this.arrival) {
      const progress = T.MathUtils.clamp((ms - this.arrival.start) / this.arrival.duration, 0, 1);
      this.arrival.render(progress);
      this.invalidateShadows();
      if (progress === 1) this.arrival = undefined;
    }
    if (this.tween) {
      const progress = this.motion.matches ? 1 : T.MathUtils.clamp((ms - this.tween.start) / this.tween.duration, 0, 1);
      this.tween.render(progress);
      this.invalidateShadows();
      if (progress === 1) {
        const { end } = this.tween;
        this.tween = undefined;
        end(true);
      }
    } else if (!this.arrival) {
      const drag = this.drag?.active ? this.drag : undefined;
      if (drag) {
        const { rotation } = drag.piece;
        const steering = !reduced && ms - drag.movedAt < 70 ? 1 : 0;
        const x = drag.tilt.x * steering;
        const z = drag.tilt.y * steering;
        if (Math.abs(rotation.x - x) > 0.001 || Math.abs(rotation.z - z) > 0.001) {
          const blend = reduced ? 1 : 1 - Math.exp(-dt * 26);
          rotation.set(T.MathUtils.lerp(rotation.x, x, blend), 0, T.MathUtils.lerp(rotation.z, z, blend));
          this.invalidateShadows();
        }
      }
      const shakeTime = Math.min(1, checkPhase * 3.6);
      const kingTilt = reduced ? 0 : -0.09 + 0.10 * Math.sin(shakeTime * 5 * Math.PI) * (1 - shakeTime);
      const selectAge = ms - this.selectedAt;
      const selectT = !reduced ? T.MathUtils.clamp(selectAge / 245, 0, 1) : 1;
      const selectPop = -Math.sin(2 * Math.PI * selectT) * (1 - selectT) * 0.17;
      for (const [square, object] of this.meshes) {
        if (drag?.piece === object) continue;
        const isSelected = square === this.selected;
        const lifted = isSelected || (square === this.hovered && object.userData.color === this.activeSide);
        const lift = isSelected ? T.MathUtils.smoothstep(selectT, 0.18, 0.64) : 0.65;
        const y = boardHeight + (lifted ? lift * (0.14 + (!reduced ? Math.sin(ms * 0.0045) * 0.021 : 0)) : 0);
        if (Math.abs(object.position.y - y) > 0.001) {
          object.position.y = reduced ? y : T.MathUtils.lerp(object.position.y, y, 1 - Math.exp(-dt * 16));
        }
        if (object.userData.restScale) {
          const rest = object.userData.restScale;
          const pop = isSelected ? selectPop : 0;
          object.scale.set(rest.x * (1 - pop * 0.48), rest.y * (1 + pop), rest.z * (1 - pop * 0.48));
        }
        const tilt = square === this.checked ? kingTilt : 0;
        if (object.rotation.z !== tilt) object.rotation.z = tilt;
      }
    }
    const pulse = reduced ? 0.5 : 0.5 + Math.sin(ms * 0.0042) * 0.5;
    if (!reduced && this.pendingShift && !this.shifting) {
      const hoverLift = 0.022 + Math.sin(ms * 0.005) * 0.007;
      this.pendingShift.pairs.forEach((pair, pairIdx) => {
        for (const square of pair) this.elevateTile(square, hoverLift);
        const [ringA, ringB] = this.shiftEffects[pairIdx];
        const [glowA, glowB] = this.underGlows[pairIdx];
        ringA.rotation.z = 0;
        ringB.rotation.z = 0;
        ringA.scale.setScalar(0.93 + pulse * 0.06);
        ringB.scale.setScalar(0.93 + pulse * 0.06);
        ringA.material.opacity = 0.72 + pulse * 0.24;
        ringB.material.opacity = 0.72 + pulse * 0.24;
        glowA.scale.setScalar(0.88 + pulse * 0.14);
        glowB.scale.setScalar(0.88 + pulse * 0.14);
        glowA.material.opacity = 0.24 + pulse * 0.22;
        glowB.material.opacity = 0.24 + pulse * 0.22;
      });
    }
    if (!reduced && this.shiftPulses.length) {
      for (const item of this.shiftPulses) {
        const t = ((ms * 0.00068 + item.phase) % 1 + 1) % 1;
        const pos = item.curve.getPoint(t);
        const envelope = Math.sin(Math.PI * t);
        item.bead.position.copy(pos);
        item.bead.scale.setScalar(0.65 + envelope * 0.65);
        item.halo.position.copy(pos);
        const haloSize = 0.20 + envelope * 0.22;
        item.halo.scale.set(haloSize, haloSize, 1);
      }
    }
    this.shiftMarkers.forEach(material => { material.opacity = 0.18 + pulse * 0.14; });
    this.zoneMarker.opacity = 0.11 + pulse * 0.10;
    if (this.checked) {
      this.checkMarker.opacity = 0.36 + Math.sin(Math.PI * checkPhase) * 0.28;
      this.checkRipple.scale.setScalar(0.78 + checkPhase * 0.5);
      this.checkRipple.material.opacity = 0.62 + 0.36 * Math.sin(Math.PI * checkPhase);
      this.checkRipple.material.color.copy(this.alarmAmber).lerp(this.alarmCoral, reduced ? 0 : checkPhase);
    }
    this.linkMaterials.forEach(material => { material.opacity = 0.72 + pulse * 0.28; });
    this.linkAuraMaterials.forEach(material => { material.opacity = 0.18 + pulse * 0.20; });
    this.hoverMarker.scale.setScalar(1 + pulse * 0.06);
    this.selectionRing.material.opacity = 0.62 + pulse * 0.26;
    const streakUp = new T.Vector3(0, 1, 0);
    const streakVel = new T.Vector3();
    this.particles = this.particles.filter(particle => {
      if (ms < particle.born) {
        particle.object.visible = false;
        return true;
      }
      const age = ms - particle.born;
      if (age >= particle.life) {
        this.effects.remove(particle.object);
        if (particle.disposeMaterial && "material" in particle.object) {
          (particle.object.material as T.Material).dispose();
        }
        return false;
      }
      particle.object.visible = true;
      const growth = age / particle.life;
      if (particle.object.userData.shockwave) {
        const easeOut = 1 - (1 - growth) ** 2.4;
        const size = 0.42 + easeOut * 2.35;
        particle.object.scale.set(size, size, 1);
        const mat = (particle.object as T.Mesh).material as T.MeshBasicMaterial;
        mat.opacity = (particle.object.userData.baseOpacity ?? 0.8) * (1 - growth) ** 1.5;
      } else if (particle.object.userData.smokeSize) {
        const drag = Math.exp(-dt * 3.2);
        particle.velocity.x *= drag;
        particle.velocity.z *= drag;
        particle.object.position.addScaledVector(particle.velocity, dt);
        const expand = 0.45 + (1 - (1 - growth) ** 2) * 1.15;
        particle.object.scale.setScalar(particle.object.userData.smokeSize * expand);
        const mat = (particle.object as T.Sprite).material as T.SpriteMaterial;
        mat.opacity = (particle.object.userData.baseOpacity ?? 0.55) * Math.sin(Math.PI * growth) ** 0.7 * (1 - growth * 0.45);
      } else if (particle.object.userData.flashSize) {
        const snap = T.MathUtils.smoothstep(growth, 0, 0.16);
        const fade = (1 - growth) ** 1.6;
        const size = particle.object.userData.flashSize * (0.35 + snap * 0.85);
        particle.object.position.addScaledVector(particle.velocity, dt);
        particle.object.scale.setScalar(size);
        const mat = (particle.object as T.Sprite).material as T.SpriteMaterial;
        mat.opacity = 0.96 * fade;
      } else {
        particle.velocity.y -= dt * 5.4;
        particle.object.position.addScaledVector(particle.velocity, dt);
        if (particle.object.userData.streak && particle.velocity.lengthSq() > 0.01) {
          streakVel.copy(particle.velocity).normalize();
          particle.object.quaternion.setFromUnitVectors(streakUp, streakVel);
          const lifeScale = (1 - growth) ** 0.7;
          particle.object.scale.set(lifeScale * 0.9, lifeScale * (1.05 + particle.velocity.length() * 0.25), lifeScale);
        } else {
          particle.object.rotation.x += dt * 6;
          particle.object.rotation.z += dt * 4;
          particle.object.scale.setScalar(1 - growth);
        }
      }
      return true;
    });
    if (this.overhead) {
      for (const piece of this.meshes.values()) {
        const symbol = piece.userData.symbol!;
        const { x, y, z } = piece.position;
        symbol.position.set(x, 2 + Math.max(0, y), z);
        symbol.scale.setScalar(0.94 * piece.scale.x);
        symbol.visible = Math.abs(x) < 4.6 && Math.abs(z) < 4.7;
      }
    } else if (this.needsRender) {
      this.updateContactShadows();
    }
    this.renderer.render(this.scene, this.viewCamera);
    this.needsRender = false;
  }
}
