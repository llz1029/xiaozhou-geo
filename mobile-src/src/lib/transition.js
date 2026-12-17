// 读取元素最长的过渡时长（毫秒）：关闭动画的兜底计时用，避免在 JS 里再手写一份 CSS 时长
export function transitionMs(node) {
  if (!node) return 0
  const raw = window.getComputedStyle(node).transitionDuration || '0s'
  const values = raw
    .split(',')
    .map((item) => item.trim())
    .map((item) => (item.endsWith('ms') ? parseFloat(item) : parseFloat(item) * 1000))
    .filter((value) => Number.isFinite(value))
  return values.length ? Math.max(...values) : 0
}
