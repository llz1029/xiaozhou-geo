// 只做两件事：发版时立刻拿到新的 HTML，断网时还能打开已经浏览过的页面与图片。
// 离线缓存的唯一源头是本文件（构建产物 dist/sw.js 与主站 mobile/sw.js 都由这里生成），改完跑 npm run smoke 回归
// 构建时 vite.config.js 的插件会把下面两个占位符换掉：
// - VERSION 让外壳缓存随每次发版轮换，旧版本缓存自动清掉
// - PRECOACH 是本次构建的全部哈希资源清单；清单之外的旧资源在激活时清理，
//   内容没变的图片文件名（哈希）不变，所以能继续命中缓存、不必重新下载
const VERSION = 'mxr5k72n'
const PRECOACH = ["./assets/danxia-1200-cqU0_P9K.jpg","./assets/danxia-160-BjBW_96L.jpg","./assets/danxia-480-B5RiEeP6.jpg","./assets/danxia-960-V59B2kXR.jpg","./assets/fuyuan-160-Cxl8h5Wx.jpg","./assets/fuyuan-480-geWdZhNW.jpg","./assets/fuyuan-960-B9Wby8FU.jpg","./assets/hero-331-1200-ie37_ZzF.jpg","./assets/hero-331-160-UFAdP_R7.jpg","./assets/hero-331-1600-DnbhQFJY.jpg","./assets/hero-331-480-BX510rNG.jpg","./assets/hero-331-960-Dqcp10se.jpg","./assets/hero-kunlun-1200-BpxDo_UB.jpg","./assets/hero-kunlun-160-DzcexbkZ.jpg","./assets/hero-kunlun-1600-DMFqvW8e.jpg","./assets/hero-kunlun-480-Vd0fYroX.jpg","./assets/hero-kunlun-960-CR3RQiXz.jpg","./assets/hero-pinglu-1200-DRk4ehWb.jpg","./assets/hero-pinglu-160-b_aV9_gc.jpg","./assets/hero-pinglu-1600-B4UAZ2HZ.jpg","./assets/hero-pinglu-480-DZU_b56A.jpg","./assets/hero-pinglu-960-D3tjROxY.jpg","./assets/hero-quanshuigou-1200-DlpLw1BS.jpg","./assets/hero-quanshuigou-160-CycIyVeF.jpg","./assets/hero-quanshuigou-1600-THH-XY4E.jpg","./assets/hero-quanshuigou-480-KGWh_YXA.jpg","./assets/hero-quanshuigou-960-hq9ZkXiv.jpg","./assets/huanghe-160-B4OHq2cF.jpg","./assets/huanghe-480-kw6ixoMk.jpg","./assets/huanghe-960-Co-K7q0p.jpg","./assets/index-D8jbqlSw.js","./assets/index-DkWnsCg2.css","./assets/karakorum-160-CqEyVyBF.jpg","./assets/karakorum-480-BCrG2E4t.jpg","./assets/karakorum-960-DRqAl0TH.jpg","./assets/karst-1200-B3uoDfdc.jpg","./assets/karst-160-CaaTwfA9.jpg","./assets/karst-480-CE_1QQ_2.jpg","./assets/karst-960-Bf_Y4CJr.jpg","./assets/kunlun-pass-160-DiYUAM3D.jpg","./assets/kunlun-pass-480-CaH3xiWa.jpg","./assets/kunlun-pass-960-C1kHfCgu.jpg","./assets/pinglu-town-160-BuidybQP.jpg","./assets/pinglu-town-480-CePKmCaK.jpg","./assets/pinglu-town-960-DWn5GACY.jpg","./assets/qiangtang-160-JTw9HVJW.jpg","./assets/qiangtang-480-B-XANm6m.jpg","./assets/qiangtang-960-DevqU04n.jpg","./assets/quanshuigou-ice-160-Ba0CnDQs.jpg","./assets/quanshuigou-ice-480-D-XFJpPb.jpg","./assets/quanshuigou-ice-960-C2AbeIKA.jpg","./assets/sanjiangyuan-160-CVsL0-jo.jpg","./assets/sanjiangyuan-480-BUycbU7I.jpg","./assets/sanjiangyuan-960-BNdY3ypb.jpg","./assets/sichuan-160-BQcllO1C.jpg","./assets/sichuan-480-D-ZSIc-w.jpg","./assets/sichuan-960-Ba-ukFDk.jpg","./assets/taihang-160-BX1ACTl1.jpg","./assets/taihang-480-BYbpAQZK.jpg","./assets/taihang-960-DCEZVW75.jpg","./assets/taklamakan-160-sLb_foYn.jpg","./assets/taklamakan-480-CgLot7TB.jpg","./assets/taklamakan-960-CqLLeCjC.jpg","./assets/tibet-160-By35xbV9.jpg","./assets/tibet-480-BN1lbWs-.jpg","./assets/tibet-960-DvfeQHvw.jpg","./assets/water-town-1200-DU_qQ1VA.jpg","./assets/water-town-160-kfm_aYct.jpg","./assets/water-town-480-ZpQMKGRe.jpg","./assets/water-town-960-DBH2NcWz.jpg","./assets/wuyuan-160-BB20ayV0.jpg","./assets/wuyuan-480-WqDGEuzS.jpg","./assets/wuyuan-960-fT4unt3Q.jpg"]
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
