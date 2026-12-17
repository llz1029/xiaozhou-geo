import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import Lightbox from './Lightbox.jsx'
import { imageFor } from '../images/index.js'

const items = [
  {
    id: 'kunlun-pass',
    name: '昆仑山口',
    region: '青海 · 格尔木',
    category: '雪山',
    slogan: '万山之祖',
    image: 'kunlun-pass',
  },
  {
    id: 'danxia',
    name: '丹霞赤壁',
    region: '甘肃 · 张掖',
    category: '峡谷',
    slogan: '被风切开',
    image: 'danxia',
  },
  {
    id: 'hero-kunlun',
    name: '昆仑山',
    region: '新疆',
    category: '雪山',
    slogan: '中央山脉',
    image: 'hero-kunlun',
  },
  {
    id: 'huanghe',
    name: '黄河壶口',
    region: '山西 · 吉县',
    category: '河谷',
    slogan: '颜色之变',
    image: 'huanghe',
  },
]

const noop = () => {}

function lightboxProps(overrides = {}) {
  return {
    items,
    index: 0,
    open: true,
    savedIds: [],
    onToggleSave: noop,
    onClose: noop,
    onNav: noop,
    onOpenDetail: noop,
    onClosed: noop,
    ...overrides,
  }
}

// 记录 new Image() 上设置的 src / srcset，用于断言预加载
function stubImageConstructor() {
  const log = []
  class FakeImage {
    set src(value) {
      log.push(['src', value])
    }

    set srcset(value) {
      log.push(['srcset', value])
    }
  }
  vi.stubGlobal('Image', FakeImage)
  return log
}

describe('Lightbox 焦点管理', () => {
  it('打开后把焦点移入关闭按钮，关闭后归还给触发元素', async () => {
    const trigger = document.createElement('button')
    trigger.textContent = '打开大图'
    document.body.append(trigger)
    trigger.focus()

    const { rerender } = render(<Lightbox {...lightboxProps({ open: false })} />)
    rerender(<Lightbox {...lightboxProps({ open: true })} />)

    const closeButton = screen.getByRole('button', { name: '关闭大图' })
    await waitFor(() => expect(closeButton).toHaveFocus())

    rerender(<Lightbox {...lightboxProps({ open: false })} />)
    await waitFor(() => expect(trigger).toHaveFocus())

    trigger.remove()
  })
})

describe('Lightbox 相邻图预加载', () => {
  it('预加载左右相邻图片，并在首尾之间循环', async () => {
    const log = stubImageConstructor()
    const next = imageFor(items[1].image)
    const prevAround = imageFor(items[items.length - 1].image)
    expect(next.src).toBeTruthy()
    expect(prevAround.src).toBeTruthy()

    render(<Lightbox {...lightboxProps()} />)

    await waitFor(() => {
      expect(log).toContainEqual(['src', next.src])
      expect(log).toContainEqual(['src', prevAround.src])
    })
    // 预加载时带上响应式候选，避免拉原图
    expect(log).toContainEqual(['srcset', next.srcSet])
    expect(log).toContainEqual(['srcset', prevAround.srcSet])
  })

  it('只有一张图时不发起预加载', () => {
    const log = stubImageConstructor()
    render(<Lightbox {...lightboxProps({ items: [items[0]] })} />)
    expect(log).toHaveLength(0)
  })

  it('关闭时释放预加载的候选图片', async () => {
    const log = stubImageConstructor()
    const { rerender } = render(<Lightbox {...lightboxProps()} />)
    expect(log.length).toBeGreaterThan(0)

    rerender(<Lightbox {...lightboxProps({ open: false })} />)

    await waitFor(() => {
      expect(log).toContainEqual(['src', ''])
      expect(log).toContainEqual(['srcset', ''])
    })
  })

  it('当前图与左右相邻图立即加载，其余保持懒加载', () => {
    render(<Lightbox {...lightboxProps({ items, index: 0 })} />)

    const slides = [...document.querySelectorAll('.lb-slide img')]
    expect(slides).toHaveLength(items.length)
    expect(slides[0]).toHaveAttribute('loading', 'eager')
    expect(slides[1]).toHaveAttribute('loading', 'eager')
    expect(slides[3]).toHaveAttribute('loading', 'eager')
    expect(slides[2]).toHaveAttribute('loading', 'lazy')
  })
})

describe('Lightbox 退场', () => {
  it('退场过渡结束后才通知关闭完成', () => {
    const onClosed = vi.fn()
    const { container, rerender } = render(<Lightbox {...lightboxProps({ onClosed })} />)
    const node = container.querySelector('.lightbox')

    rerender(<Lightbox {...lightboxProps({ onClosed, open: false })} />)
    expect(onClosed).not.toHaveBeenCalled()

    fireEvent.transitionEnd(node, { propertyName: 'opacity' })
    expect(onClosed).toHaveBeenCalledTimes(1)
  })
})
