# md-to-xhs

将 Markdown 按**单独成行的** `---` 分成多页，渲染为 **1080×1920** 竖版 PNG（适合小红书轮播）。本地图片会在渲染时以内嵌 **data URL** 方式写入 HTML，成品 PNG 不依赖 `file://` 路径。

## 安装（全局，一次）

```bash
cd /path/to/md-to-xhs
npm install
npm link          # 或: npm install -g .
```

本机首次需要安装 Playwright 的 Chromium（每台机器一次即可）：

```bash
npx playwright install chromium
```

## 用法

在**含 `note.md` 与插图**的目录下执行：

```bash
md-to-xhs
```

常用参数：

| 选项 | 说明 |
|------|------|
| `-i, --input` | 输入文件，默认 `note.md` |
| `-o, --out` | 输出目录，默认 `output` |
| `-w, --workspace` | 资源根目录（插图相对路径、`-i` 相对路径均相对此处），默认当前目录 |
| `-c, --css` | 自定义 CSS，默认使用包内 `assets/xhs.css` |

示例：

```bash
md-to-xhs -i post.md -o dist/xhs
md-to-xhs -w ~/projects/foo -i note.md -o ~/projects/foo/out
```

输出文件：`xhs-01.png`, `xhs-02.png`, …

## Markdown 约定

- 分页：正文里用仅包含 `---` 的一行，前后换行，例如：

  ```markdown
  第一页内容

  ---

  第二页内容
  ```

- 插图：与 `-w` 一致的根目录下写相对路径，例如 `![](shot.png)`。

## 版式

编辑包内 `assets/xhs.css` 或传入 `-c` 使用自己的样式。

## 许可

MIT
