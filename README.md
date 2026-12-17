# 小洲地理（xiaozhou.geo）

零构建、纯静态的中文地理内容站点：手写 HTML + 原生 JS/CSS，无框架、无打包器，可直接双击或用 `file://` 打开。
`/mobile/` 下是 PWA 应用「山水行迹」的构建产物，源码在本仓库的 `mobile-src/`（React 18 + Vite；命令、目录地图与数据契约见 [`mobile-src/README.md`](mobile-src/README.md)）。

## 目录地图

| 路径 | 说明 |
| --- | --- |
| `index.html` | 首页，**也是站点根路径 `/` 的入口**。服务器默认首页、全站各页导航、sitemap、搜索索引都依赖它，不要改名 |
| `landscape/index.html` | 景观页：中国景观地图（交互在 `js/china-map.js`） |
| `story/<id>/index.html` | 17 篇专题（`331` `danxia` `fuyuan` `huanghe` `karakorum` `karst` `kunlun` `pinglu` `qiangtang` `quanshuigou` `sanjiangyuan` `sichuan` `taihang` `taklamakan` `tibet` `water-town` `wuyuan`） |
| `about/index.html` | 关于我们 |
| `404.html` | 404 页（使用根绝对路径 `/...`） |
| `css/style.css` | 全站样式，手写源码（非编译产物） |
| `js/script.js` | 全站交互单文件，按编号分区：工具函数 / 图片懒加载 / 焦点轮播 / 全站搜索 / 图片灯箱 / 阅读进度 / 主导航 / 滚动入场 / 移动端 UI / Logo 链接。由 `init()` 统一启动 |
| `js/china-map.js` | 景观页地图：阿尔伯斯等积圆锥投影、SVG 省级边界、17 个光点（`SPOTS`）、34 省简介（`PROVINCE_INFO`）、南海诸岛小图 |
| `js/china-map-data.js` | 省级边界数据（303KB 单行，外部数据简化而来，**勿手改**） |
| `js/search-index.js` | 全站搜索索引，**生成物勿手改**，由 `tools/build-meta.js` 生成 |
| `assets/` | 首页/专题/关于使用的图片；`assets/topics/` 是按 `data-topic` + `data-size` 取的专题配图 |
| `mobile/` | 移动端 PWA 构建产物：`index.html`、带哈希的 `assets/`、`manifest.webmanifest`、`icon.svg`，以及构建时注入版本与预缓存清单的 `sw.js`（离线壳缓存按版本轮换）；由 `mobile-src/` 构建同步，**勿手改** |
| `mobile-src/` | 移动端 PWA「山水行迹」源码（独立 Node 子项目：React 18 + Vite + Vitest + Playwright 冒烟），详见 `mobile-src/README.md` |
| `tools/build-meta.js` | 生成 `js/search-index.js` 与 `sitemap.xml` |
| `tools/bump-version.js` | 统一更新静态资源版本号 |
| `tools/check-links.js` | 站内链接 / 资源 / 索引完整性检查（零依赖，失败退出码 1） |
| `docs/legacy/` | 2026-11-22 的全站 QA 报告存档（描述的是地图改版前的「景观图鉴」版本，仅作历史参考） |

## 命名约定

- 导航与页面名统一用「**景观**」指 `landscape/index.html`（对外描述可用"景观地图"）。
- 文章页统一叫「**专题**」，目录是 `story/`；页面 `<title>` 统一带 ` - 小洲地理` 后缀，搜索索引里会去掉该后缀。
- 移动端 PWA 的应用名是「**山水行迹**」，属于小洲地理的子品牌，包名/缓存前缀 `shanshui-*`。
- 图片尺寸键：`data-size=landscape_4_3` → `xxx-4x3.jpg`，`landscape_16_9` → `xxx-16x9.jpg`（见 `TOPIC_SIZE_SUFFIX`）。

## 数据流与单一事实来源

- **搜索**：`js/script.js` 在搜索框首次聚焦/输入时懒加载 `js/search-index.js`（带 `?v=ASSET_VERSION`）；索引由 `tools/build-meta.js` 扫描全部页面生成。
- **版本号**：HTML 里的 `?v=` 与 `js/script.js` 的 `ASSET_VERSION`（同时用于 `search-index.js` 与专题图）是同一个 token，由 `tools/bump-version.js` 统一更新，不要手改单个文件。
- **sitemap**：由 `tools/build-meta.js` 生成，`lastmod` 取页面文件修改时间，勿手改。
- **移动端离线缓存**：`mobile/sw.js` 由 `mobile-src/` 构建时注入 `VERSION` 与 `PRECOACH` 清单；外壳存 `shanshui-journey-shell-<VERSION>`（每次发版轮换），带哈希资源存 `shanshui-journey-assets`（跨版本保留，激活时清理清单外的旧文件）；页面导航网络优先并更新离线副本。

## 常见操作

### 改完 CSS / JS 后发版前

```sh
node tools/bump-version.js 20261218a   # 参数可省略默认当天 YYYYMMDD；与现值相同则不动
node tools/check-links.js              # 必须通过
```

### 新增或修改一篇专题

1. 复制现有 `story/<id>/index.html` 为模板，改 `<title>`、meta、JSON-LD、面包屑、正文与侧栏；
2. 在 `js/china-map.js` 的 `SPOTS` 中补/改对应光点（`id / name / type / lon / lat / p / dx / dy / desc / href`）；
3. 如进首页榜单/推荐卡片，更新 `index.html`；如用 `data-topic` 取图，确认 `assets/topics/<topic>[-4x3|-16x9].jpg` 存在；
4. `node tools/build-meta.js`（重建搜索索引与 sitemap）；
5. `node tools/check-links.js` 通过后提交；页面有改动则先 `bump-version`。

### 提交前检查（可选）

`tools/check-links.js` 可以挂到本地 pre-commit 钩子（钩子不入库，每人本机装一次）：

```sh
printf '#!/bin/sh\nnode tools/check-links.js || exit 1\n' > .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

### 移动端（`/mobile/`）

- 源码在 `mobile-src/`（独立 Node 子项目，有自己的 `package.json`）：命令、目录地图、路由与数据契约、样式分工、离线缓存都见 [`mobile-src/README.md`](mobile-src/README.md)。
- `mobile/` 下全部文件（含 `mobile/sw.js`）都是 `mobile-src/` 的构建产物：在 `mobile-src/` 里执行 `npm run deploy` 原子同步，`sw.js` 里的 `VERSION` / `PRECOACH` 占位符由 `mobile-src/vite.config.js` 的插件在构建时替换。不要手改 `mobile/sw.js`，改动会被下次同步覆盖。
- 移动端产物使用内容哈希文件名，不需要跑 `bump-version.js`；`tools/` 的扫描脚本会把 `mobile-src/` 排除在外。
