import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { STORAGE_KEYS } from './lib/storage.js'
import './styles/base.css'
import './styles/home.css'
import './styles/pages.css'
import './styles/search.css'
import './styles/chrome.css'
import './styles/overlays.css'
import './styles/motion.css'
import './styles/theme-dark.css'

const boot = document.getElementById('boot')
const BOOT_KEY = STORAGE_KEYS.boot
const FIRST_VISIT_MS = 420
const REPEAT_VISIT_MS = 80

let waited = 0
try {
  waited = window.sessionStorage.getItem(BOOT_KEY) ? REPEAT_VISIT_MS : FIRST_VISIT_MS
  window.sessionStorage.setItem(BOOT_KEY, '1')
} catch {
  waited = FIRST_VISIT_MS
}

const startedAt = performance.now()

function hideBoot() {
  if (!boot) return
  const remain = Math.max(0, waited - (performance.now() - startedAt))
  window.setTimeout(() => {
    boot.classList.add('is-done')
    window.setTimeout(() => boot.remove(), 480)
  }, remain)
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

// 首帧渲染完成后收起启动画面，避免白屏与内容跳闪
requestAnimationFrame(() => requestAnimationFrame(hideBoot))

// 生产环境注册离线缓存；开发时不注册，避免缓存住热更新
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* 注册失败时按普通网页运行 */
    })
  })
}
