export interface SourceStats {
  files: number
  lines: number
}

/** 源码体量统计（统计口径见 articles/01：find src -name "*.ts" -o -name "*.tsx" | xargs wc -l） */
export const sourceStats: SourceStats = {
  files: 1884,
  lines: 512664,
}

export interface DirOverview {
  path: string
  note: string
}

/** src/ 顶层目录职责全景（提炼自 articles/01 末节「顶层目录全景」） */
export const topLevelDirs: DirOverview[] = [
  { path: 'entrypoints/', note: '进程入口层，cli.tsx 快速分发、init.ts 完整初始化' },
  { path: 'bootstrap/', note: '全局状态单例 state.ts，被设计成 import DAG 的叶子' },
  { path: 'query/', note: '主 agent loop，请求编排、token 预算、stop hooks' },
  { path: 'tools/', note: '42 个子目录，每个工具一个目录，统一 Tool 接口' },
  { path: 'commands/', note: '斜杠命令与 skill 的加载、过滤、可用性' },
  { path: 'services/', note: '横切服务：analytics、api、mcp、oauth、compact、SessionMemory 等' },
  { path: 'components/', note: '389 个 .ts/.tsx 文件，Ink TUI 的全部 React 组件' },
  { path: 'ink/', note: 'vendored 并改造过的 Ink 渲染器，含 dom、frame、focus、termio' },
  { path: 'hooks/', note: '百余个 React UI hooks（agent 的 hooks 系统在 utils/hooks* 与 types/hooks.ts）' },
  { path: 'bridge/', note: 'remote-control 桥接，把本机变成 claude.ai/code 的远端环境' },
  { path: 'utils/', note: '最大的杂项层（300+ 文件）：settings、permissions、git、telemetry、worktree 等' },
  { path: '其余垂直特性目录', note: 'keybindings、vim、voice、skills、plugins、migrations、server、remote、coordinator、assistant、buddy、tasks、memdir、outputStyles、screens' },
]
