import { useEffect, useRef, useState } from 'react'
import { spotHash } from '../lib/route.js'

// 分享用固定地址，指向行迹本身，而不是当前所在的搜索页或浮层
const spotUrl = (id) => `${window.location.href.split('#')[0]}${spotHash(id)}`

export default function useSpotShare() {
  const [hint, setHint] = useState('')
  const timer = useRef(0)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const share = async (spot) => {
    if (!spot) return
    const text = `${spot.name} · ${spot.slogan}`
    const url = spotUrl(spot.id)
    try {
      if (navigator.share) {
        await navigator.share({ title: spot.name, text, url })
        return
      }
      await navigator.clipboard.writeText(`${text} ${url}`)
      setHint('已复制')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setHint(''), 1600)
    } catch {
      /* 用户取消分享或剪贴板不可用 */
    }
  }

  return { hint, share }
}
