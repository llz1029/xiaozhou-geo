import { IconBookmark, IconGrid, IconHome, IconInfo, IconRank } from './Icons.jsx'

const TABS = [
  { id: 'home', label: '首页', icon: IconHome },
  { id: 'gallery', label: '图集', icon: IconGrid },
  { id: 'rank', label: '榜单', icon: IconRank },
  { id: 'saved', label: '收藏', icon: IconBookmark },
  { id: 'about', label: '关于', icon: IconInfo },
]

export default function TabBar({ current, savedCount, onChange }) {
  return (
    <nav className="tabbar" aria-label="主导航">
      {TABS.map((item) => {
        const Icon = item.icon
        const active = current === item.id
        return (
          <button
            key={item.id}
            type="button"
            className={`tab${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => onChange(item.id)}
          >
            <span className="tab-icon">
              <Icon active={active} />
              {item.id === 'saved' && savedCount > 0 && (
                <span className="tab-badge">{savedCount > 9 ? '9+' : savedCount}</span>
              )}
            </span>
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
