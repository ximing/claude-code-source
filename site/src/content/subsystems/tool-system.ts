import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'tool-system',
  title: 'tool-system 工具系统',
  summary: '超宽 Tool 契约、feature 门注册表、按输入判定并发安全的分区调度与单次调用生命周期',
  articleRef: { index: 4, file: '04-tool-system.md' },
  why: {
    problem:
      '模型一次响应可返回多个 tool_use block，无脑全并发会踩文件写冲突，全串行又白白浪费延迟——调度必须在安全与吞吐之间找到一条可解释的界线。同时工具集随模式与 feature 变化：SIMPLE 模式、REPL 模式、coordinator 模式、构建期 feature flag、settings 的 deny 规则都会改变可用工具，注册不能是一份静态列表。',
    tradeoffs: [
      {
        choice: '按输入判定并发安全',
        gaveUp: '按工具类型静态标注',
        reason:
          'isConcurrencySafe 接收解析后的 input，BashTool 对 ls 可以答并发安全、对 rm 答不安全，同一工具按实际参数给出不同答案，换来更细粒度的并发度；代价是每个工具都要实现判定函数，而判定本身可能抛异常（如 shell-quote 解析失败），调度层必须 catch 后保守降级为串行。',
      },
      {
        choice: '分区保序调度',
        gaveUp: '依赖图调度',
        reason:
          'partitionToolCalls 用一次 reduce 把连续并发安全调用合并成并发批、其余各自成串行批，实现仅 30 行，批次边界就是同步点，语义一眼可验证；代价是理论并发度不满——[Read, Read, Edit, Read] 中最后一个 Read 只能等 Edit 跑完，无法与前两个 Read 同批。',
      },
      {
        choice: '超宽 Tool 契约',
        gaveUp: '按能力拆分接口',
        reason:
          'Tool 接口把执行、调度决策、提示词面、近十个 React 渲染钩子统一在一个泛型对象上，LLM 交互面与 UI 渲染面共享同一份定义，MCP 工具与内置工具同构；代价是接口字段众多，实现者需理解全部语义——buildTool 的 fail-closed 默认值（不并发安全、非只读）就是为此兜底。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      {
        title: 'Tool 接口：超宽契约',
        note: '统一 Tool 接口；isConcurrencySafe 接收 input——Bash 对 ls 和 rm 可给不同答案',
        anchor: 'tool-contract',
      },
      {
        title: 'tools.ts：feature-gated 注册表',
        note: 'USER_TYPE/feature 门求值现场；SIMPLE 模式只留 Bash/Read/Edit；工具池排序为 prompt cache 设计',
        anchor: 'tool-registry',
      },
      {
        title: 'toolOrchestration：分区调度',
        note: '连续并发安全调用合并成并发批，其余自成串行批；批次保序，边界即同步点',
        anchor: 'tool-partition',
      },
      {
        title: 'runToolUse：单次调用生命周期',
        note: 'schema 校验 → hooks → 权限 → 执行 → 结果封装',
        anchor: 'tool-lifecycle',
      },
    ],
  },
  how: [
    {
      id: 'tool-contract',
      title: '安全性按输入判定',
      explanation:
        'partitionToolCalls 全文只有一次 reduce，却叠了三层防御：先用 inputSchema.safeParse 解析输入，解析失败保守地视为并发不安全；isConcurrencySafe 接收的是解析后的 input——这意味着安全性按输入判定，BashTool 对 ls 可以答安全、对 rm 答不安全；判定函数本身可能抛异常（注释举例 shell-quote 解析失败），catch 后同样降级为串行。所有不确定路径的取值方向一致：fail-closed，宁可串行不可冒险并发。',
      code: {
        file: 'src/services/tools/toolOrchestration.ts',
        lines: [86, 116],
        snippet: `/**
 * Partition tool calls into batches where each batch is either:
 * 1. A single non-read-only tool, or
 * 2. Multiple consecutive read-only tools
 */
function partitionToolCalls(
  toolUseMessages: ToolUseBlock[],
  toolUseContext: ToolUseContext,
): Batch[] {
  return toolUseMessages.reduce((acc: Batch[], toolUse) => {
    const tool = findToolByName(toolUseContext.options.tools, toolUse.name)
    const parsedInput = tool?.inputSchema.safeParse(toolUse.input)
    const isConcurrencySafe = parsedInput?.success
      ? (() => {
          try {
            return Boolean(tool?.isConcurrencySafe(parsedInput.data))
          } catch {
            // If isConcurrencySafe throws (e.g., due to shell-quote parse failure),
            // treat as not concurrency-safe to be conservative
            return false
          }
        })()
      : false
    if (isConcurrencySafe && acc[acc.length - 1]?.isConcurrencySafe) {
      acc[acc.length - 1]!.blocks.push(toolUse)
    } else {
      acc.push({ isConcurrencySafe, blocks: [toolUse] })
    }
    return acc
  }, [])
}`,
      },
    },
    {
      id: 'tool-registry',
      title: '工具池排序为 prompt cache 服务',
      explanation:
        'assembleToolPool 把内置工具与 MCP 工具合成最终工具池，排序逻辑完全为 prompt cache 服务：内置工具按名排序构成连续前缀，MCP 工具按名排序后追加。注释解释了原因——服务端的 claude_code_system_cache_policy 在最后一个前缀匹配的内置工具之后放置全局 cache breakpoint，若扁平排序让 MCP 工具插入内置工具之间，任何 MCP 工具变动都会使其后的所有 cache key 失效。uniqBy 保留插入序，重名时内置工具胜出。工具列表的字节稳定性直接等于缓存命中率。',
      code: {
        file: 'src/tools.ts',
        lines: [345, 367],
        snippet: `export function assembleToolPool(
  permissionContext: ToolPermissionContext,
  mcpTools: Tools,
): Tools {
  const builtInTools = getTools(permissionContext)

  // Filter out MCP tools that are in the deny list
  const allowedMcpTools = filterToolsByDenyRules(mcpTools, permissionContext)

  // Sort each partition for prompt-cache stability, keeping built-ins as a
  // contiguous prefix. The server's claude_code_system_cache_policy places a
  // global cache breakpoint after the last prefix-matched built-in tool; a flat
  // sort would interleave MCP tools into built-ins and invalidate all downstream
  // cache keys whenever an MCP tool sorts between existing built-ins. uniqBy
  // preserves insertion order, so built-ins win on name conflict.
  // Avoid Array.toSorted (Node 20+) — we support Node 18. builtInTools is
  // readonly so copy-then-sort; allowedMcpTools is a fresh .filter() result.
  const byName = (a: Tool, b: Tool) => a.name.localeCompare(b.name)
  return uniqBy(
    [...builtInTools].sort(byName).concat(allowedMcpTools.sort(byName)),
    'name',
  )
}`,
      },
    },
    {
      id: 'tool-partition',
      title: '分区保序的语义',
      explanation:
        '与 tool-contract 同一段代码，这里读的是它的调度语义：reduce 只在"当前调用安全且上一批是并发批"时并入上一批，否则开一个新批。模型输出 [Read, Read, Edit, Read] 会被切成 [并发批×2, 串行×1, 串行×1]——前两个 Read 同批并发，Edit 独占一个串行批，最后一个 Read 虽然安全也只能自成一批。批次之间严格顺序执行，批次边界就是同步点：Edit 之前所有读的结果已经落齐，Edit 之后的读必然看到 Edit 生效后的文件。并发批内部由 all() 生成器组合子限流（默认上限 10）。',
      code: {
        file: 'src/services/tools/toolOrchestration.ts',
        lines: [86, 116],
        snippet: `/**
 * Partition tool calls into batches where each batch is either:
 * 1. A single non-read-only tool, or
 * 2. Multiple consecutive read-only tools
 */
function partitionToolCalls(
  toolUseMessages: ToolUseBlock[],
  toolUseContext: ToolUseContext,
): Batch[] {
  return toolUseMessages.reduce((acc: Batch[], toolUse) => {
    const tool = findToolByName(toolUseContext.options.tools, toolUse.name)
    const parsedInput = tool?.inputSchema.safeParse(toolUse.input)
    const isConcurrencySafe = parsedInput?.success
      ? (() => {
          try {
            return Boolean(tool?.isConcurrencySafe(parsedInput.data))
          } catch {
            // If isConcurrencySafe throws (e.g., due to shell-quote parse failure),
            // treat as not concurrency-safe to be conservative
            return false
          }
        })()
      : false
    if (isConcurrencySafe && acc[acc.length - 1]?.isConcurrencySafe) {
      acc[acc.length - 1]!.blocks.push(toolUse)
    } else {
      acc.push({ isConcurrencySafe, blocks: [toolUse] })
    }
    return acc
  }, [])
}`,
      },
    },
    {
      id: 'tool-lifecycle',
      title: '单次调用的生命周期',
      explanation:
        '进入生命周期之前，工具先要活过 getTools 的过滤链。摘录是链的第一环：CLAUDE_CODE_SIMPLE 下只留 Bash/Read/Edit 三件套（REPL 模式则改用 REPLTool 包装，coordinator 模式额外注入 Agent/TaskStop/SendMessage）。SIMPLE 快路径之后还有三道：filterToolsByDenyRules 用与运行时权限相同的 matcher 把 settings 里 blanket deny 的工具提前摘掉（mcp__server 前缀规则整批剥除）→ REPL 模式启用时隐藏 REPL_ONLY_TOOLS 原语，模型只能经 REPL 的 VM 间接使用 → 最后 isEnabled() 让每个工具自查环境。过了这条链的工具才进入 runToolUse 的生命周期：schema 校验 → PreToolUse hooks → 权限裁定 → 执行 → PostToolUse hooks 与结果封装。',
      code: {
        file: 'src/tools.ts',
        lines: [271, 296],
        snippet: `export const getTools = (permissionContext: ToolPermissionContext): Tools => {
  // Simple mode: only Bash, Read, and Edit tools
  if (isEnvTruthy(process.env.CLAUDE_CODE_SIMPLE)) {
    // --bare + REPL mode: REPL wraps Bash/Read/Edit/etc inside the VM, so
    // return REPL instead of the raw primitives. Matches the non-bare path
    // below which also hides REPL_ONLY_TOOLS when REPL is enabled.
    if (isReplModeEnabled() && REPLTool) {
      const replSimple: Tool[] = [REPLTool]
      if (
        feature('COORDINATOR_MODE') &&
        coordinatorModeModule?.isCoordinatorMode()
      ) {
        replSimple.push(TaskStopTool, getSendMessageTool())
      }
      return filterToolsByDenyRules(replSimple, permissionContext)
    }
    const simpleTools: Tool[] = [BashTool, FileReadTool, FileEditTool]
    // When coordinator mode is also active, include AgentTool and TaskStopTool
    // so the coordinator gets Task+TaskStop (via useMergedTools filtering) and
    // workers get Bash/Read/Edit (via filterToolsForAgent filtering).
    if (
      feature('COORDINATOR_MODE') &&
      coordinatorModeModule?.isCoordinatorMode()
    ) {
      simpleTools.push(AgentTool, TaskStopTool, getSendMessageTool())
    }`,
      },
    },
  ],
}

export default subsystem
