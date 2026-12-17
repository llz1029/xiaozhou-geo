import Featured from '../components/Featured.jsx'
import { CategoryGrid, RecentStrip, SpotRow } from '../components/SpotViews.jsx'
import { IconClose } from '../components/Icons.jsx'
import { spots } from '../data/spots.js'

export default function HomeView({
  tickerOpen,
  tickerItems,
  onDismissTicker,
  onOpenSpot,
  paused,
  recentSpots,
  visitedCount,
  progress,
  onClearRecent,
  onOpenLightbox,
  categoryItems,
  onPickCategory,
  recommendedSpots,
  visitedSet,
  onNavigate,
}) {
  return (
    <>
      {tickerOpen && (
        <div className="news-ticker" role="group" aria-label="本期看点，可左右滑动查看更多">
          <strong className="ticker-badge">本期看点</strong>
          <div className="ticker-track">
            {tickerItems.map((spot) => (
              <button
                key={spot.id}
                className="ticker-item"
                type="button"
                onClick={() => onOpenSpot(spot.id)}
              >
                <span className="ticker-item-name">{spot.name}</span>
                <span className="ticker-item-sub">{spot.slogan}</span>
              </button>
            ))}
          </div>
          <button
            className="ticker-close"
            type="button"
            aria-label="收起本期看点"
            onClick={onDismissTicker}
          >
            <IconClose />
          </button>
        </div>
      )}

      <Featured onOpen={onOpenSpot} paused={paused} />

      <div id="home-content">
        {recentSpots.length > 0 && (
          <section className="section">
            <div className="section-title">
              <h2>最近浏览</h2>
              <div className="head-actions">
                <span className="section-note">
                  已浏览 {visitedCount} / {spots.length}
                </span>
                <button className="section-more" type="button" onClick={onClearRecent}>
                  清空
                </button>
              </div>
            </div>
            <RecentStrip
              items={recentSpots}
              progress={progress}
              onOpen={(id) => onOpenSpot(id, recentSpots)}
              onOpenImage={(index) => onOpenLightbox(recentSpots, index)}
            />
          </section>
        )}

        <section className="section">
          <div className="section-title">
            <h2>按地貌逛</h2>
            <span className="section-note">8 类 · {spots.length} 篇</span>
          </div>
          <CategoryGrid items={categoryItems} onPick={onPickCategory} />
        </section>

        <section className="section">
          <div className="section-title">
            <h2>编辑推荐</h2>
            <button className="section-more" type="button" onClick={() => onNavigate('gallery')}>
              查看全部 ›
            </button>
          </div>
          <div className="rows">
            {recommendedSpots.map((spot, index) => (
              <SpotRow
                key={spot.id}
                spot={spot}
                index={index}
                visited={visitedSet.has(spot.id)}
                onOpen={(id) => onOpenSpot(id, recommendedSpots)}
                onOpenImage={() => onOpenLightbox(recommendedSpots, index)}
              />
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
