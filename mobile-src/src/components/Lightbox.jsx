import { useEffect, useRef, useState } from 'react'
import { IconBookmark, IconClose, IconShare } from './Icons.jsx'
import { imageFor } from '../images/index.js'
import useFocusTrap from '../hooks/useFocusTrap.js'
import useSpotShare from '../hooks/useSpotShare.js'
import { transitionMs } from '../lib/transition.js'

export default function Lightbox({
  items,
  index,
  open,
  savedIds,
  onToggleSave,
  onClose,
  onNav,
  onOpenDetail,
  onClosed,
}) {
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [entered, setEntered] = useState(false)
  const startX = useRef(null)
  const closedRef = useRef(onClosed)
  const closeRef = useRef(null)
  const lastFocus = useRef(null)
  const rootRef = useRef(null)
  const { hint: shareHint, share } = useSpotShare()
  closedRef.current = onClosed
  useFocusTrap(rootRef)

  useEffect(() => {
    if (!open) {
      setEntered(false)
      // 退场过渡（透明度/缩放）播完再通知父组件卸载；过渡被跳过时按实际时长兜底
      const node = rootRef.current
      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        closedRef.current()
      }
      const onEnd = (event) => {
        if (event.target === node) finish()
      }
      node?.addEventListener('transitionend', onEnd)
      const timer = window.setTimeout(finish, transitionMs(node) + 120)
      return () => {
        window.clearTimeout(timer)
        node?.removeEventListener('transitionend', onEnd)
      }
    }
    const frame = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(frame)
  }, [open])

  // 打开时把焦点移入弹层，关闭后归还给原来的卡片
  useEffect(() => {
    if (!open) {
      const target = lastFocus.current
      lastFocus.current = null
      if (target && document.contains(target)) target.focus({ preventScroll: true })
      return undefined
    }
    lastFocus.current = document.activeElement
    const timer = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 120)
    return () => window.clearTimeout(timer)
  }, [open])

  // 预加载左右相邻的图片，快速滑动时不至于白屏
  useEffect(() => {
    if (!open || items.length < 2) return undefined
    const neighbors = [(index + 1) % items.length, (index - 1 + items.length) % items.length].map(
      (position) => {
        const media = imageFor(items[position].image)
        const image = new Image()
        if (media.srcSet) {
          image.sizes = '100vw'
          image.srcset = media.srcSet
        }
        image.src = media.src
        return image
      },
    )
    return () => {
      neighbors.forEach((image) => {
        image.srcset = ''
        image.src = ''
      })
    }
  }, [index, open, items])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft') onNav((index - 1 + items.length) % items.length)
      if (event.key === 'ArrowRight') onNav((index + 1) % items.length)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [index, items.length, onClose, onNav])

  const onTouchStart = (event) => {
    startX.current = event.touches[0].clientX
    setDragging(true)
  }

  const onTouchMove = (event) => {
    if (startX.current === null) return
    setDrag(event.touches[0].clientX - startX.current)
  }

  const onTouchEnd = () => {
    const delta = drag
    startX.current = null
    setDragging(false)
    setDrag(0)
    if (Math.abs(delta) > 48) {
      onNav((index + (delta < 0 ? 1 : -1) + items.length) % items.length)
    }
  }

  const spot = items[index]
  const isSaved = spot ? savedIds.includes(spot.id) : false

  return (
    <div
      className={`lightbox${open && entered ? ' is-open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="大图浏览"
      ref={rootRef}
    >
      <div className="lb-top">
        <span className="lb-count">
          {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
        </span>
        <button
          className="lb-close"
          type="button"
          onClick={onClose}
          aria-label="关闭大图"
          ref={closeRef}
        >
          <IconClose />
        </button>
      </div>

      <div
        className="lb-stage"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div
          className={`lb-track${dragging ? ' is-dragging' : ''}`}
          style={{ transform: `translateX(calc(${-index * 100}% + ${drag}px))` }}
        >
          {items.map((item, i) => {
            const media = imageFor(item.image)
            const near =
              i === index ||
              i === (index + 1) % items.length ||
              i === (index - 1 + items.length) % items.length
            return (
              <div className="lb-slide" key={item.id}>
                <img
                  src={media.src}
                  srcSet={media.srcSet || undefined}
                  sizes="100vw"
                  alt={item.name}
                  loading={near ? 'eager' : 'lazy'}
                  decoding="async"
                />
              </div>
            )
          })}
        </div>
      </div>

      <div className="lb-bottom">
        <div className="lb-info">
          <p className="lb-name">{spot ? spot.name : ''}</p>
          <p className="lb-meta">
            {spot ? `${spot.region} · ${spot.category}` : ''}
            <span className="lb-hint">左右滑动切换</span>
          </p>
        </div>
        <div className="lb-actions">
          <button
            className={`lb-save${isSaved ? ' is-saved' : ''}`}
            type="button"
            aria-pressed={isSaved}
            aria-label={isSaved ? '取消收藏' : '收藏这张图'}
            onClick={() => spot && onToggleSave(spot.id)}
          >
            <IconBookmark active={isSaved} />
          </button>
          <button
            className="lb-share"
            type="button"
            aria-label={shareHint || '分享这张图'}
            onClick={() => share(spot)}
          >
            {shareHint ? <span className="lb-share-hint">{shareHint}</span> : <IconShare />}
          </button>
          <button className="btn" type="button" onClick={() => spot && onOpenDetail(spot.id)}>
            查看行迹
          </button>
        </div>
      </div>
    </div>
  )
}
