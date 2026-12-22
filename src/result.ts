// Shared by the React scanner and the standalone mobile entry.
export function showResult(text: string, time: string, resume: () => void) {
  const dialog = document.createElement("dialog");
  dialog.className = "scan-result";
  dialog.setAttribute("aria-labelledby", "result-title");
  dialog.setAttribute("aria-describedby", "result-value");
  dialog.innerHTML = `
    <button class="dismiss" aria-label="关闭结果" autofocus>×</button>
    <svg width="52" height="52" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#e3f3e9"/>
      <path d="M14 24l7 7 14-15" fill="none" stroke="#22734d" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <h2 id="result-title">扫码成功</h2>
    <small></small>
    <div id="result-value" dir="auto"></div>
    <div class="result-actions">
      <button class="copy" aria-live="polite">复制内容</button>
      <button class="resume">继续扫描</button>
    </div>`;
  const value = dialog.querySelector<HTMLElement>("#result-value")!;
  value.textContent = text || "（空字符串）";
  dialog.querySelector("small")!.textContent =
    "CRC32 校验通过 · " + time + " ms";
  const copy = dialog.querySelector<HTMLButtonElement>(".copy")!;
  copy.disabled = !text;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = "已复制";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(value);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      copy.textContent = "请手动复制";
    }
  };
  dialog.querySelector<HTMLButtonElement>(".dismiss")!.onclick = () =>
    dialog.close();
  dialog.querySelector<HTMLButtonElement>(".resume")!.onclick = () => {
    dialog.close();
    resume();
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
