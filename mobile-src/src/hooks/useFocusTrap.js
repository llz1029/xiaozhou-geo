import { useEffect } from 'react'

const FOCUSABLE = 'button:not([disabled]),a[href],input,[tabindex]:not([tabindex="-1"])'

// 把 Tab 焦点限制在浮层内部，避免跑到背后的页面上
export default function useFocusTrap(rootRef) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Tab' || !rootRef.current) return
      const nodes = rootRef.current.querySelectorAll(FOCUSABLE)
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [rootRef])
}
