import { markers, data, W, H, k, type Point } from "./layout";
import { blank, decode, type Matrix } from "./protocol";
export type Frame = { width: number; height: number; data: Uint8ClampedArray };
type MapXY = (x: number, y: number) => Point;
export function sample(map: MapXY, read: (x: number, y: number) => number) {
  const m = blank();
  for (const { x, y, r, c } of data) m[r][c] = read(...map(x, y));
  return m;
}
export function ideal(f: Frame) {
  return decode(
    sample(
      (x, y) => [(x * f.width) / W, (y * f.height) / H],
      (x, y) => +(f.data[4 * (Math.floor(y) * f.width + Math.floor(x))] < 128),
    ),
  );
}
export type Result = {
  bits: Uint8Array;
  points: Point[];
  map?: MapXY;
  matrix?: Matrix;
  text?: string;
  error?: string;
};
export function recognize(f: Frame): Result {
  const { width: w, height: h, data: rgba } = f,
    n = w * h,
    bits = new Uint8Array(n);
  let lo = 255,
    hi = 0;
  for (let i = 0; i < n; i++) {
    const j = i * 4,
      g = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    bits[i] = g;
    lo = Math.min(lo, g);
    hi = Math.max(hi, g);
  }
  for (let i = 0; i < n; i++) bits[i] = +(bits[i] < (lo + hi) / 2);
  const read = (x: number, y: number) =>
    bits[Math.floor(y) * w + Math.floor(x)] || 0;
  // Find enclosed white rings with a black island at the centroid.
  const seen = bits.slice(),
    q = new Int32Array(n),
    rings: { x: number; y: number; size: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (seen[i]) continue;
    let count = 1,
      sx = 0,
      sy = 0,
      edge = false;
    seen[i] = 1;
    q[0] = i;
    for (let j = 0; j < count; j++) {
      const id = q[j],
        x = id % w,
        y = (id / w) | 0;
      sx += x;
      sy += y;
      if (!x || x === w - 1 || !y || y === h - 1) {
        edge = true;
        continue;
      }
      for (const next of [id - 1, id + 1, id - w, id + w])
        if (!seen[next]) {
          seen[next] = 1;
          q[count++] = next;
        }
    }
    if (edge || count < 75 || count > n * 0.03) continue;
    const x = sx / count + 0.5,
      y = sy / count + 0.5;
    if (read(x, y)) rings.push({ x, y, size: count });
  }
  const candidates = rings.sort((a, b) => b.size - a.size).slice(0, 40);
  const out: Result = {
    bits,
    points: candidates.map((p) => [p.x, p.y]),
    error: "未找到完整定位图案",
  };
  const dist = (a: (typeof rings)[number], b: typeof a) =>
    Math.hypot(a.x - b.x, a.y - b.y);
  let best = Infinity;
  for (const bottom of candidates)
    for (const a of candidates)
      for (const b of candidates) {
        const dx = b.x - a.x,
          dy = b.y - a.y;
        if (dx * (bottom.y - a.y) - dy * (bottom.x - a.x) <= 0) continue;
        const side = dist(a, b),
          s = side / (40 * k);
        const score =
          Math.abs(dist(a, bottom) / side - 1) +
          Math.abs(dist(b, bottom) / side - 1) +
          Math.abs(a.size / (6.47 * s * s) - 1) +
          Math.abs(b.size / (6.47 * s * s) - 1) +
          Math.abs(bottom.size / (9.03 * s * s) - 1);
        if (score > 1.35 || score >= best) continue;
        const map: MapXY = (x, y) => {
          const u = (x - 21) / (40 * k),
            v = (y - markers[0].y) / (markers[2].y - markers[0].y);
          return [
            (a.x + b.x) / 2 + dx * u + (bottom.x - (a.x + b.x) / 2) * v,
            (a.y + b.y) / 2 + dy * u + (bottom.y - (a.y + b.y) / 2) * v,
          ];
        };
        // Check the three sides of each black frame and white ring.
        let matches = 0;
        for (const { x, y, d } of markers) {
          for (const [radius, color] of d === 1
            ? [
                [0.94, 0],
                [1.62, 1],
              ]
            : [
                [1.16, 0],
                [1.83, 1],
              ]) {
            for (const angle of [0, (2 * Math.PI) / 3, (-2 * Math.PI) / 3]) {
              if (
                read(
                  ...map(
                    x + Math.sin(angle) * radius,
                    y + d * Math.cos(angle) * radius,
                  ),
                ) === color
              )
                matches++;
            }
          }
        }
        if (matches < 16) continue;
        const matrix = sample(map, read);
        Object.assign(out, {
          map,
          matrix,
          points: [a, b, bottom].map((p) => [p.x, p.y]),
        });
        try {
          return { ...out, text: decode(matrix), error: undefined };
        } catch (e) {
          out.error = (e as Error).message;
          best = score;
        }
      }
  return out;
}
