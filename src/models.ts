import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Color, PieceSymbol } from 'chess.js';

export type Setting = 'park' | 'library';
export const tabletopSize = { width: 9.6, depth: 10.3, height: .32, y: -.31 };
export const material = (color: T.ColorRepresentation, roughness = 0.72, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });

export function mesh(geometry: T.BufferGeometry, surface: T.Material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, surface);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  return object;
}

export function box(w: number, h: number, d: number, surface: T.Material, x = 0, y = 0, z = 0) {
  return mesh(new T.BoxGeometry(w, h, d), surface, x, y, z);
}

function sphere(radius: number, surface: T.Material, x: number, y: number, z: number) {
  return mesh(new T.SphereGeometry(radius, 16, 10), surface, x, y, z);
}

type Profile = [radius: number, height: number][];
const pedestal: Profile = [
  [0, 0], [.271, 0], [.303, .008], [.325, .027], [.328, .053], [.319, .069],
  [.301, .077], [.300, .089], [.307, .100], [.307, .117], [.294, .128],
  [.262, .138], [.255, .152], [.270, .164], [.268, .18], [.244, .194],
];
const collar = (radius: number, y: number): Profile => [
  [radius - .028, y], [radius, y + .014], [radius + .01, y + .032],
  [radius + .005, y + .052], [radius - .017, y + .064], [radius - .038, y + .071],
];
const profiles: Record<PieceSymbol, Profile> = {
  p: [[.188, .234], [.143, .298], [.112, .389], [.105, .496], ...collar(.163, .52), [.089, .61], [.077, .665]],
  r: [[.244, .234], [.225, .273], [.199, .343], [.181, .465], [.183, .606], [.198, .668],
  ...collar(.244, .675), [.254, .766], [.269, .786], [.272, .831], [.262, .855], [.202, .855], [.195, .838], [.195, .778]],
  n: [[.219, .231], [.193, .258], [.213, .28], [.21, .303], [.194, .321]],
  b: [[.191, .242], [.147, .312], [.117, .428], [.104, .623], ...collar(.176, .65),
  [.106, .735], [.121, .761], [.166, .805], [.179, .856], [.174, .901], [.148, .953], [.103, 1.018], [.043, 1.071], [.017, 1.091]],
  q: [[.209, .239], [.167, .311], [.131, .448], [.119, .648], ...collar(.196, .694),
  [.111, .784], [.14, .839], [.184, .92], [.225, .981], [.246, 1.024], [.239, 1.051], [.204, 1.055], [.182, 1.018], [.172, .963]],
  k: [[.22, .246], [.177, .318], [.142, .465], [.128, .693], ...collar(.211, .737),
  [.134, .826], [.161, .861], [.218, .896], [.229, .928], [.207, .968], [.175, 1.006], [.151, 1.054], [.125, 1.074], [.085, 1.091]],
};
const proportions: Record<PieceSymbol, [number, number]> = {
  p: [.92, .99], r: [1.03, 1.02], n: [1, 1.08], b: [.98, 1.05], q: [1.02, 1.11], k: [1.07, 1.11],
};
let cachedPieceSurfaces: Record<Color, T.MeshPhysicalMaterial> | undefined;
function getPieceSurfaces() {
  if (cachedPieceSurfaces) return cachedPieceSurfaces;
  cachedPieceSurfaces = {
    w: new T.MeshPhysicalMaterial({
      color: '#efe0c4',
      map: woodGrainTexture('#efe1c6', '#d8be96', '#c9ab7e'),
      roughness: .38,
      clearcoat: .24,
      clearcoatRoughness: .32,
    }),
    b: new T.MeshPhysicalMaterial({
      color: '#ffffff',
      map: woodGrainTexture('#3d291e', '#24160f', '#1a0f0a'),
      roughness: .35,
      clearcoat: .28,
      clearcoatRoughness: .26,
    }),
  };
  return cachedPieceSurfaces;
}
const trim = { w: material('#8c5a2b', .32, .62), b: material('#cca05e', .30, .66) };
const basePad = { w: material('#4a3525', .82, .05), b: material('#17110d', .85, .05) };
const turned = (profile: Profile) => new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 40);
const geometries = Object.fromEntries(Object.entries(profiles).map(([type, profile]) => [type,
  turned([...pedestal, ...profile, [0, profile.at(-1)![1]]]),
]));
const headBall = new T.SphereGeometry(1, 24, 16);
const bishopHead = geometries.b;
const bishopPoints = bishopHead.getAttribute('position');
for (let i = 0; i < bishopPoints.count; i++) {
  const y = bishopPoints.getY(i);
  if (y < .81 || y > 1.055) continue;
  const x = bishopPoints.getX(i), z = bishopPoints.getZ(i);
  const angle = Math.atan2(z, x) - .8 - (y - .92) * 6;
  const distance = Math.abs(Math.sin(angle));
  const cut = T.MathUtils.smoothstep(1 - distance / .21, 0, 1) * .42;
  bishopPoints.setXYZ(i, x * (1 - cut), y, z * (1 - cut));
}
bishopHead.computeVertexNormals();

function bead(r: number, surface: T.Material, x: number, y: number, z: number) {
  const object = mesh(headBall, surface, x, y, z);
  object.scale.setScalar(r);
  return object;
}

function ring(r: number, thickness: number, y: number, surface: T.Material) {
  const object = mesh(new T.TorusGeometry(r, thickness, 10, 48), surface, 0, y);
  object.rotation.x = Math.PI / 2;
  return object;
}

function horse(surface: T.Material, accent: T.Material) {
  const outline = new T.Shape();
  outline.moveTo(-.177, .296);
  outline.bezierCurveTo(-.22, .477, -.242, .69, -.149, .853);
  outline.bezierCurveTo(-.125, .898, -.084, .93, -.068, .956);
  outline.lineTo(-.082, 1.05);
  outline.quadraticCurveTo(-.013, 1.072, .018, .956);
  outline.bezierCurveTo(.085, .967, .13, .899, .181, .858);
  outline.bezierCurveTo(.224, .817, .296, .774, .302, .716);
  outline.bezierCurveTo(.305, .68, .267, .651, .222, .661);
  outline.quadraticCurveTo(.188, .674, .117, .721);
  outline.bezierCurveTo(.055, .701, .042, .638, .065, .569);
  outline.bezierCurveTo(.082, .504, .124, .426, .174, .372);
  outline.lineTo(.164, .296);
  outline.closePath();
  const neck = new T.ExtrudeGeometry(outline, {
    depth: .128, bevelEnabled: true, bevelSize: .060, bevelThickness: .066, bevelSegments: 6, steps: 1, curveSegments: 21,
  });
  neck.translate(0, 0, -.064);
  const vertices = neck.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i);
    const taper = T.MathUtils.lerp(1, .63, T.MathUtils.smoothstep(y, .44, 1.08)) *
      T.MathUtils.lerp(1, .76, T.MathUtils.smoothstep(x, .12, .31));
    vertices.setZ(i, vertices.getZ(i) * taper);
  }
  neck.computeVertexNormals();
  const result = new T.Group();
  const head = mesh(neck, surface);
  head.name = 'Knight head and neck';
  result.add(head);
  for (const side of [-1, 1]) {
    const cheek = bead(.102, surface, .066, .791, side * .068);
    cheek.scale.set(.13, .098, .071);
    cheek.rotation.z = -.38;
    const eye = bead(.019, accent, .084, .858, side * .106);
    eye.scale.z = .011;
    const nostril = bead(.016, accent, .262, .731, side * .077);
    nostril.scale.set(.024, .013, .008);
    const ridge = new T.CatmullRomCurve3([
      new T.Vector3(-.163, .356, side * .089), new T.Vector3(-.203, .545, side * .105),
      new T.Vector3(-.197, .717, side * .089), new T.Vector3(-.106, .892, side * .089),
    ]);
    result.add(cheek, eye, nostril, mesh(new T.TubeGeometry(ridge, 26, .013, 8, false), accent));
  }
  return result;
}

export function pieceModel(type: PieceSymbol, color: Color) {
  const result = new T.Group();
  const surface = getPieceSurfaces()[color], accent = trim[color], pad = basePad[color];
  const body = mesh(geometries[type], surface);
  body.name = 'Turned body';
  const feltRim = ring(.318, .015, .014, pad);
  const foot = ring(.302, .021, .084, accent);
  foot.name = 'Pedestal inlay';
  result.add(body, feltRim, foot, ring(.254, .008, .155, surface));
  if (type === 'p') result.add(ring(.164, .008, .552, accent), bead(.177, surface, 0, .731, 0));
  if (type === 'b') result.add(ring(.176, .008, .682, accent), bead(.045, accent, 0, 1.096, 0));
  if (type === 'r' || type === 'q') {
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      const radius = type === 'r' ? .234 : .213;
      const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
      const crown = type === 'r'
        ? mesh(new RoundedBoxGeometry(.105, .126, .133, 3, .015), surface, x, .904, z)
        : mesh(new T.ConeGeometry(.057, .12, 18), surface, x, 1.076, z);
      crown.rotation.y = -angle;
      result.add(crown);
    }
    if (type === 'q') result.add(ring(.221, .009, 1.029, accent), bead(.075, surface, 0, 1.087, 0));
    if (type === 'r') result.add(ring(.248, .008, .783, accent));
  }
  if (type === 'k') {
    const stem = mesh(new RoundedBoxGeometry(.083, .25, .079, 3, .015), surface, 0, 1.196);
    const crossbar = mesh(new RoundedBoxGeometry(.265, .083, .079, 3, .015), surface, 0, 1.227);
    result.add(stem, crossbar, ring(.141, .010, 1.066, accent));
  }
  if (type === 'n') {
    const head = horse(surface, accent);
    head.rotation.y = color === 'w' ? Math.PI * .28 : -Math.PI * .72;
    head.name = 'Knight sculpture';
    result.add(head);
  }
  const [width, height] = proportions[type];
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  result.updateMatrixWorld(true);
  result.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    const surface = child.material as T.Material;
    const geometry = child.geometry.clone().applyMatrix4(child.matrixWorld);
    if (!geometry.index) {
      const count = geometry.getAttribute('position').count;
      geometry.setIndex(Array.from({ length: count }, (_, index) => index));
    }
    const geometries = parts.get(surface) ?? [];
    geometries.push(geometry);
    parts.set(surface, geometries);
  });
  result.clear();
  for (const [surface, geometries] of parts) {
    result.add(mesh(mergeGeometries(geometries), surface));
    geometries.forEach((geometry) => geometry.dispose());
  }
  result.scale.set(width * 1.13, height * 1.07, width * 1.13);
  return result;
}

export function handModel(color: Color) {
  const hand = new T.Group();
  const skin = material(color === 'w' ? '#be8661' : '#935f49');
  const sleeve = material(color === 'w' ? '#506458' : '#5a4356');
  const cuff = mesh(new T.CylinderGeometry(.195, .16, .62, 20), sleeve, 0, .77, .55);
  cuff.rotation.x = Math.PI / 2 - .35;
  const palm = sphere(.23, skin, 0, .65, .23);
  palm.scale.set(1.05, .55, 1.43);
  hand.add(cuff, palm);
  function digit(points: T.Vector3[], width: number) {
    hand.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 12, width, 8, false), skin));
    const tip = points.at(-1)!;
    hand.add(sphere(width, skin, tip.x, tip.y, tip.z));
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .105;
    digit([new T.Vector3(x, .66, .14), new T.Vector3(x, .62, -.05),
    new T.Vector3(x * .82, .52, -.17), new T.Vector3(x * .72, .42 + Math.abs(i - 1.5) * .035, -.14)], .049);
  }
  digit([new T.Vector3(-.16, .64, .32), new T.Vector3(-.27, .59, .18),
  new T.Vector3(-.23, .48, .07), new T.Vector3(-.16, .44, .075)], .067);
  return hand;
}

const woodTextureCache = new Map<string, T.CanvasTexture>();

export function woodGrainTexture(base: string, stroke: string, ringTone = stroke) {
  const key = `${base}|${stroke}|${ringTone}`;
  const cached = woodTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = stroke;
  for (let row = 0; row < size; row += 2) {
    ctx.lineWidth = row % 6 === 0 ? 1.2 : 0.8;
    ctx.globalAlpha = 0.11 + 0.21 * Math.abs(Math.sin(row * 1.63));
    ctx.beginPath();
    ctx.moveTo(0, row);
    ctx.bezierCurveTo(
      42,
      row + 4 * Math.sin(row * 0.25),
      88,
      row - 3.5 * Math.cos(row * 0.16),
      size,
      row + Math.sin(row),
    );
    ctx.stroke();
  }

  ctx.strokeStyle = ringTone;
  for (let i = 0; i < 3; i++) {
    const cy = 22 + i * 40;
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(8, cy);
    ctx.quadraticCurveTo(64, cy + (i % 2 ? 10 : -10), 120, cy);
    ctx.stroke();
  }

  // Fine wood-pore micro-flecks baked into albedo (zero fragment-shader bump cost)
  for (let i = 0; i < 140; i++) {
    const x = (i * 53.7) % size;
    const y = (i * 29.3) % size;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : stroke;
    ctx.globalAlpha = i % 3 === 0 ? 0.055 : 0.12;
    ctx.fillRect(x, y, 5 + (i % 6), 1);
  }
  ctx.globalAlpha = 1;

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
  texture.anisotropy = 4;
  texture.userData.shared = true;
  woodTextureCache.set(key, texture);
  return texture;
}

const grain = woodGrainTexture;

export function boardMaterials(setting: Setting) {
  if (setting === 'library') return [
    new T.MeshStandardMaterial({ map: grain('#63433b', '#312521'), roughness: .57 }),
    new T.MeshStandardMaterial({ map: grain('#e0bf96', '#987554'), roughness: .61 }),
  ];
  return [
    stone('#355552', '#83a79d', '#243d3a'),
    stone('#d9d5bc', '#faf4e4', '#9f9f87'),
  ];
}

function stone(base: string, light: string, dark: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1350; i++) {
    const x = (i * 73.619) % 256, z = (i * 29.351) % 256;
    ctx.fillStyle = i % 2 === 0 ? dark : light;
    ctx.globalAlpha = .055 + i % 9 * .012;
    ctx.fillRect(x, z, .75 + i % 3, .6 + i % 4 * .42);
  }
  for (let i = 0; i < 11; i++) {
    const y = 18 + i * 25 + Math.sin(i * 7) * 11;
    ctx.strokeStyle = i % 3 === 0 ? light : dark;
    ctx.lineWidth = .45 + (i % 4) * .27;
    ctx.globalAlpha = .14 + (i % 3) * .055;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 5) {
      const wave = y + x * .29 + Math.sin(x * .033 + i) * 10 + Math.sin(x * .13 + i * 1.6) * 2.2;
      if (x === 0) ctx.moveTo(x, wave);
      else ctx.lineTo(x, wave);
    }
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
  texture.anisotropy = 8;
  return new T.MeshStandardMaterial({ map: texture, roughness: .67 });
}

function batchRoom(room: T.Group) {
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  for (const child of room.children) {
    if (!(child instanceof T.Mesh)) continue;
    child.updateMatrix();
    const surface = child.material as T.Material;
    if (!parts.has(surface)) parts.set(surface, []);
    parts.get(surface)!.push(child.geometry.applyMatrix4(child.matrix));
  }
  room.clear();
  for (const [surface, geometries] of parts) {
    const merged = mergeGeometries(geometries);
    if (merged) room.add(mesh(merged, surface));
    geometries.forEach(geometry => geometry.dispose());
  }
  return room;
}

let cachedSoftContact: T.CanvasTexture | undefined;
export function softContactTexture() {
  if (cachedSoftContact) return cachedSoftContact;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const falloff = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  falloff.addColorStop(0, 'rgba(24,16,10,.90)');
  falloff.addColorStop(.55, 'rgba(28,19,13,.62)');
  falloff.addColorStop(1, 'rgba(28,19,13,0)');
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.userData.shared = true;
  cachedSoftContact = map;
  return map;
}

let cachedFloorMat: T.MeshStandardMaterial | undefined;
function woodenFloor() {
  if (cachedFloorMat) return cachedFloorMat;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const tones = ['#463427', '#4e3a2c', '#3e2e22', '#523e30', '#433225'];
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    for (let col = -1; col < 3; col++) {
      const x = col * 128 + (row % 4) * 32;
      ctx.globalAlpha = 1;
      ctx.fillStyle = tones[(row * 3 + col + 1) % tones.length];
      ctx.fillRect(x, y, 128, 32);
      ctx.fillStyle = '#261b14';
      ctx.globalAlpha = .26;
      ctx.fillRect(x, y, 128, 1);
      ctx.fillRect(x, y, 1, 32);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(7, 12);
  map.anisotropy = 4;
  map.userData.shared = true;
  cachedFloorMat = new T.MeshStandardMaterial({ map, roughness: .82 });
  cachedFloorMat.userData.shared = true;
  return cachedFloorMat;
}

let cachedRugMat: T.MeshStandardMaterial | undefined;
function wovenRug() {
  if (!cachedRugMat) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.fillStyle = '#3a2a20';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#4e392c';
    ctx.fillRect(10, 10, 236, 236);
    // Subtle woven textile texture
    for (let y = 12; y < 244; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(220,190,155,0.045)' : 'rgba(24,15,10,0.06)';
      ctx.fillRect(12, y, 232, 1);
    }
    ctx.strokeStyle = '#9c7b56';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.strokeStyle = '#784531';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 20, 216, 216);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    map.userData.shared = true;
    cachedRugMat = new T.MeshStandardMaterial({ map, roughness: .96 });
    cachedRugMat.userData.shared = true;
  }
  const rug = mesh(new T.PlaneGeometry(13.2, 12.2), cachedRugMat, 0, -2.149, 0);
  rug.rotation.x = -Math.PI / 2;
  rug.castShadow = false;
  return rug;
}

export function furniture(setting: Setting) {
  const group = new T.Group();
  const scenery = new T.Group();
  group.add(scenery);
  const park = setting === 'park';
  const tabletop = material(park ? '#755134' : '#5e3f29', .68);
  const tableSurface = new T.MeshStandardMaterial({
    map: park ? grain('#cbb18c', '#997a53') : grain('#bda17c', '#8a6b48'),
    roughness: .62,
  });
  const ground = park ? material('#637055', .9) : woodenFloor();
  group.add(mesh(new RoundedBoxGeometry(tabletopSize.width, tabletopSize.height, tabletopSize.depth, 4, .083), tableSurface, 0, tabletopSize.y, 0));
  scenery.add(box(100, .25, 100, ground, 0, -2.28, 0));
  for (const edge of [-1, 1]) {
    scenery.add(box(9.12, .42, .24, tabletop, 0, -.66, edge * 4.87));
    scenery.add(box(.24, .42, 9.66, tabletop, edge * 4.5, -.66, 0));
  }
  for (const x of [-4.32, 4.32]) for (const z of [-4.69, 4.69]) {
    scenery.add(box(.49, 1.7, .53, tabletop, x, -1.31, z));
  }
  const border = new T.MeshStandardMaterial({
    map: park ? grain('#52321e', '#331d10') : grain('#472b1a', '#2b180d'), roughness: .48,
  });
  const inlay = material(park ? '#bd9254' : '#b58848', .34, .58);
  group.add(mesh(new RoundedBoxGeometry(8.62, .26, 8.62, 4, .067), border, 0, -.162, 0));
  for (const edge of [-4.23, 4.23]) {
    group.add(box(8.47, .018, .014, inlay, 0, -.032, edge));
    group.add(box(.014, .018, 8.47, inlay, edge, -.032, 0));
  }
  if (park) {
    const landscaping = new T.Group();
    const path = [material('#968e7f', .86), material('#a09888', .86), material('#8b8375', .86)];
    for (let row = 0; row < 3; row++) for (let col = -12; col <= 12; col++) {
      const slab = box(1.54, .052, 1.23, path[(col + 12 + row * 2) % 3], col * 1.58 + (row % 2) * .75, -2.12, -10 + row * 1.27);
      landscaping.add(slab);
    }
    const bench = new T.MeshStandardMaterial({ map: grain('#7d5233', '#452d1d'), roughness: .74 });
    const metal = material('#2f3d36', .48, .38);
    for (const z of [-6.7, 6.7]) {
      for (let i = 0; i < 4; i++) {
        landscaping.add(box(3.3, .13, .23, bench, 0, -1.28, z + (i - 1.5) * .26));
        landscaping.add(box(3.3, .14, .09, bench, 0, -1.10 + i * .17, z + Math.sign(z) * (.54 + i * .035)));
      }
      for (const x of [-1.27, 1.27]) {
        landscaping.add(box(.13, .83, .20, metal, x, -1.73, z - .32),
          box(.13, 1.44, .19, metal, x, -1.40, z + Math.sign(z) * .49));
      }
    }
    const bark = new T.MeshStandardMaterial({ map: grain('#523f32', '#332820'), roughness: .95 });
    const leaves = ['#364a33', '#465c3e', '#586c49', '#6a7c57'].map(c => material(c, .84));
    for (const [x, z, h] of [[-7, -5, 5.2], [7, -8, 5.6], [-10, -12, 6], [2, -17, 6], [11, -15, 7], [-8, 7, 6], [8, 9, 6]]) {
      landscaping.add(mesh(new T.CylinderGeometry(.17, .40, h, 13), bark, x, h / 2 - 2.2, z));
      for (let i = 0; i < 13; i++) {
        const angle = i * 2.399, spread = .55 + (i % 5) * .36;
        const canopy = mesh(new T.IcosahedronGeometry(1.05 + i % 4 * .25, 2), leaves[i % 4],
          x + Math.cos(angle) * spread, h - 1.5 + (i % 4) * .48, z + Math.sin(angle) * spread);
        canopy.scale.set(1.12, .69 + i % 3 * .13, 1);
        canopy.rotation.y = angle;
        landscaping.add(canopy);
      }
    }
    for (let i = 0; i < 19; i++) {
      const bush = mesh(new T.IcosahedronGeometry(.70 + i % 4 * .16, 2), leaves[i % 4], (i - 9) * 1.73, -1.64, -13 + Math.sin(i * 2.3) * .75);
      bush.scale.set(1.48, .78, 1);
      landscaping.add(bush);
    }
    // Valcourt Clock Tower in the distant park horizon
    const towerStone = material('#7b766c', .88, .04);
    const towerRoof = material('#353942', .64, .16);
    const towerBrass = material('#b3843e', .38, .58);
    const towerDial = new T.MeshStandardMaterial({
      color: '#efe6d5', emissive: '#e0bc78', emissiveIntensity: 0.25, roughness: .52,
    });
    const handMat = material('#1a1410', .4, .3);
    const tx = -4.2, tz = -22.5;
    landscaping.add(
      box(3.4, 1.4, 3.4, towerStone, tx, -1.5, tz),
      box(2.7, 9.6, 2.7, towerStone, tx, 3.8, tz),
      box(3.05, .34, 3.05, towerBrass, tx, 8.6, tz),
      mesh(new T.ConeGeometry(2.15, 3.4, 4), towerRoof, tx, 10.45, tz),
      mesh(new T.CylinderGeometry(.06, .12, 1.2, 8), towerBrass, tx, 12.5, tz),
      mesh(new T.CylinderGeometry(.92, .92, .12, 24), towerBrass, tx, 6.7, tz + 1.34),
      mesh(new T.CylinderGeometry(.78, .78, .14, 24), towerDial, tx, 6.7, tz + 1.35),
      box(.09, .54, .06, handMat, tx, 6.92, tz + 1.44),
      box(.38, .08, .06, handMat, tx + .16, 6.7, tz + 1.44),
    );
    const dialMeshes = landscaping.children.slice(-4, -2);
    dialMeshes.forEach(m => { m.rotation.x = Math.PI / 2; });
    landscaping.children.at(-6)!.rotation.y = Math.PI / 4;
    batchRoom(landscaping);
    landscaping.traverse(object => { object.castShadow = false; });
    scenery.add(landscaping);
  } else {
    const contact = mesh(new T.PlaneGeometry(12.5, 11.8), new T.MeshBasicMaterial({
      map: softContactTexture(), transparent: true, opacity: .82, depthWrite: false,
    }), 0, -2.143, 0);
    contact.rotation.x = -Math.PI / 2;
    contact.castShadow = contact.receiveShadow = false;
    scenery.add(wovenRug(), contact);
    const room = new T.Group();
    const wall = material('#d4c5ae', .88);
    const shelf = material('#543825', .72);
    const molding = material('#422b1c', .68);
    const books = ['#5e392c', '#3d473b', '#6e5036', '#4a3c33', '#7a6045', '#3b322c'].map(c => material(c, .78));
    room.add(box(32, 13, .35, wall, 0, 4.3, -12.4), box(.4, 13, 28, wall, -13, 4.3, 0));
    room.add(box(26, .32, .18, molding, 0, -2, -12.15), box(.18, .32, 24.4, molding, -12.75, -2, 0));
    for (const x of [-9.3, -5.4, 6.4, 10.4]) {
      room.add(box(3.73, .44, .96, molding, x, -1.94, -11.38),
        box(3.79, .095, 1.02, shelf, x, -1.74, -11.38));
      room.add(box(3.5, 6.7, .27, shelf, x, 1.24, -11.8));
      for (let row = 0; row < 5; row++) {
        const y = -1.65 + row * 1.24;
        room.add(box(3.66, .14, 1.03, shelf, x, y, -11.37));
        for (let i = 0; i < 10; i++) {
          const h = .43 + ((i * 13 + row * 7) % 17) * .036;
          room.add(box(.23 + (i % 3) * .02, h, .55, books[(i + row) % books.length], x - 1.41 + i * .31, y + h / 2 + .075, -11.19));
        }
      }
      for (const side of [-1, 1]) room.add(box(.15, 6.55, 1.03, shelf, x + side * 1.8, 1.36, -11.38));
    }
    const glass = new T.MeshStandardMaterial({ color: '#9eb2c4', emissive: '#b8c8d6', emissiveIntensity: .38, roughness: .62 });
    room.add(box(4.6, 5.9, .09, glass, .32, 2.1, -12.14));
    for (const x of [-1.99, .32, 2.63]) room.add(box(.13, 6, .19, shelf, x, 2.1, -12));
    for (const y of [-.9, 2.07, 5.12]) room.add(box(4.7, .13, .19, shelf, .32, y, -12));
    // Aurel Maren's standing grandfather clock beside the window
    const clockCase = material('#362217', .58, .06);
    const clockBrass = material('#b8873d', .36, .62);
    const clockFace = new T.MeshStandardMaterial({
      color: '#efe5d4', emissive: '#dfc084', emissiveIntensity: 0.22, roughness: .52,
    });
    const clockInk = material('#1a1410', .45, .2);
    const cx = -3.05, cz = -11.35;
    const dialRim = mesh(new T.CylinderGeometry(.56, .56, .1, 24), clockBrass, cx, 3.05, cz + .44);
    dialRim.rotation.x = Math.PI / 2;
    const dialDisk = mesh(new T.CylinderGeometry(.48, .48, .12, 24), clockFace, cx, 3.05, cz + .45);
    dialDisk.rotation.x = Math.PI / 2;
    const pendulumBob = mesh(new T.CylinderGeometry(.2, .2, .07, 18), clockBrass, cx, .1, cz + .32);
    pendulumBob.rotation.x = Math.PI / 2;
    room.add(
      box(1.56, .62, 1.05, molding, cx, -1.84, cz),
      box(1.22, 3.65, .86, clockCase, cx, .28, cz),
      box(1.48, 1.65, .96, clockCase, cx, 2.95, cz),
      box(1.62, .16, 1.06, clockBrass, cx, 3.84, cz),
      mesh(new T.SphereGeometry(.16, 12, 8), clockBrass, cx, 4.12, cz),
      box(.05, 1.9, .05, clockBrass, cx, 1.05, cz + .32),
      dialRim, dialDisk, pendulumBob,
      box(.06, .34, .05, clockInk, cx, 3.19, cz + .52),
      box(.24, .05, .05, clockInk, cx + .1, 3.05, cz + .52),
    );
    batchRoom(room);
    room.traverse(object => { object.castShadow = false; });
    const threshold = new T.PlaneGeometry(3.78, .48);
    threshold.rotateX(-Math.PI / 2);
    threshold.setAttribute('color', new T.Float32BufferAttribute([
      1, 1, 1, .42, 1, 1, 1, .42, 1, 1, 1, 0, 1, 1, 1, 0,
    ], 4));
    const shade = new T.MeshBasicMaterial({
      color: '#2b1a12', vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
    });
    for (const x of [-9.3, -5.4, 6.4, 10.4]) {
      const shadow = new T.Mesh(threshold, shade);
      shadow.position.set(x, -2.15, -10.67);
      room.add(shadow);
    }
    const opposite = room.clone();
    opposite.rotation.y = Math.PI;
    scenery.add(room, opposite);
    // Refined heritage bronze & warm amber study lamp tucked neatly to the back-right corner
    const brass = material('#a87c3c', .36, .64);
    const lampShade = new T.MeshPhysicalMaterial({ color: '#3b2c22', roughness: .38, clearcoat: .28 });
    const diffuser = new T.MeshStandardMaterial({ color: '#f7dfaa', emissive: '#e8a85a', emissiveIntensity: 0.95 });
    const lx = 4.22, lz = -4.52;
    scenery.add(
      mesh(new T.CylinderGeometry(.21, .29, .07, 20), brass, lx, -.125, lz),
      mesh(new T.CylinderGeometry(.034, .048, .86, 12), brass, lx, .33, lz),
      mesh(new T.ConeGeometry(.42, .26, 24, 1, true), lampShade, lx, .82, lz),
      mesh(new T.CylinderGeometry(.36, .36, .03, 20), diffuser, lx, .71, lz),
    );
    const glow = new T.PointLight('#ffca85', 3.6, 5.2, 2);
    glow.position.set(lx - .12, .64, lz + .12);
    const moonlight = new T.PointLight('#b8cade', 4.5, 16, 1.8);
    moonlight.position.set(-4.2, 3.4, -7.8);
    scenery.add(glow, moonlight);
  }
  return { group, scenery };
}
