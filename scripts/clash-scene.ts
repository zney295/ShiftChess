import * as T from "three";
import { Chess, type Color, type PieceSymbol } from "chess.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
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
} from "../src/models";
import {
  boardTileTextures,
  glowDiscTexture,
  impactFlashTexture,
  paintPiece,
  shiftPortalTexture,
  shockwaveRingTexture,
  softSmokeTexture,
  sparkGeometry,
} from "../src/stage-textures";
import { Match, shiftedPosition, type Shift } from "../src/rules";
import { Stage, type CameraShot } from "../src/stage";

const W = 1280, H = 800;
const ink = "#14213d";
const shot = (from: CameraShot["from"], target: CameraShot["target"], fov = 34): CameraShot =>
  ({ from, to: from, target, fov, fovTo: fov, duration: 1 });

let stage: Stage;

function opening() {
  const match = new Match("periodic", "swap", () => 0);
  const moves = [
    "e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O",
    "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8",
  ];
  for (const san of moves) {
    const move = match.chess.moves({ verbose: true }).find((item) => item.san === san);
    if (!move) throw new Error(`Illegal capture sequence at ${san}`);
    match.play(move.from, move.to);
    match.settle();
  }
  if (!match.isSimultaneousTurn()) throw new Error("Capture sequence must reach the ply 18 warning");
  return match;
}

async function showBoard(kind: "live" | "hero" | "swap" | "morph" | "slide" | "double") {
  const host = document.getElementById("board")!;
  stage ??= new Stage(host);
  stage.quality(false);
  stage.setPresentation(true);
  stage.frame("w");
  stage.setSetting(kind === "double" || kind === "swap" || kind === "morph" ? "library" : "park");
  stage.indicate(null);
  const formation = opening();
  let board = formation.chess.board();
  let pending = formation.pending;
  let camera = shot([4.8, 10.6, 8.9], [0, 0.22, -0.1], 35);
  if (kind === "hero") {
    // Low-angle hero view showcasing piece silhouettes, clock tower, and leading board lines
    camera = shot([3.85, 6.9, 12.6], [0.25, 1.18, -0.55], 34);
    pending = null;
  } else if (kind !== "live") {
    const positions: Record<string, { fen: string; pairs: Shift["pairs"]; effect: Shift["effect"]; camera: CameraShot }> = {
      swap: {
        fen: "6k1/5ppp/6b1/8/2r5/2N5/5PPP/6K1 w - - 0 1", pairs: [["c3", "c4"]], effect: "swap",
        camera: shot([-4.45, 4.15, 5.45], [-1.35, 0.56, 0.96], 32),
      },
      slide: {
        fen: "6k1/6pp/5n2/8/8/8/1R3PPP/6K1 w - - 0 1", pairs: [["b2", "b4"]], effect: "slide",
        camera: shot([-3.45, 4.35, 5.75], [-2.05, 0.52, 1.38], 33),
      },
      double: {
        fen: "6k1/5ppp/5b2/1n6/8/2R2Q2/5PPP/6K1 w - - 0 1",
        pairs: [["c3", "b5"], ["f3", "f6"]], effect: "double",
        camera: shot([0.35, 7.85, 7.65], [-0.65, 0.48, 0.15], 34),
      },
    };
    const example = positions[kind === "morph" ? "swap" : kind];
    const position = new Chess(example.fen);
    const event: Shift = { at: 20, pairs: example.pairs, effect: example.effect };
    const after = shiftedPosition(position, event);
    if (!after) throw new Error(`Unsafe example for ${kind}`);
    if (kind === "morph") position.load(after);
    board = position.board();
    pending = kind === "morph" ? null : event;
    camera = kind === "morph" ? shot([1.65, 3.15, 4.55], [-1.45, 0.65, 0.88], 30) : example.camera;
  }
  stage.sync(board);
  stage.indicate(pending);
  stage.setShot(camera);
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

function createStudioScene(setting: Setting, width = W, height = H) {
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  const environment = studioEnvironment(renderer, scene);
  scene.background = worldBackdrop(setting);
  scene.fog = new T.Fog(setting === "park" ? "#c9dfdc" : "#dacab9", 18, 39);
  const sky = new T.HemisphereLight();
  const sun = new T.DirectionalLight();
  const rim = new T.DirectionalLight();
  illuminate(setting, sun, sky, rim);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 28;
  sun.shadow.camera.left = -7.5;
  sun.shadow.camera.right = 7.5;
  sun.shadow.camera.top = 7.5;
  sun.shadow.camera.bottom = -7.5;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.02;
  scene.add(sky, sun, rim, furniture(setting).group);

  const [ivory, darkTile] = boardTileTextures(setting).map((map) => {
    const surface = satin("#ffffff", 0.68, 0.02);
    surface.map = map;
    surface.fog = false;
    return surface;
  });
  const tileGeo = new RoundedBoxGeometry(0.987, 0.084, 0.987, 2, 0.033);
  const tiles = new Map<string, T.Mesh>();
  for (let z = 0; z < 8; z++) {
    for (let x = 0; x < 8; x++) {
      const m = mesh(tileGeo, (x + z) % 2 ? darkTile : ivory, x - 3.5, -0.042, z - 3.5);
      m.castShadow = false;
      m.receiveShadow = true;
      scene.add(m);
      tiles.set(`${x},${z}`, m);
    }
  }
  const soft = new T.MeshBasicMaterial({
    map: softContactTexture(), transparent: true, depthWrite: false, toneMapped: false,
  });
  const shadowGeo = new T.PlaneGeometry(contactShadowSize, contactShadowSize).rotateX(-Math.PI / 2);

  function place(type: PieceSymbol, side: Color, x: number, z: number, y = 0, yaw = 0, roll = 0, pitch = 0) {
    const figure = pieceModel(type, side);
    figure.position.set(x, y, z);
    figure.rotation.set(pitch, yaw, roll);
    const sh = mesh(shadowGeo, soft, x, 0.009, z);
    sh.castShadow = false;
    sh.receiveShadow = false;
    if (y > 0.05) sh.scale.setScalar(1 + y * 0.25);
    scene.add(figure, sh);
    return figure;
  }

  function addPortal(x: number, z: number, color: string, elevate = 0.028) {
    const gx = Math.round(x + 3.5);
    const gz = Math.round(z + 3.5);
    const tile = tiles.get(`${gx},${gz}`);
    if (tile) tile.position.y = -0.042 + elevate;

    const ring = new T.Mesh(
      new T.PlaneGeometry(1.12, 1.12),
      new T.MeshBasicMaterial({
        map: shiftPortalTexture(), color, transparent: true, opacity: 0.92,
        depthTest: true, depthWrite: false, side: T.DoubleSide, toneMapped: false,
      }),
    );
    ring.position.set(x, elevate + 0.012, z);
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 3;

    const glow = new T.Mesh(
      new T.PlaneGeometry(1.36, 1.36),
      new T.MeshBasicMaterial({
        map: glowDiscTexture(), color, transparent: true, opacity: 0.36,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false,
      }),
    );
    glow.position.set(x, elevate + 0.005, z);
    glow.rotation.x = -Math.PI / 2;
    glow.renderOrder = 2;
    scene.add(glow, ring);
  }

  function addTacticalArc(ax: number, az: number, bx: number, bz: number, color: string, twoWay = true) {
    const start = new T.Vector3(ax, 0.16, az);
    const end = new T.Vector3(bx, 0.16, bz);
    const dist = start.distanceTo(end);
    const dir = end.clone().sub(start).normalize();
    const perpX = -dir.z, perpZ = dir.x;
    const coreMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.94, depthWrite: false, toneMapped: false });
    const auraMat = new T.MeshBasicMaterial({
      color, transparent: true, opacity: 0.26, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const headGeo = new T.ConeGeometry(0.072, 0.21, 4).scale(1.15, 1, 0.52);

    const buildOne = (fromPt: T.Vector3, toPt: T.Vector3, sign: number) => {
      const sideOff = twoWay ? 0.18 * sign : 0;
      const bend = (twoWay ? Math.min(0.62, 0.36 + dist * 0.08) : 0.08) * sign;
      const arcY = Math.min(0.95, 0.52 + dist * 0.13);
      const d = toPt.clone().sub(fromPt).normalize();
      const p0 = fromPt.clone().addScaledVector(d, 0.28).add(new T.Vector3(perpX * sideOff, 0, perpZ * sideOff));
      const p2 = toPt.clone().addScaledVector(d, -0.30).add(new T.Vector3(perpX * sideOff, 0, perpZ * sideOff));
      const p1 = p0.clone().lerp(p2, 0.5).add(new T.Vector3(perpX * bend, arcY, perpZ * bend));
      const curve = new T.QuadraticBezierCurve3(p0, p1, p2);
      scene.add(
        new T.Mesh(new T.TubeGeometry(curve, 36, 0.020, 8, false), coreMat),
        new T.Mesh(new T.TubeGeometry(curve, 28, 0.048, 8, false), auraMat),
      );
      for (const stop of dist >= 2.2 ? [0.52, 0.84] : [0.76]) {
        const head = new T.Mesh(headGeo, coreMat);
        head.position.copy(curve.getPoint(stop));
        head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), curve.getTangent(stop).normalize());
        scene.add(head);
      }
    };
    buildOne(start, end, 1);
    if (twoWay) buildOne(end, start, -1);
  }

  function finish(camera: T.PerspectiveCamera) {
    renderer.render(scene, camera);
    const data = renderer.domElement.toDataURL();
    environment.dispose();
    renderer.dispose();
    return data;
  }

  return { scene, place, addPortal, addTacticalArc, finish };
}

function clashPicture() {
  const studio = createStudioScene("park");
  const { scene, place, finish } = studio;

  // Dynamic mid-collision Knights tilted away from the impact impulse
  place("n", "w", -1.46, -0.26, 0.42, Math.PI - 0.18, 0.34, -0.08);
  place("n", "b", 0.46, -0.30, 0.42, Math.PI + 0.18, -0.34, -0.08);
  // Framing pieces creating foreground/background visual depth
  place("q", "w", -2.5, 1.5, 0, 0.24);
  place("p", "w", 1.5, 1.5);
  place("r", "w", 2.5, 2.5);
  place("k", "b", 2.5, -3.5);
  place("r", "b", -3.5, -3.5);
  place("b", "b", 2.5, -1.5);
  place("p", "b", 0.5, -2.5);
  place("p", "b", -2.5, -2.5);

  // Layer 1: Dual feathered ground shockwaves hugging the collision tile
  for (const [size, y, color, opacity] of [
    [2.35, 0.020, "#f97316", 0.90],
    [1.45, 0.026, "#f43f5e", 0.72],
  ] as const) {
    const wave = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({
        map: shockwaveRingTexture(), color, transparent: true, opacity,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false,
      }),
    );
    wave.position.set(-0.50, y, -0.34);
    wave.rotation.x = -Math.PI / 2;
    wave.renderOrder = 4;
    scene.add(wave);
  }

  // Layer 2: Soft translucent volumetric dust clouds hugging the board (no solid plastic balls)
  const smokeMap = softSmokeTexture();
  const smokeTints = ["#f9f0e2", "#e7e1d7", "#dce5ef"];
  for (let i = 0; i < 12; i++) {
    const theta = (i / 12) * Math.PI * 2 + 0.18;
    const radius = 0.38 + (i % 3) * 0.24;
    const puff = new T.Sprite(new T.SpriteMaterial({
      map: smokeMap,
      color: smokeTints[i % smokeTints.length],
      transparent: true,
      opacity: 0.54 - (i % 3) * 0.08,
      depthWrite: false,
      toneMapped: false,
    }));
    puff.position.set(-0.50 + Math.cos(theta) * radius, 0.22 + (i % 3) * 0.11, -0.32 + Math.sin(theta) * radius * 0.72);
    puff.scale.setScalar(0.68 + (i % 3) * 0.26);
    puff.renderOrder = 5;
    scene.add(puff);
  }

  // Layer 3: Crisp additive luminance core flash (calibrated so both colliding Knights stay razor-clear)
  const flash = new T.Sprite(new T.SpriteMaterial({
    map: impactFlashTexture(),
    color: "#ffd08a",
    transparent: true,
    opacity: 0.88,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  flash.position.set(-0.50, 0.88, -0.32);
  flash.scale.set(1.68, 1.52, 1);
  flash.renderOrder = 8;
  scene.add(flash);

  // Layer 4: Harmonized warm gold-amber & crimson directional streaks radiating from impact vector
  const streakGeo = sparkGeometry();
  const streakColors = ["#fb923c", "#f43f5e", "#fff4dc", "#f59e0b", "#fb7185"];
  const up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 18; i++) {
    const theta = (i / 18) * Math.PI * 2 + 0.14;
    const radius = 0.44 + (i % 3) * 0.28;
    const vy = 0.28 + Math.sin(theta) * 0.72;
    const vx = Math.cos(theta) * 1.1;
    const vz = ((i % 4) - 1.5) * 0.20;
    const dir = new T.Vector3(vx, vy, vz).normalize();
    const shard = new T.Mesh(
      streakGeo,
      new T.MeshBasicMaterial({ color: streakColors[i % streakColors.length], side: T.DoubleSide, toneMapped: false }),
    );
    shard.position.set(-0.50 + dir.x * radius, 0.85 + dir.y * radius * 0.68, -0.30 + dir.z * radius * 0.55);
    shard.quaternion.setFromUnitVectors(up, dir);
    const len = 0.68 + (i % 3) * 0.36;
    shard.scale.set(0.58, len, 0.58);
    shard.renderOrder = 7;
    scene.add(shard);
  }

  // Low-angle telephoto cinematography (28° lens for dramatic depth compression)
  const camera = new T.PerspectiveCamera(28, W / H, 0.1, 100);
  camera.position.set(0.32, 2.75, 5.25);
  camera.lookAt(-0.48, 0.72, -0.38);
  return finish(camera);
}

function morphRightPicture() {
  const studio = createStudioScene("library");
  const { scene, place, finish } = studio;

  // After swap+morph: Black Rook landed on c3, White Knight morphed into White Bishop on c4
  place("r", "b", -1.5, 1.5, 0, 0.18);
  place("b", "w", -1.5, 0.5, 0.16, -0.25);
  place("k", "b", 2.5, -3.5);
  place("p", "b", 1.5, -2.5);
  place("p", "b", 2.5, -2.5);
  place("b", "b", 2.5, -1.5);
  place("k", "w", 2.5, 3.5);
  place("p", "w", 1.5, 2.5);

  // 3D ascending transmutation ribbon + soft ground radiance embracing the transformed Bishop
  const helixPts = Array.from({ length: 34 }, (_, i) => {
    const t = i / 33;
    const a = t * Math.PI * 4.2 + 0.6;
    const r = 0.52 - 0.24 * t;
    return new T.Vector3(-1.5 + Math.cos(a) * r, 0.08 + t * 1.48, 0.5 + Math.sin(a) * r);
  });
  const helixCurve = new T.CatmullRomCurve3(helixPts);
  const coreRibbon = new T.Mesh(
    new T.TubeGeometry(helixCurve, 44, 0.022, 8, false),
    new T.MeshBasicMaterial({ color: "#8b5cf6", transparent: true, opacity: 0.94, depthWrite: false, toneMapped: false }),
  );
  const auraRibbon = new T.Mesh(
    new T.TubeGeometry(helixCurve, 36, 0.056, 8, false),
    new T.MeshBasicMaterial({
      color: "#c084fc", transparent: true, opacity: 0.34, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    }),
  );
  const wave = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.65),
    new T.MeshBasicMaterial({
      map: shockwaveRingTexture(), color: "#8b5cf6", transparent: true, opacity: 0.78,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false,
    }),
  );
  wave.position.set(-1.5, 0.022, 0.5);
  wave.rotation.x = -Math.PI / 2;
  const flash = new T.Sprite(new T.SpriteMaterial({
    map: impactFlashTexture(), color: "#ddd6fe", transparent: true, opacity: 0.72,
    blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  flash.position.set(-1.5, 1.05, 0.5);
  flash.scale.set(1.45, 1.45, 1);
  scene.add(wave, auraRibbon, coreRibbon, flash);

  const camera = new T.PerspectiveCamera(29, W / H, 0.1, 100);
  camera.position.set(1.42, 2.95, 4.45);
  camera.lookAt(-1.45, 0.68, 0.85);
  return finish(camera);
}

// Story Diorama I: Low-angle macro workshop shot showcasing brass gears along the walnut edge + warm library
function storyWorkshopPicture() {
  const studio = createStudioScene("library");
  const { place, finish } = studio;

  // Hero midground subjects: White Knight & Queen facing Black King across the clockwork table
  place("n", "w", -0.5, 1.5, 0, -0.34);
  place("q", "w", -2.5, 1.5, 0, 0.14);
  place("p", "w", 1.5, 2.5, 0, 0.05);
  place("r", "w", 2.5, 2.5, 0, 0.08);
  place("k", "b", 0.5, -1.5, 0, 0.12);
  place("b", "b", -1.5, -1.5, 0, -0.2);
  place("r", "b", 2.5, -2.5);
  place("p", "b", 1.5, -0.5);
  place("p", "b", -0.5, -2.5);

  // Framed slightly back to reveal the inlaid brass gears on the wooden tabletop rim + clock & bookshelves
  const camera = new T.PerspectiveCamera(27, W / H, 0.1, 100);
  camera.position.set(-3.45, 2.55, 8.65);
  camera.lookAt(0.15, 0.58, -0.55);
  return finish(camera);
}

// Story Diorama II: Marked Pair A at ply 18 — tactical precision & clean arc with generous headroom
function storyClockworkPicture() {
  const studio = createStudioScene("library");
  const { place, addPortal, addTacticalArc, finish } = studio;

  place("n", "w", -1.5, 1.5, 0.028, -0.2);
  place("r", "b", 0.5, -0.5, 0.028, 0.12);
  place("k", "w", 2.5, 3.5);
  place("p", "w", 1.5, 2.5);
  place("p", "w", 2.5, 2.5);
  place("b", "w", -3.5, 2.5);
  place("k", "b", 2.5, -3.5);
  place("q", "b", -2.5, -2.5);
  place("p", "b", -1.5, -2.5);
  place("p", "b", 1.5, -2.5);
  place("p", "b", 2.5, -2.5);

  addPortal(-1.5, 1.5, "#f97316", 0.032);
  addPortal(0.5, -0.5, "#f97316", 0.032);
  addTacticalArc(-1.5, 1.5, 0.5, -0.5, "#f97316", true);

  const camera = new T.PerspectiveCamera(29, W / H, 0.1, 100);
  camera.position.set(-4.85, 5.15, 6.85);
  camera.lookAt(-0.15, 0.45, 0.05);
  return finish(camera);
}

// Story Diorama III (Left: Park Clock Tower leading lines; Right: Library Grandfather Clock)
function storyParkHalfPicture() {
  const studio = createStudioScene("park");
  const { place, finish } = studio;

  place("q", "w", -0.5, 1.5);
  place("n", "w", -2.5, 2.5, 0, -0.22);
  place("r", "w", 1.5, 3.5);
  place("p", "w", 0.5, 2.5);
  place("p", "w", -1.5, 2.5);
  place("k", "b", 0.5, -2.5);
  place("b", "b", -1.5, -1.5);
  place("n", "b", 1.5, -1.5, 0, Math.PI + 0.15);
  place("p", "b", -0.5, -1.5);

  // Leading lines of the board guide the eye straight up to the Valcourt Clock Tower
  const camera = new T.PerspectiveCamera(31, W / H, 0.1, 100);
  camera.position.set(3.25, 3.35, 8.85);
  camera.lookAt(-2.65, 1.85, -3.6);
  return finish(camera);
}

function storyLibraryHalfPicture() {
  const studio = createStudioScene("library");
  const { place, finish } = studio;

  place("k", "w", 0.5, 2.5);
  place("b", "w", -1.5, 1.5);
  place("p", "w", 1.5, 1.5);
  place("r", "b", -0.5, -1.5);
  place("q", "b", 1.5, -1.5);
  place("p", "b", 0.5, -2.5);
  place("n", "b", 2.5, -0.5, 0, Math.PI - 0.18);

  // Diagonal sightline framing Aurel Maren's standing grandfather clock & bookshelves
  const camera = new T.PerspectiveCamera(31, W / H, 0.1, 100);
  camera.position.set(-3.35, 3.15, 7.65);
  camera.lookAt(2.85, 1.15, -3.8);
  return finish(camera);
}

async function load(data: string) {
  const image = new Image();
  image.src = data;
  await image.decode();
  return image;
}

function cover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.width, height / image.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(image, x + (width - image.width * scale) * 0.5, y + (height - image.height * scale) * 0.5,
    image.width * scale, image.height * scale);
  ctx.restore();
}

// Photographic optical depth-of-field + natural warm/cool atmospheric color grading
function finishCinematicGrade(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  focusX: number,
  focusY: number,
  focusRadius: number,
  blurPx = 4.2,
  warm = true,
) {
  // 1. Optical Depth-of-Field pass: blur offscreen copy and blend cleanly outside the focal plane
  const blurred = document.createElement("canvas");
  blurred.width = width;
  blurred.height = height;
  const bctx = blurred.getContext("2d")!;
  bctx.filter = `blur(${blurPx}px)`;
  bctx.drawImage(ctx.canvas, 0, 0);
  bctx.filter = "none";

  // Cut out the tack-sharp focal subject using destination-out radial gradient
  bctx.globalCompositeOperation = "destination-out";
  const mask = bctx.createRadialGradient(focusX, focusY, focusRadius * 0.48, focusX, focusY, focusRadius * 1.45);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(0.62, "rgba(0,0,0,0.88)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  bctx.fillStyle = mask;
  bctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(blurred, 0, 0);
  ctx.restore();

  // 2. Subtle directional key-light warmth (natural afternoon window / sunlit air, never neon)
  ctx.save();
  const sunWash = ctx.createRadialGradient(width * 0.16, height * 0.12, 20, width * 0.18, height * 0.18, width * 0.72);
  sunWash.addColorStop(0, warm ? "rgba(255, 236, 198, 0.22)" : "rgba(232, 246, 255, 0.18)");
  sunWash.addColorStop(0.55, warm ? "rgba(255, 224, 178, 0.06)" : "rgba(218, 236, 250, 0.05)");
  sunWash.addColorStop(1, "rgba(255, 224, 178, 0)");
  ctx.fillStyle = sunWash;
  ctx.fillRect(0, 0, width, height);

  // 3. Gentle cinematic vignette anchoring the viewer's gaze inside the frame
  const vignette = ctx.createRadialGradient(width * 0.5, height * 0.48, width * 0.28, width * 0.5, height * 0.5, width * 0.72);
  vignette.addColorStop(0, "rgba(18, 28, 48, 0)");
  vignette.addColorStop(1, "rgba(18, 28, 48, 0.24)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function type(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, size: number, fill = ink) {
  ctx.font = `800 ${size}px "Bricolage Grotesque", sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = fill;
  ctx.fillText(label, x, y);
}

function caption(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, color: string) {
  ctx.save();
  ctx.font = '800 50px "Bricolage Grotesque", sans-serif';
  const w = ctx.measureText(label).width + 46;
  ctx.shadowColor = "rgba(20, 33, 61, 0.24)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.roundRect(x, y - 56, w, 72, 16);
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(20, 33, 61, 0.14)";
  ctx.stroke();
  type(ctx, label, x + 23, y - 2, 50, color);
  ctx.restore();
}

function mark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, backplate: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 512, size / 512);
  if (backplate) {
    const shadow = ctx.createLinearGradient(0, 0, 512, 512);
    shadow.addColorStop(0, "#ffffff");
    shadow.addColorStop(1, "#e0eaf6");
    ctx.beginPath();
    ctx.roundRect(20, 20, 472, 472, 108);
    ctx.fillStyle = shadow;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#c8d5e8";
    ctx.stroke();
  }
  ctx.translate(256, 247);
  ctx.rotate(-0.13);
  for (const [tx, ty, color] of [[-148, -129, "#f97316"], [10, -165, "#6d28d9"],
    [-148, 28, "#14b8a6"], [10, -8, "#e11d48"]] as const) {
    ctx.beginPath();
    ctx.roundRect(tx, ty, 138, 138, 29);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 12;
    ctx.stroke();
  }
  ctx.restore();
}

async function compose(
  kind: "clash" | "morph" | "slide" | "social" | "story1" | "story2" | "story3",
  frames?: [string, string] | [string],
) {
  const canvas = document.createElement("canvas");
  canvas.width = kind === "social" ? 1200 : W;
  canvas.height = kind === "social" ? 630 : H;
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d")!;

  if (kind === "clash") {
    cover(ctx, await load(clashPicture()), 0, 0, width, height);
    finishCinematicGrade(ctx, width, height, width * 0.49, height * 0.54, 420, 4.0, true);
    caption(ctx, "CLASH ×2", 44, 738, "#be123c");
  } else if (kind === "story1") {
    cover(ctx, await load(storyWorkshopPicture()), 0, 0, width, height);
    finishCinematicGrade(ctx, width, height, width * 0.50, height * 0.56, 430, 4.2, true);
  } else if (kind === "story2") {
    cover(ctx, await load(storyClockworkPicture()), 0, 0, width, height);
    finishCinematicGrade(ctx, width, height, width * 0.48, height * 0.52, 430, 3.8, true);
  } else if (kind === "story3") {
    const [parkImg, libImg] = await Promise.all([load(storyParkHalfPicture()), load(storyLibraryHalfPicture())]);
    const divider = 640;
    cover(ctx, parkImg, 0, 0, width * 0.58, height);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(divider + 58, 0); ctx.lineTo(width, 0);
    ctx.lineTo(width, height); ctx.lineTo(divider - 58, height); ctx.closePath();
    ctx.clip();
    cover(ctx, libImg, width * 0.42, 0, width * 0.58, height);
    ctx.restore();
    // Subtle luminous brass seam between Park & Library worlds (no thick black cartoon bar)
    ctx.save();
    ctx.strokeStyle = "rgba(255, 248, 232, 0.88)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(divider + 58, 0); ctx.lineTo(divider - 58, height);
    ctx.stroke();
    ctx.restore();
    finishCinematicGrade(ctx, width, height, width * 0.5, height * 0.54, 520, 3.0, true);
  } else if (kind === "social" && frames) {
    const sky = ctx.createLinearGradient(0, 0, width, height);
    sky.addColorStop(0, "#f6faff");
    sky.addColorStop(1, "#dce7f5");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(521, 36, 644, 558, 31);
    ctx.clip();
    cover(ctx, await load(frames[0]), 521, 36, 644, 558);
    ctx.restore();
    mark(ctx, 40, 127, 127, false);
    type(ctx, "ShiftChess", 56, 329, 88);
    type(ctx, "The board moves.", 60, 403, 46, "#c2410c");
  } else if (kind === "morph" && frames?.length) {
    const [first, second] = await Promise.all([load(frames[0]), load(morphRightPicture())]);
    const divider = 630;
    cover(ctx, first, 0, 0, width * 0.58, height);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(divider + 64, 0); ctx.lineTo(width, 0);
    ctx.lineTo(width, height); ctx.lineTo(divider - 64, height); ctx.closePath();
    ctx.clip();
    cover(ctx, second, width * 0.40, 0, width * 0.60, height);
    ctx.restore();
    finishCinematicGrade(ctx, width, height, width * 0.5, height * 0.52, 540, 2.8, true);
    ctx.strokeStyle = "rgba(255, 248, 232, 0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(divider + 64, 0); ctx.lineTo(divider - 64, height); ctx.stroke();
    caption(ctx, "SWAP", 40, 742, "#a83708");
    caption(ctx, "MORPH", 698, 742, "#6d28d9");
  } else if (frames?.length === 2) {
    const [first, second] = await Promise.all(frames.map(load));
    const divider = 630;
    cover(ctx, first, 0, 0, width * 0.58, height);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(divider + 64, 0); ctx.lineTo(width, 0);
    ctx.lineTo(width, height); ctx.lineTo(divider - 64, height); ctx.closePath();
    ctx.clip();
    cover(ctx, second, width * 0.40, 0, width * 0.60, height);
    ctx.restore();
    finishCinematicGrade(ctx, width, height, width * 0.5, height * 0.52, 540, 2.6, false);
    ctx.strokeStyle = "rgba(255, 248, 232, 0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(divider + 64, 0); ctx.lineTo(divider - 64, height); ctx.stroke();
    caption(ctx, "SLIDE", 40, 742, "#0c645c");
    caption(ctx, "DOUBLE", 698, 742, "#6d28d9");
  }
  return canvas.toDataURL("image/jpeg", 0.92);
}

function icon(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  mark(canvas.getContext("2d")!, 0, 0, size, true);
  return canvas.toDataURL();
}

function showcase(kind: "swap" | "slide" | "clash") {
  const canvas = document.createElement("canvas");
  canvas.width = 240;
  canvas.height = 120;
  const ctx = canvas.getContext("2d")!;
  const accent = { swap: "#a83708", slide: "#0c645c", clash: "#6d28d9" }[kind];
  const wash = { swap: "#fff2e2", slide: "#e5f5f2", clash: "#f0ebfb" }[kind];
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 240, 120);
  for (const [i, x] of [12, 157].entries()) {
    ctx.beginPath();
    ctx.roundRect(x, 24, 71, 71, 12);
    ctx.fillStyle = i ? "#a9c4ba" : "#e9dcc5";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#52647c";
    ctx.stroke();
    if (kind !== "slide" || i === 0) {
      ctx.save();
      ctx.translate(x + 7, 29);
      ctx.scale(0.90, 0.90);
      paintPiece(ctx, { type: i ? "n" : "r", color: i ? "b" : "w" });
      ctx.restore();
    }
    if (kind !== "clash") {
      ctx.beginPath();
      ctx.roundRect(x + 47, 16, 24, 24, 5);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 16px Nunito, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("A", x + 59, 34);
    }
  }
  const paths = {
    swap: "M94 51h49m-11-10 11 10-11 10m15 10H97m11-10-11 10 11 10",
    slide: "M97 59h48m-13-12 13 12-13 12",
    clash: "M120 36l4 14 12-6-5 11 13 5-13 4 5 12-12-4-4 14-4-14-12 4 5-12-13-4 13-5-5-11 12 6z",
  };
  const cue = new Path2D(paths[kind]);
  ctx.strokeStyle = ctx.fillStyle = accent;
  ctx.lineWidth = 5;
  ctx.lineJoin = ctx.lineCap = "round";
  if (kind === "clash") ctx.fill(cue);
  else ctx.stroke(cue);
  return canvas.toDataURL();
}

Object.assign(window, { shiftchessCapture: { showBoard, compose, icon, showcase } });
