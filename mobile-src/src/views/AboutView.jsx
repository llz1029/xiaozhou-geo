import { spots } from '../data/spots.js'

export default function AboutView({
  recentCount,
  visitedCount,
  progressCount,
  clearing,
  onRequestClear,
  onCancelClear,
  onClear,
}) {
  return (
    <>
      <div className="page-banner page-banner--short">
        <h1>关于我们</h1>
        <p>记录中国的山、水与路</p>
      </div>

      <section className="section about">
        <h2>我们做什么</h2>
        <p>
          山水行迹把走过的地方整理成短小的行迹：一张照片、几行说明、必须知道的数据。不写攻略清单，也不催你打卡。
        </p>
        <p>
          目前收录 {spots.length}{' '}
          条行迹，覆盖雪山、高原、峡谷、河谷、水乡、沙漠、荒原与乡野八类地貌。
        </p>
      </section>

      <section className="section about">
        <h2>阅读数据</h2>
        <p>
          最近浏览 {recentCount} 条 · 已浏览 {visitedCount} / {spots.length} 篇 · 记录阅读进度{' '}
          {progressCount} 条
        </p>
        <p className="about-note">
          以上数据只保存在本机浏览器，不会同步到其它设备；收藏可在「我的收藏」中单独管理。
        </p>
        {clearing ? (
          <div className="confirm-row">
            <span>确认清除？收藏不会被删除</span>
            <button className="btn btn-outline" type="button" onClick={onCancelClear}>
              取消
            </button>
            <button className="btn" type="button" onClick={onClear}>
              确认清除
            </button>
          </div>
        ) : (
          <button
            className="btn btn-outline"
            type="button"
            disabled={!recentCount && !visitedCount && !progressCount}
            onClick={onRequestClear}
          >
            清除阅读数据
          </button>
        )}
      </section>

      <section className="section about">
        <h2>联系与投稿</h2>
        <p>
          邮箱：<a href="mailto:hi@shanshui.journey">hi@shanshui.journey</a>
        </p>
        <p>
          投稿：<a href="mailto:photo@shanshui.journey">photo@shanshui.journey</a>
        </p>
        <p className="about-note">本站图片为示例素材，仅用于移动端体验演示。</p>
      </section>
    </>
  )
}
