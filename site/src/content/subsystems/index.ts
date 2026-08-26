import type { Subsystem } from '../types'
import bootstrap from './bootstrap'
import agentLoop from './agent-loop'
import streaming from './streaming'
import toolSystem from './tool-system'
import bashSecurity from './bash-security'
import fileTools from './file-tools'
import systemPrompt from './system-prompt'
import promptCaching from './prompt-caching'
import compaction from './compaction'
import memory from './memory'
import permission from './permission'
import sandbox from './sandbox'
import mcp from './mcp'
import skills from './skills'
import subagent from './subagent'
import hooks from './hooks'
import sessionStorage from './session-storage'
import tui from './tui'
import tasks from './tasks'
import hiddenSurface from './hidden-surface'

// 按文章序号 01→20 有序
export const subsystems: Subsystem[] = [
  bootstrap,      // 01
  agentLoop,      // 02
  streaming,      // 03
  toolSystem,     // 04
  bashSecurity,   // 05
  fileTools,      // 06
  systemPrompt,   // 07
  promptCaching,  // 08
  compaction,     // 09
  memory,         // 10
  permission,     // 11
  sandbox,        // 12
  mcp,            // 13
  skills,         // 14
  subagent,       // 15
  hooks,          // 16
  sessionStorage, // 17
  tui,            // 18
  tasks,          // 19
  hiddenSurface,  // 20
]
