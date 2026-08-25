export interface ArticleMeta {
  index: number
  file: string
  title: string
}

/** 仓库 articles/ 目录下 20 篇源码拆解的索引，title 取各文 frontmatter */
export const articles: ArticleMeta[] = [
  { index: 1, file: '01-bootstrap-and-architecture.md', title: 'Claude Code 源码拆解 01：启动链路与整体架构，51 万行源码怎么组织' },
  { index: 2, file: '02-agent-loop.md', title: 'Claude Code 源码拆解 02：Agent 主循环，queryLoop 状态机' },
  { index: 3, file: '03-streaming-and-api-client.md', title: 'Claude Code 源码拆解 03：流式协议与 API 客户端——边生成边执行' },
  { index: 4, file: '04-tool-system.md', title: 'Claude Code 源码拆解 04：工具系统架构：注册、调度与并发' },
  { index: 5, file: '05-bash-tool-security.md', title: 'Claude Code 源码拆解 05：Bash 工具的三层防线' },
  { index: 6, file: '06-file-and-search-tools.md', title: 'Claude Code 源码拆解 06：文件与搜索工具——为什么是 grep 而不是向量索引' },
  { index: 7, file: '07-system-prompt-assembly.md', title: 'Claude Code 源码拆解 07：系统提示词装配流水线' },
  { index: 8, file: '08-prompt-caching-and-cost.md', title: 'Claude Code 源码拆解 08：提示缓存与成本工程' },
  { index: 9, file: '09-context-compaction.md', title: 'Claude Code 源码拆解 09：上下文压缩体系——五层压缩策略' },
  { index: 10, file: '10-memory-system.md', title: 'Claude Code 源码拆解 10：记忆系统——文件记忆、自动提取与"做梦"整理' },
  { index: 11, file: '11-permission-pipeline.md', title: 'Claude Code 源码拆解 11：权限决策管线' },
  { index: 12, file: '12-sandbox-and-egress-proxy.md', title: 'Claude Code 源码拆解 12：沙箱与容器出口代理' },
  { index: 13, file: '13-mcp-client.md', title: 'Claude Code 源码拆解 13：MCP 客户端——连接、OAuth 与工具命名空间' },
  { index: 14, file: '14-skills-progressive-disclosure.md', title: 'Claude Code 源码拆解 14：Skills 渐进式披露的实现' },
  { index: 15, file: '15-subagent-and-multi-agent.md', title: 'Claude Code 源码拆解 15：Subagent 与多 Agent 体系' },
  { index: 16, file: '16-hooks-engine.md', title: 'Claude Code 源码拆解 16：Hooks 引擎——5022 行的用户扩展点' },
  { index: 17, file: '17-session-storage-and-resume.md', title: 'Claude Code 源码拆解 17：会话持久化与恢复' },
  { index: 18, file: '18-tui-rendering.md', title: 'Claude Code 源码拆解 18：TUI 渲染与交互层——重度 fork 的 Ink' },
  { index: 19, file: '19-tasks-and-automation.md', title: 'Claude Code 源码拆解 19：任务系统与自动化' },
  { index: 20, file: '20-hidden-surface.md', title: 'Claude Code 源码拆解 20：隐藏面：feature flag、彩蛋与对抗设计' },
]

export function articleByIndex(index: number): ArticleMeta | undefined {
  return articles.find(a => a.index === index)
}

/** 去掉「Claude Code 源码拆解 NN：」公共前缀，取正文标题 */
export function shortTitle(a: ArticleMeta): string {
  return a.title.replace(/^Claude Code 源码拆解 \d+：/, '')
}
