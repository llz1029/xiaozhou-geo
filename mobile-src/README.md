# 山水行迹 · 移动端（shanshui-journey）

小洲地理的移动端子应用：React 18 + Vite 的移动端 PWA「山水行迹」，位于小洲地理仓库的 `mobile-src/`。构建产物整体部署到仓库根目录下的 `mobile/`（主站 `/mobile/`），从主站首页的「移动端」入口进入。
本目录只管移动端源码与构建；主站（零构建静态站）的约定见 [`../README.md`](../README.md)。

## 快速开始

Node 20+（当前开发环境 Node 24）。

| 命令 | 作用 |
| --- | --- |
| `npm install` | 安装依赖 |
| `npm run dev` | 本地开发（不注册 Service Worker） |
| `npm run build` / `npm run preview` | 构建 / 预览 `dist` |
| `npm run deploy` | 构建并原子同步到 `../mobile/`（可用 `DEPLOY_OUT` 覆盖目标路径） |
| `npm run images` | 从 `src/images/*.jpg` 原图重新生成 `responsive/<name>-<宽>.jpg` 变体 |
| `npm test` | Vitest 单测（jsdom） |
| `npm run smoke` | Playwright 冒烟：构建 → 预览 → 360×800 手机视口走关键路径（首次需 `npx playwright install chromium`） |
| `npm run lint` / `npm run format` | ESLint / Prettier |

## 目录地图

| 路径 | 说明 |
| --- | --- |
| `src/main.jsx` | 入口：启动屏收起时机、样式加载顺序、生产环境注册 `sw.js` |
| `src/App.jsx` | 唯一状态容器：板块、搜索、收藏/最近/已浏览/进度、浮层接线、撤销提示；向 views 分发数据与回调 |
| `src/views/` | 5 个板块的纯展示组件：Home / Gallery / Rank / Saved / About |
| `src/components/` | DetailSheet（行迹详情浮层）、Lightbox（大图）、SearchSheet（全屏搜索页）、Featured（首页焦点轮播）、Img（响应式图）、TabBar / SiteHeader / SiteFooter、SpotViews（列表行/卡片等零件）、Icons、ErrorBoundary |
| `src/hooks/` | `useOverlayHistory`（浮层 + 浏览器历史）、`useScrollLock`（浮层期间锁页面滚动并还原位置）、`useFocusTrap`、`useSpotShare` |
| `src/lib/` | `route.js`（hash 约定）、`storage.js`（localStorage 键与读写）、`transition.js`（读取过渡时长做关闭兜底） |
| `src/data/spots.js` | 18 条行迹数据 + `categories` + 编辑位 `tickerIds` / `recommendedIds` + `heroImages` |
| `src/images/` | `*.jpg` 原图（只作生成源，不进包）；`responsive/` 变体由 `npm run images` 生成；`index.js` 用 `import.meta.glob` 组装 srcSet |
| `src/styles/` | 样式分工见下表 |
| `public/` | `sw.js`（离线缓存唯一源头）、`manifest.webmanifest`、`icon.svg`；构建时原样拷到 dist 根 |
| `scripts/` | `build-images.mjs`、`deploy-site.mjs`、`smoke.mjs` |
| `index.html` | 页面骨架 + 内联启动屏（`#boot`） |

## 路由与历史约定

- 只有两种地址写进 URL hash：`#/search`（搜索页）与 `#/spot/<id>`（行迹详情）。刷新、分享、从外部打开都靠它们还原。
- 板块切换（tab）不写 hash，用 `history.state.shanshuiTab` 记住；返回键按「关浮层 → 回上一个板块」逐层回退。
- `history.state` 形状：
  - `{ shanshuiTab }` —— 板块记录（切板块、从搜索选地貌、关闭分享链接浮层后的干净状态）
  - `{ shanshuiOverlay, shanshuiTab }` —— 浮层记录；`shanshuiOverlay` 是 `{ type: 'sheet', id, seq }`（`seq` 为详情里上一条/下一条的 id 顺序）或 `{ type: 'lightbox', items, index }`
- 浮层的开启 / 原地替换 / 关闭与 `popstate` 还原集中在 `useOverlayHistory`：`route` 是当前浮层，`exiting` 是正在播关闭动画的那个。
- 板块滚动位置记在内存里（`scrollMemory`）；浮层打开前的滚动位置由 `useScrollLock` 记录，关闭浮层时即时还原（从搜索选地貌时主动放弃还原）。
- 浮层关闭动画以 `transitionend` 为准（`transition.js` 读实际过渡时长做兜底），JS 里不要再手写 CSS 时长。

## 数据契约

- 每条 spot：`id / name / region / category / image / slogan / facts{altitude, season, days, access} / highlights[{label, text}] / paragraphs[]`，可选 `featured: true`（进首页焦点轮播）。
- `categories` 第一项 `'全部'` 是筛选哨兵，其余是地貌名；`spot.category` 必须落在其中。
- `image` 只写名字，对应 `src/images/responsive/<name>-<160|480|960|1200|1600>.jpg`（`npm run images` 从同名原图生成）；找不到时 `imageFor` 返回空 src 并显示占位图——新增行迹前先跑 `npm run images`。
- 编辑位：首页「本期看点」= `tickerIds`、「编辑推荐」= `recommendedIds`（按 id 顺序）；焦点轮播 = `featured` 标记。三者都不依赖 `spots` 数组位置。
- 搜索：`searchableTexts(spot)`（列表字段 + 正文 + 看点「标签：说明」）同时供过滤与摘要使用，口径只有一份。
- 内容双轨：主站 17 篇专题（`../story/`）与本数据各自维护文案，`id` 基本对应（`highway-331`↔`331`、`kunlun-pass`↔`kunlun`、`pinglu-canal`↔`pinglu`），移动端另有 `pinglu-town`（平陆古镇）。

## 样式分工（src/styles）

| 文件 | 覆盖范围 |
| --- | --- |
| base.css | 变量、重置、图片加载状态、`.app` 外壳、页面进度条 |
| chrome.css | 全站通用部件：顶栏、`.btn` 按钮、toast、异常兜底、回到顶部、底部导航、页脚 |
| home.css | 首页：新闻条、焦点轮播 / 焦点列表、区块标题、最近浏览、地貌标签与分布 |
| pages.css | 二级页：列表行、收藏、特别策划、热度榜、页面横幅、图集、空态、关于 |
| search.css | 搜索页 |
| overlays.css | 行迹详情浮层、大图浏览 |
| motion.css | 首屏进入动效、板块切换视图过渡、弱动效偏好 |
| theme-dark.css | 全站深色模式覆盖，必须在所有样式之后加载（main.jsx 最后一个 import） |

## 离线缓存（public/sw.js）

- `public/sw.js` 是离线缓存的唯一源头：`vite.config.js` 的 `serviceWorkerManifest` 插件在构建时把当次版本号与 `dist/assets` 清单注入 `dist/sw.js`，`npm run deploy` 整目录同步到 `../mobile/`。不要在仓库根直接改 `mobile/sw.js`，下次部署会被覆盖。
- 缓存命名：外壳 `shanshui-journey-shell-<版本>`（每次发版轮换，激活时删旧）；哈希资源 `shanshui-journey-assets`（跨版本保留，按清单剪掉已下线的旧资源；安装时预缓存入口 JS/CSS）。
- 策略：导航网络优先并回写离线副本（断网回退到最近一次在线看到的 HTML）；`assets/` 下带哈希资源缓存优先；`icon.svg`、`manifest.webmanifest` 等非哈希文件 stale-while-revalidate。
- 同源缓存查找统一 `ignoreVary: true`（带 CORS 头的服务器会下发 `Vary: Origin`，不忽略会 miss）。改完务必跑 `npm run smoke`（含断网刷新检查）。

## 发布

1. `npm run lint && npm test && npm run smoke`
2. `npm run deploy`（原子替换 `../mobile/`；拷贝失败时旧目录原样保留）
3. 在仓库根确认 `git status` 只多出 `mobile/` 的改动后再提交；移动端产物用内容哈希文件名，不需要跑 `bump-version.js`。
