import { SpotCard } from '../components/SpotViews.jsx'
import { categories, spots } from '../data/spots.js'

export default function GalleryView({
  category,
  gallerySpots,
  visitedCount,
  visitedSet,
  onPickCategory,
  onOpenGalleryImage,
  onOpenSpot,
}) {
  return (
    <>
      <div className="page-banner">
        <h1>景观图集</h1>
        <p>
          {category === '全部'
            ? `全部 ${spots.length} 条行迹 · 已浏览 ${visitedCount}`
            : `${category} · ${gallerySpots.length} 条行迹`}
        </p>
      </div>

      <p className="data-note">示例数据 · 图片、海拔与季节信息均为演示素材，非真实地理数据</p>

      <div className="chips" role="tablist" aria-label="地貌筛选">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={category === item}
            className={`chip${category === item ? ' is-active' : ''}`}
            onClick={() => onPickCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="grid">
        {gallerySpots.map((spot, i) => (
          <SpotCard
            key={spot.id}
            spot={spot}
            index={i}
            visited={visitedSet.has(spot.id)}
            onOpen={() => onOpenGalleryImage(i)}
            onOpenDetail={(id) => onOpenSpot(id, gallerySpots)}
          />
        ))}
      </div>
    </>
  )
}
