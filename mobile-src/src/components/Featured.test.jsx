import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Featured from './Featured.jsx'
import { spots } from '../data/spots'

const featuredCount = spots.filter((item) => item.featured).length
const SLIDE_WIDTH = 320

describe('Featured 焦点轮播', () => {
  let scrollTo

  beforeEach(() => {
    vi.useFakeTimers()
    scrollTo = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get: () => SLIDE_WIDTH,
    })
    Object.defineProperty(Element.prototype, 'scrollTo', {
      configurable: true,
      writable: true,
      value: scrollTo,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    delete HTMLElement.prototype.clientWidth
    delete Element.prototype.scrollTo
  })

  it('静止 4.5 秒后自动切到下一张', () => {
    render(<Featured onOpen={() => {}} />)

    act(() => {
      vi.advanceTimersByTime(4500)
    })

    expect(scrollTo).toHaveBeenCalledWith({ left: SLIDE_WIDTH, behavior: 'smooth' })
  })

  it('末张之后回到首张', () => {
    const { container } = render(<Featured onOpen={() => {}} />)
    const track = container.querySelector('.hero-track')

    Object.defineProperty(track, 'scrollLeft', {
      configurable: true,
      writable: true,
      value: (featuredCount - 1) * SLIDE_WIDTH,
    })
    act(() => {
      track.dispatchEvent(new Event('scroll'))
    })

    act(() => {
      vi.advanceTimersByTime(4500)
    })

    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' })
  })

  it('用户触碰后暂停，静止 8 秒后恢复轮换', () => {
    const { container } = render(<Featured onOpen={() => {}} />)

    fireEvent.pointerDown(container.querySelector('.hero'))
    act(() => {
      vi.advanceTimersByTime(4500)
    })
    expect(scrollTo).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(8000)
    })
    act(() => {
      vi.advanceTimersByTime(4500)
    })
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('浮层打开时暂停轮换', () => {
    render(<Featured onOpen={() => {}} paused />)

    act(() => {
      vi.advanceTimersByTime(9000)
    })

    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('系统偏好减少动效时不自动轮换', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))

    render(<Featured onOpen={() => {}} />)
    act(() => {
      vi.advanceTimersByTime(9000)
    })

    expect(scrollTo).not.toHaveBeenCalled()
  })
})
