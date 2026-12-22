import { showResult } from "./result";
import "./result.css";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  ScanLine,
  Grid2X2,
  FlaskConical,
  ShieldCheck,
  Grid3X3,
  Scan,
  Download,
  FileCode2,
  Maximize2,
  X,
  Camera,
  Upload,
  Type,
  Trash2,
  SlidersHorizontal,
  Focus,
} from "lucide-react";
import { encode, getCapacity, packet } from "./protocol";
import { render, uri } from "./render";
import { download, load, scan, stages, type Shot } from "./browser";
import "./style.css";
const tabs = ["编码器", "扫码器", "原理调试"];
const cap = getCapacity();
function App() {
  const [page, setPage] = useState(0),
    [text, setText] = useState("Hello, FoxCode!"),
    [grid, G] = useState(false),
    [loc, L] = useState(false),
    [shot, S] = useState<Shot>();
  const dialog = useRef<HTMLDialogElement>(null);
  const bytes = new TextEncoder().encode(text),
    n = bytes.length;
  const matrix = useMemo(() => (n <= cap ? encode(text) : null), [text]);
  const svg = useMemo(
    () => (matrix ? render(matrix, { grid, loc }) : ""),
    [matrix, grid, loc],
  );
  const title = ["FoxCode", "扫码器", "原理调试"][page];
  const preview = svg ? (
    <img className="fox" src={uri(svg)} alt="FoxCode 图案" />
  ) : (
    <p>超出容量 {n - cap} 字节，请缩短文本</p>
  );
  return (
    <>
      <header>
        <div className="bar">
          <strong>
            <svg width="38" height="38" viewBox="0 0 40 40" fill="currentColor">
              <path d="M1 2L17 14H6ZM39 2L34 14H23ZM6 16H34L20 36ZM5 17L1 24L17 35ZM35 17L39 24L23 35Z" />
            </svg>
            FoxLab
          </strong>
          <nav>
            {[Grid2X2, ScanLine, FlaskConical].map((Icon, i) => (
              <button
                key={i}
                className={page === i ? "active" : ""}
                onClick={() => setPage(i)}
              >
                <Icon />
                {tabs[i]}
              </button>
            ))}
          </nav>
          <small>
            <ShieldCheck />
            仅本地处理
          </small>
        </div>
      </header>
      <main>
        <h1>
          {title}
          <b>V0.1</b>
        </h1>
        <p>
          {
            [
              "输入文本，实时生成专属的狐狸形二维编码。",
              "使用摄像头或上传图片，识别 FoxCode 中的文本。",
              "逐步查看编码与识别过程，点击图像可放大。",
            ][page]
          }
        </p>
        {page === 0 ? (
          <section>
            <article>
              <div className="row">
                <h3>
                  <Type />
                  输入文本
                </h3>
                <button className="clear" onClick={() => setText("")}>
                  <Trash2 />
                  清空
                </button>
              </div>
              <div className={"input " + (matrix ? "" : "bad")}>
                <textarea
                  aria-label="输入文本"
                  placeholder="在这里输入文字或链接…"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <div className="row">
                  <code>UTF-8</code>
                  <span>
                    <em>{n}</em> / {cap} 字节
                  </span>
                </div>
                <div className="track">
                  <div
                    style={{ width: Math.min(100, (n * 100) / cap) + "%" }}
                  />
                </div>
              </div>
              <h3 className="settings">
                <SlidersHorizontal />
                显示设置
              </h3>
              {[Focus, Grid3X3].map((Icon, i) => (
                <button
                  key={i}
                  role="switch"
                  aria-checked={i ? grid : loc}
                  className="toggle"
                  onClick={() => (i ? G(!grid) : L(!loc))}
                >
                  <Icon />
                  {i ? "显示逻辑网格" : "高亮定位区域"}
                  <i />
                </button>
              ))}
              <div className="actions">
                <button
                  disabled={!matrix}
                  onClick={() => download(render(matrix!), "png")}
                >
                  <Download />
                  下载 PNG
                </button>
                <button
                  disabled={!matrix}
                  onClick={() => download(render(matrix!), "svg")}
                >
                  <FileCode2 />
                  下载 SVG
                </button>
              </div>
            </article>
            <div className="preview">
              <div className="row">
                <small>
                  <u />
                  实时预览
                </small>
                <button
                  aria-label="放大"
                  onClick={() => dialog.current?.showModal()}
                >
                  <Maximize2 />
                </button>
              </div>
              <div className="paper">{preview}</div>
              <code>FOXCODE &nbsp; / &nbsp; 32 × 61</code>
            </div>
            <dialog ref={dialog} onClick={() => dialog.current?.close()}>
              <button aria-label="关闭">
                <X />
              </button>
              {preview}
            </dialog>
          </section>
        ) : page === 1 ? (
          <Scanner shot={shot} save={S} />
        ) : (
          <Debug shot={shot} matrix={matrix} text={text} bytes={bytes} />
        )}
        <footer>
          <code>FOXLAB &nbsp; / &nbsp; FOXCODE V0.1</code>
          <code>UTF-8 &nbsp; · &nbsp; CRC32</code>
        </footer>
      </main>
    </>
  );
}
function Scanner({ shot, save }: { shot?: Shot; save: (s?: Shot) => void }) {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    epoch = useRef(0);
  const [live, set] = useState(false),
    [msg, M] = useState("");
  function stop() {
    epoch.current++;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    set(false);
  }
  useEffect(() => () => stop(), []);
  async function start() {
    stop();
    save();
    M("正在请求相机权限…");
    const id = epoch.current;
    if (!navigator.mediaDevices?.getUserMedia)
      return M("相机需要 HTTPS 或 localhost，请检查浏览器支持");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      if (id !== epoch.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      video.current!.srcObject = s;
      set(true);
      await video.current!.play();
      function tick() {
        if (id !== epoch.current) return;
        const v = video.current!;
        if (v.readyState >= 2 && v.videoWidth) {
          const shot = scan(v);
          save(shot);
          M("");
          if (shot.result.text !== undefined) {
            stop();
            showResult(shot.result.text, shot.time, start);
            return;
          }
        }
        setTimeout(tick, 300);
      }
      tick();
    } catch {
      if (id === epoch.current) {
        stop();
        M("无法打开摄像头，请检查相机权限及设备占用");
      }
    }
  }
  async function upload(file: File) {
    stop();
    save();
    M("读取图片中…");
    const id = epoch.current,
      url = URL.createObjectURL(file);
    try {
      const img = await load(url);
      if (id === epoch.current) {
        const next = scan(img);
        save(next);
        if (next.result.text !== undefined)
          showResult(next.result.text, next.time, start);
        M("");
      }
    } catch {
      if (id === epoch.current) M("无法读取该图片");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const r = shot?.result,
    ok = r?.text !== undefined;
  return (
    <section>
      <article>
        <h3>
          <Scan />
          检测状态
        </h3>
        <p aria-live="polite">
          {msg || (ok ? "识别成功" : r?.error || "等待输入图像")}
        </p>
        <div className="toggle">
          解码耗时<span>{shot ? shot.time + " ms" : "—"}</span>
        </div>
        <div className="toggle">
          CRC32
          <span>
            {ok ? "通过" : r?.error?.includes("CRC") ? "失败" : "未验证"}
          </span>
        </div>
        <h3 className="settings">解码文本</h3>
        <pre>{ok ? r.text || "（空字符串）" : "—"}</pre>
        <div className="actions">
          <button onClick={live ? stop : start}>
            <Camera />
            {live ? "停止扫描" : "开启相机"}
          </button>
          <label>
            <Upload />
            上传图片
            <input
              hidden
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </article>
      <div className="preview viewer">
        <video hidden={!live} ref={video} muted playsInline />
        {!live &&
          (shot ? (
            <Raw shot={shot} />
          ) : (
            <>
              <ScanLine />
              <p>请将完整图案置于画面中央</p>
            </>
          ))}
      </div>
    </section>
  );
}
function Raw({ shot }: { shot: Shot }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(
    () => ref.current!.getContext("2d")!.putImageData(shot.frame, 0, 0),
    [shot],
  );
  return (
    <canvas ref={ref} width={shot.frame.width} height={shot.frame.height} />
  );
}
function Debug({
  shot,
  matrix,
  text,
  bytes,
}: {
  shot?: Shot;
  matrix: ReturnType<typeof encode> | null;
  text: string;
  bytes: Uint8Array;
}) {
  const frames = useMemo(() => (shot ? stages(shot) : []), [shot]);
  const dialog = useRef<HTMLDialogElement>(null),
    [src, set] = useState("");
  const images = matrix
    ? [{ mask: true }, { only: true, loc: true, grid: true }, {}].map((o) =>
        uri(render(matrix, o)),
      )
    : [];
  const tile = (label: string, url?: string) => (
    <div key={label}>
      <h4>{label}</h4>
      {url ? (
        <button
          onClick={() => {
            set(url);
            dialog.current!.showModal();
          }}
        >
          <img src={url} alt={label} />
        </button>
      ) : (
        <p>暂无可用结果</p>
      )}
    </div>
  );
  return (
    <div className="debug">
      <h3>编码过程</h3>
      <details open>
        <summary>UTF-8 字节 · HEX</summary>
        <pre>
          {Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
            " ",
          ) || "（空）"}
        </pre>
      </details>
      <details open>
        <summary>完整数据包 · BIN</summary>
        <pre>
          {matrix
            ? Array.from(packet(text), (b) =>
                b.toString(2).padStart(8, "0"),
              ).join(" ")
            : "超出容量"}
        </pre>
      </details>
      <div className="tiles">
        {["01  轮廓 Mask", "02  定位区域", "03  数据填充"].map((t, i) =>
          tile(t, images[i]),
        )}
      </div>
      <h3>解码过程</h3>
      {shot ? (
        <div className="tiles">
          {["01  原始图像", "02  二值化", "03  定位点检测", "04  仿射校正"].map(
            (t, i) => tile(t, frames[i]),
          )}
          {tile(
            "05  网格采样",
            shot.result.matrix
              ? uri(render(shot.result.matrix, { samples: true }))
              : undefined,
          )}
          <div>
            <h4>06 解码结果</h4>
            <pre>{shot.result.error ?? "CRC32 通过\n" + shot.result.text}</pre>
          </div>
        </div>
      ) : (
        <p>请先在扫码器中拍摄或上传图片。</p>
      )}
      <dialog ref={dialog} onClick={() => dialog.current?.close()}>
        <button>
          <X />
        </button>
        <img src={src} />
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
