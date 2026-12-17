import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Img from './Img.jsx'

describe('Img 加载兜底', () => {
  it('加载完成后标记为已加载', () => {
    const { container } = render(<Img name="danxia" alt="张掖彩色丘陵" />)
    const img = container.querySelector('img')

    fireEvent.load(img)

    expect(img.className).toMatch(/img-(loaded|instant)/)
  })

  it('加载失败换成内联占位图，并去掉响应式候选', () => {
    const { container } = render(<Img name="danxia" alt="张掖彩色丘陵" />)
    const img = container.querySelector('img')

    fireEvent.error(img)

    expect(img.getAttribute('src')).toContain('data:image/svg+xml')
    expect(img.className).toContain('img-error')
    expect(img.getAttribute('srcset')).toBeNull()
  })
})
