import { useEffect, useRef, useState } from 'react'
import Img from './Img.jsx'
import { IconBookmark, IconChevronLeft, IconChevronRight, IconClose, IconShare } from './Icons.jsx'
import useFocusTrap from '../hooks/useFocusTrap.js'
import useSpotShare from '../hooks/useSpotShare.js'
import { transitionMs } from '../lib/transition.js'

export default function DetailSheet({
  spot,
  open,
  saved,
  position,
  hasPrev,
  hasNext,
  onToggleSave,
  onRequestClose,
  onClosed,
  onPrev,
  onNext,
  onProgress,
  initialProgress,
}) {
  const rootRef = useRef(null)
  const scrollRef = useRef(null)
  const heroRef = useRef(null)
  const topRef = useRef(null)
  const closeRef = useRef(null)
  const closedRef = useRef(onClosed)
  const progressRef = useRef(onProgress)
  const ratioRef = useRef(0)
  const committedRef = useRef(0)
  const settleTimer = useRef(0)
  const resumeTimer = useRef(0)
  const initialRef = useRef(initialProgress)
  const touchStart = useRef(null)
  const [entered, setEntered] = useState(false)
  const [ratio, setRatio] = useState(0)
  const [resumed, setResumed] = useState(false)
  const [lifted, setLifted] = useState(false)
  const { hint: shareHint, share } = useSpotShare()
  closedRef.current = onClosed
  progressRef.current = onProgress
  initialRef.current = initialProgress
  useFocusTrap(rootRef)

  useEffect(() => {
    if (!open) {
      setEntered(false)
      window.clearTimeout(settleTimer.current)
      progressRef.current?.(spot.id, committedRef.current)
      // 退场过渡播完再通知父组件卸载；过渡被跳过（如样式未生效）时按实际时长兜底
      const node = rootRef.current
      let finished = false
      const finish = () => {
        if (finished) return
        finished = true
        closedRef.current()
      }
      const onEnd = (event) => {
        if (event.target === node && event.propertyName === 'transform') finish()
      }
      node?.addEventListener('transitionend', onEnd)
      const timer = window.setTimeout(finish, transitionMs(node) + 120)
      return () => {
        window.clearTimeout(timer)
        node?.removeEventListener('transitionend', onEnd)
      }
    }
    const frame = requestAnimationFrame(() => setEntered(true))
    const timer = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 260)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [open, spot.id])

  // 打开时回到上次阅读位置
  useEffect(() => {
    const node = scrollRef.current
    const target = Math.min(1, Math.max(0, initialRef.current || 0))
    ratioRef.current = 0
    committedRef.current = target
    setRatio(0)
    setResumed(false)
    setLifted(false)
    if (!node) return
    node.scrollTop = 0
    if (!open) return
    if (target <= 0.02) return

    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const max = node.scrollHeight - node.clientHeight
        if (max <= 0) return
        node.scrollTop = Math.round(max * target)
        ratioRef.current = target
        setRatio(target)
        setResumed(true)
        window.clearTimeout(resumeTimer.current)
        resumeTimer.current = window.setTimeout(() => setResumed(false), 1900)
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      if (raf2) cancelAnimationFrame(raf2)
      window.clearTimeout(resumeTimer.current)
    }
  }, [spot.id, open])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onRequestClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onRequestClose])

  const handleScroll = () => {
    const node = scrollRef.current
    if (!node) return
    // 封面图滚出顶栏范围后，顶栏按钮改浅色底，避免压在正文上
    const hero = heroRef.current
    const top = topRef.current
    const edge = hero && top ? hero.offsetHeight - top.offsetTop - top.offsetHeight : 160
    setLifted(node.scrollTop > edge)
    const max = node.scrollHeight - node.clientHeight
    const value = max > 0 ? Math.min(1, Math.max(0, node.scrollTop / max)) : 1
    if (Math.abs(value - ratioRef.current) < 0.004) return
    ratioRef.current = value
    setRatio(value)
    // 停止滚动 700ms 才确认阅读位置，避免快速滑到底被记成已读 100%
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      committedRef.current = Math.max(committedRef.current, ratioRef.current)
      progressRef.current?.(spot.id, committedRef.current)
    }, 700)
  }

  const handleTouchStart = (event) => {
    const touch = event.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
  }

  // 只在明确的横向滑动时翻页，避免和纵向阅读滚动打架
  const handleTouchEnd = (event) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const touch = (event.changedTouches || event.touches)[0]
    if (!touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0) onNext()
    else onPrev()
  }

  return (
    <div
      className={`sheet${open && entered ? ' is-open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={spot.name}
      ref={rootRef}
    >
      <div className="sheet-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${ratio})` }} />
      </div>

      {resumed && <span className="sheet-resume">已回到上次阅读位置</span>}

      {/* 关闭/分享固定在浮层顶栏，不随正文滚动，读到哪里都能随手关闭 */}
      <div className={`sheet-top${lifted ? ' is-lifted' : ''}`} ref={topRef}>
        <button
          className="sheet-share"
          type="button"
          onClick={() => share(spot)}
          aria-label={shareHint || '分享这条行迹'}
        >
          {shareHint ? <span className="sheet-share-hint">{shareHint}</span> : <IconShare />}
        </button>
        <button
          className="sheet-close"
          type="button"
          onClick={onRequestClose}
          aria-label="关闭详情"
          ref={closeRef}
        >
          <IconClose />
        </button>
      </div>

      <div
        className="sheet-scroll"
        ref={scrollRef}
        onScroll={handleScroll}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="sheet-hero" ref={heroRef}>
          <Img
            name={spot.image}
            alt={spot.name}
            sizes="(min-width: 520px) 520px, 100vw"
            loading="eager"
          />
          <div className="sheet-hero-shade" />
          <span className="sheet-count">
            {String(position.index + 1).padStart(2, '0')} /{' '}
            {String(position.total).padStart(2, '0')}
            {ratio > 0 && <span className="sheet-pct">已读 {Math.round(ratio * 100)}%</span>}
          </span>
          <div className="sheet-hero-copy">
            <p className="sheet-kicker">
              {spot.region} · {spot.category}
            </p>
            <h2 className="sheet-title">{spot.name}</h2>
            <p className="sheet-slogan">{spot.slogan}</p>
          </div>
        </div>

        <div className="sheet-body">
          <dl className="facts">
            <div>
              <dt>海拔</dt>
              <dd>{spot.facts.altitude}</dd>
            </div>
            <div>
              <dt>最佳季节</dt>
              <dd>{spot.facts.season}</dd>
            </div>
            <div>
              <dt>建议停留</dt>
              <dd>{spot.facts.days}</dd>
            </div>
            <div>
              <dt>抵达</dt>
              <dd>{spot.facts.access}</dd>
            </div>
          </dl>
          <p className="facts-note">※ 以上数据为示例，仅供体验演示</p>

          {spot.highlights?.length > 0 && (
            <ul className="sheet-highlights">
              {spot.highlights.map((item) => (
                <li key={item.label}>
                  <strong>{item.label}</strong>：{item.text}
                </li>
              ))}
            </ul>
          )}

          {spot.paragraphs.map((text) => (
            <p className="sheet-text" key={text}>
              {text}
            </p>
          ))}

          <p className="sheet-note">移动端行迹册 · 图文内容</p>
        </div>
      </div>

      <div className="sheet-actions">
        <button
          className="act"
          type="button"
          onClick={onPrev}
          disabled={!hasPrev}
          aria-label="上一条行迹"
        >
          <IconChevronLeft />
          <span>上一条</span>
        </button>
        <button
          className={`act act--save${saved ? ' is-saved' : ''}`}
          type="button"
          onClick={() => onToggleSave(spot.id)}
          aria-pressed={saved}
        >
          <IconBookmark active={saved} />
          <span>{saved ? '已收藏' : '收藏'}</span>
        </button>
        <button
          className="act"
          type="button"
          onClick={onNext}
          disabled={!hasNext}
          aria-label="下一条行迹"
        >
          <span>下一条</span>
          <IconChevronRight />
        </button>
      </div>
    </div>
  )
}
