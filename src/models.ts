import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Color, PieceSymbol } from "chess.js";
import { piecePalette } from "./icons";
import { glowDiscTexture } from "./stage-textures";

export type Setting = "park" | "library";
export const tabletopSize = { width: 9.6, depth: 10.3, height: 0.36, y: -0.31 };

export function satin(color: T.ColorRepresentation, roughness = 0.72, metalness = 0.04) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

export function illuminate(setting: Setting, key: T.DirectionalLight, fill: T.HemisphereLight, rim: T.DirectionalLight) {
  const park = setting === "park";
  key.color.set("#fff6e8");
  key.intensity = park ? 1.88 : 1.78;
  key.position.set(-7.2, park ? 6.8 : 6.2, 4.7);
  key.shadow.intensity = 0.66;
  fill.color.set("#e0ebfa");
  fill.groundColor.set("#b4bccb");
  fill.intensity = park ? 1.24 : 1.14;
  rim.color.set("#dbe8ff");
  rim.intensity = 2.10;
  rim.position.set(5.7, 3.9, -6.8);
}

export function studioEnvironment(renderer: T.WebGLRenderer, scene: T.Scene) {
  const studio = new T.Scene();
  studio.background = new T.Color("#81808c");
  const geometry = new T.PlaneGeometry();
  const panels = [
    { position: [-4, 4, 4], size: [4, 4.5], color: "#fff1e4", intensity: 2.15 },
    { position: [4.4, 2.5, -4], size: [1.4, 4.5], color: "#e5eeff", intensity: 3.9 },
    { position: [3.5, 2, 5], size: [3, 3.5], color: "#fff7ef", intensity: 1.5 },
  ] as const;
  const softboxes = panels.map(({ position: [x, y, z], size: [width, height], color, intensity }) => {
    const surface = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(intensity), toneMapped: false });
    const panel = new T.Mesh(geometry, surface);
    panel.position.set(x, y, z);
    panel.scale.set(width, height, 1);
    panel.lookAt(0, 0, 0);
    return panel;
  });
  studio.add(...softboxes);
  const generator = new T.PMREMGenerator(renderer);
  try {
    const environment = generator.fromScene(studio, 0.05, 0.1, 30, { size: 128 });
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.80;
    return environment;
  } finally {
    generator.dispose();
    geometry.dispose();
    for (const { material } of softboxes) material.dispose();
  }
}

export function mesh(geometry: T.BufferGeometry, surface: T.Material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, surface);
  object.position.set(x, y, z);
  object.castShadow = object.receiveShadow = true;
  return object;
}

export function box(w: number, h: number, d: number, surface: T.Material, x = 0, y = 0, z = 0) {
  return mesh(new T.BoxGeometry(w, h, d), surface, x, y, z);
}

function bevel(w: number, h: number, d: number, radius: number, surface: T.Material, x = 0, y = 0, z = 0) {
  return mesh(new RoundedBoxGeometry(w, h, d, 2, radius), surface, x, y, z);
}

function ball(radius: number, surface: T.Material, x: number, y: number, z: number) {
  return mesh(new T.SphereGeometry(radius, 16, 12), surface, x, y, z);
}

function cylinder(top: number, bottom: number, height: number, surface: T.Material, x: number, y: number, z: number, sides = 20) {
  return mesh(new T.CylinderGeometry(top, bottom, height, sides), surface, x, y, z);
}

function disc(radius: number, depth: number, surface: T.Material, x: number, y: number, z: number) {
  const object = cylinder(radius, radius, depth, surface, x, y, z, 28);
  object.rotation.x = Math.PI / 2;
  return object;
}

function extruded(shape: T.Shape, depth: number, surface: T.Material, radius: number) {
  const geometry = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: radius, bevelSize: radius, bevelSegments: 3, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return mesh(geometry, surface);
}

function crest(points: [number, number][], depth: number, surface: T.Material, radius = 0.02) {
  return extruded(new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))), depth, surface, radius);
}

function cog(radius: number, depth: number, teeth: number, surface: T.Material, x: number, y: number, z: number) {
  const points: [number, number][] = [];
  for (let i = 0; i < teeth * 4; i++) {
    const angle = (i + 0.5) * Math.PI * 2 / (teeth * 4);
    const r = i % 4 === 1 || i % 4 === 2 ? radius : radius * 0.8;
    points.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  const gear = crest(points, depth, surface, radius * 0.035);
  gear.position.set(x, y, z);
  return gear;
}

// Merge by surface so both armies and the scenery stay cheap to draw in WebGL.
// Child transforms are baked in and pooled Stage clones share the resulting geometry.
function batch(group: T.Group, castShadow = true) {
  group.updateMatrixWorld(true);
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  group.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    const surface = object.material as T.Material;
    const source = object.geometry;
    const geometry = source.index ? source.toNonIndexed() : source;
    geometry.applyMatrix4(object.matrixWorld);
    if (source !== geometry) source.dispose();
    const list = parts.get(surface) ?? [];
    list.push(geometry);
    parts.set(surface, list);
  });
  group.clear();
  for (const [surface, list] of parts) {
    const object = mesh(mergeGeometries(list), surface);
    object.castShadow = castShadow;
    group.add(object);
    list.forEach((geometry) => geometry.dispose());
  }
  return group;
}

type Profile = [radius: number, height: number][];
function pieceSurfaces(side: Color) {
  const palette = piecePalette[side];
  const finish = side === "w"
    ? { roughness: 0.50, clearcoat: 0.14, clearcoatRoughness: 0.38 }
    : { roughness: 0.44, clearcoat: 0.22, clearcoatRoughness: 0.32 };
  const body = new T.MeshPhysicalMaterial({
    color: palette.body, metalness: 0.065, ...finish,
  });
  const trim = satin(palette.trim, 0.32, 0.42);
  const foot = satin(palette.base, 0.50);
  for (const surface of [body, trim, foot]) surface.fog = false;
  return { body, trim, foot };
}
const paint = { w: pieceSurfaces("w"), b: pieceSurfaces("b") };

export const pieceHeights: Record<PieceSymbol, number> = { p: 0.78, r: 0.96, n: 1.06, b: 1.22, q: 1.36, k: 1.48 };

const bodies: Record<PieceSymbol, Profile> = {
  p: [[0, .035], [.265, .035], [.30, .064], [.29, .134], [.245, .18], [.185, .23], [.138, .315],
    [.111, .391], [.122, .447], [.150, .478], [0, .48]],
  r: [[0, .035], [.29, .035], [.33, .070], [.316, .146], [.277, .192], [.229, .244], [.210, .38],
    [.213, .577], [.242, .650], [.311, .695], [.322, .722], [.30, .729], [0, .732]],
  n: [[0, .035], [.28, .035], [.317, .074], [.304, .150], [.261, .199], [.213, .248], [.215, .315], [0, .315]],
  b: [[0, .035], [.28, .035], [.319, .074], [.305, .144], [.252, .196], [.179, .262], [.135, .38],
    [.115, .499], [.136, .575], [.189, .623], [.190, .661], [0, .664]],
  q: [[0, .037], [.302, .037], [.341, .075], [.325, .151], [.281, .207], [.205, .266], [.142, .375],
    [.124, .535], [.156, .655], [.198, .718], [.168, .766], [.149, .837], [.174, .911], [0, .942]],
  k: [[0, .038], [.315, .038], [.352, .079], [.339, .161], [.294, .227], [.211, .285], [.157, .424],
    [.146, .58], [.177, .689], [.233, .746], [.229, .801], [.183, .842], [.176, .901], [.222, .947],
    [.242, 1.002], [.197, 1.057], [0, 1.086]],
};

function turned(profile: Profile, detail = 3, turns = 32) {
  const curve = new T.CatmullRomCurve3(profile.map(([r, y]) => new T.Vector3(r, y, 0)));
  const points = curve.getPoints((profile.length - 1) * detail);
  return new T.LatheGeometry(points.map(({ x, y }) => new T.Vector2(Math.max(0, x), y)), turns);
}

function band(group: T.Group, surface: T.Material, radius: number, y: number, height: number) {
  group.add(mesh(turned([
    [0, y - height / 2], [radius * .90, y - height / 2], [radius, y - height * .22],
    [radius, y + height * .22], [radius * .90, y + height / 2], [0, y + height / 2],
  ]), surface));
}

function rookTower(body: T.Material, trim: T.Material) {
  const tower = new T.Group();
  tower.add(mesh(turned([
    [.22, .743], [.30, .725], [.333, .748], [.338, .786], [.325, .817],
    [.278, .823], [.244, .813], [.225, .791], [.200, .767], [.145, .746], [.077, .738], [0, .736],
  ], 4), body));
  const rim = mesh(new T.TorusGeometry(.304, .013, 8, 48), trim, 0, .819, 0);
  rim.rotation.x = -Math.PI / 2;
  tower.add(rim);
  for (let i = 0; i < 4; i++) {
    const middle = (i + .5) * Math.PI / 2;
    const start = middle - .48, end = middle + .48;
    const outside = .317, inside = .231;
    const battlement = new T.Shape();
    battlement.moveTo(outside * Math.cos(start), outside * Math.sin(start));
    battlement.absarc(0, 0, outside, start, end, false);
    battlement.lineTo(inside * Math.cos(end), inside * Math.sin(end));
    battlement.absarc(0, 0, inside, end, start, true);
    battlement.closePath();
    const tooth = extruded(battlement, .116, body, .023);
    tooth.rotation.x = -Math.PI / 2;
    tooth.position.y = .879;
    tower.add(tooth);
  }
  return tower;
}

function vertexPaint(body: T.MeshStandardMaterial) {
  const surface = body.clone();
  surface.color.set(0xffffff);
  surface.vertexColors = true;
  return surface;
}

function knight(body: T.MeshStandardMaterial, trim: T.MeshStandardMaterial, color: Color) {
  // The muzzle and neck grow out of the same elliptical sections.
  const sections: [height: number, front: number, back: number, halfDepth: number][] = [
    [.255, 0, 0, 0], [.277, -.211, .222, .113], [.335, -.179, .228, .128],
    [.438, -.124, .230, .139], [.527, -.090, .239, .151], [.558, -.147, .254, .153],
    [.583, -.284, .266, .161], [.614, -.368, .279, .164], [.658, -.392, .280, .161],
    [.700, -.333, .273, .148], [.756, -.254, .251, .139], [.810, -.189, .215, .133],
    [.870, -.153, .162, .112], [.906, -.119, .114, .079], [.934, -.049, .047, .041],
    [.944, -.006, -.006, 0],
  ];
  const samples = 60;
  const outline = new T.CatmullRomCurve3(
    sections.map(([y, front, back]) => new T.Vector3(front, y, back)), false, "catmullrom",
  ).getPoints(samples);
  const depth = new T.SplineCurve(sections.map(([y, , , radius]) => new T.Vector2(y, radius))).getPoints(samples);
  const sides = 40;
  const sculpt = new T.LatheGeometry(outline.map(({ x, y, z }) => new T.Vector2((z - x) / 2, y)), sides);
  const points = sculpt.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const shade = new T.Color();
  for (let ring = 0; ring <= sides; ring++) {
    const angle = ring * 2 * Math.PI / sides;
    const mane = T.MathUtils.smoothstep(Math.sin(angle), .61, .94);
    for (const [j, { x, y, z }] of outline.entries()) {
      const i = ring * outline.length + j;
      const ridge = mane * T.MathUtils.smoothstep(y, .33, .47) * (1 - T.MathUtils.smoothstep(y, .856, .932));
      points.setXYZ(i, points.getX(i) + (x + z) / 2 + .021 * ridge, y, Math.cos(angle) * depth[j].y);
      shade.copy(body.color).lerp(trim.color, .72 * ridge).toArray(colors, i * 3);
    }
  }
  sculpt.setAttribute("color", new T.BufferAttribute(colors, 3));
  sculpt.computeVertexNormals();
  // Match the normals at the lathe's duplicated UV seam.
  const normals = sculpt.attributes.normal;
  const first = new T.Vector3(), last = new T.Vector3();
  for (let i = 0; i < outline.length; i++) {
    const seam = sides * outline.length + i;
    first.fromBufferAttribute(normals, i).add(last.fromBufferAttribute(normals, seam)).normalize();
    normals.setXYZ(i, first.x, first.y, first.z);
    normals.setXYZ(seam, first.x, first.y, first.z);
  }
  const horse = new T.Group();
  horse.add(mesh(sculpt, vertexPaint(body)));
  const ears: Profile = [[0, 0], [.041, .007], [.054, .041], [.048, .087], [.029, .129], [.011, .151], [0, .157]];
  for (const [x, y, z, tilt] of [[-.115, .882, .040, .27], [.045, .9, -.045, -.20]]) {
    const ear = mesh(turned(ears, 3, 24), body, x, y, z);
    ear.scale.z = .80;
    ear.rotation.z = tilt;
    horse.add(ear);
  }
  horse.rotation.y = color === "w" ? -.13 : Math.PI + .13;
  return horse;
}

function bishopCap(body: T.MeshStandardMaterial, trim: T.MeshStandardMaterial) {
  const cap = turned([[0, .651], [.151, .656], [.190, .714], [.204, .796], [.187, .881],
    [.164, .929], [.141, .97], [.114, 1.008], [.082, 1.064], [.033, 1.13], [0, 1.16]], 6, 48);
  const points = cap.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const shade = new T.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    // Carve along the lathe rings before slanting them to keep both edges of the slot smooth.
    const entry = T.MathUtils.smoothstep(x, -.15, -.055);
    const groove = entry * (1 - T.MathUtils.smoothstep(Math.abs(y - .967), .014, .042));
    const radius = 1 - .30 * groove;
    const slant = .70 * x * T.MathUtils.smoothstep(y, .661, .918)
      * (1 - T.MathUtils.smoothstep(y, 1.008, 1.152));
    points.setXYZ(i, x * radius, y + slant, z * radius);
    shade.copy(body.color).lerp(trim.color, T.MathUtils.smoothstep(groove, .44, .93)).toArray(colors, i * 3);
  }
  cap.setAttribute("color", new T.BufferAttribute(colors, 3));
  cap.computeVertexNormals();
  return mesh(cap, vertexPaint(body));
}

function queenCrown(group: T.Group, body: T.Material, trim: T.Material) {
  const tips = 6;
  const lipRadius = .271, lipHeight = 1.145, tipFlare = .13, tipRise = .172;
  const geometry = turned([[0, .874], [.149, .875], [.201, .927], [.223, .997], [.263, 1.085],
    [.281, 1.13], [lipRadius, lipHeight], [.236, 1.121], [.198, 1.008], [.142, .95], [0, .943]], 4, 72);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const angle = Math.atan2(x, z);
    const peak = (0.5 + 0.5 * Math.cos(angle * tips)) ** 1.5 * T.MathUtils.smoothstep(y, 1, 1.125);
    const flare = 1 + tipFlare * peak;
    points.setXYZ(i, x * flare, y + tipRise * peak, z * flare);
  }
  geometry.computeVertexNormals();
  group.add(mesh(geometry, body));
  const pearlRadius = lipRadius * (1 + tipFlare);
  const pearlHeight = lipHeight + tipRise - .01;
  for (let tip = 0; tip < tips; tip++) {
    const angle = tip * 2 * Math.PI / tips;
    group.add(ball(.046, trim, pearlRadius * Math.sin(angle), pearlHeight, pearlRadius * Math.cos(angle)));
  }
}

export function pieceModel(type: PieceSymbol, color: Color) {
  const group = new T.Group();
  const { body, trim, foot } = paint[color];
  const radius = bodies[type][2][0] + .012;
  group.add(mesh(turned(bodies[type]), body));
  band(group, foot, radius, .054, .084);

  switch (type) {
    case "p":
      band(group, trim, .145, .445, .045);
      group.add(ball(.181, body, 0, .599, 0));
      break;
    case "r":
      band(group, trim, .330, .702, .049);
      group.add(rookTower(body, trim));
      break;
    case "n":
      band(group, trim, .245, .236, .056);
      group.add(knight(body, trim, color));
      break;
    case "b":
      band(group, trim, .185, .635, .049);
      group.add(bishopCap(body, trim), ball(.048, trim, 0, 1.165, 0));
      break;
    case "q":
      group.add(mesh(turned([[.177, .910], [.195, .916], [.207, .931], [.203, .942], [.191, .941]]), trim));
      queenCrown(group, body, trim);
      break;
    case "k":
      band(group, trim, .239, 1.015, .049);
      group.add(crest([[-.052, 1.045], [-.052, 1.220], [-.202, 1.220], [-.202, 1.303],
        [-.052, 1.303], [-.052, 1.448], [.052, 1.448], [.052, 1.303], [.202, 1.303],
        [.202, 1.220], [.052, 1.220], [.052, 1.045]], .103, trim, .032));
      group.add(bevel(.13, .10, .336, .045, trim, 0, 1.265, 0));
      break;
  }
  return batch(group);
}

const backgrounds = new Map<Setting, T.CanvasTexture>();
export function worldBackdrop(setting: Setting) {
  const cached = backgrounds.get(setting);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  const park = setting === "park";
  sky.addColorStop(0, park ? "#76add6" : "#7c8ea8");
  sky.addColorStop(0.46, park ? "#bedce8" : "#c8b4a4");
  sky.addColorStop(0.78, park ? "#dde8d8" : "#dfd0be");
  sky.addColorStop(1, park ? "#d6e2c7" : "#d9c4ad");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft directional atmospheric sun haze for sky depth
  const sun = ctx.createRadialGradient(
    park ? 118 : 256,
    park ? 78 : 112,
    8,
    park ? 118 : 256,
    park ? 78 : 112,
    park ? 210 : 230,
  );
  sun.addColorStop(0, park ? "rgba(255, 248, 224, 0.52)" : "rgba(255, 232, 192, 0.36)");
  sun.addColorStop(0.5, park ? "rgba(255, 244, 214, 0.16)" : "rgba(244, 214, 178, 0.12)");
  sun.addColorStop(1, "rgba(255, 244, 214, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  backgrounds.set(setting, map);
  return map;
}

let cachedShaftMap: T.CanvasTexture | undefined;
function lightShaftTexture() {
  if (cachedShaftMap) return cachedShaftMap;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const vert = ctx.createLinearGradient(0, 0, 0, 256);
  vert.addColorStop(0, "rgba(255, 243, 214, 0.42)");
  vert.addColorStop(0.55, "rgba(255, 238, 200, 0.16)");
  vert.addColorStop(1, "rgba(255, 235, 195, 0)");
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, 64, 256);
  ctx.globalCompositeOperation = "destination-in";
  const horiz = ctx.createLinearGradient(0, 0, 64, 0);
  horiz.addColorStop(0, "rgba(0,0,0,0)");
  horiz.addColorStop(0.28, "rgba(0,0,0,1)");
  horiz.addColorStop(0.72, "rgba(0,0,0,1)");
  horiz.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, 64, 256);
  cachedShaftMap = new T.CanvasTexture(canvas);
  cachedShaftMap.colorSpace = T.SRGBColorSpace;
  cachedShaftMap.userData.shared = true;
  return cachedShaftMap;
}

export const contactShadowSize = 0.67;
let contactMap: T.CanvasTexture | undefined;
export function softContactTexture() {
  if (contactMap) return contactMap;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const falloff = ctx.createRadialGradient(32, 32, 10, 32, 32, 32);
  falloff.addColorStop(0, "#241e2b94");
  falloff.addColorStop(0.60, "#241e2b73");
  falloff.addColorStop(0.80, "#241e2b2b");
  falloff.addColorStop(1, "#241e2b00");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  contactMap = new T.CanvasTexture(canvas);
  contactMap.colorSpace = T.SRGBColorSpace;
  contactMap.userData.shared = true;
  return contactMap;
}

function clockFace(group: T.Group, radius: number, x: number, y: number, z: number,
  gold: T.Material, face: T.Material, ink: T.Material) {
  group.add(disc(radius, 0.14, gold, x, y, z), disc(radius * 0.83, 0.12, face, x, y, z + 0.081));
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const tick = box(0.047 * radius, 0.12 * radius, 0.031, ink,
      x + Math.sin(angle) * radius * 0.68, y + Math.cos(angle) * radius * 0.68, z + 0.158);
    tick.rotation.z = -angle;
    group.add(tick);
  }
  const minute = box(0.068 * radius, 0.65 * radius, 0.041, ink, x - radius * 0.165, y + radius * 0.234, z + 0.169);
  minute.rotation.z = 0.61;
  const hour = box(0.085 * radius, 0.47 * radius, 0.043, ink, x + radius * 0.19, y + radius * 0.078, z + 0.174);
  hour.rotation.z = -1.21;
  group.add(minute, hour, ball(0.093 * radius, gold, x, y, z + 0.19));
}

function parkScenery() {
  const park = new T.Group();
  const grass = satin("#82a65c");
  const stones = ["#bbbcb2", "#c9c7b9", "#afb8ae"].map((color) => satin(color));
  const moss = ["#53884d", "#679956", "#8aaf54", "#a2b865"].map((color) => satin(color));
  const bark = satin("#8b6d51");
  const bench = satin("#6e938c");
  const ivory = satin("#decbaa");
  const brass = satin("#b78855");
  const slate = satin("#577584");
  park.add(box(90, 0.25, 90, grass, 0, -2.35, 0));
  for (let x = -7; x <= 7; x++) for (let z = -6; z <= 6; z++) {
    if (Math.abs(x) > 4 && Math.abs(z) > 2) continue;
    park.add(bevel(1.39, 0.062, 1.32, 0.026, stones[(x + 3 * z + 30) % 3], x * 1.44, -2.19, z * 1.36));
  }

  for (const [x, z, h] of [[-8.3, -5.7, 4.3], [8.4, -5.8, 4.6], [-9.8, 4.6, 5.3], [8.6, 5, 5], [-3.1, -12, 4.9], [4.9, -12.2, 4.1]]) {
    const trunk = cylinder(0.17, 0.37, h, bark, x, h / 2 - 2.24, z, 10);
    trunk.rotation.z = Math.sin(x) * 0.14;
    park.add(trunk);
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      const canopy = mesh(new T.IcosahedronGeometry(1.08 + i % 3 * 0.26, 2), moss[i % moss.length],
        x + Math.cos(angle) * (0.47 + i % 3 * 0.29), h - 1.87 + (i % 3) * 0.51, z + Math.sin(angle) * 0.8);
      canopy.scale.set(1.12, 0.77, 0.98);
      park.add(canopy);
    }
  }
  for (let i = 0; i < 20; i++) {
    const x = (i - 9.5) * 1.38, z = (i % 2 ? 1 : -1) * (7.8 + Math.sin(i) * 0.76);
    if (Math.abs(x) < 3) continue;
    const bush = mesh(new T.IcosahedronGeometry(0.77 + i % 3 * 0.12, 1), moss[i % 3], x, -1.83, z);
    bush.scale.set(1.2, 0.65, 0.84);
    park.add(bush);
  }

  for (const side of [-1, 1]) {
    const seat = new T.Group();
    seat.position.set(side * 6.6, -2.19, -5.8);
    seat.rotation.y = side * 0.36;
    seat.add(bevel(3.22, 0.19, 0.9, 0.088, bench, 0, 0.77, 0));
    const back = bevel(3.2, 0.69, 0.17, 0.08, ivory, 0, 1.27, -0.41);
    back.rotation.x = -0.16;
    seat.add(back);
    for (const x of [-1.31, 1.31]) {
      seat.add(bevel(0.19, 0.78, 0.68, 0.09, slate, x, 0.39, 0),
        bevel(0.24, 0.16, 0.71, 0.07, brass, x, 1.09, -0.015), ball(0.115, slate, x, 1.11, 0.29));
    }
    park.add(seat);
  }

  const tower = new T.Group();
  tower.position.set(-6.1, -2.22, -10.3);
  tower.rotation.set(0, 0.26, -0.10);
  const ochre = satin("#dbae76");
  const roof = satin("#3b829c");
  tower.add(bevel(2.65, 0.67, 2.58, 0.19, ivory, 0, 0.34, 0));
  tower.add(bevel(2.11, 5.0, 2.08, 0.22, ochre, 0, 2.85, 0));
  tower.add(bevel(2.59, 0.37, 2.52, 0.14, slate, 0, 5.36, 0));
  tower.add(bevel(2.45, 1.92, 2.26, 0.19, roof, 0, 6.37, 0));
  const cap = mesh(new T.ConeGeometry(1.9, 2.12, 4), roof, 0, 8.2, 0);
  cap.rotation.y = Math.PI / 4;
  tower.add(cap, ball(0.19, brass, 0, 9.32, 0));
  clockFace(tower, 1.04, 0, 6.39, 1.156, brass, ivory, slate);
  tower.add(cog(0.71, 0.18, 12, brass, 0.22, 3.94, 1.13), disc(0.20, 0.19, roof, 0.22, 3.94, 1.24));
  tower.add(bevel(0.48, 1.24, 0.194, 0.12, slate, -0.34, 1.68, 1.03));
  park.add(tower);
  const cloud = satin("#dcecf0");
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    const blob = ball(1.1 + j * 0.14, cloud, -16 + i * 8.8 + j * 0.82, 8.3 + i % 2 + Math.sin(j) * 0.36, -18.5 - i % 2 * 2);
    blob.scale.set(1.48, 0.5, 0.8);
    park.add(blob);
  }
  // Soft atmospheric distant hills behind the park for foreground/midground/background depth
  const farHill = satin("#a7c3bc", 0.92, 0);
  for (const [hx, hz, rx, ry] of [[-14, -22, 9.5, 3.6], [3, -24, 12.5, 4.4], [18, -21, 9.0, 3.4]] as const) {
    const mound = ball(1, farHill, hx, -2.6, hz);
    mound.scale.set(rx, ry, 5.2);
    park.add(mound);
  }
  return batch(park, false);
}

function libraryScenery() {
  const room = new T.Group();
  const floor = [satin("#b99578"), satin("#ab886c"), satin("#c5a288")];
  const wall = satin("#93a3a5");
  const timber = satin("#736659");
  const shelf = satin("#536f7d");
  const gold = satin("#c2945e");
  const linen = satin("#ffe0a1");
  const lampLight = new T.MeshBasicMaterial({ color: "#fff0bf", toneMapped: false });
  const window = satin("#9ac6ce");
  room.add(box(70, 0.25, 60, floor[1], 0, -2.36, 0));
  for (let x = -9; x <= 9; x++) {
    room.add(bevel(0.76, 0.08, 23.8, 0.032, floor[(x + 9) % 3], x * 0.789, -2.212, 0));
  }
  const rug = satin("#668aa0");
  room.add(bevel(11.8, 0.055, 11.2, 0.025, timber, 0, -2.159, 0));
  room.add(bevel(11.4, 0.052, 10.8, 0.025, rug, 0, -2.148, 0));
  const books = ["#61a9b2", "#d48e89", "#dfb166", "#a897b7", "#80a88e", "#c48eaa"].map((color) => satin(color));
  for (const side of [-1, 1]) {
    const back = new T.Group();
    if (side === 1) back.rotation.y = Math.PI;
    back.add(box(29, 10.5, 0.4, wall, 0, 2.84, -10.35));
    back.add(bevel(29, 0.23, 0.26, 0.07, timber, 0, -1.96, -10.08));
    for (const x of [-12, -8, -4, 4, 8, 12]) {
      const bookcase = new T.Group();
      bookcase.position.set(x, -2.17, -8.99);
      bookcase.rotation.z = Math.sin(x) * 0.027;
      bookcase.add(bevel(2.77, 4.68, 0.71, 0.13, timber, 0, 2.36, -0.09));
      for (const edge of [-1, 1]) bookcase.add(bevel(0.18, 4.5, 0.78, 0.07, shelf, edge * 1.29, 2.4, 0.14));
      bookcase.add(bevel(2.95, 0.245, 0.91, 0.09, shelf, 0, 4.67, 0.14));
      for (let r = 0; r < 4; r++) {
        const y = 0.54 + r * 1.02;
        bookcase.add(bevel(2.53, 0.18, 0.75, 0.07, shelf, 0, y, 0.15));
        for (let b = 0; b < 8; b++) {
          if ((b + r * 3 + Math.abs(x)) % 9 === 0) continue;
          const height = 0.49 + (b + r) % 3 * 0.1;
          const spine = bevel(0.23 + b % 2 * 0.045, height, 0.39, 0.038, books[(b + r + Math.abs(x)) % books.length],
            (b - 3.5) * 0.275, y + 0.10 + height / 2, 0.27 + b % 2 * 0.044);
          spine.rotation.z = Math.sin(b * 4 + r + x) * 0.13;
          bookcase.add(spine);
        }
      }
      back.add(bookcase);
    }
    back.add(bevel(4.2, 3.9, 0.32, 0.16, shelf, 0, 2.42, -10.04));
    back.add(bevel(3.82, 3.6, 0.19, 0.18, window, 0, 2.42, -9.80));
    for (const x of [-1.21, 0, 1.21]) back.add(box(0.09, 3.46, 0.09, shelf, x, 2.42, -9.66));
    back.add(box(3.74, 0.095, 0.12, shelf, 0, 2.42, -9.65));

    const clock = new T.Group();
    clock.position.set(6.56, -2.2, -6.72);
    clock.rotation.set(0, -0.31, 0.085);
    clock.add(bevel(1.18, 0.25, 0.65, 0.12, gold, 0, 0.15, 0));
    clock.add(bevel(0.95, 3.32, 0.57, 0.15, timber, 0, 1.83, 0));
    clock.add(bevel(0.56, 1.55, 0.07, 0.034, shelf, 0, 1.50, 0.295));
    clock.add(bevel(0.06, 1.07, 0.045, 0.018, gold, -0.066, 1.70, 0.35));
    clock.add(disc(0.219, 0.11, gold, -0.066, 1.18, 0.372));
    clock.add(bevel(1.23, 1.25, 0.67, 0.23, shelf, 0, 3.65, 0));
    clock.add(cog(0.27, 0.15, 10, gold, 0.13, 4.40, 0.03));
    clockFace(clock, 0.523, 0, 3.67, 0.36, gold, linen, shelf);
    back.add(clock);

    const lamp = new T.Group();
    lamp.position.set(-6.25, -2.2, -6.02);
    lamp.rotation.y = 0.30;
    lamp.add(bevel(2.45, 0.28, 1.45, 0.12, shelf, 0, 1.11, 0));
    for (const x of [-0.92, 0.92]) lamp.add(bevel(0.23, 1.13, 1.12, 0.10, timber, x, 0.57, 0));
    lamp.add(cylinder(0.39, 0.48, 0.13, gold, -0.13, 1.31, 0));
    lamp.add(cylinder(0.088, 0.115, 1.04, gold, -0.13, 1.86, 0));
    lamp.add(cylinder(0.37, 0.78, 0.45, gold, -0.13, 2.56, 0, 16));
    lamp.add(cylinder(0.67, 0.69, 0.035, lampLight, -0.13, 2.336, 0, 20));
    lamp.add(ball(0.16, lampLight, -0.13, 2.27, 0));
    const pool = mesh(new T.PlaneGeometry(2.4, 1.38), new T.MeshBasicMaterial({
      map: glowDiscTexture(), color: "#ffc969", transparent: true, opacity: 0.68,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    }), -0.13, 1.264, 0);
    pool.rotation.x = -Math.PI / 2;
    lamp.add(pool);
    back.add(lamp);
    room.add(back);
  }
  const batched = batch(room, false);
  // Subtle warm volumetric window sunbeams for spatial depth
  const shaftMat = new T.MeshBasicMaterial({
    map: lightShaftTexture(),
    color: "#ffe7bd",
    transparent: true,
    opacity: 0.24,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  for (const side of [-1, 1]) {
    const shaft = new T.Mesh(new T.PlaneGeometry(3.6, 8.8), shaftMat);
    shaft.position.set(0, 1.4, side * -6.4);
    shaft.rotation.set(side * 0.52, side === 1 ? Math.PI : 0, 0);
    shaft.renderOrder = 1;
    batched.add(shaft);
  }
  return batched;
}

export function furniture(setting: Setting) {
  const park = setting === "park";
  const bench = new T.Group();
  const shell = satin(park ? "#2b3e54" : "#4a3728", 0.57);
  const trim = satin("#855d35", 0.49, 0.30);
  const gold = satin("#b88d50", 0.41, 0.33);
  const lacquer = satin(park ? "#3a5060" : "#604b37", 0.53);
  const ink = satin(park ? "#253443" : "#3e3027", 0.6);
  for (const surface of [shell, trim, gold, lacquer, ink]) surface.fog = false;
  const { width, depth, height, y } = tabletopSize;
  bench.add(bevel(width, height, depth, 0.16, shell, 0, y, 0));
  bench.add(bevel(width - 0.10, 0.045, depth - 0.10, 0.022, gold, 0, y + 0.116, 0));
  bench.add(bevel(width - 0.27, 0.11, depth - 0.25, 0.05, lacquer, 0, y + 0.20, 0));
  bench.add(bevel(8.68, 0.24, 8.66, 0.115, ink, 0, -0.148, 0));
  for (const edge of [-1, 1]) {
    bench.add(bevel(8.45, 0.019, 0.030, 0.009, gold, 0, -0.027, edge * 4.25));
    bench.add(bevel(0.030, 0.019, 8.45, 0.009, gold, edge * 4.25, -0.027, 0));
    for (const x of [-3.38, 0, 3.38]) {
      const radius = x === 0 ? 0.24 : 0.14;
      bench.add(cog(radius, 0.082, x === 0 ? 12 : 9, trim, x, -0.31, edge * 5.10));
      bench.add(cog(radius * 0.81, 0.044, x === 0 ? 12 : 9, gold, x, -0.30, edge * 5.14));
      bench.add(disc(radius * 0.31, 0.054, shell, x, -0.30, edge * 5.18));
    }
    for (const x of [-4.46, 4.46]) {
      bench.add(bevel(0.36, 0.095, 0.36, 0.06, gold, x, -0.11, edge * 4.78));
      const leg = bevel(0.56, 1.74, 0.58, 0.18, shell, x - Math.sign(x) * 0.23, -1.37, edge * 4.58);
      leg.rotation.z = Math.sign(x) * 0.092;
      bench.add(leg);
      bench.add(bevel(0.71, 0.21, 0.74, 0.095, ink, x - Math.sign(x) * 0.16, -2.12, edge * 4.58));
    }
  }
  const group = batch(bench);
  const scenery = park ? parkScenery() : libraryScenery();
  group.add(scenery);
  return { group, scenery };
}
