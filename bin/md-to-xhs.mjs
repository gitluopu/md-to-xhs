#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { renderSlides } from "../lib/render.mjs";

const pkgDir = path.dirname(fileURLToPath(import.meta.url));
const themesDir = path.join(pkgDir, "..", "assets", "themes");
const defaultCss = path.join(pkgDir, "..", "assets", "xhs.css");

const THEMES = {
  default:  defaultCss,
  dark:     path.join(themesDir, "dark.css"),
  cream:    path.join(themesDir, "cream.css"),
  gradient: path.join(themesDir, "gradient.css"),
  minimal:  path.join(themesDir, "minimal.css"),
};

function printHelp() {
  console.log(`md-to-xhs — Markdown（\\n---\\n 分页）→ 小红书竖版 PNG（1080×1920）

用法:
  md-to-xhs [选项]

选项:
  -i, --input <file>    输入 Markdown（默认 note.md）
  -o, --out <dir>       输出目录（默认 output）
  -w, --workspace <dir> 资源根目录：插图相对路径、输入相对路径均相对此目录（默认当前工作目录）
  -t, --theme <name>    内置主题（默认 default）
  -c, --css <file>      自定义样式（优先级高于 -t）
  -h, --help            显示本说明

内置主题:
  default   白色简洁（默认）
  dark      暗黑科技
  cream     奶油暖调
  gradient  渐变活力
  minimal   极简黑白

示例:
  md-to-xhs
  md-to-xhs -t dark
  md-to-xhs -i post.md -o dist/xhs -t cream
  md-to-xhs -w ./my-note -i note.md -o ./my-note/out -t gradient

首次安装后请执行一次（本机全局只需一次）:
  npx playwright install chromium
`);
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      input:     { type: "string",  short: "i", default: "note.md" },
      out:       { type: "string",  short: "o", default: "output" },
      workspace: { type: "string",  short: "w", default: process.cwd() },
      theme:     { type: "string",  short: "t", default: "default" },
      css:       { type: "string",  short: "c" },
      help:      { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help || positionals[0] === "help") {
    printHelp();
    process.exit(0);
  }

  const workspaceRoot = path.resolve(values.workspace);
  const inputPath = values.input;
  const outDir = path.isAbsolute(values.out) ?
    values.out
  : path.join(workspaceRoot, values.out);

  // -c 优先；否则按 -t 查内置主题表
  let cssPath;
  if (values.css) {
    cssPath = path.isAbsolute(values.css)
      ? values.css
      : path.join(workspaceRoot, values.css);
  } else {
    const themeName = values.theme;
    if (!THEMES[themeName]) {
      console.error(`未知主题 "${themeName}"，可选：${Object.keys(THEMES).join(", ")}`);
      process.exit(1);
    }
    cssPath = THEMES[themeName];
  }

  const { pageCount } = await renderSlides({
    workspaceRoot,
    inputPath,
    outDir,
    cssPath,
  });

  console.log(`已生成 ${pageCount} 张图片 → ${outDir}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
