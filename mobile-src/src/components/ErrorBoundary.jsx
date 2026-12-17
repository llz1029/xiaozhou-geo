import { Component } from 'react'

// 兜住渲染阶段的异常，避免整页白屏
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error('页面渲染异常', error, info)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="crash" role="alert">
        <p className="crash-title">页面出了点问题</p>
        <p className="crash-copy">可以刷新重试；如果反复出现，回到首页继续浏览。</p>
        <div className="crash-actions">
          <button className="btn" type="button" onClick={() => window.location.reload()}>
            刷新页面
          </button>
          <button
            className="btn btn-outline"
            type="button"
            onClick={() => {
              window.location.href = window.location.pathname
            }}
          >
            回到首页
          </button>
        </div>
      </div>
    )
  }
}
