export const k = 1 / Math.sqrt(3),
  W = 42,
  H = 38;
export type Point = [number, number];
export const markers = [
  { x: 21 - 20 * k, y: 10, d: 1 },
  { x: 21 + 20 * k, y: 10, d: 1 },
  { x: 21, y: 30.5, d: -1 },
];
export function triangle(x: number, y: number, d: number, h: number): Point[] {
  return [
    [x, y - (d * 2 * h) / 3],
    [x - h * k, y + (d * h) / 3],
    [x + h * k, y + (d * h) / 3],
  ];
}
export const cells: {
  r: number;
  c: number;
  x: number;
  y: number;
  d: number;
  tip: boolean;
  reserved: boolean;
}[] = [];
for (let r = 0; r < 32; r++)
  for (let c = 0; c < 61; c++) {
    const i = c - 30,
      d = (i + r) % 2 === 0 ? 1 : -1;
    const t = r + (d === 1 ? 2 : 1) / 3,
      a = Math.abs(i),
      x = 21 + i * k,
      y = 3 + t;
    const inside =
      t < 8
        ? a >= 20 - 1.45 * t && a <= 20 + t
        : t < 10
          ? a >= 20 - 1.45 * t && a <= 28 - (t - 8) * 0.5
          : t < 13
            ? a <= 27 - (t - 10) * 0.65
            : t < 17
              ? a <= 25 + (t - 13) * 1.25
              : t < 24
                ? a <= 30 - 2 * (t - 17)
                : a <= 16 - 2 * (t - 24);
    if (!inside) continue;
    const tip = r < 3 || (r === 16 && a >= 28);
    const reserved =
      tip ||
      markers.some((m) => {
        const v = (y - m.y) * m.d;
        return v <= 2.75 && Math.abs(x - m.x) / k <= v + 5.5;
      });
    cells.push({ r, c, x, y, d, tip, reserved });
  }
export const data = cells.filter((p) => !p.reserved);
