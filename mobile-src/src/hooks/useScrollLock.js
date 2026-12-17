import { useEffect, useRef } from 'react'

// 页面滚动锁：只在 locked 真正变化（浮层会话开始/结束）时加锁与还原，浮层内切换条目不重新锁定，
// 否则会重读 scrollY 把打开前的位置冲成 0。返回的 ref 记录锁定前的滚动位置，
// 调用方把它置 0 表示解锁后不还原（例如从搜索直接跳去图集并回到顶部）。
export default function useScrollLock(locked) {
  const lockedScroll = useRef(0)

  useEffect(() => {
    if (!locked) return undefined
    // iOS 上只改 overflow 不生效，配合固定定位
    const lockedTop = window.scrollY
    lockedScroll.current = lockedTop
    const { style } = document.body
    style.overflow = 'hidden'
    style.position = 'fixed'
    style.top = `-${lockedTop}px`
    style.left = '0'
    style.right = '0'
    return () => {
      style.overflow = ''
      style.position = ''
      style.top = ''
      style.left = ''
      style.right = ''
      const restoreTop = lockedScroll.current
      lockedScroll.current = 0
      if (restoreTop > 0) window.scrollTo(0, restoreTop)
    }
  }, [locked])

  return lockedScroll
}
