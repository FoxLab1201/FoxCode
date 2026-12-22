import { chromium } from "playwright-core";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const dir = mkdtempSync(tmpdir() + "/foxcode-");
let browser;
try {
  // Generate the camera fixture through the real download path.
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  const url = process.env.FOX_URL || "http://localhost:5173";
  await page.goto(url);
  const t = "视频验证 🦊";
  await page.fill("textarea", t);
  for (const type of ["png", "svg"]) {
    const d = page.waitForEvent("download");
    await page.getByText("下载 " + type.toUpperCase()).click();
    await (await d).saveAs(dir + "/fox." + type);
  }
  await page.locator("nav button").nth(1).click();
  for (const type of ["png", "svg"]) {
    await page.locator("input").setInputFiles(dir + "/fox." + type);
    await page.getByText("识别成功").waitFor();
    assert.equal(await page.locator("#result-value").textContent(), t);
    await page.getByLabel("关闭结果").click();
    assert.equal(await page.locator("pre").textContent(), t);
  }
  await browser.close();
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-loop",
    "1",
    "-i",
    dir + "/fox.png",
    "-vf",
    "scale=630:570,pad=1280:720:285:75:gray,rotate=0.16:fillcolor=gray",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "10",
    "-t",
    "1",
    dir + "/vid.y4m",
  ]);
  browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--use-file-for-fake-video-capture=" + dir + "/vid.y4m",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto(url);
  await p.locator("nav button").nth(1).click();
  await p.getByText("开启相机").click();
  await p.getByText("识别成功").waitFor({ timeout: 20000 });
  assert.equal(await p.locator("pre").textContent(), t);
  await p.getByText("继续扫描").click();
  await p.locator("dialog[open] #result-value").waitFor();
  assert.equal(await p.locator("dialog[open] #result-value").textContent(), t);
  await p.keyboard.press("Escape");
  await p.locator("nav button").last().click();
  await p.locator(".tiles img").nth(7).waitFor();
  assert.equal(await p.locator(".tiles img").count(), 8);
  console.log("PNG, SVG, MediaDevices and debug view passed");
} finally {
  await browser?.close();
  rmSync(dir, { recursive: true, force: true });
}
