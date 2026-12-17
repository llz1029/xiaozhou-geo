import { fireEvent, render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DetailSheet from './DetailSheet.jsx'
import { spots } from '../data/spots'

const spot = spots.find((item) => item.id === 'danxia')

function sheetProps(overrides = {}) {
  return {
    spot,
    open: true,
    saved: false,
    position: { index: 1, total: 18 },
    hasPrev: true,
    hasNext: true,
    onToggleSave: () => {},
    onRequestClose: () => {},
    onClosed: () => {},
    onPrev: () => {},
    onNext: () => {},
    onProgress: () => {},
    initialProgress: 0,
    ...overrides,
  }
}

function swipe(node, from, to) {
  fireEvent.touchStart(node, { touches: [{ clientX: from[0], clientY: from[1] }] })
  fireEvent.touchEnd(node, { changedTouches: [{ clientX: to[0], clientY: to[1] }] })
}

describe('DetailSheet 手势翻页', () => {
  it('向左滑切换到下一条', () => {
    const onNext = vi.fn()
    const { container } = render(<DetailSheet {...sheetProps({ onNext })} />)

    swipe(container.querySelector('.sheet-scroll'), [240, 320], [120, 326])

    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('向右滑切换到上一条', () => {
    const onPrev = vi.fn()
    const { container } = render(<DetailSheet {...sheetProps({ onPrev })} />)

    swipe(container.querySelector('.sheet-scroll'), [120, 320], [240, 318])

    expect(onPrev).toHaveBeenCalledTimes(1)
  })

  it('纵向滚动不触发翻页', () => {
    const onNext = vi.fn()
    const onPrev = vi.fn()
    const { container } = render(<DetailSheet {...sheetProps({ onNext, onPrev })} />)

    swipe(container.querySelector('.sheet-scroll'), [220, 320], [212, 120])

    expect(onNext).not.toHaveBeenCalled()
    expect(onPrev).not.toHaveBeenCalled()
  })

  it('小幅横向抖动不触发翻页', () => {
    const onNext = vi.fn()
    const { container } = render(<DetailSheet {...sheetProps({ onNext })} />)

    swipe(container.querySelector('.sheet-scroll'), [220, 320], [180, 322])

    expect(onNext).not.toHaveBeenCalled()
  })
})

describe('DetailSheet 打开时的焦点', () => {
  it('聚焦关闭按钮时不触发滚动，避免冲掉续读位置', async () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'focus')
    render(<DetailSheet {...sheetProps()} />)

    await waitFor(() => expect(spy).toHaveBeenCalledWith({ preventScroll: true }), { timeout: 800 })
    spy.mockRestore()
  })
})

describe('DetailSheet 顶栏', () => {
  it('关闭与分享按钮挂在浮层顶栏，不在正文滚动容器里', () => {
    const { container } = render(<DetailSheet {...sheetProps()} />)

    const top = container.querySelector('.sheet > .sheet-top')
    expect(top).toBeTruthy()
    expect(top.querySelector('.sheet-close')).toBeTruthy()
    expect(top.querySelector('.sheet-share')).toBeTruthy()
    expect(container.querySelector('.sheet-scroll .sheet-close')).toBeNull()
    expect(container.querySelector('.sheet-scroll .sheet-share')).toBeNull()
  })
})

describe('DetailSheet 退场', () => {
  it('退场过渡结束后才通知关闭完成', () => {
    const onClosed = vi.fn()
    const { container, rerender } = render(<DetailSheet {...sheetProps({ onClosed })} />)
    const sheet = container.querySelector('.sheet')

    rerender(<DetailSheet {...sheetProps({ onClosed, open: false })} />)
    expect(onClosed).not.toHaveBeenCalled()

    fireEvent.transitionEnd(sheet, { propertyName: 'transform' })
    expect(onClosed).toHaveBeenCalledTimes(1)
  })
})
