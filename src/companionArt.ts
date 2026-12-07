import idleUrl from './assets/friends/lianweijun.png';
import mouthUrl from './assets/friends/lianweijun-mouth.png';
import chewUrl from './assets/friends/lianweijun-chew.png';
import laughUrl from './assets/friends/lianweijun-laugh.png';
import cryUrl from './assets/friends/lianweijun-cry.png';
import sleepUrl from './assets/friends/lianweijun-sleep.png';
import { clamp, mix, type Point, type ArmPose } from './ggbondMotion';
import { drawGpuMesh, makeMeshGrid, type MeshGrid } from './textureMesh';
import type { GazeMotion } from './gazeMotion';

export type PetExpression = 'idle' | 'mouth' | 'chew' | 'laugh' | 'cry' | 'sleep';
type Side = 'left' | 'right';

interface Profile {
  anchor: Point;
  scale: number;
  bottom: number;
  neck: number;
  headTop: number;
  mouth: Point;
  eyes: Point[];
  eyeRadius: number;
  arms: Record<Side, { polygon: Point[]; bones: Point[] }>;
}

const pts = (pairs: number[][]): Point[] => pairs.map(([x, y]) => ({ x, y }));

const lianweijunLeft = {
  polygon: pts([[272, 415], [304, 475], [295, 585], [286, 705], [224, 910], [218, 1045], [125, 1045], [125, 900], [176, 690], [148, 665], [205, 490]]),
  bones: pts([[276, 465], [226, 675], [186, 860], [174, 995]]),
};

const lianweijunRight = {
  polygon: pts([[628, 415], [596, 475], [605, 585], [614, 705], [680, 910], [688, 1045], [775, 1045], [770, 900], [722, 690], [754, 665], [695, 490]]),
  bones: pts([[624, 465], [674, 675], [712, 860], [726, 995]]),
};

export const LIANWEIJUN_PROFILE: Profile = {
  anchor: { x: 454, y: 990 },
  scale: 0.275,
  bottom: 1090,
  neck: 370,
  headTop: 116,
  mouth: { x: 458, y: 292 },
  eyes: pts([[420, 245], [496, 244]]),
  eyeRadius: 34,
  arms: { left: lianweijunLeft, right: lianweijunRight },
};

const smooth = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

export function triangle(ctx: CanvasRenderingContext2D, img: CanvasImageSource, s: Point[], d: Point[]) {
  const [a, b, c] = s;
  const [p, q, r] = d;
  const det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (Math.abs(det) < 1e-8) return;
  const aa = ((q.x - p.x) * (c.y - a.y) - (r.x - p.x) * (b.y - a.y)) / det;
  const bb = ((q.y - p.y) * (c.y - a.y) - (r.y - p.y) * (b.y - a.y)) / det;
  const cc = ((r.x - p.x) * (b.x - a.x) - (q.x - p.x) * (c.x - a.x)) / det;
  const dd = ((r.y - p.y) * (b.x - a.x) - (q.y - p.y) * (c.x - a.x)) / det;
  const center = { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const v = d[i];
    const dx = v.x - center.x;
    const dy = v.y - center.y;
    const n = Math.hypot(dx, dy) || 1;
    const x = v.x + (dx / n) * 0.18;
    const y = v.y + (dy / n) * 0.18;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.clip();
  ctx.transform(aa, bb, cc, dd, p.x - aa * a.x - cc * a.y, p.y - bb * a.x - dd * a.y);
  const iw = img instanceof HTMLImageElement ? img.naturalWidth : (img as HTMLCanvasElement).width;
  const ih = img instanceof HTMLImageElement ? img.naturalHeight : (img as HTMLCanvasElement).height;
  const x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)) - 1);
  const y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)) - 1);
  const w = Math.min(iw, Math.ceil(Math.max(a.x, b.x, c.x)) + 1) - x;
  const h = Math.min(ih, Math.ceil(Math.max(a.y, b.y, c.y)) + 1) - y;
  if (w > 0 && h > 0) ctx.drawImage(img, x, y, w, h, x, y, w, h);
  ctx.restore();
}

function mesh(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, topology: MeshGrid, deform: (v: Point) => Point) {
  const source = topology.source;
  const target = source.map(deform);
  if (!drawGpuMesh(ctx, img, topology, target)) {
    for (let i = 0; i < topology.indices.length; i += 3) {
      const [a, b, c] = topology.indices.subarray(i, i + 3);
      triangle(ctx, img, [source[a], source[b], source[c]], [target[a], target[b], target[c]]);
    }
  }
  return target;
}

const grid = (min: number, max: number, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(min, max, i / n));

export class CompanionArt {
  readonly profile = LIANWEIJUN_PROFILE;
  private images: Record<PetExpression, HTMLImageElement>;
  private bodies: Partial<Record<PetExpression, HTMLCanvasElement>> = {};
  private arms: Partial<Record<Side, HTMLCanvasElement>> = {};
  private bodyGrid: MeshGrid | null = null;
  private armGrids: Partial<Record<Side, MeshGrid>> = {};

  constructor() {
    const load = (url: string) => {
      const img = new Image();
      img.src = url;
      return img;
    };
    this.images = {
      idle: load(idleUrl),
      mouth: load(mouthUrl),
      chew: load(chewUrl),
      laugh: load(laughUrl),
      cry: load(cryUrl),
      sleep: load(sleepUrl),
    };
  }

  get ready(): boolean {
    const im = this.images.idle;
    return im.complete && im.naturalWidth > 0;
  }

  point(p: Point, origin: Point, tilt: number, scaleMul = 1): Point {
    const s = this.profile.scale * scaleMul;
    const x = (p.x - this.profile.anchor.x) * s;
    const y = (p.y - this.profile.anchor.y) * s;
    return {
      x: origin.x + x * Math.cos(tilt) - y * Math.sin(tilt),
      y: origin.y + x * Math.sin(tilt) + y * Math.cos(tilt),
    };
  }

  shoulder(side: Side, origin: Point, tilt: number, scaleMul = 1): Point {
    return this.point(this.profile.arms[side].bones[0], origin, tilt, scaleMul);
  }

  mouthPoint(origin: Point, tilt: number, scaleMul = 1): Point {
    return this.point(this.profile.mouth, origin, tilt, scaleMul);
  }

  private tracePoly(ctx: CanvasRenderingContext2D, poly: Point[]) {
    ctx.beginPath();
    poly.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }

  private ensureBody(expr: PetExpression): HTMLCanvasElement | null {
    const cached = this.bodies[expr];
    if (cached) return cached;
    const src = this.images[expr];
    if (!src.complete || src.naturalWidth <= 0) return null;

    const c = document.createElement('canvas');
    c.width = src.naturalWidth;
    c.height = src.naturalHeight;
    const b = c.getContext('2d')!;
    b.drawImage(src, 0, 0);
    b.clearRect(0, this.profile.bottom, c.width, c.height);
    for (const side of ['left', 'right'] as const) {
      b.save();
      b.globalCompositeOperation = 'destination-out';
      this.tracePoly(b, this.profile.arms[side].polygon);
      b.fill();
      b.restore();
    }
    this.bodies[expr] = c;
    return c;
  }

  private prepare() {
    if (!this.ready) return;
    this.ensureBody('idle');
    if (this.arms.left && this.arms.right) return;
    const idleImg = this.images.idle;
    for (const side of ['left', 'right'] as const) {
      const c = document.createElement('canvas');
      c.width = idleImg.naturalWidth;
      c.height = idleImg.naturalHeight;
      const ctx = c.getContext('2d')!;
      this.tracePoly(ctx, this.profile.arms[side].polygon);
      ctx.clip();
      ctx.drawImage(idleImg, 0, 0);
      this.arms[side] = c;
    }
  }

  drawBody(
    ctx: CanvasRenderingContext2D,
    origin: Point,
    tilt: number,
    gaze: GazeMotion,
    expr: PetExpression = 'idle',
    scaleMul = 1,
  ) {
    this.prepare();
    const body = this.ensureBody(expr) ?? this.bodies.idle;
    if (!body) return;
    const p = this.profile;
    if (!this.bodyGrid) {
      const xs = [...new Set([...grid(0, body.width, 14), ...p.eyes.flatMap((e) => [-1, -0.5, 0, 0.5, 1].map((t) => e.x + t * p.eyeRadius))])].sort((a, b) => a - b);
      const ys = [...new Set([...grid(0, p.bottom, 18), ...p.eyes.flatMap((e) => [-1, -0.5, 0, 0.5, 1].map((t) => e.y + t * p.eyeRadius))])].sort((a, b) => a - b);
      this.bodyGrid = makeMeshGrid(xs, ys, body.width, body.height);
    }
    mesh(ctx, body, this.bodyGrid, (v) => {
      const weight = smooth((p.neck - v.y) / (p.neck - p.headTop));
      const angle = gaze.headX * 0.035 * weight;
      const x = v.x - p.anchor.x;
      const y = v.y - p.neck;
      let dx = x * Math.cos(angle) - y * Math.sin(angle) - x + gaze.headX * 19 * weight;
      let dy = x * Math.sin(angle) + y * Math.cos(angle) - y + gaze.headY * 13 * weight;
      for (const e of p.eyes) {
        const radius = Math.hypot((v.x - e.x) / p.eyeRadius, (v.y - e.y) / p.eyeRadius);
        const w = smooth(1 - radius);
        dx += gaze.eyeX * 12 * w;
        dy += gaze.eyeY * 8 * w;
      }
      return this.point({ x: v.x + dx, y: v.y + dy }, origin, tilt, scaleMul);
    });
  }

  drawArm(ctx: CanvasRenderingContext2D, side: Side, pose: ArmPose, squash: number, origin: Point, tilt: number, scaleMul = 1) {
    this.prepare();
    const img = this.arms[side];
    if (!img) return [];
    const p = this.profile;
    const a = p.arms[side];
    const src = a.bones;
    const dst = [pose.shoulder, pose.elbow, pose.wrist, pose.tip];
    const s = p.scale * scaleMul;

    function bone(v: Point, i: number) {
      const st = src[i];
      const e = src[i + 1];
      const d = dst[i];
      const f = dst[i + 1];
      const dx = e.x - st.x;
      const dy = e.y - st.y;
      const len = Math.hypot(dx, dy);
      const tx = f.x - d.x;
      const ty = f.y - d.y;
      const l = Math.max(0.01, Math.hypot(tx, ty));
      const t = ((v.x - st.x) * dx + (v.y - st.y) * dy) / (len * len);
      const normal = (((-(v.x - st.x) * dy + (v.y - st.y) * dx) / len) * s) * (i === 2 ? 0.82 * (1 + squash * 0.05) : 1);
      return { x: d.x + tx * t - (ty / l) * normal, y: d.y + ty * t + (tx / l) * normal };
    }

    const deform = (v: Point) => {
      let i = 0;
      let t = 0;
      if (v.y > src[1].y - 50) {
        i = 1;
        t = smooth((v.y - src[1].y + 50) / 100);
      }
      if (v.y > src[2].y - 35) {
        i = 2;
        t = smooth((v.y - src[2].y + 35) / 70);
      }
      const b = bone(v, Math.max(0, i - 1));
      const c = bone(v, i);
      const rigid = this.point(v, origin, tilt, scaleMul);
      const blend = smooth((v.y - src[0].y + 30) / 60);
      return { x: mix(rigid.x, mix(b.x, c.x, t), blend), y: mix(rigid.y, mix(b.y, c.y, t), blend) };
    };

    const minX = Math.min(...a.polygon.map((v) => v.x));
    const maxX = Math.max(...a.polygon.map((v) => v.x));
    const minY = Math.min(...a.polygon.map((v) => v.y));
    const maxY = Math.max(...a.polygon.map((v) => v.y));
    const topology = this.armGrids[side] ?? (this.armGrids[side] = makeMeshGrid(grid(minX, maxX, 8), grid(minY, maxY, 16), img.width, img.height));
    return mesh(ctx, img, topology, deform);
  }
}
