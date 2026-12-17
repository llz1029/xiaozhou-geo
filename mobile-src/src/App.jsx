import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import DetailSheet from './components/DetailSheet.jsx'
import SearchSheet from './components/SearchSheet.jsx'
import Lightbox from './components/Lightbox.jsx'
import SiteHeader from './components/SiteHeader.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import TabBar from './components/TabBar.jsx'
import { IconChevronDown } from './components/Icons.jsx'
import HomeView from './views/HomeView.jsx'
import GalleryView from './views/GalleryView.jsx'
import RankView from './views/RankView.jsx'
import SavedView from './views/SavedView.jsx'
import AboutView from './views/AboutView.jsx'
import { categories, recommendedIds, spots, tickerIds } from './data/spots.js'
import useOverlayHistory from './hooks/useOverlayHistory.js'
import useScrollLock from './hooks/useScrollLock.js'
import { STORAGE_KEYS, readList, readMap, writeJson } from './lib/storage.js'
import { SEARCH_HASH, baseUrl, isSearchRoute } from './lib/route.js'

const RECENT_LIMIT = 8
const hasSpot = (id) => spots.some((spot) => spot.id === id)
const spotsById = (ids) => ids.map((id) => spots.find((spot) => spot.id === id)).filter(Boolean)

const LIST_FIELDS = ['name', 'region', 'category', 'slogan']

// 可搜索文本：列表字段 + 正文 + 看点；看点统一成「标签：说明」口径，过滤与摘要共用，避免两处拼法不一致
function searchableTexts(spot) {
  return [
    ...LIST_FIELDS.map((field) => spot[field]),
    ...spot.paragraphs,
    ...(spot.highlights || []).map((item) => `${item.label}：${item.text}`),
  ]
}

// 命中正文/看点时，取一小段原文作为结果摘要，让用户知道为什么搜到了它
function findSnippet(spot, keyword) {
  if (LIST_FIELDS.some((field) => spot[field].includes(keyword))) return ''
  const text = searchableTexts(spot).find((item) => item.includes(keyword))
  if (!text) return ''
  const at = text.indexOf(keyword)
  const start = Math.max(0, at - 12)
  const end = Math.min(text.length, at + keyword.length + 12)
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
}

export default function App() {
  const [tab, setTab] = useState('home')
  const [category, setCategory] = useState('全部')
  const tabRef = useRef(tab)
  tabRef.current = tab
  // 浮层（详情/大图）的状态与浏览器历史都收在 useOverlayHistory 里
  const {
    route,
    exiting,
    routeRef,
    show: pushOverlay,
    replace: replaceOverlayRoute,
    close: closeOverlayRoute,
    applyPop,
    syncFromHash,
    clearExiting,
  } = useOverlayHistory(hasSpot)
  const [savedSort, setSavedSort] = useState('time')
  const [footerOpen, setFooterOpen] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [searchOpen, setSearchOpen] = useState(() => isSearchRoute())
  const [query, setQuery] = useState('')
  const [saved, setSaved] = useState(() => readList(STORAGE_KEYS.saved))
  const [recent, setRecent] = useState(() => readList(STORAGE_KEYS.recent))
  const [visited, setVisited] = useState(() => readList(STORAGE_KEYS.visited))
  const [progress, setProgress] = useState(() => readMap(STORAGE_KEYS.progress))
  const [scrolled, setScrolled] = useState(false)
  const [entering, setEntering] = useState(true)
  const [tickerOpen, setTickerOpen] = useState(() => {
    try {
      return window.sessionStorage.getItem(STORAGE_KEYS.ticker) !== '1'
    } catch {
      return true
    }
  })
  const [pageRatio, setPageRatio] = useState(0)
  const [showToTop, setShowToTop] = useState(false)
  const [toast, setToast] = useState(null)
  const scrollMemory = useRef({})
  const lbMemory = useRef({})
  const lbEntry = useRef(0)
  const lbFromGallery = useRef(false)
  const searchPushed = useRef(false)
  const toastTimer = useRef(0)

  // 浮层会话只在“有无浮层”切换时加锁/解锁一次；lockedScroll 记录锁定前的滚动位置
  const overlayOpen = Boolean(route) || searchOpen
  const lockedScroll = useScrollLock(overlayOpen)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8)
      setShowToTop(window.scrollY > 640)
      const max = document.documentElement.scrollHeight - window.innerHeight
      setPageRatio(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [tab])

  useEffect(() => {
    writeJson(STORAGE_KEYS.saved, saved)
    writeJson(STORAGE_KEYS.recent, recent)
    writeJson(STORAGE_KEYS.visited, visited)
    writeJson(STORAGE_KEYS.progress, progress)
  }, [saved, recent, visited, progress])

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  // 浮层与板块都进历史：系统返回键先关浮层，再回上一个板块
  const showOverlay = useCallback((next) => pushOverlay(next, tabRef.current), [pushOverlay])
  const replaceOverlay = useCallback(
    (next) => replaceOverlayRoute(next, tabRef.current),
    [replaceOverlayRoute],
  )
  const closeOverlay = useCallback(() => closeOverlayRoute(tabRef.current), [closeOverlayRoute])

  useEffect(() => {
    const onPop = (event) => {
      const nextTab = event.state?.shanshuiTab || 'home'
      if (nextTab !== tabRef.current) {
        scrollMemory.current[tabRef.current] = lockedScroll.current || window.scrollY
        setTab(nextTab)
      }
      applyPop(event.state?.shanshuiOverlay || null)
      setSearchOpen(isSearchRoute())
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [applyPop, lockedScroll])

  useEffect(() => {
    const onHashChange = () => {
      setSearchOpen(isSearchRoute())
      syncFromHash()
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [syncFromHash])

  // 记住每个地貌分类在大图里停留的位置，下次从同一张卡片进入时接着看
  useEffect(() => {
    if (route?.type !== 'lightbox' || !lbFromGallery.current) return
    lbMemory.current[category] = { entry: lbEntry.current, index: route.index }
  }, [route, category])

  const changeTab = (next) => {
    if (next === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    scrollMemory.current[tab] = window.scrollY
    window.history.pushState({ shanshuiTab: next }, '')
    const apply = () => {
      window.scrollTo(0, 0)
      setTab(next)
    }
    // 用浏览器原生视图过渡做整屏淡化，旧画面留在底层，新板块在其上淡入
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduceMotion) {
      apply()
      return
    }
    document.startViewTransition(() => {
      flushSync(apply)
    })
  }

  // 首屏的进入动效只播放一次，切换板块时不再从透明淡入
  useEffect(() => {
    const timer = window.setTimeout(() => setEntering(false), 1800)
    return () => window.clearTimeout(timer)
  }, [])

  // 切换板块后在绘制前恢复各自的滚动位置，避免先按旧位置绘制一帧
  const firstTabRender = useRef(true)
  useLayoutEffect(() => {
    if (firstTabRender.current) {
      firstTabRender.current = false
      return
    }
    window.scrollTo(0, scrollMemory.current[tab] || 0)
  }, [tab])

  const markViewed = useCallback((id) => {
    setRecent((list) => [id, ...list.filter((item) => item !== id)].slice(0, RECENT_LIMIT))
    setVisited((list) => (list.includes(id) ? list : [id, ...list]))
  }, [])

  const saveProgress = useCallback((id, ratio) => {
    setProgress((map) => ({ ...map, [id]: Math.round(ratio * 100) / 100 }))
  }, [])

  const openSpot = useCallback(
    (id, seq) => {
      markViewed(id)
      showOverlay({ type: 'sheet', id, seq: (seq || spots).map((spot) => spot.id) })
    },
    [markViewed, showOverlay],
  )

  // 先切换界面再同步地址，避免地址变更被拦截时点击没有反应
  const openSearch = () => {
    if (searchOpen) return
    setSearchOpen(true)
    if (isSearchRoute()) return
    try {
      searchPushed.current = true
      window.history.pushState({ shanshuiTab: tabRef.current }, '', SEARCH_HASH)
    } catch {
      searchPushed.current = false
    }
  }

  // 搜索页作为独立页面：返回键走浏览器历史，直接打开时退回首页
  const closeSearch = () => {
    setSearchOpen(false)
    if (!isSearchRoute()) return
    if (searchPushed.current) {
      window.history.back()
      return
    }
    try {
      window.history.replaceState(null, '', baseUrl())
    } catch {
      /* 地址不可写时仅关闭界面 */
    }
  }

  const toggleSave = (id) => {
    setSaved((list) => (list.includes(id) ? list.filter((item) => item !== id) : [id, ...list]))
  }

  // 删掉的东西先留一条可撤销的提示，误触不至于找不回来
  const showToast = useCallback((message, undo) => {
    window.clearTimeout(toastTimer.current)
    setToast({ message, undo })
    toastTimer.current = window.setTimeout(() => setToast(null), 4000)
  }, [])

  const runUndo = () => {
    toast?.undo?.()
    window.clearTimeout(toastTimer.current)
    setToast(null)
  }

  const removeSaved = (id) => {
    const index = saved.indexOf(id)
    if (index < 0) return
    const name = spots.find((spot) => spot.id === id)?.name
    setSaved((list) => list.filter((item) => item !== id))
    showToast(`已取消收藏${name ? `「${name}」` : ''}`, () => {
      setSaved((list) => {
        if (list.includes(id)) return list
        const next = [...list]
        next.splice(Math.min(index, next.length), 0, id)
        return next
      })
    })
  }

  const clearRecent = () => {
    if (!recent.length) return
    const backup = recent
    setRecent([])
    showToast('已清空最近浏览', () => setRecent(backup))
  }

  const reopenTicker = () => {
    setTickerOpen(true)
    try {
      window.sessionStorage.removeItem(STORAGE_KEYS.ticker)
    } catch {
      /* 本地存储不可用时仅展开 */
    }
  }

  const dismissTicker = () => {
    setTickerOpen(false)
    try {
      window.sessionStorage.setItem(STORAGE_KEYS.ticker, '1')
    } catch {
      /* 本地存储不可用时静默降级 */
    }
  }

  const clearReadingData = () => {
    setRecent([])
    setVisited([])
    setProgress({})
    setClearing(false)
  }

  const categoryItems = useMemo(
    () =>
      categories
        .filter((name) => name !== '全部')
        .map((name) => ({ name, count: spots.filter((spot) => spot.category === name).length })),
    [],
  )

  const gallerySpots = useMemo(
    () => (category === '全部' ? spots : spots.filter((spot) => spot.category === category)),
    [category],
  )

  // 首页「本期看点」「编辑推荐」的条目与顺序由 spots.js 的编辑位 id 列表决定，不依赖数组位置
  const tickerItems = useMemo(() => spotsById(tickerIds), [])
  const recommendedSpots = useMemo(() => spotsById(recommendedIds), [])

  const searchResults = useMemo(() => {
    const keyword = query.trim()
    if (!keyword) return []
    return spots
      .filter((spot) => searchableTexts(spot).some((text) => text.includes(keyword)))
      .map((spot) => {
        const snippet = findSnippet(spot, keyword)
        return snippet ? { ...spot, snippet } : spot
      })
  }, [query])

  // route 与 exiting 合起来决定渲染哪个浮层：exiting 用来播完关闭动画
  const sheetRoute = route?.type === 'sheet' ? route : exiting?.type === 'sheet' ? exiting : null
  const lbRoute = route?.type === 'lightbox' ? route : exiting?.type === 'lightbox' ? exiting : null
  const sheetOpen = route?.type === 'sheet'
  const sheetSpot = sheetRoute ? spots.find((spot) => spot.id === sheetRoute.id) || null : null
  const activeSeq = sheetRoute?.seq?.length ? sheetRoute.seq : spots.map((spot) => spot.id)
  const sheetIndex = sheetSpot ? activeSeq.indexOf(sheetSpot.id) : -1
  const savedSpots = useMemo(() => {
    const list = spotsById(saved)
    if (savedSort === 'category') {
      return [...list].sort(
        (a, b) => categories.indexOf(a.category) - categories.indexOf(b.category),
      )
    }
    return list
  }, [saved, savedSort])
  const recentSpots = spotsById(recent)
  const visitedSet = useMemo(() => new Set(visited), [visited])
  const savedSet = useMemo(() => new Set(saved), [saved])

  const stepSheet = (offset) => {
    const next = spots.find((spot) => spot.id === activeSeq[sheetIndex + offset])
    if (!next) return
    markViewed(next.id)
    replaceOverlay({ type: 'sheet', id: next.id, seq: activeSeq })
  }

  const openLightbox = (items, index) => {
    lbFromGallery.current = false
    showOverlay({ type: 'lightbox', items, index })
  }

  const openGalleryLightbox = (index) => {
    const memo = lbMemory.current[category]
    const start =
      memo && memo.entry === index ? Math.min(memo.index, gallerySpots.length - 1) : index
    lbEntry.current = index
    lbFromGallery.current = true
    showOverlay({ type: 'lightbox', items: gallerySpots, index: start })
  }

  const openDetailFromLightbox = (id) => {
    markViewed(id)
    const items = routeRef.current?.items || []
    replaceOverlay({ type: 'sheet', id, seq: items.map((item) => item.id) })
  }

  // 从搜索里选地貌：搜索是压在栈顶的临时入口，把它原位替换成图集记录，返回键仍回到搜索前的板块；
  // 从首页选地貌走正常板块切换，会补一条历史记录，返回键能回到首页
  const pickCategory = (name) => {
    setCategory(name)
    setQuery('')
    scrollMemory.current.gallery = 0
    if (searchOpen) {
      setSearchOpen(false)
      lockedScroll.current = 0
      try {
        window.history.replaceState({ shanshuiTab: 'gallery' }, '', baseUrl())
      } catch {
        /* 地址不可写时仅切换板块 */
      }
      setTab('gallery')
      return
    }
    changeTab('gallery')
  }

  return (
    <div className={`app${overlayOpen ? ' is-overlay' : ''}${entering ? ' is-entering' : ''}`}>
      <div className="page-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${pageRatio})` }} />
      </div>

      <SiteHeader scrolled={scrolled} onHome={() => changeTab('home')} onSearch={openSearch} />

      <main className="main">
        {tab === 'home' && (
          <HomeView
            tickerOpen={tickerOpen}
            tickerItems={tickerItems}
            onDismissTicker={dismissTicker}
            onOpenSpot={openSpot}
            paused={Boolean(route)}
            recentSpots={recentSpots}
            visitedCount={visited.length}
            progress={progress}
            onClearRecent={clearRecent}
            onOpenLightbox={openLightbox}
            categoryItems={categoryItems}
            onPickCategory={pickCategory}
            recommendedSpots={recommendedSpots}
            visitedSet={visitedSet}
            onNavigate={changeTab}
          />
        )}

        {tab === 'gallery' && (
          <GalleryView
            category={category}
            gallerySpots={gallerySpots}
            visitedCount={visited.length}
            visitedSet={visitedSet}
            onPickCategory={setCategory}
            onOpenGalleryImage={openGalleryLightbox}
            onOpenSpot={openSpot}
          />
        )}

        {tab === 'rank' && (
          <RankView
            categoryItems={categoryItems}
            visitedIds={visitedSet}
            savedIds={savedSet}
            onOpenSpot={openSpot}
            onNavigate={changeTab}
          />
        )}

        {tab === 'saved' && (
          <SavedView
            savedSpots={savedSpots}
            savedSort={savedSort}
            onSortChange={setSavedSort}
            visitedSet={visitedSet}
            onOpenSpot={openSpot}
            onOpenLightbox={openLightbox}
            onRemove={removeSaved}
            onNavigate={changeTab}
          />
        )}

        {tab === 'about' && (
          <AboutView
            recentCount={recent.length}
            visitedCount={visited.length}
            progressCount={Object.keys(progress).length}
            clearing={clearing}
            onRequestClear={() => setClearing(true)}
            onCancelClear={() => setClearing(false)}
            onClear={clearReadingData}
          />
        )}
      </main>

      <SiteFooter
        open={footerOpen}
        onToggle={() => setFooterOpen((open) => !open)}
        onNavigate={changeTab}
        onSearch={openSearch}
        onShowTicker={() => {
          changeTab('home')
          reopenTicker()
        }}
      />

      {showToTop && !route && !searchOpen && (
        <button
          className="to-top"
          type="button"
          aria-label="回到顶部"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <IconChevronDown />
        </button>
      )}

      <TabBar current={tab} savedCount={saved.length} onChange={changeTab} />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span className="toast-text">{toast.message}</span>
          {toast.undo && (
            <button className="toast-action" type="button" onClick={runUndo}>
              撤销
            </button>
          )}
        </div>
      )}

      {searchOpen && (
        <SearchSheet
          onClose={closeSearch}
          query={query}
          onQueryChange={setQuery}
          results={searchResults}
          categories={categoryItems}
          visitedIds={visitedSet}
          onPickCategory={pickCategory}
          onOpenSpot={(id) => openSpot(id, searchResults)}
          onOpenImage={(index) => openLightbox(searchResults, index)}
          onOpenAllImage={(index) => openLightbox(spots, index)}
        />
      )}

      {lbRoute && (
        <Lightbox
          items={lbRoute.items}
          index={Math.min(lbRoute.index, lbRoute.items.length - 1)}
          open={route?.type === 'lightbox'}
          savedIds={saved}
          onToggleSave={toggleSave}
          onClose={closeOverlay}
          onNav={(next) => replaceOverlay({ type: 'lightbox', items: lbRoute.items, index: next })}
          onOpenDetail={openDetailFromLightbox}
          onClosed={() => clearExiting('lightbox')}
        />
      )}

      {sheetSpot && (
        <DetailSheet
          spot={sheetSpot}
          open={sheetOpen}
          saved={saved.includes(sheetSpot.id)}
          position={{ index: sheetIndex, total: activeSeq.length }}
          hasPrev={sheetIndex > 0}
          hasNext={sheetIndex >= 0 && sheetIndex < activeSeq.length - 1}
          onToggleSave={toggleSave}
          onRequestClose={closeOverlay}
          onClosed={() => clearExiting('sheet')}
          onPrev={() => stepSheet(-1)}
          onNext={() => stepSheet(1)}
          onProgress={saveProgress}
          initialProgress={progress[sheetSpot.id] || 0}
        />
      )}
    </div>
  )
}
