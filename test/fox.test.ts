import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { encode, decode, getCapacity, crc32 } from "../src/protocol";
import { render } from "../src/render";
import { ideal, recognize } from "../src/vision";
import { data } from "../src/layout";
async function frame(text: string, w = 630, angle = 0, blur = 0) {
  const img = await loadImage(Buffer.from(render(encode(text))));
  const h = (w * 38) / 42,
    n = angle ? Math.ceil(Math.hypot(w, h)) : w;
  const ctx = createCanvas(n, angle ? n : h).getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, n, n);
  ctx.translate(n / 2, angle ? n / 2 : h / 2);
  ctx.rotate(angle);
  if (blur) ctx.filter = "blur(" + blur + "px)";
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  return ctx.getImageData(0, 0, n, angle ? n : h);
}
for (const t of [
  "Hello, FoxCode!",
  "你好🦊 Ελληνικά",
  "",
  "x".repeat(getCapacity()),
])
  test("roundtrip " + t.length, async () => {
    const f = await frame(t);
    assert.equal(decode(encode(t)), t);
    assert.equal(ideal(f), t);
    assert.equal(recognize(f).text, t);
  });
test("overflow", () =>
  assert.throws(() => encode("x".repeat(getCapacity() + 1)), /超出/));
test("CRC32", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const m = encode("fox"),
    { r, c } = data[16];
  m[r][c] ^= 1;
  assert.throws(() => decode(m), /CRC32/);
});
for (const [w, a, b] of [
  [294, 0, 0],
  [1092, 0, 0],
  [630, 1.24, 0],
  [630, Math.PI, 0],
  [630, 0, 1.5],
  [420, -0.45, 0.8],
])
  test([w, a, b].join("/"), async () => {
    const t = "FoxCode 图像识别 🦊";
    const r = recognize(await frame(t, w, a, b));
    assert.equal(r.text, t, r.error);
  });
test("affine shear and uneven scale", async () => {
  const t = "微小形变 " + "a".repeat(80);
  const img = await loadImage(Buffer.from(render(encode(t))));
  const ctx = createCanvas(800, 720).getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 800, 720);
  ctx.transform(1.05, 0.04, -0.08, 0.98, 80, 40);
  ctx.drawImage(img, 0, 0, 630, 570);
  assert.equal(recognize(ctx.getImageData(0, 0, 800, 720)).text, t);
});
test("reject blank image and corrupted payload", async () => {
  const m = encode("fox"),
    { r, c } = data[17];
  m[r][c] ^= 1;
  const ctx = createCanvas(630, 570).getContext("2d");
  assert.equal(recognize(ctx.getImageData(0, 0, 630, 570)).text, undefined);
  ctx.drawImage(await loadImage(Buffer.from(render(m))), 0, 0, 630, 570);
  const result = recognize(ctx.getImageData(0, 0, 630, 570));
  assert.equal(result.text, undefined);
  assert.match(result.error!, /CRC32/);
});
