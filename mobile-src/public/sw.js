// 只做两件事：发版时立刻拿到新的 HTML，断网时还能打开已经浏览过的页面与图片。
// 离线缓存的唯一源头是本文件（构建产物 dist/sw.js 与主站 mobile/sw.js 都由这里生成），改完跑 npm run smoke 回归
// 构建时 vite.config.js 的插件会把下面两个占位符换掉：
// - VERSION 让外壳缓存随每次发版轮换，旧版本缓存自动清掉
// - PRECOACH 是本次构建的全部哈希资源清单；清单之外的旧资源在激活时清理，
//   内容没变的图片文件名（哈希）不变，所以能继续命中缓存、不必重新下载
const VERSION = '__SW_VERSION__'
const PRECOACH = __SW_ASSETS__
const PREFIX = 'shanshui-journey-'
const SHELL_CACHE = `${PREFIX}shell-${VERSION}`
const ASSET_CACHE = `${PREFIX}assets`
const SHELL = ['./', './index.html']
const CORE = PRECOACH.filter((path) => /\.(js|css)$/.test(path))
const ASSETS_BASE = new URL('./assets/', self.location).pathname

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)),
      // 脚本与样式只有几百 KB，安装时一并缓存，首次访问后断网也能打开页面
      caches.open(ASSET_CACHE).then((cache) => cache.addAll(CORE)),
    ]).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  const keep = new Set(PRECOACH.map((path) => new URL(path, self.location).href))
  event.waitUntil(
    Promise.all([
      // 旧版本的外壳缓存与历史遗留缓存一并清掉
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith(PREFIX) && key !== ASSET_CACHE && key !== SHELL_CACHE)
              .map((key) => caches.delete(key)),
          ),
        ),
      // 哈希资源缓存跨版本保留没变的文件，只清理本次构建里已不存在的
      caches
        .open(ASSET_CACHE)
        .then((cache) =>
          cache
            .keys()
            .then((requests) =>
              Promise.all(
                requests
                  .filter((request) => !keep.has(request.url))
                  .map((request) => cache.delete(request)),
              ),
            ),
        ),
    ]).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  // 页面走网络优先，保证每次发版都能拿到新 HTML；成功时顺手更新离线副本
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(SHELL_CACHE).then((cache) => cache.put('./index.html', copy))
          }
          return response
        })
        .catch(() => caches.match('./index.html', { ignoreVary: true })),
    )
    return
  }

  // 带哈希的静态资源不会变，缓存优先
  if (new URL(request.url).pathname.startsWith(ASSETS_BASE)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(request, { ignoreVary: true }).then((hit) => {
          if (hit) return hit
          return fetch(request).then((response) => {
            if (response.ok) cache.put(request, response.clone())
            return response
          })
        }),
      ),
    )
    return
  }

  // 图标、清单等不带哈希的文件：先用缓存、后台更新，下次打开就是新版本
  event.respondWith(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.match(request).then((hit) => {
        const update = fetch(request).then((response) => {
          if (response.ok) cache.put(request, response.clone())
          return response
        })
        if (hit) {
          event.waitUntil(update.catch(() => undefined))
          return hit
        }
        return update
      }),
    ),
  )
})
