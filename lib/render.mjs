import fs from "node:fs/promises";
import path from "node:path";
import MarkdownIt from "markdown-it";
import { chromium } from "playwright";

function getMimeTypeByExt(filename) {
  const ext = path.extname(filename).toLowerCase().replace(".", "");
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "gif") return "image/gif";
  if (ext === "webp") return "image/webp";
  return "application/octet-stream";
}

async function resolveImageSrc(src, rootDir) {
  if (/^(https?:|data:)/i.test(src)) return src;
  const cleaned = src.replace(/^\.\//, "").replace(/^\//, "");
  const absPath = path.join(rootDir, cleaned);
  try {
    const buf = await fs.readFile(absPath);
    const mime = getMimeTypeByExt(cleaned);
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return src;
  }
}

async function normalizeImagePathsAsync(markdownText, rootDir) {
  // 处理 markdown 图片语法 ![alt](src)
  const mdRe = /!\[([^\]]*)\]\(([^)]+)\)/g;
  // 处理 HTML img 标签 <img src="...">
  const htmlRe = /(<img\s[^>]*src=")([^"]+)(")/g;

  let result = markdownText;

  // 先处理 HTML img 标签
  const htmlMatches = [...result.matchAll(htmlRe)];
  for (const match of htmlMatches.reverse()) {
    const [full, pre, src, post] = match;
    const resolved = await resolveImageSrc(src, rootDir);
    result = result.slice(0, match.index) + pre + resolved + post + result.slice(match.index + full.length);
  }

  // 再处理 markdown 图片语法
  let out = "";
  let lastIndex = 0;
  let m;
  mdRe.lastIndex = 0;
  while ((m = mdRe.exec(result)) !== null) {
    const [full, alt, src] = m;
    out += result.slice(lastIndex, m.index);
    const resolved = await resolveImageSrc(src, rootDir);
    out += `![${alt}](${resolved})`;
    lastIndex = m.index + full.length;
  }
  out += result.slice(lastIndex);
  return out;
}

function splitPages(content) {
  return content
    .split(/\n---\n/g)
    .map((part) => part.trim())
    .filter(Boolean);
}

function getPageName(index) {
  return `xhs-${String(index + 1).padStart(2, "0")}.png`;
}

/**
 * @param {object} options
 * @param {string} options.workspaceRoot - 相对图片路径、输入文件路径的解析根目录（通常为 cwd）
 * @param {string} options.inputPath - 绝对或相对 workspaceRoot 的 Markdown 路径
 * @param {string} options.outDir - 输出目录（绝对路径）
 * @param {string} options.cssPath - 样式文件绝对路径
 */
export async function renderSlides(options) {
  const { workspaceRoot, inputPath, outDir, cssPath } = options;

  const md = new MarkdownIt({
    html: true,
    breaks: true,
    typographer: true,
  });

  const resolvedInput =
    path.isAbsolute(inputPath) ?
      inputPath
    : path.join(workspaceRoot, inputPath);

  const [raw, css] = await Promise.all([
    fs.readFile(resolvedInput, "utf8"),
    fs.readFile(cssPath, "utf8"),
  ]);

  const pages = splitPages(raw);
  if (pages.length === 0) {
    throw new Error(`${path.basename(resolvedInput)} 没有可渲染内容。`);
  }

  await fs.mkdir(outDir, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1080, height: 1440 },
    deviceScaleFactor: 2,
  });

  try {
    for (let i = 0; i < pages.length; i += 1) {
      const normalized = await normalizeImagePathsAsync(pages[i], workspaceRoot);
      const html = md.render(normalized);
      const document = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <base href="file://${workspaceRoot}/" />
    <style>${css}</style>
  </head>
  <body>
    <main class="page">
      <article class="card">${html}</article>
    </main>
  </body>
</html>`;

      await page.setContent(document, { waitUntil: "networkidle" });
      await page.evaluate(() => {
        const imgs = Array.from(document.images);
        return Promise.all(
          imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((resolve) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            });
          }),
        );
      });
      await page.screenshot({
        path: path.join(outDir, getPageName(i)),
        fullPage: false,
      });
    }
  } finally {
    await browser.close();
  }

  return { pageCount: pages.length, outDir };
}
