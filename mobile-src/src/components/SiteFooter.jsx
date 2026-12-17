import { IconChevronDown } from './Icons.jsx'

export default function SiteFooter({ open, onToggle, onNavigate, onSearch, onShowTicker }) {
  return (
    <footer className="site-footer">
      <button
        className="footer-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="footer-panel"
        onClick={onToggle}
      >
        <span>© 2026 山水行迹 · 移动端行迹册</span>
        <span className="footer-toggle-label">
          {open ? '收起' : '更多'}
          <IconChevronDown />
        </span>
      </button>
      {open && (
        <div className="footer-panel" id="footer-panel">
          <div className="footer-col">
            <h3>关于山水行迹</h3>
            <p>一本关于中国山、水与路的移动端行迹册。图文为示例内容，仅用于体验演示。</p>
          </div>
          <div className="footer-col">
            <h3>快速浏览</h3>
            <button type="button" onClick={onShowTicker}>
              本期看点
            </button>
            <button type="button" onClick={() => onNavigate('gallery')}>
              景观图集
            </button>
            <button type="button" onClick={() => onNavigate('saved')}>
              我的收藏
            </button>
            <button type="button" onClick={onSearch}>
              全站搜索
            </button>
          </div>
          <div className="footer-col">
            <h3>联系</h3>
            <a href="mailto:hi@shanshui.journey">hi@shanshui.journey</a>
            <a href="mailto:photo@shanshui.journey">photo@shanshui.journey</a>
          </div>
        </div>
      )}
    </footer>
  )
}
