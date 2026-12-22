import { cells, triangle, markers, W, H } from "./layout";
import type { Matrix } from "./protocol";
export type Options = {
  grid?: boolean;
  loc?: boolean;
  mask?: boolean;
  only?: boolean;
  samples?: boolean;
};
export function render(m: Matrix, o: Options = {}) {
  let ink = "",
    lines = "",
    dots = "";
  const orange = "#db5929";
  for (const { r, c, x, y, d, tip, reserved } of cells) {
    const path =
      "M" +
      triangle(x, y, d, 1)
        .map((p) => p.map((n) => n.toFixed(3)).join(","))
        .join("L") +
      "Z";
    if (
      o.mask ||
      (tip && (r !== 1 || d === 1)) ||
      (!reserved && !o.only && m[r][c])
    )
      ink += path;
    if (o.grid) lines += path;
    if (o.samples && !reserved)
      dots +=
        '<circle cx="' +
        x +
        '" cy="' +
        y +
        '" r=".105" fill="' +
        orange +
        '"/>';
  }
  const loc = markers
    .map(({ x, y, d }) =>
      (d === 1 ? [6, 3.8, 1.8] : [6.4, 4.6, 2.35])
        .map(
          (h, i) =>
            '<polygon points="' +
            triangle(x, y, d, h).join(" ") +
            '" fill="' +
            (i === 1 ? "white" : o.loc ? orange : "black") +
            '"/>',
        )
        .join(""),
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 36}" height="${H * 36}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="white"/><path d="${ink}" stroke="black" stroke-width=".028" stroke-linejoin="round"/>${o.mask ? "" : loc}<path d="${lines}" fill="none" stroke="#b65d38" stroke-width=".038"/>${dots}</svg>`;
}
export const uri = (s: string) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
