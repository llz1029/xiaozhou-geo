import Img from './Img.jsx'
import { IconClose } from './Icons.jsx'

// 搜索结果里标出命中的关键词，不传 keyword 时原样输出
function Highlight({ text, keyword }) {
  if (!keyword) return text
  const index = text.indexOf(keyword)
  if (index < 0) return text
  return (
    <>
      {text.slice(0, index)}
      <mark className="hl">{text.slice(index, index + keyword.length)}</mark>
      {text.slice(index + keyword.length)}
    </>
  )
}

export function SpotRow({ spot, index, visited, keyword, onOpen, onOpenImage, onRemove }) {
  const hasIndex = typeof index === 'number'
  const row = (
    <div className={`row${onRemove ? ' row--saved' : ''}${hasIndex ? '' : ' row--no-index'}`}>
      {hasIndex && <span className="row-index">{String(index + 1).padStart(2, '0')}</span>}
      <button
        className="row-media"
        type="button"
        onClick={onOpenImage}
        aria-label={`查看${spot.name}大图`}
      >
        <Img name={spot.image} alt={spot.name} sizes="72px" />
      </button>
      <button className="row-main" type="button" onClick={() => onOpen(spot.id)}>
        <span className="row-body">
          <span className="row-name">
            <Highlight text={spot.name} keyword={keyword} />
          </span>
          <span className="row-meta">
            <Highlight text={spot.region} keyword={keyword} /> ·{' '}
            <Highlight text={spot.category} keyword={keyword} />
            {visited && <span className="row-flag">已浏览</span>}
          </span>
          <span className="row-slogan">
            <Highlight text={spot.slogan} keyword={keyword} />
          </span>
          {spot.snippet && (
            <span className="row-snippet">
              <Highlight text={spot.snippet} keyword={keyword} />
            </span>
          )}
        </span>
        {!onRemove && (
          <span className="row-arrow" aria-hidden="true">
            ›
          </span>
        )}
      </button>
    </div>
  )

  if (!onRemove) return row

  return (
    <div className="row-wrap">
      {row}
      <button
        className="row-remove"
        type="button"
        onClick={() => onRemove(spot.id)}
        aria-label={`取消收藏 ${spot.name}`}
      >
        <IconClose />
      </button>
    </div>
  )
}

export function SpotCard({ spot, index, visited, onOpen, onOpenDetail }) {
  return (
    <div className="card">
      <button
        className="card-media"
        type="button"
        onClick={onOpen}
        aria-label={`查看${spot.name}大图`}
      >
        <Img
          name={spot.image}
          alt={spot.name}
          sizes="(min-width: 520px) 238px, calc((100vw - 44px) / 2)"
        />
        {typeof index === 'number' && (
          <span className="card-num">{String(index + 1).padStart(2, '0')}</span>
        )}
        {visited && <span className="card-flag">已浏览</span>}
      </button>
      <button
        className="card-body"
        type="button"
        onClick={() => onOpenDetail(spot.id)}
        aria-label={`阅读${spot.name}行迹`}
      >
        <span className="card-name">{spot.name}</span>
        <span className="card-meta">
          {spot.category} · {spot.region}
        </span>
      </button>
    </div>
  )
}

export function CategoryGrid({ items, onPick }) {
  return (
    <div className="tags">
      {items.map(({ name, count }) => (
        <button className="tag-item" type="button" key={name} onClick={() => onPick(name)}>
          <span>{name}</span>
          <small>{count}</small>
        </button>
      ))}
    </div>
  )
}

export function CategoryStats({ items }) {
  const max = Math.max(...items.map((item) => item.count), 1)
  return (
    <ul className="cat-stats">
      {items.map(({ name, count }) => (
        <li key={name}>
          <span className="cat-stat-name">{name}</span>
          <span className="cat-stat-track" aria-hidden="true">
            <span className="cat-stat-fill" style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <span className="cat-stat-count">{count}</span>
        </li>
      ))}
    </ul>
  )
}

export function RecentStrip({ items, progress, onOpen, onOpenImage }) {
  return (
    <div className="recent">
      {items.map((spot, index) => {
        const ratio = Math.round((progress[spot.id] || 0) * 100)
        return (
          <div className="recent-item" key={spot.id}>
            <button
              className="recent-media"
              type="button"
              onClick={() => onOpenImage(index)}
              aria-label={`查看${spot.name}大图`}
            >
              <Img name={spot.image} alt={spot.name} sizes="96px" />
            </button>
            <button className="recent-body" type="button" onClick={() => onOpen(spot.id)}>
              <span className="recent-name">{spot.name}</span>
              <span className="recent-track" aria-hidden="true">
                <span className="recent-fill" style={{ width: `${ratio}%` }} />
              </span>
              <span className="recent-pct">{ratio > 0 ? `已读 ${ratio}%` : spot.region}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
