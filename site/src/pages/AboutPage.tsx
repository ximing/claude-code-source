import { Link } from 'react-router-dom'
import { articles, articleByIndex, shortTitle } from '../content/articles'
import { subsystems } from '../content/subsystems'
import { sourceStats, topLevelDirs } from '../content/stats'

interface ReadingPath {
  name: string
  desc: string
  steps: number[]
}

const readingPaths: ReadingPath[] = [
  { name: '快速了解', desc: '最短路径看懂主链路', steps: [2, 4, 9, 11] },
  { name: '安全线', desc: '权限、防线与沙箱如何兜住风险', steps: [5, 11, 12] },
  { name: '取舍线', desc: '设计权衡最集中的四篇', steps: [6, 14, 15, 20] },
]

/** 从子系统注册表派生：文章序号 → 站内路由（20 篇全覆盖） */
const subsystemLinks: Record<number, string> = Object.fromEntries(
  subsystems.map(s => [s.articleRef.index, s.id]),
)

export default function AboutPage() {
  return (
    <main className="page about-page">
      <h1>关于本站</h1>
      <p>
        本站是对泄露版 Claude Code 源码的可视化导览：源码共{' '}
        <strong>{sourceStats.files.toLocaleString()}</strong> 个 .ts/.tsx 文件、
        <strong>{sourceStats.lines.toLocaleString()}</strong> 行，
        全部内容基于仓库 <code>articles/</code> 目录下 20 篇源码拆解。
      </p>

      <section>
        <h2>阅读路径</h2>
        <div className="reading-paths">
          {readingPaths.map(p => (
            <div key={p.name} className="reading-path">
              <h3>{p.name}</h3>
              <p className="reading-path-desc">{p.desc}</p>
              <ol>
                {p.steps.map(i => {
                  const a = articleByIndex(i)!
                  const subId = subsystemLinks[i]
                  return (
                    <li key={i}>
                      <span className="article-num">{String(i).padStart(2, '0')}</span>{' '}
                      {subId ? (
                        <Link to={`/subsystems/${subId}`}>{shortTitle(a)}</Link>
                      ) : (
                        <span>{shortTitle(a)}</span>
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>20 篇索引</h2>
        <ol className="article-index">
          {articles.map(a => {
            const subId = subsystemLinks[a.index]
            return (
              <li key={a.index}>
                <span className="article-num">{String(a.index).padStart(2, '0')}</span>{' '}
                <span>{shortTitle(a)}</span>{' '}
                <code className="article-file">articles/{a.file}</code>
                {subId && (
                  <>
                    {' '}
                    <Link to={`/subsystems/${subId}`}>可视化页 →</Link>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      </section>

      <section>
        <h2>源码统计</h2>
        <p>
          {sourceStats.files.toLocaleString()} 个 .ts/.tsx 文件，
          {sourceStats.lines.toLocaleString()} 行。顶层目录职责划分：
        </p>
        <ul className="dir-overview">
          {topLevelDirs.map(d => (
            <li key={d.path}>
              <code>{d.path}</code>：{d.note}
            </li>
          ))}
        </ul>
      </section>

      <footer className="home-footer">
        <Link to="/">← 返回总览</Link>
      </footer>
    </main>
  )
}
