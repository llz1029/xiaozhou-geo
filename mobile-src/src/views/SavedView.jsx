import { SpotRow } from '../components/SpotViews.jsx'

// 按地貌排序时把相邻同类的行迹合成一组，标题里带上条数
function groupByCategory(spots) {
  return spots.reduce((groups, spot, index) => {
    const last = groups[groups.length - 1]
    if (last && last.category === spot.category) {
      last.items.push({ spot, index })
    } else {
      groups.push({ category: spot.category, items: [{ spot, index }] })
    }
    return groups
  }, [])
}

export default function SavedView({
  savedSpots,
  savedSort,
  onSortChange,
  visitedSet,
  onOpenSpot,
  onOpenLightbox,
  onRemove,
  onNavigate,
}) {
  const renderRow = ({ spot, index }) => (
    <SpotRow
      key={spot.id}
      spot={spot}
      index={index}
      visited={visitedSet.has(spot.id)}
      onOpen={(id) => onOpenSpot(id, savedSpots)}
      onOpenImage={() => onOpenLightbox(savedSpots, index)}
      onRemove={onRemove}
    />
  )

  return (
    <>
      <div className="page-banner page-banner--short">
        <h1>我的收藏</h1>
        <p>
          {savedSpots.length > 0
            ? `已存 ${savedSpots.length} 条行迹`
            : '想再去一次的地方，先放在这里'}
        </p>
      </div>
      {savedSpots.length > 0 ? (
        <>
          <div className="saved-toolbar">
            <div className="sort-tabs" role="group" aria-label="收藏排序">
              <button
                className={savedSort === 'time' ? 'is-active' : ''}
                type="button"
                aria-pressed={savedSort === 'time'}
                onClick={() => onSortChange('time')}
              >
                按收藏时间
              </button>
              <button
                className={savedSort === 'category' ? 'is-active' : ''}
                type="button"
                aria-pressed={savedSort === 'category'}
                onClick={() => onSortChange('category')}
              >
                按地貌
              </button>
            </div>
            <span className="section-note">{savedSpots.length} 条</span>
          </div>
          {savedSort === 'category' ? (
            <div className="saved-groups">
              {groupByCategory(savedSpots).map((group) => (
                <section className="saved-group" key={group.category}>
                  <h2 className="saved-group-title">
                    {group.category}
                    <span>{group.items.length}</span>
                  </h2>
                  <div className="rows rows--padded">{group.items.map(renderRow)}</div>
                </section>
              ))}
            </div>
          ) : (
            <div className="rows rows--padded">
              {savedSpots.map((spot, index) => renderRow({ spot, index }))}
            </div>
          )}
        </>
      ) : (
        <div className="empty-block">
          <p className="empty-title">还没有收藏</p>
          <p className="empty-copy">打开任意一条行迹，点底部的收藏按钮即可留存。</p>
          <button className="btn btn-outline" type="button" onClick={() => onNavigate('gallery')}>
            去图集看看
          </button>
        </div>
      )}
    </>
  )
}
