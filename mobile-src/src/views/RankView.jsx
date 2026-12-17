import { useMemo } from 'react'
import Img from '../components/Img.jsx'
import { CategoryStats } from '../components/SpotViews.jsx'
import { heroImages, spots } from '../data/spots.js'

export default function RankView({ categoryItems, visitedIds, savedIds, onOpenSpot, onNavigate }) {
  // 按本机的浏览与收藏综合排序，收藏权重高于浏览；同分保持原有顺序
  const ranked = useMemo(() => {
    const scoreOf = (spot) => (savedIds.has(spot.id) ? 2 : 0) + (visitedIds.has(spot.id) ? 1 : 0)
    return [...spots].sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, 10)
  }, [savedIds, visitedIds])

  return (
    <>
      <div className="page-banner">
        <h1>热度榜单</h1>
        <p>按这台设备的浏览与收藏综合排序 · 数据只保存在本机</p>
      </div>

      <section className="section">
        <div className="section-title">
          <h2>热度榜 TOP 10</h2>
          <span className="section-note">浏览 1 分 · 收藏 2 分</span>
        </div>
        <ol className="rank-list">
          {ranked.map((spot, i) => (
            <li key={spot.id}>
              <span className="rank-num">{i + 1}</span>
              <button className="rank-link" type="button" onClick={() => onOpenSpot(spot.id)}>
                {spot.name}
                <small>{spot.slogan}</small>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <div className="section-title">
          <h2>特别策划</h2>
          <button className="section-more" type="button" onClick={() => onNavigate('gallery')}>
            浏览图集 ›
          </button>
        </div>
        <figure className="feature-media">
          <Img
            name={heroImages.kunlun}
            alt="昆仑山雪峰与高原云层"
            sizes="(min-width: 520px) 520px, 100vw"
            loading="lazy"
          />
          <figcaption>昆仑山 · 万山之祖，绵延近三千公里</figcaption>
        </figure>
        <div className="feature-text">
          <span className="feature-eyebrow">FEATURE</span>
          <h2>路是大地写下的句子</h2>
          <p>
            我们把走过的地方整理成短的行迹：一张照片、几行说明、必须知道的数据。不写攻略清单，也不催你打卡。
          </p>
          <button className="btn" type="button" onClick={() => onNavigate('gallery')}>
            浏览全部图集
          </button>
        </div>
      </section>

      <section className="section">
        <div className="section-title">
          <h2>地貌分布</h2>
          <span className="section-note">8 类 · 共 {spots.length} 条</span>
        </div>
        <CategoryStats items={categoryItems} />
      </section>
    </>
  )
}
