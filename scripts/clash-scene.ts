import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { pieceModel, woodGrainTexture, softContactTexture } from "../src/models";

declare global {
  interface Window {
    __renderClash: () => string;
  }
}

window.__renderClash = () => {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1280, 720);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  document.body.appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color("#e8dfd2");
  scene.fog = new T.Fog("#e8dfd2", 6.5, 14.5);

  const studio = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.06).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();
  studio.dispose();

  // Natural overcast side-window studio lighting
  const sky = new T.HemisphereLight("#f5f1e8", "#6b594b", 0.96);
  const key = new T.DirectionalLight("#faf4e8", 1.95);
  key.position.set(-4.8, 6.8, 3.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 });
  key.shadow.bias = -0.0002;
  const fill = new T.DirectionalLight("#d8e0e8", 0.58);
  fill.position.set(5.2, 4.0, -3.5);
  scene.add(sky, key, fill);

  // Clean oak table & walnut board frame (no distracting boxy background props)
  const tableMat = new T.MeshStandardMaterial({
    map: woodGrainTexture("#cbb392", "#9e7f5a", "#8d6f4b"),
    roughness: 0.66,
  });
  const table = new T.Mesh(new T.BoxGeometry(22, 0.4, 22), tableMat);
  table.position.set(0, -0.36, 0);
  table.receiveShadow = true;
  scene.add(table);

  const borderMat = new T.MeshStandardMaterial({
    map: woodGrainTexture("#664129", "#402617", "#341e11"),
    roughness: 0.52,
  });
  const border = new T.Mesh(new RoundedBoxGeometry(8.62, 0.24, 8.62, 4, 0.06), borderMat);
  border.position.set(0, -0.15, 0);
  border.receiveShadow = true;
  scene.add(border);

  const lightMat = new T.MeshStandardMaterial({
    map: woodGrainTexture("#ecdec2", "#c3a57d", "#b39268"),
    roughness: 0.54,
  });
  const darkMat = new T.MeshStandardMaterial({
    map: woodGrainTexture("#7b543a", "#523523", "#402819"),
    roughness: 0.56,
  });
  const tileGeo = new T.BoxGeometry(0.985, 0.08, 0.985);
  for (let z = 0; z < 8; z++) {
    for (let x = 0; x < 8; x++) {
      const m = new T.Mesh(tileGeo, (x + z) % 2 === 0 ? lightMat : darkMat);
      const isClashSq = x === 3 && z === 3; // d5
      m.position.set(x - 3.5, isClashSq ? -0.018 : -0.04, z - 3.5);
      m.receiveShadow = true;
      scene.add(m);
    }
  }

  // Flush matte tarnished-brass corner brackets inlaid on d5
  const brassMat = new T.MeshStandardMaterial({ color: "#9c7540", roughness: 0.38, metalness: 0.68 });
  const bx = 3 - 3.5;
  const bz = 3 - 3.5;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const a = new T.Mesh(new T.BoxGeometry(0.18, 0.008, 0.028), brassMat);
    a.position.set(bx + sx * 0.36, 0.025, bz + sz * 0.44);
    const b = new T.Mesh(new T.BoxGeometry(0.028, 0.008, 0.18), brassMat);
    b.position.set(bx + sx * 0.44, 0.025, bz + sz * 0.36);
    scene.add(a, b);
  }

  const sq = (file: string, rank: number): [number, number, number] => [
    file.charCodeAt(0) - 97 - 3.5,
    0.004,
    4.5 - rank,
  ];
  const contactMat = new T.MeshBasicMaterial({
    map: softContactTexture(),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const contactGeo = new T.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2);
  const placePiece = (
    type: "p" | "n" | "b" | "r" | "q" | "k",
    color: "w" | "b",
    file: string,
    rank: number,
    dx = 0,
    dy = 0,
    dz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const p = pieceModel(type, color);
    const [x, y, z] = sq(file, rank);
    p.position.set(x + dx, y + dy, z + dz);
    p.rotation.set(rx, ry, rz);
    scene.add(p);
    const sh = new T.Mesh(contactGeo, contactMat);
    sh.position.set(x + dx, 0.009, z + dz);
    scene.add(sh);
    return p;
  };

  // Clean framing background pieces (no foreground obstruction!)
  placePiece("r", "b", "a", 8);
  placePiece("k", "b", "g", 8);
  placePiece("r", "b", "f", 8);
  placePiece("q", "b", "c", 7);
  placePiece("p", "b", "b", 7);
  placePiece("p", "b", "e", 6);
  placePiece("p", "b", "f", 7);
  placePiece("p", "b", "g", 7);
  placePiece("n", "b", "f", 6);

  placePiece("r", "w", "a", 1);
  placePiece("k", "w", "g", 1);
  placePiece("q", "w", "b", 3);
  placePiece("p", "w", "f", 3);
  placePiece("p", "w", "g", 2);

  // Hero subject: White Knight (left) and Black Bishop (right) knocking head-on at d5 with crisp non-clipping silhouette!
  placePiece("n", "w", "d", 5, -0.44, 0.08, 0.04, 0.06, -0.42, -0.26);
  placePiece("b", "b", "d", 5, 0.44, 0.09, -0.04, -0.06, 0.2, 0.28);

  // Subtle matte wooden shavings & dust flecks around the impact point (zero glowing sparks)
  const chipGeo = new T.TetrahedronGeometry(0.028);
  const chipMats = [
    new T.MeshStandardMaterial({ color: "#e5d3b3", roughness: 0.84 }),
    new T.MeshStandardMaterial({ color: "#4a3325", roughness: 0.84 }),
    new T.MeshStandardMaterial({ color: "#9c7540", roughness: 0.46, metalness: 0.55 }),
  ];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399;
    const dist = 0.2 + (i % 4) * 0.16;
    const chip = new T.Mesh(chipGeo, chipMats[i % 3]);
    chip.position.set(bx + Math.cos(a) * dist, 0.06 + (i % 3) * 0.08, bz + Math.sin(a) * dist);
    chip.rotation.set(i * 1.1, i * 0.7, i * 0.4);
    chip.castShadow = true;
    scene.add(chip);
  }

  // Clean side-front 50mm documentary camera framing both pieces cleanly
  const camera = new T.PerspectiveCamera(30, 1280 / 720, 0.1, 100);
  camera.position.set(-0.45, 1.88, 3.65);
  camera.lookAt(-0.48, 0.54, -0.52);

  renderer.render(scene, camera);

  // Subtle analog Kodak Portra film grain & soft vignette
  const out = document.createElement("canvas");
  out.width = 1280;
  out.height = 720;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(renderer.domElement, 0, 0);
  const imgData = ctx.getImageData(0, 0, 1280, 720);
  const d = imgData.data;
  let seed = 4219;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const g = ((seed & 255) / 255 - 0.5) * 9;
    const avg = (d[i] + d[i + 1] + d[i + 2]) / 3;
    d[i] = Math.min(255, Math.max(0, d[i] * 0.92 + avg * 0.08 + g));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] * 0.92 + avg * 0.08 + g));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] * 0.9 + avg * 0.1 + g));
  }
  ctx.putImageData(imgData, 0, 0);
  const vig = ctx.createRadialGradient(640, 360, 260, 640, 360, 820);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(24, 19, 15, 0.22)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
  return out.toDataURL("image/jpeg", 0.9);
};
