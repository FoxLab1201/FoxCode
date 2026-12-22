import { recognize } from "./vision";
import { uri } from "./render";
export async function load(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true })!;
}
export async function download(svg: string, type: string) {
  const link = document.createElement("a");
  link.download = "FoxCode." + type;
  link.href = uri(svg);
  if (type === "png") {
    const img = await load(link.href),
      ctx = canvas(img.width, img.height);
    ctx.drawImage(img, 0, 0);
    link.href = ctx.canvas.toDataURL();
  }
  link.click();
}
export function scan(src: HTMLVideoElement | HTMLImageElement) {
  const start = performance.now();
  const [sw, sh] =
    src instanceof HTMLVideoElement
      ? [src.videoWidth, src.videoHeight]
      : [src.naturalWidth, src.naturalHeight];
  const s = Math.min(1, 1440 / Math.max(sw, sh)),
    w = Math.round(sw * s),
    h = Math.round(sh * s);
  const ctx = canvas(w, h);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h);
  const result = recognize(frame);
  return { frame, result, time: (performance.now() - start).toFixed(1) };
}
export type Shot = ReturnType<typeof scan>;
export function stages({ frame, result: { bits, points, map } }: Shot) {
  const { width: w, height: h } = frame,
    ctx = canvas(w, h);
  ctx.putImageData(frame, 0, 0);
  const raw = ctx.canvas.toDataURL();
  ctx.strokeStyle = "#ff5722";
  ctx.lineWidth = Math.max(2, w / 300);
  for (const [x, y] of points) {
    ctx.beginPath();
    ctx.arc(x, y, w * 0.04, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#ff5722";
    ctx.fillRect(x - 3, y - 3, 6, 6);
  }
  const marked = ctx.canvas.toDataURL();
  const img = ctx.createImageData(w, h);
  bits.forEach((v, i) => {
    img.data.fill(v ? 0 : 255, i * 4, i * 4 + 3);
    img.data[i * 4 + 3] = 255;
  });
  ctx.putImageData(img, 0, 0);
  const binary = ctx.canvas.toDataURL();
  if (!map) return [raw, binary, marked];
  const fixed = canvas(840, 760),
    f = fixed.createImageData(840, 760);
  for (let y = 0; y < 760; y++)
    for (let x = 0; x < 840; x++) {
      const [u, v] = map(x / 20, y / 20),
        j = (Math.floor(u) + Math.floor(v) * w) * 4;
      for (let i = 0; i < 4; i++)
        f.data[(y * 840 + x) * 4 + i] = frame.data[j + i] ?? 255;
    }
  fixed.putImageData(f, 0, 0);
  return [raw, binary, marked, fixed.canvas.toDataURL()];
}
