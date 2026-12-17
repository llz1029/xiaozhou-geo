import { build, preview } from 'vite'
import { chromium } from 'playwright'

// 冒烟测试：先构建，再用预览服务起站点，用无头浏览器按手机视口走关键路径。
// 覆盖 jsdom 测不到的浏览器行为：窄屏详情溢出、浮层滚动还原、历史返回、续读位置、离线缓存。
// 运行：npm run smoke（首次需执行 npx playwright install chromium 下载无头浏览器）

const PORT = 4179
const results = []

function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok) })
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || !detail ? '' : ` — ${detail}`}`)
}

const wait = (page, ms) => page.waitForTimeout(ms)

const snap = (page) =>
  page.evaluate(() => ({
    hash: location.hash,
    state: history.state,
    scrollY: Math.round(scrollY),
    tab: document.querySelector('.tab.is-active')?.textContent.trim() || '',
    sheet: document.querySelector('.sheet-title')?.textContent || null,
    search: Boolean(document.querySelector('.search')),
    query: document.querySelector('.search-box input')?.value || '',
    bodyPos: getComputedStyle(document.body).position,
  }))

const scrollToY = (page, y) => page.evaluate((y) => window.scrollTo(0, y), y)

await build({ logLevel: 'warn' })
const server = await preview({ preview: { port: PORT, host: '127.0.0.1' }, logLevel: 'warn' })
const base = server.resolvedUrls.local[0]

let browser
try {
  browser = await chromium.launch()
} catch (error) {
  console.error('无法启动 Chromium，请先执行：npx playwright install chromium')
  console.error(error.message)
  await server.httpServer.close()
  process.exit(1)
}

async function open(url = base) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(url, { waitUntil: 'load' })
  await wait(page, 1900)
  return { context, page, errors }
}

try {
  // 1. 窄屏详情页：不横向溢出，顶栏按钮常驻且在屏内
  {
    const { context, page, errors } = await open()
    await page.evaluate(() => document.querySelector('#home-content .rows .row-main').click())
    await wait(page, 500)
    const layout = await page.evaluate(() => {
      const scroller = document.querySelector('.sheet-scroll')
      const close = document.querySelector('.sheet-top .sheet-close').getBoundingClientRect()
      const share = document.querySelector('.sheet-top .sheet-share').getBoundingClientRect()
      return {
        overflow: scroller.scrollWidth - innerWidth,
        inTopBar: !document.querySelector('.sheet-scroll .sheet-close'),
        buttonsInside: close.left >= 0 && close.right <= innerWidth && share.left >= 0,
      }
    })
    check('详情页在 360px 屏不横向溢出', layout.overflow <= 0, `溢出 ${layout.overflow}px`)
    check('关闭/分享按钮在顶栏且在屏内', layout.inTopBar && layout.buttonsInside)

    await page.evaluate(() => {
      const node = document.querySelector('.sheet-scroll')
      node.scrollTop = node.scrollHeight
    })
    await wait(page, 500)
    const lifted = await page.evaluate(() => {
      const top = document.querySelector('.sheet-top')
      const rect = top.querySelector('.sheet-close').getBoundingClientRect()
      return {
        lifted: top.classList.contains('is-lifted'),
        visible: rect.top >= 0 && rect.bottom <= innerHeight,
      }
    })
    check('正文滚到底后顶栏按钮仍可见并切成浅色底', lifted.lifted && lifted.visible)
    await page.evaluate(() => document.querySelector('.sheet-close').click())
    // 退场以 transitionend 为准（0.36s 过渡），留足卸载时间
    await wait(page, 700)
    check('点顶栏关闭按钮能关掉详情', (await snap(page)).sheet === null)
    check('首页无脚本错误', errors.length === 0, errors.join('; '))
    await context.close()
  }

  // 2. 关闭详情：即时还原滚动位置（脚本滚动到 600 后打开再关闭）
  {
    const { context, page } = await open()
    await scrollToY(page, 600)
    await wait(page, 100)
    await page.evaluate(() => document.querySelector('#home-content .rows .row-main').click())
    await wait(page, 500)
    await page.evaluate(() => document.querySelector('.sheet-close').click())
    await wait(page, 80)
    const state = await snap(page)
    check(
      '关闭详情后即时回到原滚动位置',
      state.scrollY === 600 && state.bodyPos === 'static',
      `scrollY=${state.scrollY} body=${state.bodyPos}`,
    )
    await context.close()
  }

  // 3. 详情内“下一条”后再关闭：不丢原位置
  {
    const { context, page } = await open()
    await scrollToY(page, 500)
    await wait(page, 100)
    await page.evaluate(() => document.querySelector('#home-content .rows .row-main').click())
    await wait(page, 500)
    await page.evaluate(() => document.querySelectorAll('.sheet-actions .act')[2].click())
    await wait(page, 400)
    const next = await snap(page)
    await page.evaluate(() => document.querySelector('.sheet-close').click())
    await wait(page, 80)
    const closed = await snap(page)
    check(
      '详情里“下一条”后再关闭仍还原到原位置',
      next.hash === '#/spot/pinglu-canal' && closed.scrollY === 500,
      `next=${next.hash} scrollY=${closed.scrollY}`,
    )
    await context.close()
  }

  // 4. 大图翻页后再关闭：不丢原位置
  {
    const { context, page } = await open()
    await page.locator('.tabbar .tab').nth(1).click()
    await wait(page, 600)
    await scrollToY(page, 420)
    await wait(page, 100)
    await page.evaluate(() => document.querySelectorAll('.grid .card-media')[2].click())
    await wait(page, 500)
    await page.keyboard.press('ArrowRight')
    await wait(page, 300)
    await page.evaluate(() => document.querySelector('.lb-close').click())
    await wait(page, 80)
    const state = await snap(page)
    check('大图翻页后关闭仍还原到原位置', state.scrollY === 420, `scrollY=${state.scrollY}`)
    await context.close()
  }

  // 5. 首页“按地貌逛”→ 图集：补历史记录，返回键回首页并还原位置
  {
    const { context, page } = await open()
    await scrollToY(page, 300)
    await wait(page, 100)
    await page.evaluate(() => document.querySelector('.tags .tag-item').click())
    await wait(page, 500)
    const gallery = await snap(page)
    await page.goBack()
    await wait(page, 500)
    const back = await snap(page)
    check(
      '首页按地貌进图集后返回键回到首页',
      gallery.tab.includes('图集') &&
        gallery.state?.shanshuiTab === 'gallery' &&
        back.tab.includes('首页') &&
        back.scrollY === 300,
      JSON.stringify({ tab: gallery.tab, back: back.tab, scrollY: back.scrollY }),
    )
    await context.close()
  }

  // 6. 搜索里选地貌：原位替换搜索记录，返回键回到搜索前的板块
  {
    const { context, page } = await open()
    await scrollToY(page, 250)
    await wait(page, 100)
    await page.evaluate(() => document.querySelector('.header-search').click())
    await wait(page, 400)
    await page.evaluate(() =>
      document.querySelectorAll('.search-body .hotwords')[1].querySelector('.chip').click(),
    )
    await wait(page, 500)
    const picked = await snap(page)
    await page.goBack()
    await wait(page, 500)
    const back = await snap(page)
    check(
      '搜索里选地貌后返回键回到搜索前的板块',
      !picked.search &&
        picked.tab.includes('图集') &&
        !picked.hash &&
        back.tab.includes('首页') &&
        back.scrollY === 250,
      JSON.stringify({ picked: picked.tab, back: back.tab, scrollY: back.scrollY }),
    )
    await context.close()
  }

  // 7. 搜索 → 结果详情 → 返回：回到搜索并保留关键词，再返回回首页
  {
    const { context, page } = await open()
    await page.evaluate(() => document.querySelector('.header-search').click())
    await wait(page, 400)
    await page.evaluate(() => {
      const input = document.querySelector('.search-box input')
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      setter.call(input, '丹霞')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await wait(page, 300)
    await page.evaluate(() => document.querySelector('.search-body .row-main').click())
    await wait(page, 500)
    const opened = await snap(page)
    await page.goBack()
    await wait(page, 500)
    const backToSearch = await snap(page)
    await page.goBack()
    await wait(page, 500)
    const backHome = await snap(page)
    check(
      '搜索→详情→返回回到搜索并保留关键词，再返回回首页',
      opened.sheet === '张掖彩色丘陵' &&
        backToSearch.search &&
        backToSearch.query === '丹霞' &&
        !backHome.search &&
        !backHome.sheet &&
        backHome.hash === '',
      JSON.stringify({
        sheet: opened.sheet,
        query: backToSearch.query,
        hash: backHome.hash,
      }),
    )
    await context.close()
  }

  // 8. 刷新后关闭详情：历史状态干净，前进不再唤起详情
  {
    const { context, page } = await open()
    await page.evaluate(() => document.querySelector('#home-content .rows .row-main').click())
    await wait(page, 500)
    await page.reload({ waitUntil: 'load' })
    await wait(page, 1400)
    const reloaded = await snap(page)
    await page.evaluate(() => document.querySelector('.sheet-close').click())
    await wait(page, 500)
    const closed = await snap(page)
    await page.goBack()
    await wait(page, 400)
    await page.goForward()
    await wait(page, 400)
    const forward = await snap(page)
    check(
      '刷新后关闭详情：历史状态干净，前进不再唤起详情',
      reloaded.sheet === '331国道' && !closed.state?.shanshuiOverlay && !forward.sheet,
      JSON.stringify({ reloaded: reloaded.sheet, state: closed.state, forward: forward.sheet }),
    )
    await context.close()
  }

  // 9. 续读位置：重开已读行迹回到上次阅读位置，且不被焦点冲掉
  {
    const { context, page } = await open()
    await page.evaluate(() => {
      const rows = document.querySelectorAll('#home-content .rows .row-main')
      rows[rows.length - 1].click()
    })
    await wait(page, 500)
    await page.evaluate(() => {
      const node = document.querySelector('.sheet-scroll')
      node.scrollTop = node.scrollHeight
    })
    await wait(page, 1100)
    await page.evaluate(() => document.querySelector('.sheet-close').click())
    await wait(page, 700)
    await page.evaluate(() => document.querySelector('#home-content .recent .recent-body').click())
    await wait(page, 1000)
    const resume = await page.evaluate(() => {
      const node = document.querySelector('.sheet-scroll')
      return {
        resume: Boolean(document.querySelector('.sheet-resume')),
        top: Math.round(node.scrollTop),
        max: node.scrollHeight - node.clientHeight,
      }
    })
    check(
      '重开已读行迹回到上次阅读位置',
      resume.resume && resume.max > 0 && resume.top >= resume.max - 2,
      JSON.stringify(resume),
    )
    await context.close()
  }

  // 10. Service Worker：两类缓存就绪，断网刷新仍能打开页面
  {
    const { context, page } = await open()
    // ready 在注册失败时永远不会兑现，这里限时等待避免冒烟卡死
    const ready = await Promise.race([
      page.evaluate(() => navigator.serviceWorker.ready.then(() => true)),
      wait(page, 8000).then(() => false),
    ])
    check('Service Worker 注册并激活', ready)
    await wait(page, 600)
    const sw = await page.evaluate(async () => {
      const keys = await caches.keys()
      const shellKey = keys.find((key) => key.includes('-shell-'))
      const assetsKey = keys.find((key) => key.endsWith('-assets'))
      return {
        controlled: Boolean(navigator.serviceWorker.controller),
        keys,
        shellKeys: shellKey ? (await (await caches.open(shellKey)).keys()).length : 0,
        assetKeys: assetsKey ? (await (await caches.open(assetsKey)).keys()).length : 0,
      }
    })
    check(
      'Service Worker 接管页面并建好外壳与哈希资源缓存',
      sw.controlled && sw.shellKeys >= 1 && sw.assetKeys > 0,
      JSON.stringify(sw),
    )
    let offlineOk = false
    let offlineDetail = ''
    await context.setOffline(true)
    try {
      await page.reload({ waitUntil: 'load', timeout: 10000 })
      await wait(page, 1600)
      const offline = await page.evaluate(() => ({
        hero: Boolean(document.querySelector('.app .hero')),
        title: document.title,
      }))
      offlineOk = offline.hero
      offlineDetail = JSON.stringify(offline)
    } catch (error) {
      offlineDetail = error.message
    }
    await context.setOffline(false)
    check('断网刷新仍能从缓存打开页面', offlineOk, offlineDetail)
    await context.close()
  }
} finally {
  await browser.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}

const failed = results.filter((item) => !item.ok)
console.log(`\n${results.length - failed.length}/${results.length} 项通过`)
process.exit(failed.length ? 1 : 0)
