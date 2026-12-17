import { useCallback, useRef, useState } from 'react'
import { baseUrl, spotHash, spotIdFromHash } from '../lib/route.js'

const readSheetRoute = (isValidSheetId) => {
  const id = spotIdFromHash()
  return id && isValidSheetId(id) ? { type: 'sheet', id } : null
}

// 浮层（详情 / 大图）与浏览器历史绑定：
// - route 是当前打开的浮层，exiting 是正在播放关闭动画的那个，两者合起来决定渲染什么
// - 详情把行迹地址写进 hash，分享、刷新与前进后退都能还原到同一条
export default function useOverlayHistory(isValidSheetId) {
  const [route, setRoute] = useState(() => readSheetRoute(isValidSheetId))
  const [exiting, setExiting] = useState(null)
  const routeRef = useRef(route)
  routeRef.current = route
  // 当前浮层是否由本页推进过历史：分享链接直接打开时没有可回退的记录
  const pushed = useRef(false)

  // 打开新浮层并压入一条历史记录
  const show = useCallback((next, tab) => {
    const state = { shanshuiOverlay: next, shanshuiTab: tab }
    if (next.type === 'sheet') {
      window.history.pushState(state, '', spotHash(next.id))
    } else {
      window.history.pushState(state, '')
    }
    pushed.current = true
    setExiting(null)
    setRoute(next)
  }, [])

  // 原地替换当前浮层（上一条 / 大图翻页 / 大图转详情），不增加历史记录
  const replace = useCallback((next, tab) => {
    const state = { shanshuiOverlay: next, shanshuiTab: tab }
    if (next.type === 'sheet') {
      window.history.replaceState(state, '', spotHash(next.id))
    } else {
      window.history.replaceState(state, '')
    }
    const prev = routeRef.current
    // 类型变化时让旧浮层先播完自己的关闭动画
    setExiting(prev && prev.type !== next.type ? prev : null)
    setRoute(next)
  }, [])

  const close = useCallback((tab) => {
    if (pushed.current) {
      pushed.current = false
      window.history.back()
      return
    }
    // 由分享链接直接打开时没有可回退的浮层记录，手动还原地址；
    // 状态一并换成干净的板块记录，避免刷新后残留的 shanshuiOverlay 被前进/后退再次唤起
    setExiting(routeRef.current)
    setRoute(null)
    if (spotIdFromHash()) {
      try {
        window.history.replaceState({ shanshuiTab: tab }, '', baseUrl())
      } catch {
        /* 地址不可写时仅关闭界面 */
      }
    }
  }, [])

  // 浏览器前进/后退时按历史记录里的浮层状态还原（板块切换由调用方同步处理）
  const applyPop = useCallback((next) => {
    const prev = routeRef.current
    setExiting(prev && (!next || next.type !== prev.type) ? prev : null)
    pushed.current = Boolean(next)
    setRoute(next)
  }, [])

  // 同一标签页里直接粘贴分享链接时只会改 hash，这里补一次还原
  const syncFromHash = useCallback(() => {
    const next = readSheetRoute(isValidSheetId)
    if (next && !window.history.state?.shanshuiOverlay) setRoute(next)
  }, [isValidSheetId])

  // 关闭动画播完后清掉 exiting
  const clearExiting = useCallback((type) => {
    setExiting((current) => (current?.type === type ? null : current))
  }, [])

  return { route, exiting, routeRef, show, replace, close, applyPop, syncFromHash, clearExiting }
}
