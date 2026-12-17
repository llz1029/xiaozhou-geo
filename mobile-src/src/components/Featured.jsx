import { useEffect, useRef, useState } from 'react'
import { spots } from '../data/spots'
import Img from './Img.jsx'

const AUTOPLAY_MS = 4500
const HOLD_MS = 8000

export default function Featured({ onOpen, paused = false }) {
  const featured = spots.filter((item) => item.featured)
  const trackRef = useRef(null)
  const holdTimer = useRef(0)
  const indexRef = useRef(0)
  const [index, setIndex] = useState(0)
  const [holding, setHolding] = useState(false)
  const [reduceMotion] = useState(() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      return false
    }
  })

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const onScroll = () => {
      const width = track.clientWidth
      if (!width) return
      setIndex(Math.max(0, Math.min(featured.length - 1, Math.round(track.scrollLeft / width))))
    }
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => track.removeEventListener('scroll', onScroll)
  }, [featured.length])

  useEffect(() => {
    indexRef.current = index
  }, [index])

  // 自动轮换：末张之后回到首张；手动滑动、浮层打开或弱动效偏好时让路
  useEffect(() => {
    if (paused || holding || reduceMotion || featured.length < 2) return
    const track = trackRef.current
    if (!track) return
    let timer = 0
    const tick = () => {
      timer = window.setTimeout(() => {
        const width = track.clientWidth
        if (width > 0) {
          const next = (indexRef.current + 1) % featured.length
          track.scrollTo({ left: next * width, behavior: 'smooth' })
        }
        tick()
      }, AUTOPLAY_MS)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [paused, holding, reduceMotion, featured.length])

  useEffect(() => () => window.clearTimeout(holdTimer.current), [])

  // 用户开始操作焦点区时暂停轮换，静止一段时间后自动恢复
  const hold = () => {
    setHolding(true)
    window.clearTimeout(holdTimer.current)
    holdTimer.current = window.setTimeout(() => setHolding(false), HOLD_MS)
  }

  const goTo = (next) => {
    const track = trackRef.current
    if (!track) return
    hold()
    track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' })
  }

  return (
    <>
      <section
        className="hero"
        aria-label="焦点行迹"
        onPointerDown={hold}
        onTouchStart={hold}
        onMouseEnter={hold}
        onFocus={hold}
      >
        <div className="hero-track" ref={trackRef}>
          {featured.map((spot, i) => {
            const Title = i === 0 ? 'h1' : 'p'
            return (
              <article className="hero-slide" key={spot.id} aria-hidden={i !== index}>
                <Img
                  className="hero-image"
                  name={spot.image}
                  sizes="(min-width: 520px) 520px, 100vw"
                  alt={`${spot.name} · ${spot.slogan}`}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : undefined}
                />
                <div className="hero-shade" />
                <span className="slide-more">焦点 {String(i + 1).padStart(2, '0')}</span>
                <div className="hero-copy">
                  <p className="hero-kicker">
                    {spot.region} · {spot.category}
                  </p>
                  <Title className="hero-title">{spot.name}</Title>
                  <p className="hero-line">{spot.slogan}</p>
                  <button
                    className="btn hero-btn"
                    type="button"
                    tabIndex={i === index ? undefined : -1}
                    onClick={() => onOpen(spot.id)}
                  >
                    查看行迹
                  </button>
                </div>
              </article>
            )
          })}
        </div>

        <div className="carousel-dots">
          {featured.map((spot, i) => (
            <button
              key={spot.id}
              type="button"
              className={i === index ? 'is-active' : ''}
              aria-label={`第 ${i + 1} 篇：${spot.name}`}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      </section>

      <div className="hero-list">
        <p className="hero-list-title">焦点 FOCUS</p>
        {featured.map((spot, i) => (
          <button
            key={spot.id}
            type="button"
            className={`hero-focus${i === index ? ' is-active' : ''}`}
            data-sub={spot.slogan}
            onClick={() => goTo(i)}
          >
            {spot.name}
          </button>
        ))}
      </div>
    </>
  )
}
