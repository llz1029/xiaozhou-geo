import { IconSearch } from './Icons.jsx'

export default function SiteHeader({ scrolled, onHome, onSearch }) {
  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="header-inner">
        <button className="logo" type="button" onClick={onHome}>
          <span className="logo-mark" aria-hidden="true">
            山
          </span>
          <span className="logo-text">
            小洲地理·山水行迹
            <span className="logo-sub">XIAOZHOU GEOGRAPHY</span>
          </span>
        </button>
        <div className="header-actions">
          <button
            className="header-search"
            type="button"
            aria-label="搜索地点、地貌或省份"
            onClick={onSearch}
          >
            <IconSearch />
            <span>搜索地点、地貌或省份</span>
          </button>
        </div>
      </div>
    </header>
  )
}
