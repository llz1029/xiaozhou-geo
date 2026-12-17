import { useEffect, useRef, useState } from 'react'
import { imageFor } from '../images/index.js'

// 加载失败时换成一块中性占位图，避免在页面上留下裂图
const FALLBACK =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#ececec"/><path d="M12 46l12-17 8 11 5-6 15 12z" fill="#cfcfcf"/><circle cx="45" cy="19" r="4" fill="#cfcfcf"/></svg>',
  )

export default function Img({ name, alt, sizes, className = '', loading = 'lazy', fetchPriority }) {
  const [state, setState] = useState('pending')
  const nodeRef = useRef(null)
  const mountedAt = useRef(0)
  const failedRef = useRef(false)
  const resolved = imageFor(name)
  const broken = state === 'error'

  // 命中缓存时直接呈现，避免从透明淡入造成的闪白
  const markDone = () => {
    if (failedRef.current) return
    const elapsed = mountedAt.current ? performance.now() - mountedAt.current : 0
    setState(elapsed < 120 ? 'instant' : 'loaded')
  }

  const handleError = () => {
    if (failedRef.current) return
    failedRef.current = true
    setState('error')
  }

  useEffect(() => {
    mountedAt.current = performance.now()
    if (nodeRef.current?.complete) markDone()
  }, [])

  return (
    <img
      ref={nodeRef}
      src={broken ? FALLBACK : resolved.src}
      srcSet={broken ? undefined : resolved.srcSet || undefined}
      sizes={broken || !resolved.srcSet ? undefined : sizes}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchpriority={fetchPriority}
      className={`${className} img-${state}`.trim()}
      onLoad={markDone}
      onError={handleError}
    />
  )
}
