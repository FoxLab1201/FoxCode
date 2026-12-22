import { showResult } from "./result";
import "./mobile.css";
import "./result.css";
import { scan, load } from "./browser";
const video = document.querySelector("video")!,
  btn = document.querySelector("button")!,
  status = document.querySelector("p")!,
  output = document.querySelector("pre")!,
  input = document.querySelector("input")!;
let id = 0;
function stop() {
  id++;
  (video.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  btn.textContent = "开启相机";
}
window.onpagehide = stop;
function read(source: HTMLVideoElement | HTMLImageElement) {
  const { result: r, time } = scan(source);
  if (r.text !== undefined) {
    stop();
    status.textContent = "CRC32 校验通过 · " + time + " ms";
    output.textContent = r.text || "（空字符串）";
    showResult(r.text, time, () => btn.click());
  } else status.textContent = r.error + " · " + time + " ms";
}
btn.onclick = async () => {
  if (video.srcObject) {
    stop();
    status.textContent = "已停止";
    return;
  }
  const key = ++id;
  output.textContent = "";
  status.textContent = "请允许使用摄像头";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
    });
    if (key !== id) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    video.srcObject = stream;
    btn.textContent = "停止扫描";
    await video.play();
    function tick() {
      if (key !== id) return;
      if (video.readyState >= 2 && video.videoWidth) read(video);
      setTimeout(tick, 300);
    }
    tick();
  } catch {
    if (key === id) {
      stop();
      status.textContent = "请检查 Safari 相机权限，或上传图片";
    }
  }
};
input.onchange = async () => {
  const f = input.files?.[0];
  if (!f) return;
  stop();
  output.textContent = "";
  const key = id,
    url = URL.createObjectURL(f);
  try {
    const img = await load(url);
    if (id === key) read(img);
  } catch {
    status.textContent = "图片读取失败";
  } finally {
    URL.revokeObjectURL(url);
    input.value = "";
  }
};
