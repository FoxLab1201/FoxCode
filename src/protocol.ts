import { data } from "./layout";
export type Matrix = number[][];
export const blank = () => Array.from({ length: 32 }, () => Array(61).fill(0));
export const getCapacity = () => Math.min(255, Math.floor(data.length / 8) - 6);
export function crc32(bytes: Uint8Array) {
  let v = -1;
  for (const b of bytes) {
    v ^= b;
    for (let i = 0; i < 8; i++) v = (v >>> 1) ^ (v & 1 ? 0xedb88320 : 0);
  }
  return ~v >>> 0;
}
export function packet(text: string) {
  const b = new TextEncoder().encode(text);
  if (b.length > getCapacity())
    throw Error("超出容量 " + (b.length - getCapacity()) + " 字节，请缩短文本");
  const p = new Uint8Array(b.length + 6);
  p.set([1, b.length]);
  p.set(b, 2);
  new DataView(p.buffer).setUint32(b.length + 2, crc32(p.subarray(0, -4)));
  return p;
}
export function encode(text: string) {
  const p = packet(text),
    m = blank();
  let seed = 42;
  data.forEach(({ r, c }, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    m[r][c] = i < p.length * 8 ? (p[i >> 3] >> (7 - (i % 8))) & 1 : seed >>> 31;
  });
  return m;
}
export function decode(m: Matrix) {
  const p = new Uint8Array(Math.floor(data.length / 8));
  data
    .slice(0, p.length * 8)
    .forEach(({ r, c }, i) => (p[i >> 3] |= m[r][c] << (7 - (i % 8))));
  if (p[0] !== 1) throw Error("协议版本不匹配");
  const end = 2 + p[1];
  if (end > p.length - 4) throw Error("数据长度无效");
  if (crc32(p.subarray(0, end)) !== new DataView(p.buffer).getUint32(end))
    throw Error("CRC32 校验失败");
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    p.subarray(2, end),
  );
}
