import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App.jsx'

describe('导航与历史记录', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
    window.localStorage.clear()
  })

  it('首页按地貌进入图集时写入历史记录，返回键能回到首页', () => {
    render(<App />)

    fireEvent.click(document.querySelector('.tags .tag-item'))

    expect(window.history.state).toEqual({ shanshuiTab: 'gallery' })
    expect(document.querySelector('.tab.is-active').textContent).toContain('图集')
  })

  it('搜索页选地貌时替换搜索记录，返回键仍回到搜索前的板块', () => {
    render(<App />)

    fireEvent.click(screen.getByLabelText('搜索地点、地貌或省份'))
    expect(window.location.hash).toBe('#/search')

    fireEvent.click(document.querySelectorAll('.search-body .hotwords')[1].querySelector('.chip'))

    expect(document.querySelector('.search')).toBeNull()
    expect(window.location.hash).toBe('')
    expect(window.history.state).toEqual({ shanshuiTab: 'gallery' })
    expect(document.querySelector('.tab.is-active').textContent).toContain('图集')
  })

  it('分享链接打开的详情关闭后清掉 hash 与历史里的浮层状态', () => {
    window.history.replaceState(null, '', '/#/spot/danxia')
    render(<App />)
    expect(document.querySelector('.sheet-title').textContent).toBe('张掖彩色丘陵')

    fireEvent.click(screen.getByLabelText('关闭详情'))

    expect(window.location.hash).toBe('')
    expect(window.history.state?.shanshuiOverlay).toBeUndefined()
  })
})
