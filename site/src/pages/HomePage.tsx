import { Link } from 'react-router-dom'
import { principles } from '../content/principles'
import OverviewMap, { layerNames, overviewNodes } from '../diagrams/OverviewMap'

export default function HomePage() {
  return (
    <main className="page">
      <h1>Claude Code 源码可视化导览</h1>
      <p className="home-intro">
        一张总图看懂 Claude Code 的七层架构与 20 个子系统：从启动链路、Agent
        主循环到权限管线与外围机制。
      </p>

      <section className="principles" aria-label="三条核心思想">
        {principles.map((p) => (
          <details key={p.title} className="principle-card">
            <summary className="principle-title">{p.title}</summary>
            <p className="principle-detail">{p.detail}</p>
          </details>
        ))}
      </section>

      <section aria-label="总架构图">
        <h2>总架构图</h2>
        <div className="overview-wrap">
          <OverviewMap />
        </div>

        {/* 窄屏降级：纵向卡片列表 */}
        <div className="overview-list">
          {layerNames.map((name, i) => (
            <section key={name} className="overview-list-layer">
              <h3 className={`overview-list-title tone-${i + 1}`}>{name}</h3>
              {overviewNodes
                .filter((n) => n.layer === i)
                .map((n) =>
                  n.status === 'active' ? (
                    <Link key={n.title} to={n.link!} className="overview-list-card">
                      <span className="overview-list-card-title">{n.title}</span>
                      <span className="overview-list-card-why">{n.why}</span>
                    </Link>
                  ) : (
                    <div
                      key={n.title}
                      className="overview-list-card pending"
                      aria-label={`${n.title}（待补：对应文章 ${String(
                        n.article,
                      ).padStart(2, '0')}）`}
                    >
                      <span className="overview-list-card-title">
                        {n.title}
                        <em className="overview-list-card-badge">
                          待补 · 文章 {String(n.article).padStart(2, '0')}
                        </em>
                      </span>
                      <span className="overview-list-card-why">{n.why}</span>
                    </div>
                  ),
                )}
            </section>
          ))}
        </div>
      </section>

      <footer className="home-footer">
        <Link to="/about">关于本站 →</Link>
      </footer>
    </main>
  )
}
