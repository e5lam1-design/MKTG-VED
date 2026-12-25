import type React from 'react';

interface FracturePoint {
  x: number;
  y: number;
  w: number;
}

interface FractureSpec {
  id: string;
  anchors: readonly FracturePoint[];
  jitter: number;
  tau: number;
  seed: number;
  strokeWidth: number;
  gradient: 'primary' | 'secondary';
  delay: number;
  duration: number;
  isPrimary?: boolean;
  glintGroup?: 1 | 2;
  hasSwipe?: boolean;
  inlinePool?: { startT: number; endT: number; extraWidth: number };
}

interface GoldMote {
  id: string;
  top: string;
  left: string;
  size: number;
  shape: 'circle' | 'diamond';
  duration: number;
  delay: number;
  floatDelay: number;
  peakOpacity: number;
  driftX: number;
  driftY: number;
}

/**
 * Subdivides macro anchor points along a smooth guide curve.
 * When `jitter > 0`, applies deterministic ceramic micro-crinkles (+/-4..6px)
 * tapering cleanly to 0 at endpoints so Y-forks join seamlessly.
 */
function generateFractureWaypoints(
  anchors: readonly FracturePoint[],
  jitter: number,
  seed: number
): FracturePoint[] {
  if (anchors.length < 2) return [...anchors];

  const sampled: FracturePoint[] = [];
  const totalSegs = anchors.length - 1;

  for (let i = 0; i < totalSegs; i += 1) {
    const p0 = anchors[Math.max(0, i - 1)];
    const p1 = anchors[i];
    const p2 = anchors[i + 1];
    const p3 = anchors[Math.min(anchors.length - 1, i + 2)];

    const segDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const steps = Math.max(2, Math.round(segDist / 44));

    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      const w = p1.w + (p2.w - p1.w) * t;

      sampled.push({ x, y, w });
    }
  }

  sampled.push(anchors[anchors.length - 1]);

  if (jitter <= 0) return sampled;

  const count = sampled.length;
  return sampled.map((pt, idx) => {
    if (idx === 0 || idx === count - 1) return pt;

    const prev = sampled[idx - 1];
    const next = sampled[idx + 1];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const progress = idx / (count - 1);
    const endEnvelope = Math.min(1, Math.sin(Math.PI * progress) * 2.4);

    const wave =
      Math.sin(idx * 2.19 + seed) * 0.64 +
      Math.cos(idx * 3.81 + seed * 1.63) * 0.36;
    const offset = wave * jitter * endEnvelope;

    const widthWave = 0.86 + 0.28 * Math.abs(Math.sin(idx * 1.73 + seed * 0.9));

    return {
      x: pt.x + nx * offset,
      y: pt.y + ny * offset,
      w: Math.max(0.55, pt.w * widthWave),
    };
  });
}

function pointsToBezierPath(
  pts: ReadonlyArray<{ x: number; y: number }>,
  tau: number
): string {
  const n = pts.length;
  if (n < 2) return '';

  const factor = tau / 3;
  const segments: string[] = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];

  for (let i = 0; i < n - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * factor;
    const cp1y = p1.y + (p2.y - p0.y) * factor;
    const cp2x = p2.x - (p3.x - p1.x) * factor;
    const cp2y = p2.y - (p3.y - p1.y) * factor;

    segments.push(
      `C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
    );
  }

  return segments.join(' ');
}

function offsetPoints(
  pts: readonly FracturePoint[],
  scale = 1,
  asymmetricBias = 0.5
): {
  left: Array<{ x: number; y: number }>;
  right: Array<{ x: number; y: number }>;
} {
  const left: Array<{ x: number; y: number }> = [];
  const right: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[Math.max(0, i - 1)];
    const curr = pts[i];
    const next = pts[Math.min(pts.length - 1, i + 1)];

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const totalW = curr.w * scale;

    left.push({
      x: curr.x + nx * totalW * asymmetricBias,
      y: curr.y + ny * totalW * asymmetricBias,
    });
    right.push({
      x: curr.x - nx * totalW * (1 - asymmetricBias),
      y: curr.y - ny * totalW * (1 - asymmetricBias),
    });
  }

  return { left, right };
}

function joinSidePaths(
  left: ReadonlyArray<{ x: number; y: number }>,
  right: ReadonlyArray<{ x: number; y: number }>,
  tau: number
): string {
  const leftForward = pointsToBezierPath(left, tau);
  const rightReversed = right.slice().reverse();
  const rightBackward = pointsToBezierPath(rightReversed, tau).replace(
    /^M\s+[^\s]+\s+[^\s]+/,
    `L ${rightReversed[0].x.toFixed(1)} ${rightReversed[0].y.toFixed(1)}`
  );
  return `${leftForward} ${rightBackward} Z`;
}

/**
 * Builds an elongated, sculpted inline molten-gold lacquer swell strictly
 * aligned along a slice of the parent vein's crinkled waypoints (zero protruding triangles).
 */
function buildInlineLacquerPool(
  pts: readonly FracturePoint[],
  startT: number,
  endT: number,
  extraWidth: number,
  tau: number
): { d: string; origin: string } {
  const n = pts.length;
  const startIdx = Math.max(0, Math.floor(startT * (n - 1)));
  const endIdx = Math.min(n - 1, Math.ceil(endT * (n - 1)));
  const slice = pts.slice(startIdx, endIdx + 1);
  if (slice.length < 3) return { d: '', origin: '50% 50%' };

  const swelled: FracturePoint[] = slice.map((p, idx) => {
    const localT = idx / (slice.length - 1);
    const bell = Math.pow(Math.sin(Math.PI * localT), 1.35);
    return {
      x: p.x,
      y: p.y,
      w: p.w * 0.7 + extraWidth * bell,
    };
  });

  const { left, right } = offsetPoints(swelled, 1, 0.58);
  const mid = slice[Math.floor(slice.length / 2)];
  return {
    d: joinSidePaths(left, right, tau),
    origin: `${mid.x.toFixed(1)}px ${mid.y.toFixed(1)}px`,
  };
}

function buildHybridFractureGeometry(spec: FractureSpec): {
  centerline: string;
  ribbon: string;
  pool: { d: string; origin: string } | null;
} {
  const pts = generateFractureWaypoints(spec.anchors, spec.jitter, spec.seed);
  if (pts.length < 2) return { centerline: '', ribbon: '', pool: null };

  const centerline = pointsToBezierPath(pts, spec.tau);
  const { left, right } = offsetPoints(pts, 1, 0.5);
  const ribbon = joinSidePaths(left, right, spec.tau);

  const pool = spec.inlinePool
    ? buildInlineLacquerPool(
        pts,
        spec.inlinePool.startT,
        spec.inlinePool.endT,
        spec.inlinePool.extraWidth,
        spec.tau
      )
    : null;

  return { centerline, ribbon, pool };
}

// Hybrid v4 + v1 Kintsugi composition: crinkled main stems + calligraphic sweeping v1 tributaries & corner fans
const FRACTURE_SPECS: readonly FractureSpec[] = [
  // 1. Primary crinkled S-spine sweeping edge-to-edge (v4 crinkled + v1 diagonal flow + inline swell)
  {
    id: 'spine-main',
    anchors: [
      { x: 1478, y: -18, w: 3.4 },
      { x: 1398, y: 94, w: 2.8 },
      { x: 1308, y: 196, w: 3.4 },
      { x: 1204, y: 296, w: 2.6 },
      { x: 1122, y: 356, w: 3.2 },
      { x: 1216, y: 454, w: 3.6 },
      { x: 1324, y: 576, w: 4.4 },
      { x: 1404, y: 696, w: 5.2 },
      { x: 1496, y: 824, w: 3.4 },
      { x: 1584, y: 964, w: 2.6 },
      { x: 1656, y: 1098, w: 2.0 },
    ],
    jitter: 5.6,
    tau: 0.28,
    seed: 1.3,
    strokeWidth: 1.85,
    gradient: 'primary',
    delay: 0.06,
    duration: 1.6,
    isPrimary: true,
    glintGroup: 1,
    hasSwipe: true,
    inlinePool: { startT: 0.56, endT: 0.76, extraWidth: 6.8 },
  },
  // 2. Upper-right crinkled tributary bridge from top-right edge into spine
  {
    id: 'ur-bridge',
    anchors: [
      { x: 1862, y: -18, w: 3.0 },
      { x: 1742, y: 78, w: 2.6 },
      { x: 1604, y: 156, w: 3.2 },
      { x: 1456, y: 214, w: 3.4 },
      { x: 1326, y: 256, w: 3.6 },
      { x: 1204, y: 296, w: 2.4 },
    ],
    jitter: 5.0,
    tau: 0.28,
    seed: 3.7,
    strokeWidth: 1.55,
    gradient: 'secondary',
    delay: 0.18,
    duration: 1.35,
    isPrimary: true,
    glintGroup: 2,
    hasSwipe: true,
    inlinePool: { startT: 0.55, endT: 0.84, extraWidth: 5.2 },
  },
  // 3. Upper-right outer edge descent (v1 + v4 crinkled)
  {
    id: 'ur-outer-fork',
    anchors: [
      { x: 1938, y: 42, w: 2.6 },
      { x: 1766, y: 124, w: 2.4 },
      { x: 1604, y: 156, w: 2.6 },
      { x: 1574, y: 266, w: 2.2 },
      { x: 1636, y: 396, w: 2.8 },
      { x: 1746, y: 516, w: 2.4 },
      { x: 1938, y: 636, w: 1.8 },
    ],
    jitter: 4.8,
    tau: 0.28,
    seed: 5.1,
    strokeWidth: 1.35,
    gradient: 'primary',
    delay: 0.3,
    duration: 1.25,
    hasSwipe: true,
  },
  // 4. Upper-right sweeping rib across right margin
  {
    id: 'ur-sweep-right',
    anchors: [
      { x: 1244, y: 274, w: 2.4 },
      { x: 1374, y: 322, w: 3.2 },
      { x: 1514, y: 388, w: 3.4 },
      { x: 1664, y: 482, w: 2.6 },
      { x: 1814, y: 586, w: 2.2 },
      { x: 1938, y: 676, w: 1.6 },
    ],
    jitter: 4.8,
    tau: 0.28,
    seed: 7.4,
    strokeWidth: 1.45,
    gradient: 'primary',
    delay: 0.4,
    duration: 1.2,
    isPrimary: true,
    glintGroup: 2,
    hasSwipe: true,
  },
  // 5, 6, 7. Delicate calligraphic v1 hairline inner shard loops & split (smooth cubic Beziers)
  {
    id: 'ur-web-inner-a',
    anchors: [
      { x: 1326, y: 256, w: 1.3 },
      { x: 1316, y: 282, w: 1.1 },
      { x: 1326, y: 306, w: 1.2 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 9.1,
    strokeWidth: 1.0,
    gradient: 'secondary',
    delay: 0.66,
    duration: 0.72,
  },
  {
    id: 'ur-web-inner-b',
    anchors: [
      { x: 1388, y: 238, w: 1.2 },
      { x: 1372, y: 280, w: 1.0 },
      { x: 1378, y: 322, w: 1.1 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 11.4,
    strokeWidth: 0.9,
    gradient: 'secondary',
    delay: 0.74,
    duration: 0.72,
  },
  {
    id: 'ur-inner-split',
    anchors: [
      { x: 1438, y: 46, w: 1.3 },
      { x: 1344, y: 146, w: 1.2 },
      { x: 1246, y: 236, w: 1.1 },
      { x: 1146, y: 326, w: 1.0 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 12.2,
    strokeWidth: 1.05,
    gradient: 'secondary',
    delay: 0.48,
    duration: 1.02,
  },
  // 8. Upper-left crinkled main tributary sweeping cleanly from top-left border to central nexus
  {
    id: 'ul-outer',
    anchors: [
      { x: 46, y: -18, w: 2.2 },
      { x: 214, y: 94, w: 2.4 },
      { x: 426, y: 178, w: 2.8 },
      { x: 676, y: 252, w: 3.0 },
      { x: 914, y: 308, w: 2.4 },
      { x: 1122, y: 356, w: 2.2 },
    ],
    jitter: 5.0,
    tau: 0.28,
    seed: 2.9,
    strokeWidth: 1.45,
    gradient: 'secondary',
    delay: 0.2,
    duration: 1.35,
    isPrimary: true,
    glintGroup: 1,
    hasSwipe: true,
  },
  // 9. Upper-left calligraphic v1 twin strand creating a serene almond porcelain loop
  {
    id: 'ul-inner-twin',
    anchors: [
      { x: 146, y: -18, w: 1.4 },
      { x: 294, y: 92, w: 1.4 },
      { x: 494, y: 172, w: 1.5 },
      { x: 676, y: 252, w: 1.3 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 6.3,
    strokeWidth: 1.1,
    gradient: 'primary',
    delay: 0.4,
    duration: 1.12,
    hasSwipe: true,
  },
  // 10. Upper-left high crinkled diagonal fork from top border
  {
    id: 'ul-upper-fork',
    anchors: [
      { x: 546, y: -18, w: 1.8 },
      { x: 654, y: 108, w: 2.4 },
      { x: 786, y: 212, w: 2.6 },
      { x: 954, y: 298, w: 2.0 },
      { x: 1122, y: 356, w: 1.6 },
    ],
    jitter: 4.4,
    tau: 0.28,
    seed: 8.5,
    strokeWidth: 1.25,
    gradient: 'secondary',
    delay: 0.34,
    duration: 1.18,
    glintGroup: 2,
    hasSwipe: true,
  },
  // 11. Lower diagonal crinkled sweep from swollen lower fork -> bottom-left edge (v4 + v1)
  {
    id: 'lr-to-bl-main',
    anchors: [
      { x: 1404, y: 696, w: 4.4 },
      { x: 1270, y: 784, w: 3.6 },
      { x: 1094, y: 874, w: 3.2 },
      { x: 886, y: 954, w: 3.6 },
      { x: 686, y: 1024, w: 4.0 },
      { x: 566, y: 1098, w: 3.2 },
    ],
    jitter: 5.6,
    tau: 0.28,
    seed: 4.6,
    strokeWidth: 1.65,
    gradient: 'primary',
    delay: 0.52,
    duration: 1.32,
    isPrimary: true,
    glintGroup: 2,
    hasSwipe: true,
    inlinePool: { startT: 0.62, endT: 0.88, extraWidth: 5.8 },
  },
  // 12 & 13. Calligraphic v1 lower-center & lower-left hairline offshoots
  {
    id: 'lr-to-bl-hairline',
    anchors: [
      { x: 1014, y: 906, w: 1.3 },
      { x: 894, y: 964, w: 1.2 },
      { x: 766, y: 1024, w: 1.2 },
      { x: 656, y: 1098, w: 1.0 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 10.1,
    strokeWidth: 1.05,
    gradient: 'secondary',
    delay: 0.88,
    duration: 0.85,
  },
  {
    id: 'lr-to-center',
    anchors: [
      { x: 1044, y: 894, w: 1.6 },
      { x: 1024, y: 964, w: 1.4 },
      { x: 984, y: 1034, w: 1.3 },
      { x: 944, y: 1098, w: 1.0 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 10.7,
    strokeWidth: 1.2,
    gradient: 'primary',
    delay: 0.82,
    duration: 0.85,
    hasSwipe: true,
  },
  // 14 & 15. Lower-right crinkled multi-branch bottom fan
  {
    id: 'lr-to-bottom-mid',
    anchors: [
      { x: 1454, y: 768, w: 2.2 },
      { x: 1414, y: 874, w: 1.8 },
      { x: 1354, y: 984, w: 1.6 },
      { x: 1294, y: 1098, w: 1.2 },
    ],
    jitter: 4.2,
    tau: 0.28,
    seed: 11.8,
    strokeWidth: 1.2,
    gradient: 'secondary',
    delay: 0.72,
    duration: 1.02,
  },
  {
    id: 'lr-to-bottom-right',
    anchors: [
      { x: 1514, y: 844, w: 2.4 },
      { x: 1504, y: 944, w: 2.0 },
      { x: 1514, y: 1028, w: 1.8 },
      { x: 1534, y: 1098, w: 1.4 },
    ],
    jitter: 4.4,
    tau: 0.28,
    seed: 12.8,
    strokeWidth: 1.35,
    gradient: 'primary',
    delay: 0.78,
    duration: 0.95,
    glintGroup: 1,
    hasSwipe: true,
  },
  // 16. Delicate calligraphic v1 side whisper tapering softly toward bottom-right margin
  {
    id: 'lr-side-whisper',
    anchors: [
      { x: 1404, y: 696, w: 1.3 },
      { x: 1514, y: 738, w: 1.1 },
      { x: 1644, y: 804, w: 0.9 },
      { x: 1794, y: 894, w: 0.55 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 13.5,
    strokeWidth: 0.95,
    gradient: 'secondary',
    delay: 0.92,
    duration: 0.8,
  },
  // 17, 18, 19. Delicate v1 bottom-left corner whisper trio for serene RTL/LTR balance
  {
    id: 'bl-whisper-a',
    anchors: [
      { x: -18, y: 864, w: 1.6 },
      { x: 114, y: 912, w: 1.5 },
      { x: 244, y: 984, w: 1.4 },
      { x: 356, y: 1098, w: 1.1 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 14.1,
    strokeWidth: 1.2,
    gradient: 'secondary',
    delay: 0.58,
    duration: 1.08,
    glintGroup: 1,
    hasSwipe: true,
  },
  {
    id: 'bl-whisper-b',
    anchors: [
      { x: 134, y: 922, w: 1.1 },
      { x: 194, y: 872, w: 0.9 },
      { x: 264, y: 848, w: 0.55 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 14.9,
    strokeWidth: 0.9,
    gradient: 'primary',
    delay: 0.94,
    duration: 0.72,
  },
  {
    id: 'bl-whisper-c',
    anchors: [
      { x: 214, y: 966, w: 1.2 },
      { x: 184, y: 1024, w: 1.0 },
      { x: 164, y: 1098, w: 0.8 },
    ],
    jitter: 0,
    tau: 0.5,
    seed: 15.6,
    strokeWidth: 0.95,
    gradient: 'secondary',
    delay: 1.0,
    duration: 0.72,
  },
];

const FRACTURE_VEINS = FRACTURE_SPECS.map((spec) => ({
  ...spec,
  ...buildHybridFractureGeometry(spec),
}));

const SWIPE_VEINS = FRACTURE_VEINS.filter((v) => v.hasSwipe);

const INLINE_POOLS = FRACTURE_VEINS.filter(
  (v): v is typeof v & { pool: { d: string; origin: string } } =>
    Boolean(v.pool && v.pool.d)
).map((v) => ({
  id: `${v.id}-pool`,
  d: v.pool.d,
  origin: v.pool.origin,
  delay: v.delay + v.duration * 0.45,
}));

// 10 delicate, sparse gold-leaf dust motes (kinpun) positioned around the hybrid fractures
const GOLD_MOTES: readonly GoldMote[] = [
  { id: 'mote-1', top: '12%', left: '78%', size: 3.0, shape: 'diamond', duration: 11.8, delay: 1.25, floatDelay: -2.0, peakOpacity: 0.62, driftX: 9, driftY: -16 },
  { id: 'mote-2', top: '19%', left: '61%', size: 2.4, shape: 'circle', duration: 13.2, delay: 1.45, floatDelay: -5.4, peakOpacity: 0.52, driftX: -8, driftY: -13 },
  { id: 'mote-3', top: '15%', left: '22%', size: 2.6, shape: 'diamond', duration: 12.4, delay: 1.35, floatDelay: -1.8, peakOpacity: 0.54, driftX: 7, driftY: -14 },
  { id: 'mote-4', top: '31%', left: '88%', size: 3.2, shape: 'diamond', duration: 11.2, delay: 1.6, floatDelay: -4.1, peakOpacity: 0.58, driftX: -9, driftY: -14 },
  { id: 'mote-5', top: '47%', left: '72%', size: 2.3, shape: 'circle', duration: 14.0, delay: 1.7, floatDelay: -7.2, peakOpacity: 0.46, driftX: 7, driftY: -12 },
  { id: 'mote-6', top: '63%', left: '76%', size: 3.1, shape: 'diamond', duration: 11.6, delay: 1.5, floatDelay: -3.3, peakOpacity: 0.6, driftX: -9, driftY: -15 },
  { id: 'mote-7', top: '81%', left: '60%', size: 2.5, shape: 'circle', duration: 13.6, delay: 1.8, floatDelay: -6.0, peakOpacity: 0.5, driftX: 8, driftY: -13 },
  { id: 'mote-8', top: '87%', left: '14%', size: 2.8, shape: 'diamond', duration: 12.4, delay: 1.7, floatDelay: -2.9, peakOpacity: 0.54, driftX: 8, driftY: -13 },
  { id: 'mote-9', top: '89%', left: '42%', size: 2.4, shape: 'circle', duration: 10.8, delay: 1.85, floatDelay: -4.8, peakOpacity: 0.48, driftX: -7, driftY: -13 },
  { id: 'mote-10', top: '75%', left: '88%', size: 2.6, shape: 'circle', duration: 14.4, delay: 1.6, floatDelay: -8.1, peakOpacity: 0.5, driftX: -7, driftY: -12 },
];

export const KintsugiBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
    >
      <style>{`
        @keyframes kb-vein-draw {
          0% {
            stroke-dashoffset: 1004;
            opacity: 0.15;
          }
          18% {
            opacity: 1;
          }
          100% {
            stroke-dashoffset: 0;
            opacity: 1;
          }
        }

        @keyframes kb-ribbon-fill {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 0.88;
          }
        }

        @keyframes kb-pool-bloom {
          0% {
            opacity: 0;
            transform: scale(0.92);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes kb-glint-breathe {
          0%, 100% {
            opacity: 0.1;
          }
          50% {
            opacity: 0.46;
          }
        }

        @keyframes kb-vein-swipe-reveal {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }

        @keyframes kb-vein-swipe {
          0% {
            stroke-dashoffset: 1000;
          }
          100% {
            stroke-dashoffset: -1000;
          }
        }

        @keyframes kb-pool-sheen {
          0%, 100% {
            opacity: 0.12;
          }
          50% {
            opacity: 0.52;
          }
        }

        @keyframes kb-drift {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(1.01);
          }
          50% {
            transform: translate3d(-5px, 4px, 0) scale(1.02);
          }
        }

        @keyframes kb-shimmer-sweep {
          0% {
            transform: translate3d(-42%, -18%, 0) rotate(24deg);
            opacity: 0;
          }
          18% {
            opacity: 0.14;
          }
          50% {
            transform: translate3d(42%, 18%, 0) rotate(24deg);
            opacity: 0.18;
          }
          68% {
            opacity: 0;
          }
          100% {
            transform: translate3d(42%, 18%, 0) rotate(24deg);
            opacity: 0;
          }
        }

        @keyframes kb-mote-reveal {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }

        @keyframes kb-mote-float {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(0.92) rotate(0deg);
            opacity: var(--kb-mote-min, 0.34);
          }
          50% {
            transform: translate3d(var(--kb-dx, 8px), var(--kb-dy, -14px), 0) scale(1.1) rotate(24deg);
            opacity: var(--kb-mote-max, 0.58);
          }
        }

        .kb-vein {
          stroke-dasharray: 1004;
          stroke-dashoffset: 1004;
          animation-name: kb-vein-draw;
          animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
          animation-fill-mode: forwards;
          will-change: stroke-dashoffset, opacity;
        }

        .kb-ribbon {
          opacity: 0;
          animation-name: kb-ribbon-fill;
          animation-duration: 0.85s;
          animation-timing-function: ease-out;
          animation-fill-mode: forwards;
          will-change: opacity;
        }

        .kb-pool {
          opacity: 0;
          transform-box: view-box;
          animation-name: kb-pool-bloom;
          animation-duration: 0.65s;
          animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
          animation-fill-mode: forwards;
          will-change: transform, opacity;
        }

        .kb-glint-group-1 {
          opacity: 0;
          animation: kb-glint-breathe 7.2s ease-in-out 1.6s infinite;
          will-change: opacity;
        }

        .kb-glint-group-2 {
          opacity: 0;
          animation: kb-glint-breathe 8.6s ease-in-out 2.5s infinite;
          will-change: opacity;
        }

        .kb-vein-swipe-layer {
          opacity: 0;
          animation: kb-vein-swipe-reveal 0.85s ease-out 1.3s forwards;
        }

        .kb-vein-swipe {
          stroke-dasharray: 160 840;
          stroke-dashoffset: 1000;
          animation-name: kb-vein-swipe;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: stroke-dashoffset;
        }

        .kb-pool-sheen {
          opacity: 0;
          animation: kb-pool-sheen 7.2s ease-in-out 1.9s infinite;
          will-change: opacity;
        }

        .kb-drift {
          animation: kb-drift 22s ease-in-out infinite;
          will-change: transform;
        }

        .kb-shimmer-sweep {
          animation: kb-shimmer-sweep 15s cubic-bezier(0.4, 0, 0.2, 1) 1.6s infinite;
          will-change: transform, opacity;
        }

        .kb-mote-wrap {
          opacity: 0;
          animation-name: kb-mote-reveal;
          animation-duration: 0.9s;
          animation-timing-function: ease-out;
          animation-fill-mode: forwards;
        }

        .kb-mote {
          animation-name: kb-mote-float;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          will-change: transform, opacity;
        }

        @media (prefers-reduced-motion: reduce) {
          .kb-vein,
          .kb-ribbon,
          .kb-pool,
          .kb-glint-group-1,
          .kb-glint-group-2,
          .kb-vein-swipe-layer,
          .kb-vein-swipe,
          .kb-pool-sheen,
          .kb-drift,
          .kb-shimmer-sweep,
          .kb-mote-wrap,
          .kb-mote {
            animation: none !important;
            transition: none !important;
          }

          .kb-vein {
            stroke-dashoffset: 0 !important;
            opacity: 1 !important;
          }

          .kb-ribbon {
            opacity: 0.88 !important;
          }

          .kb-pool {
            opacity: 1 !important;
            transform: none !important;
          }

          .kb-glint-group-1,
          .kb-glint-group-2 {
            opacity: 0.2 !important;
          }

          .kb-vein-swipe-layer,
          .kb-pool-sheen,
          .kb-shimmer-sweep {
            opacity: 0 !important;
          }

          .kb-drift {
            transform: none !important;
          }

          .kb-mote-wrap {
            opacity: 1 !important;
          }

          .kb-mote {
            opacity: 0.36 !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* Subtle porcelain glaze warmth — preserves calm ivory readability */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 80% 14%, rgba(244, 215, 123, 0.065) 0%, transparent 65%), radial-gradient(ellipse 60% 50% at 15% 88%, rgba(201, 154, 59, 0.04) 0%, transparent 62%), radial-gradient(ellipse 80% 70% at 50% 50%, rgba(255, 253, 248, 0.35) 0%, transparent 80%)',
        }}
      />

      {/* Primary Kintsugi SVG Artwork — Hybrid crinkled stems + calligraphic v1 sweeping veins & inline pools */}
      <div className="absolute -inset-2 kb-drift">
        <svg
          viewBox="0 0 1920 1080"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Rich metallic gold gradients (#9E711E -> #C99A3B -> #F4D77B -> #B9872B) */}
            <linearGradient
              id="kintsugi-gold-primary"
              x1="15%"
              y1="0%"
              x2="92%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#9E711E" />
              <stop offset="28%" stopColor="#C99A3B" />
              <stop offset="56%" stopColor="#F4D77B" />
              <stop offset="82%" stopColor="#B9872B" />
              <stop offset="100%" stopColor="#9E711E" />
            </linearGradient>

            <linearGradient
              id="kintsugi-gold-secondary"
              x1="95%"
              y1="5%"
              x2="12%"
              y2="92%"
            >
              <stop offset="0%" stopColor="#B9872B" />
              <stop offset="34%" stopColor="#F4D77B" />
              <stop offset="68%" stopColor="#C99A3B" />
              <stop offset="100%" stopColor="#9E711E" />
            </linearGradient>

            {/* Soft bright-to-warm gold gradient for sculpted inline lacquer pools */}
            <radialGradient
              id="kintsugi-gold-pool"
              cx="45%"
              cy="40%"
              r="65%"
            >
              <stop offset="0%" stopColor="#F4D77B" />
              <stop offset="48%" stopColor="#C99A3B" />
              <stop offset="88%" stopColor="#B9872B" />
              <stop offset="100%" stopColor="#9E711E" />
            </radialGradient>

            {/* High-luster specular glint highlight */}
            <linearGradient
              id="kintsugi-gold-glint"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#C99A3B" stopOpacity="0.25" />
              <stop offset="48%" stopColor="#F4D77B" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#FFF7D6" stopOpacity="1" />
              <stop offset="100%" stopColor="#B9872B" stopOpacity="0.3" />
            </linearGradient>

            {/* Molten liquid-gold swipe flowing gracefully inside hybrid veins */}
            <linearGradient
              id="kintsugi-molten-swipe"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#C99A3B" stopOpacity="0.7" />
              <stop offset="35%" stopColor="#F4D77B" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#FFF6D4" stopOpacity="1" />
              <stop offset="100%" stopColor="#C99A3B" stopOpacity="0.72" />
            </linearGradient>

            {/* Subtle ceramic washi paper grain filter */}
            <filter
              id="kintsugi-washi-grain"
              x="0%"
              y="0%"
              width="100%"
              height="100%"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.72"
                numOctaves="3"
                seed="14"
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>

          {/* Subtle tactile lacquer shadow seam beneath primary veins */}
          <g opacity="0.12">
            {FRACTURE_VEINS.filter((v) => v.isPrimary).map((vein) => (
              <path
                key={`${vein.id}-seam`}
                d={vein.centerline}
                pathLength={1000}
                stroke="#7A5412"
                strokeWidth={vein.strokeWidth + 1.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="kb-vein"
                style={{
                  animationDelay: `${vein.delay}s`,
                  animationDuration: `${vein.duration}s`,
                }}
              />
            ))}
          </g>

          {/* Core hybrid draw-on fracture veins */}
          <g opacity="0.88">
            {FRACTURE_VEINS.map((vein) => (
              <path
                key={vein.id}
                d={vein.centerline}
                pathLength={1000}
                stroke={
                  vein.gradient === 'primary'
                    ? 'url(#kintsugi-gold-primary)'
                    : 'url(#kintsugi-gold-secondary)'
                }
                strokeWidth={vein.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="kb-vein"
                style={{
                  animationDelay: `${vein.delay}s`,
                  animationDuration: `${vein.duration}s`,
                }}
              />
            ))}
          </g>

          {/* Tapered organic variable-width gold ribbons */}
          <g>
            {FRACTURE_VEINS.map((vein) => (
              <path
                key={`${vein.id}-ribbon`}
                d={vein.ribbon}
                fill={
                  vein.gradient === 'primary'
                    ? 'url(#kintsugi-gold-primary)'
                    : 'url(#kintsugi-gold-secondary)'
                }
                className="kb-ribbon"
                style={{
                  animationDelay: `${(vein.delay + vein.duration * 0.28).toFixed(2)}s`,
                }}
              />
            ))}
          </g>

          {/* Slender, elongated inline molten-gold lacquer swells along junction curves */}
          <g opacity="0.92">
            {INLINE_POOLS.map((pool) => (
              <path
                key={pool.id}
                d={pool.d}
                fill="url(#kintsugi-gold-pool)"
                className="kb-pool"
                style={{
                  animationDelay: `${pool.delay.toFixed(2)}s`,
                  transformOrigin: pool.origin,
                }}
              />
            ))}
          </g>

          {/* Subtle 60fps breathing specular gold-leaf glints */}
          <g className="kb-glint-group-1">
            {FRACTURE_VEINS.filter((v) => v.glintGroup === 1).map((vein) => (
              <path
                key={`${vein.id}-glint-1`}
                d={vein.centerline}
                stroke="url(#kintsugi-gold-glint)"
                strokeWidth={Math.max(0.95, vein.strokeWidth * 0.65)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>

          <g className="kb-glint-group-2">
            {FRACTURE_VEINS.filter((v) => v.glintGroup === 2).map((vein) => (
              <path
                key={`${vein.id}-glint-2`}
                d={vein.centerline}
                stroke="url(#kintsugi-gold-glint)"
                strokeWidth={Math.max(0.95, vein.strokeWidth * 0.65)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* Continuous liquid-gold swipe flowing smoothly inside the hybrid fracture veins */}
          <g className="kb-vein-swipe-layer">
            {SWIPE_VEINS.map((vein, idx) => {
              const swipeDuration = 6.4 + (idx % 5) * 0.5;
              const swipeDelay = -(idx * 0.9);
              return (
                <g key={`${vein.id}-swipe-group`}>
                  <path
                    d={vein.centerline}
                    pathLength={1000}
                    stroke="#F4D77B"
                    strokeOpacity={0.34}
                    strokeWidth={vein.strokeWidth * 1.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="kb-vein-swipe"
                    style={{
                      animationDuration: `${swipeDuration}s`,
                      animationDelay: `${swipeDelay}s`,
                    }}
                  />
                  <path
                    d={vein.centerline}
                    pathLength={1000}
                    stroke="url(#kintsugi-molten-swipe)"
                    strokeOpacity={0.9}
                    strokeWidth={Math.max(1.1, vein.strokeWidth * 0.9)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="kb-vein-swipe"
                    style={{
                      animationDuration: `${swipeDuration}s`,
                      animationDelay: `${swipeDelay}s`,
                    }}
                  />
                </g>
              );
            })}
          </g>

          {/* Subtle molten sheen oscillation on inline lacquer swells */}
          <g className="kb-pool-sheen">
            {INLINE_POOLS.map((pool) => (
              <path
                key={`${pool.id}-sheen`}
                d={pool.d}
                fill="url(#kintsugi-molten-swipe)"
              />
            ))}
          </g>

          {/* Static ceramic washi paper grain at ultra-low opacity (0.03) */}
          <rect
            width="1920"
            height="1080"
            filter="url(#kintsugi-washi-grain)"
            opacity="0.03"
          />
        </svg>
      </div>

      {/* Silky GPU-composited liquid-gold light sweep */}
      <div
        className="absolute -inset-1/2 kb-shimmer-sweep"
        style={{
          background:
            'linear-gradient(90deg, rgba(244,215,123,0) 0%, rgba(244,215,123,0.07) 38%, rgba(255,246,212,0.3) 50%, rgba(201,154,59,0.07) 62%, rgba(244,215,123,0) 100%)',
        }}
      />

      {/* Sparse floating gold-leaf dust motes (kinpun) */}
      {GOLD_MOTES.map((mote) => (
        <div
          key={mote.id}
          className="absolute kb-mote-wrap"
          style={{
            top: mote.top,
            left: mote.left,
            animationDelay: `${mote.delay}s`,
          }}
        >
          <span
            className="block kb-mote"
            style={
              {
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                borderRadius: mote.shape === 'circle' ? '9999px' : '1px',
                background:
                  mote.shape === 'diamond'
                    ? 'linear-gradient(135deg, #F4D77B 0%, #C99A3B 60%, #9E711E 100%)'
                    : 'radial-gradient(circle, #F4D77B 0%, #C99A3B 65%, rgba(158,113,30,0) 100%)',
                boxShadow:
                  '0 0 7px rgba(244, 215, 123, 0.45), 0 0 2px rgba(255, 246, 212, 0.6)',
                animationDuration: `${mote.duration}s`,
                animationDelay: `${mote.floatDelay}s`,
                '--kb-dx': `${mote.driftX}px`,
                '--kb-dy': `${mote.driftY}px`,
                '--kb-mote-min': `${Math.max(0.35, Number((mote.peakOpacity * 0.56).toFixed(2)))}`,
                '--kb-mote-max': `${mote.peakOpacity}`,
              } as React.CSSProperties
            }
          />
        </div>
      ))}
    </div>
  );
};

export default KintsugiBackdrop;
