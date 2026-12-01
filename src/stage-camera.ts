import * as T from "three";
import type { Color } from "chess.js";
import { pieceHeights, tabletopSize } from "./models";

const flip = (side: Color) => (side === "w" ? 1 : -1);
const smooth = (x: number) => x * x * (3 - 2 * x);

export type CameraShot = {
  from: [number, number, number];
  to: [number, number, number];
  target: [number, number, number];
  targetTo?: [number, number, number];
  fov?: number;
  fovTo?: number;
  ease?: "out" | "inout";
  duration: number;
};
type CameraLayout = {
  height: number;
  side: Color;
  overhead: boolean;
  presentation: boolean;
  shakeUntil: number;
  shakeDuration?: number;
  shakeIntensity?: number;
  shakeDir?: [number, number];
  facingAngle?: number;
};
type ActionFocus = {
  point: T.Vector3;
  start: number;
  duration: number;
  strength: number;
};

function corners(halfWidth: number, bottom: number, top: number, halfDepth: number) {
  return [-halfWidth, halfWidth].flatMap(x => [bottom, top].flatMap(y =>
    [-halfDepth, halfDepth].map(z => new T.Vector3(x, y - 0.08, z))));
}

const framingPoints = [
  ...corners(tabletopSize.width / 2, tabletopSize.y - tabletopSize.height / 2,
    tabletopSize.y + tabletopSize.height / 2, tabletopSize.depth / 2),
  ...corners(3.93, 0, pieceHeights.k + 0.04, 3.93),
];
const boardFramingPoints = [
  ...corners(4.18, 0, 0.05, 4.18),
  ...corners(3.93, 0, pieceHeights.k + 0.04, 3.93),
];

export class StageCamera {
  playPitch = 55;
  boardFocus = false;
  readonly camera = new T.PerspectiveCamera(40, 1, 0.1, 100);
  readonly flatCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  readonly cameraTarget = new T.Vector3(0, 0.08, 0);
  shot?: CameraShot & { start: number; origin: T.Vector3; destination: T.Vector3; targetOrigin: T.Vector3; targetDest: T.Vector3 };
  private focus?: ActionFocus;
  private readonly focusOffset = new T.Vector3();

  setShot(shot?: CameraShot) {
    this.shot = shot && {
      ...shot,
      start: performance.now(),
      origin: new T.Vector3(...shot.from),
      destination: new T.Vector3(...shot.to),
      targetOrigin: new T.Vector3(...shot.target),
      targetDest: new T.Vector3(...(shot.targetTo ?? shot.target)),
    };
    if (!shot && this.camera.fov !== 40) {
      this.camera.fov = 40;
      this.camera.updateProjectionMatrix();
    }
  }

  pulseFocus(worldPoint: T.Vector3, strength = 0.065, duration = 760) {
    this.focus = {
      point: worldPoint.clone(),
      start: performance.now(),
      duration,
      strength,
    };
  }

  place(ms: number, reduced: boolean, layout: CameraLayout) {
    const aspect = this.camera.aspect;
    const viewport = layout.height;
    const angle = layout.facingAngle ?? (layout.side === "w" ? 0 : Math.PI);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const facing = flip(layout.side);
    const topInset = this.boardFocus ? 8 : 12;
    const bottomInset = this.boardFocus ? 10 : layout.overhead ? 12 : 18;
    if (layout.overhead) {
      const rotation = Math.abs(cosA) + Math.abs(sinA);
      const width = this.boardFocus ? 4.18 * rotation : tabletopSize.width / 2 + 0.16;
      const depth = this.boardFocus ? 4.18 * rotation : tabletopSize.depth / 2;
      const halfHeight = Math.max(
        width / aspect,
        depth * viewport / Math.max(this.boardFocus ? 1 : 120, viewport - topInset - bottomInset),
      );
      const halfWidth = halfHeight * aspect;
      Object.assign(this.flatCamera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
      const shiftOffset = halfHeight * (topInset - bottomInset) / viewport;
      this.cameraTarget.set(-sinA * shiftOffset, 0, -cosA * shiftOffset);
      this.flatCamera.position.copy(this.cameraTarget).setY(20);
      this.flatCamera.up.set(-sinA, 0, -cosA);
      this.flatCamera.lookAt(this.cameraTarget);
      this.flatCamera.updateProjectionMatrix();
      this.flatCamera.updateMatrixWorld();
      return;
    }

    if (layout.presentation) {
      if (this.shot) {
        const { origin, destination, targetOrigin, targetDest, start, duration, fov, fovTo, ease } = this.shot;
        const progress = T.MathUtils.clamp((ms - start) / duration, 0, 1);
        const t = reduced
          ? 0
          : ease === "inout"
            ? smooth(progress)
            : 1 - (1 - smooth(progress)) ** 2.15;
        const distanceScale = Math.max(1, 1.2 / aspect);
        this.cameraTarget.lerpVectors(targetOrigin, targetDest, t);
        this.camera.position.lerpVectors(origin, destination, t)
          .sub(this.cameraTarget).multiplyScalar(distanceScale).add(this.cameraTarget);
        const nextFov = fov !== undefined ? T.MathUtils.lerp(fov, fovTo ?? fov, t) : 40;
        if (Math.abs(this.camera.fov - nextFov) > 0.02) {
          this.camera.fov = nextFov;
          this.camera.updateProjectionMatrix();
        }
      } else {
        if (this.camera.fov !== 40) {
          this.camera.fov = 40;
          this.camera.updateProjectionMatrix();
        }
        const distance = Math.max(14.8, 17.2 / aspect);
        this.cameraTarget.set(0.20, 0.43, 0.13);
        this.camera.position.set(distance * 0.30, distance * 0.61, distance * 0.73).add(this.cameraTarget);
      }
      this.settleCamera(ms, layout.shakeUntil, layout.shakeDuration, layout.shakeIntensity, layout.shakeDir);
      return;
    }

    if (this.camera.fov !== 40) {
      this.camera.fov = 40;
      this.camera.updateProjectionMatrix();
    }
    const pitch = T.MathUtils.degToRad(this.playPitch);
    const height = Math.sin(pitch);
    const depth = Math.cos(pitch);

    const top = 1 - 2 * topInset / viewport;
    const bottom = Math.min(top - 0.08, -1 + 2 * bottomInset / viewport);
    const tangent = Math.tan(T.MathUtils.degToRad(this.camera.fov / 2));
    let lowerLift = -Infinity;
    let upperLift = Infinity;
    let distance = 0;
    for (const corner of this.boardFocus ? boardFramingPoints : framingPoints) {
      const across = this.boardFocus ? corner.x * cosA - corner.z * sinA : corner.x;
      const forward = this.boardFocus ? corner.x * sinA + corner.z * cosA : corner.z * facing;
      const towardCamera = corner.y * height + forward * depth;
      const up = corner.y * depth - forward * height;
      lowerLift = Math.max(lowerLift, up + towardCamera * top * tangent);
      upperLift = Math.min(upperLift, up + towardCamera * bottom * tangent);
      distance = Math.max(distance, towardCamera + Math.abs(across) / (0.97 * aspect * tangent));
    }
    distance = Math.max(distance, (lowerLift - upperLift) / ((top - bottom) * tangent));
    distance *= this.boardFocus ? 1.045 : 1.07;

    // Subtle cinematic pull-in + tactical lead-space toward SHIFT/Clash events
    let focusPull = 0;
    this.focusOffset.set(0, 0, 0);
    if (!reduced && this.focus) {
      const elapsed = (ms - this.focus.start) / this.focus.duration;
      if (elapsed >= 1) {
        this.focus = undefined;
      } else if (elapsed > 0) {
        const env = Math.sin(Math.PI * smooth(elapsed)) ** 1.35;
        focusPull = this.focus.strength * env;
        this.focusOffset.copy(this.focus.point).multiplyScalar(0.11 * env);
        this.focusOffset.y = 0;
      }
    }
    const effectiveDistance = distance * (1 - focusPull);
    const lift = (lowerLift + upperLift - effectiveDistance * (top + bottom) * tangent) / 2;
    this.cameraTarget.set(
      -sinA * lift * height + this.focusOffset.x,
      0.08 + lift * depth,
      -cosA * lift * height + this.focusOffset.z,
    );
    this.camera.position
      .set(sinA * effectiveDistance * depth, effectiveDistance * height, cosA * effectiveDistance * depth)
      .add(this.cameraTarget);
    this.settleCamera(ms, layout.shakeUntil, layout.shakeDuration, layout.shakeIntensity, layout.shakeDir);
  }

  private settleCamera(ms: number, shakeUntil: number, duration = 200, intensity = 0.075, dir?: [number, number]) {
    if (ms < shakeUntil) {
      const remaining = T.MathUtils.clamp((shakeUntil - ms) / Math.max(60, duration), 0, 1);
      const elapsed = 1 - remaining;
      const spring = Math.sin(elapsed * Math.PI * 4.5) * remaining ** 2 * intensity;
      const dx = dir ? dir[0] : 0.78;
      const dz = dir ? dir[1] : -0.52;
      this.camera.position.x += spring * dx;
      this.camera.position.y += Math.sin(elapsed * Math.PI * 6) * remaining ** 2 * intensity * 0.42;
      this.camera.position.z += spring * dz;
    }
    this.camera.lookAt(this.cameraTarget);
    this.camera.updateMatrixWorld();
  }
}
