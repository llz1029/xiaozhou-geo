import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App.jsx'

describe('搜索页入口', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
    window.localStorage.clear()
  })

  it('点击顶栏搜索条立即进入搜索页并写入地址', () => {
    render(<App />)

    fireEvent.click(screen.getByLabelText('搜索地点、地貌或省份'))

    expect(document.querySelector('.search')).toBeTruthy()
    expect(window.location.hash).toBe('#/search')
  })

  it('搜索页展示全部行迹，输入关键词后只剩匹配结果', () => {
    render(<App />)

    fireEvent.click(screen.getByLabelText('搜索地点、地貌或省份'))
    expect(document.querySelectorAll('.search-body .row').length).toBeGreaterThan(1)

    const input = document.querySelector('.search-box input')
    fireEvent.change(input, { target: { value: '昆仑' } })

    const names = Array.from(document.querySelectorAll('.search-body .row-name')).map(
      (node) => node.textContent,
    )
    expect(names).toContain('昆仑山口')
    expect(names.length).toBeLessThan(5)
  })

  it('点搜索页内的返回按钮立即回到首页', () => {
    render(<App />)

    fireEvent.click(screen.getByLabelText('搜索地点、地貌或省份'))
    fireEvent.click(document.querySelector('.search-top .icon-btn'))

    expect(document.querySelector('.search')).toBeNull()
  })

  it('命中正文的关键词会带摘要并高亮', () => {
    render(<App />)

    fireEvent.click(screen.getByLabelText('搜索地点、地貌或省份'))
    fireEvent.change(document.querySelector('.search-box input'), {
      target: { value: '丹霞' },
    })

    const snippet = document.querySelector('.row-snippet')
    expect(snippet).toBeTruthy()
    expect(snippet.querySelector('mark.hl').textContent).toBe('丹霞')
  })

  it('看点按统一的「标签：说明」口径可搜到并带摘要', () => {
    render(<App />)

    fireEvent.click(screen.getByLabelText('搜索地点、地貌或省份'))
    fireEvent.change(document.querySelector('.search-box input'), {
      target: { value: '海拔：4767米' },
    })

    const snippet = document.querySelector('.row-snippet')
    expect(snippet).toBeTruthy()
    expect(snippet.querySelector('mark.hl').textContent).toBe('海拔：4767米')
  })

  it('打开搜索结果后把关键词记入最近搜索', () => {
    render(<App />)

    fireEvent.click(screen.getByLabelText('搜索地点、地貌或省份'))
    const input = document.querySelector('.search-box input')
    fireEvent.change(input, { target: { value: '丹霞' } })
    fireEvent.click(document.querySelector('.search-body .row-main'))

    expect(JSON.parse(window.localStorage.getItem('shanshui-journey:search-history'))).toContain(
      '丹霞',
    )

    fireEvent.change(input, { target: { value: '' } })
    expect(screen.getByText('最近搜索')).toBeTruthy()
  })
})
