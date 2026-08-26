import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'bash-security',
  title: 'Bash 三层防线',
  tagline: '模型能发任意 shell 命令，怎么拦？三层防线层层设卡',
  summary:
    'tree-sitter AST 解析、规则/分类器/只读推断、路径约束与沙箱：三层纵深防御收敛在 bashToolHasPermission',
  articleRef: { index: 5, file: '05-bash-tool-security.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'parse', title: '解析' },
      { id: 'policy', title: '策略' },
      { id: 'runtime', title: '运行时' },
      { id: 'special', title: '特例', muted: true },
      { id: 'prompt', title: '写给模型', muted: true },
    ],
    nodes: [
      {
        id: 'ast-gate',
        kind: 'decision',
        lane: 'parse',
        label: '可信拆开？',
        hover: {
          what:
            'tree-sitter 解析出三形态：simple、too-complex、parse-unavailable。',
          why: '先回答"这个字符串能不能被信任地拆开"，再谈策略。',
          numbers: [
            'too-complex 转 ask 前先跑 checkEarlyExitDeny，deny 不被降级',
            'simple 的子命令/重定向/argv 缓存供下游，避免正则重解析',
          ],
          source: 'bashPermissions.ts:1670-1806',
        },
        anchor: 'ast',
      },
      {
        id: 'legacy-checks',
        kind: 'mechanism',
        lane: 'parse',
        label: 'legacy 安检',
        badge: '23项',
        loss: 1,
        hover: {
          what: '解析器不可用时回退 legacy 防线：23 项解析器差异检测的编目。',
          why: '每项检查对应一种"解析器看到的"与"bash 实际执行的"不一致。',
          tradeoff: '覆盖面 ⇄ 每出现新绕过手法就要登记一项，文件已 2592 行',
          numbers: [
            'IFS 注入、/proc/*/environ、Unicode 空白、花括号展开等',
            'zsh =cmd 等号展开可绕过 Bash(curl:*) 前缀规则',
          ],
          source: 'bashSecurity.ts:77-101, 2257',
        },
        anchor: 'ast',
      },
      {
        id: 'rule-match',
        kind: 'mechanism',
        lane: 'policy',
        label: '规则匹配',
        badge: '归一化',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '原始命令' }],
          after: [
            { kind: 'stub', size: 3, label: '剥包装' },
            { kind: 'keep', size: 7, label: '归一化' },
          ],
        },
        hover: {
          what:
            'exact/prefix/wildcard 三种规则；匹配前剥重定向、安全包装命令与前缀环境变量。',
          why: '让 Bash(npm install:*) 能匹配 timeout 10 npm install foo。',
          tradeoff:
            'deny/ask 迭代剥到不动点；allow 不激进剥，防 LD_PRELOAD=evil 放行',
          numbers: [
            'prefix 强制词边界：ls:* 不匹配 lsof',
            'prefix/wildcard 不匹配复合命令，防转义错切绕过',
          ],
          source: 'bashPermissions.ts:778, 789-901',
        },
        anchor: 'rules',
      },
      {
        id: 'classifier',
        kind: 'mechanism',
        lane: 'policy',
        label: 'Haiku分类器',
        badge: '弹窗竞速',
        hover: {
          what: 'deny/ask 自然语言规则用 Haiku 并行分类，deny 优先。',
          why: '推测性分类器在弹窗准备阶段提前发起，把网络延迟藏进用户看弹窗的时间。',
          numbers: [
            '高置信放行且用户未交互 → 自动批准',
            '所有 ask 分支附挂 pendingClassifierCheck，弹窗与后台分类器竞速',
          ],
          source: 'bashPermissions.ts:1497-1657, 1876-1932',
        },
        anchor: 'rules',
      },
      {
        id: 'readonly',
        kind: 'mechanism',
        lane: 'policy',
        label: '只读推断',
        badge: '白名单',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '命令+参数' }],
          after: [
            { kind: 'keep', size: 6, label: '白名单' },
            { kind: 'drop', size: 4, label: '危险flag' },
          ],
        },
        hover: {
          what:
            'COMMAND_ALLOWLIST + flag 解析判定只读，不是正则黑名单；只读命令自动放行且可并行。',
          why: '白名单注释本身是攻击史：fd -x/-l、xargs -i/-e 被刻意排除。',
          numbers: [
            '拒绝含 $ 的 token：校验器当位置参数，bash 展开成任意文件写',
            '拒绝同时含 { 与 ,/.. 的 token（花括号展开混淆）',
          ],
          source: 'readOnlyValidation.ts:128, 1246-1408',
        },
        anchor: 'readonly',
      },
      {
        id: 'deny-priority',
        kind: 'decision',
        lane: 'policy',
        label: 'deny 优先',
        hover: {
          what: '贯穿三层的原则：deny 不可被降级为 ask。',
          why: '有 Bash(eval:*) deny 的用户期望 eval "rm" 被 block，而不是降级成 ask。',
          numbers: [
            'too-complex 先跑 checkEarlyExitDeny 再 ask',
            '子命令聚合先找 deny 再找 ask',
            '通配 ask 不得盖住子命令的 prefix deny',
          ],
          source: 'bashPermissions.ts:1295-1336, 1741-1783, 2248-2266',
        },
        anchor: 'rules',
      },
      {
        id: 'verdict',
        kind: 'terminal',
        lane: 'policy',
        label: '允许/询问/拒绝',
        hover: {
          what: '所有决策汇聚于 bashToolHasPermission，子命令决策聚合后出最终结果。',
          source: 'bashPermissions.ts:1663',
        },
      },
      {
        id: 'path-guard',
        kind: 'mechanism',
        lane: 'runtime',
        label: '路径约束',
        hover: {
          what: 'checkPathConstraints 在规则检查之后对原始命令复核查写路径。',
          why: '进程替换 >(cmd) 直接 ask：写入目标不出现在重定向里。',
          numbers: [
            '有 AST 数据时绕开 shell-quote 的单引号反斜杠 bug',
            '管道分段被 allow 后仍对原命令跑路径检查，防 >> 漏检',
          ],
          source: 'pathValidation.ts:1013；bashPermissions.ts:1984-2055',
        },
        anchor: 'runtime',
      },
      {
        id: 'sandbox',
        kind: 'mechanism',
        lane: 'runtime',
        label: '沙箱',
        badge: '爆炸半径',
        loss: 1,
        hover: {
          what: '开启 autoAllowBashIfSandboxed 时，无显式规则的命令直接在沙箱内放行。',
          why: '把信任从"逐条审批模型行为"转移到"限制执行环境的爆炸半径"。',
          tradeoff:
            '弹窗被沙箱隔离替代 ⇄ excludedCommands 只是便利特性，不是安全边界',
          numbers: [
            'dangerouslyDisableSandbox 生效与否取决于策略位',
            '沙箱违规写进 stderr，模型后续轮次能读到失败原因',
          ],
          source: 'shouldUseSandbox.ts:18-20, 130；BashTool.tsx:709-710',
        },
        anchor: 'runtime',
      },
      {
        id: 'sed-channel',
        kind: 'mechanism',
        lane: 'special',
        label: 'sed当编辑',
        badge: '预览即执行',
        bars: {
          before: [{ kind: 'keep', size: 10, label: 'sed 命令' }],
          after: [{ kind: 'summary', size: 10, label: '编辑预览' }],
        },
        hover: {
          what: 'sed -i 严格解析后走 FileEdit 审批通道，根本不执行 sed。',
          why: '用户批准的是预览里的新文件内容，不是 sed 命令本身。',
          tradeoff:
            '编辑级审批体验 ⇄ _simulatedSedEdit 必须从模型可见 schema 剔除',
          numbers: [
            '必须一表达式一文件，flags 只许 [gpimIM1-9]，复杂形态回退普通流程',
            'applySedSubstitution 用随机盐占位符防替换串里 & 注入',
          ],
          source: 'sedEditParser.ts:49-322；BashTool.tsx:249-259, 627-629',
        },
        anchor: 'sed',
      },
      {
        id: 'powershell',
        kind: 'mechanism',
        lane: 'special',
        label: 'PowerShell',
        badge: 'TOCTOU',
        hover: {
          what: '同构防线按 PowerShell 语义重写：拒绝子表达式、脚本块、splatting。',
          numbers: [
            'Set-Location + 写 cmdlet 组合不自动放行（路径校验用过期 cwd）',
            '符号链接检测处理 -it 缩写、Unicode 破折号、反引号转义',
          ],
          source: 'PowerShellTool/modeValidation.ts:56-117, 163-318',
        },
        anchor: 'sed',
      },
      {
        id: 'prompt-guide',
        kind: 'mechanism',
        lane: 'prompt',
        label: '工具描述',
        badge: '最后一层',
        hover: {
          what: '把模型从 find/grep/cat/sed 引导向 Glob/Grep/Read/Edit/Write 专用工具。',
          why: '护栏的最后一层：让模型一开始就少生成会被拦的命令。',
          numbers: [
            'git 安全协议（不 amend、不跳 hooks）内联进 prompt',
            '沙箱配置 dedup + $TMPDIR 归一，保跨用户 prompt 缓存命中',
          ],
          source: 'prompt.ts:275-369, 163-190',
        },
      },
    ],
    edges: [
      { from: 'prompt-guide', to: 'ast-gate', label: '源头减负', tone: 'muted', hover: '让模型一开始就少生成会被拦的命令' },
      { from: 'ast-gate', to: 'rule-match', label: 'simple', tone: 'main', hover: 'AST 切出的子命令与 argv 缓存供下游，避免有 bug 的正则重解析' },
      { from: 'ast-gate', to: 'legacy-checks', label: '解析不可用', tone: 'fallback', hover: 'tree-sitter WASM 未加载时回退 legacy 正则防线' },
      { from: 'ast-gate', to: 'verdict', label: '复杂转ask', tone: 'fallback', hover: '先跑 checkEarlyExitDeny，显式 deny 不被降级成 ask' },
      { from: 'legacy-checks', to: 'rule-match', label: '通过安检', tone: 'main' },
      { from: 'rule-match', to: 'classifier', label: 'NL规则', tone: 'main', hover: '自然语言规则 Haiku 并行分类，deny 优先' },
      { from: 'rule-match', to: 'readonly', label: '只读？', tone: 'main', hover: '白名单 + flag 解析推断只读' },
      { from: 'classifier', to: 'deny-priority', label: '聚合', tone: 'main' },
      { from: 'deny-priority', to: 'verdict', label: 'deny优先', tone: 'main', hover: '先找 deny 再找 ask，保证三层防线的单调性' },
      { from: 'readonly', to: 'verdict', label: '自动放行', tone: 'main', hover: '只读命令可并行执行（isConcurrencySafe）' },
      { from: 'verdict', to: 'path-guard', label: '规则之后', tone: 'main', hover: '权限判断完成后运行时复核原始命令' },
      { from: 'path-guard', to: 'sandbox', label: '执行边界', tone: 'main' },
      { from: 'sed-channel', to: 'verdict', label: '走编辑审批', tone: 'muted', hover: '批准的是预览的新文件内容，不是 sed 命令本身' },
      { from: 'powershell', to: 'verdict', label: '同构镜像', tone: 'muted', hover: '同一套防线按 PowerShell 语义重写' },
    ],
  },
  why: {
    problem:
      'Bash 是能力最大、风险也最大的工具：模型可以发出任意 shell 字符串。单层权限弹窗挡不住解析器差异攻击——校验器看到的和 bash 实际执行的可能不是同一条命令。所以护栏全部实现在工具代码里而非系统提示词，组成纵深防御：解析层保证"看到的即执行的"，策略层在规则、分类器、只读推断之间取最快的放行路径，运行时层用路径约束与沙箱把前两层的误判爆炸半径限制住。',
    tradeoffs: [
      {
        choice: '护栏写在工具代码里',
        gaveUp: '写进系统提示词',
        reason:
          '1.2 万行工具代码实现确定性检查，不依赖模型自觉；代价是每出现一种新的解析器差异或绕过手法，都要在这些文件里登记一项对应检查——bashSecurity.ts 的 23 项编号检测就是这样积累下来的。',
      },
      {
        choice: '推测性分类器',
        gaveUp: '串行等分类结果',
        reason:
          'allow 分类在弹窗准备阶段提前发起、展示期间消费，高置信且用户未交互就自动批准，把一次网络调用的延迟藏进用户看弹窗的时间；代价是弹窗与后台分类器竞速的状态机更复杂，所有 ask 分支都要附挂 pendingClassifierCheck。',
      },
      {
        choice: '沙箱替代弹窗',
        gaveUp: '逐条审批模型行为',
        reason:
          'autoAllowBashIfSandboxed 开启时无显式规则的命令直接在沙箱内放行，把信任转移到限制执行环境的爆炸半径；代价是 excludedCommands 被明确声明为便利特性而非安全边界，真正的安全控制仍是会弹窗的沙箱权限系统——模型可传 dangerouslyDisableSandbox 请求绕过，但策略位说了算。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { title: 'AST 解析', note: 'tree-sitter 拆命令；拆不开转 ask', anchor: 'ast' },
      { title: '规则与分类器', note: '归一化匹配 + Haiku 分类', anchor: 'rules' },
      { title: '只读推断', note: '白名单 + flag 解析', anchor: 'readonly' },
      { title: '路径与沙箱', note: '运行时复核，沙箱限爆炸半径', anchor: 'runtime' },
      { title: '允许/询问/拒绝', note: '决策汇聚 bashToolHasPermission' },
    ],
  },
  how: [
    {
      id: 'ast',
      title: '第一层：AST 解析与注入检测',
      explanation:
        '权限决策的第一步不是查规则，而是 parseCommandRaw 做 tree-sitter 解析。解析结果有三形态：simple（干净的子命令列表）、too-complex（含命令替换、展开、控制流等无法静态分析的结构）、parse-unavailable（WASM 未加载）。too-complex 直接转 ask，但先跑 checkEarlyExitDeny 保证显式 deny 不被降级；simple 则把 AST 切出的子命令、重定向、argv 缓存下来供下游使用，避免下游再用有已知 bug 的正则/shell-quote 重解析。tree-sitter 不可用时回退 legacy 路径 bashCommandIsSafe_DEPRECATED——2592 行的 bashSecurity.ts 是一份"解析器差异攻击"编目：23 项编号检查各对应一种"我们的解析器看到的"与"bash 实际执行的"不一致，如 IFS 注入、/proc/*/environ 访问、Unicode 空白、zsh =cmd 等号展开（=curl evil.com 会被展开成 /usr/bin/curl，绕过前缀规则）。',
      code: {
        file: 'src/tools/BashTool/bashSecurity.ts',
        lines: [76, 101],
        snippet: `// Numeric identifiers for bash security checks (to avoid logging strings)
const BASH_SECURITY_CHECK_IDS = {
  INCOMPLETE_COMMANDS: 1,
  JQ_SYSTEM_FUNCTION: 2,
  JQ_FILE_ARGUMENTS: 3,
  OBFUSCATED_FLAGS: 4,
  SHELL_METACHARACTERS: 5,
  DANGEROUS_VARIABLES: 6,
  NEWLINES: 7,
  DANGEROUS_PATTERNS_COMMAND_SUBSTITUTION: 8,
  DANGEROUS_PATTERNS_INPUT_REDIRECTION: 9,
  DANGEROUS_PATTERNS_OUTPUT_REDIRECTION: 10,
  IFS_INJECTION: 11,
  GIT_COMMIT_SUBSTITUTION: 12,
  PROC_ENVIRON_ACCESS: 13,
  MALFORMED_TOKEN_INJECTION: 14,
  BACKSLASH_ESCAPED_WHITESPACE: 15,
  BRACE_EXPANSION: 16,
  CONTROL_CHARACTERS: 17,
  UNICODE_WHITESPACE: 18,
  MID_WORD_HASH: 19,
  ZSH_DANGEROUS_COMMANDS: 20,
  BACKSLASH_ESCAPED_OPERATORS: 21,
  COMMENT_QUOTE_DESYNC: 22,
  QUOTED_NEWLINE: 23,
} as const`,
        context: `// Numeric identifiers for bash security checks (to avoid logging strings)
const BASH_SECURITY_CHECK_IDS = {
  INCOMPLETE_COMMANDS: 1,
  JQ_SYSTEM_FUNCTION: 2,
  JQ_FILE_ARGUMENTS: 3,
  OBFUSCATED_FLAGS: 4,
  SHELL_METACHARACTERS: 5,
  DANGEROUS_VARIABLES: 6,
  NEWLINES: 7,
  DANGEROUS_PATTERNS_COMMAND_SUBSTITUTION: 8,
  DANGEROUS_PATTERNS_INPUT_REDIRECTION: 9,
  DANGEROUS_PATTERNS_OUTPUT_REDIRECTION: 10,
  IFS_INJECTION: 11,
  GIT_COMMIT_SUBSTITUTION: 12,
  PROC_ENVIRON_ACCESS: 13,
  MALFORMED_TOKEN_INJECTION: 14,
  BACKSLASH_ESCAPED_WHITESPACE: 15,
  BRACE_EXPANSION: 16,
  CONTROL_CHARACTERS: 17,
  UNICODE_WHITESPACE: 18,
  MID_WORD_HASH: 19,
  ZSH_DANGEROUS_COMMANDS: 20,
  BACKSLASH_ESCAPED_OPERATORS: 21,
  COMMENT_QUOTE_DESYNC: 22,
  QUOTED_NEWLINE: 23,
} as const

type ValidationContext = {
  originalCommand: string
  baseCommand: string
  unquotedContent: string
  fullyUnquotedContent: string
  /** fullyUnquoted before stripSafeRedirections — used by validateBraceExpansion
   * to avoid false negatives from redirection stripping creating backslash adjacencies */
  fullyUnquotedPreStrip: string
  /** Like fullyUnquotedPreStrip but preserves quote characters ('/"): e.g.,
   * echo 'x'# → echo ''# (the quote chars remain, revealing adjacency to #) */
  unquotedKeepQuoteChars: string
  /** Tree-sitter analysis data, if available. Validators can use this for
   * more accurate analysis when present, falling back to regex otherwise. */
  treeSitter?: TreeSitterAnalysis | null
}`,
      },
    },
    {
      id: 'rules',
      title: '规则匹配与推测性分类器',
      explanation:
        '规则匹配前先做归一化：剥离输出重定向，让 Bash(python:*) 能匹配 python script.py > out.txt；剥离 timeout/nice/nohup 等安全包装命令与前缀环境变量。对 deny/ask 规则剥离更激进——迭代到不动点，处理 nohup FOO=bar timeout 5 claude 这种多层交错；allow 规则有意不这么做（HackerOne #3543050：否则 LD_PRELOAD=evil allowed_cmd 会被放行）。两条防绕过：prefix/wildcard 不匹配复合命令；prefix 强制词边界，防 ls:* 匹配 lsof。自然语言规则用 Haiku 并行分类，deny 优先；allow 方向的推测性分类器在弹窗准备阶段提前发起，展示期间消费，高置信且用户未交互即自动批准，把网络延迟藏进看弹窗的时间。贯穿原则：deny 不可降级为 ask——子命令聚合先找 deny 再找 ask，通配 ask 不得盖住子命令上的 prefix deny。',
      code: {
        file: 'src/tools/BashTool/bashPermissions.ts',
        lines: [894, 901],
        snippet: `                // Ensure word boundary: prefix must be followed by space or end of string
                // This prevents "ls:*" from matching "lsof" or "lsattr"
                if (cmdToMatch === bashRule.prefix) {
                  return true
                }
                if (cmdToMatch.startsWith(bashRule.prefix + ' ')) {
                  return true
                }`,
        context: `                // Ensure word boundary: prefix must be followed by space or end of string
                // This prevents "ls:*" from matching "lsof" or "lsattr"
                if (cmdToMatch === bashRule.prefix) {
                  return true
                }
                if (cmdToMatch.startsWith(bashRule.prefix + ' ')) {
                  return true
                }
                // Also match "xargs <prefix>" for bare xargs with no flags.
                // This allows Bash(grep:*) to match "xargs grep pattern",
                // and deny rules like Bash(rm:*) to block "xargs rm file".
                // Natural word-boundary: "xargs -n1 grep" does NOT start with
                // "xargs grep " so flagged xargs invocations are not matched.
                const xargsPrefix = 'xargs ' + bashRule.prefix
                if (cmdToMatch === xargsPrefix) {
                  return true
                }
                return cmdToMatch.startsWith(xargsPrefix + ' ')`,
      },
    },
    {
      id: 'readonly',
      title: '只读推断：白名单 + flag 解析',
      explanation:
        '只读命令自动放行由 checkReadOnlyConstraints 完成，同时决定 isConcurrencySafe（只读命令可并行执行）。判定分两步：先整体安检（能解析、过 legacy 检查、不含易受 WebDAV 攻击的 Windows UNC 路径），外加三条 git 守卫（含 cd+git 的复合命令、bare 仓库结构、写 git 内部路径再跑 git 均不放行）；再逐子命令过 isCommandReadOnly。单条判定是白名单 + flag 解析而非正则黑名单：COMMAND_ALLOWLIST 为每个命令声明 safeFlags 表，拒绝任何含 $ 的 token（shell-quote 保留字面量但 bash 运行时展开，造成解析器差异——git diff "$Z--output=/tmp/pwned" 是任意文件写）、拒绝花括号混淆，再逐 flag 对照校验。白名单注释本身是攻击史：fd 的 -x/--exec 与 -l、xargs 的 -i 和 -e 都被刻意排除。',
      code: {
        file: 'src/tools/BashTool/readOnlyValidation.ts',
        lines: [1328, 1357],
        snippet: `  // SECURITY: Reject ANY token containing \`$\` (variable expansion). The
  // \`env => \\\`$\${env}\\\`\` callback at line 825 preserves \`$VAR\` as LITERAL TEXT
  // in tokens, but bash expands it at runtime (unset vars → empty string).
  // This parser differential defeats BOTH validateFlags and callbacks:
  //
  //   (1) \`$VAR\`-prefix defeats validateFlags \`startsWith('-')\` check:
  //       \`git diff "$Z--output=/tmp/pwned"\` → token \`$Z--output=/tmp/pwned\`
  //       (starts with \`$\`) falls through as positional at ~:1730. Bash runs
  //       \`git diff --output=/tmp/pwned\`. ARBITRARY FILE WRITE, zero perms.
  //
  //   (2) \`$VAR\`-prefix → RCE via \`rg --pre\`:
  //       \`rg . "$Z--pre=bash" FILE\` → executes \`bash FILE\`. rg's config has
  //       no regex and no callback. SINGLE-STEP ARBITRARY CODE EXECUTION.
  //
  //   (3) \`$VAR\`-infix defeats additionalCommandIsDangerousCallback regex:
  //       \`ps ax"$Z"e\` → token \`ax$Ze\`. The ps callback regex
  //       \`/^[a-zA-Z]*e[a-zA-Z]*$/\` fails on \`$\` → "not dangerous". Bash runs
  //       \`ps axe\` → env vars for all processes. A fix limited to \`$\`-PREFIXED
  //       tokens would NOT close this.
  //
  // We check ALL tokens after the command prefix. Any \`$\` means we cannot
  // determine the runtime token value, so we cannot verify read-only safety.
  // This check must run BEFORE validateFlags and BEFORE callbacks.
  for (let i = commandTokens; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token) continue
    // Reject any token containing $ (variable expansion)
    if (token.includes('$')) {
      return false
    }`,
        context: `  // SECURITY: Reject ANY token containing \`$\` (variable expansion). The
  // \`env => \\\`$\${env}\\\`\` callback at line 825 preserves \`$VAR\` as LITERAL TEXT
  // in tokens, but bash expands it at runtime (unset vars → empty string).
  // This parser differential defeats BOTH validateFlags and callbacks:
  //
  //   (1) \`$VAR\`-prefix defeats validateFlags \`startsWith('-')\` check:
  //       \`git diff "$Z--output=/tmp/pwned"\` → token \`$Z--output=/tmp/pwned\`
  //       (starts with \`$\`) falls through as positional at ~:1730. Bash runs
  //       \`git diff --output=/tmp/pwned\`. ARBITRARY FILE WRITE, zero perms.
  //
  //   (2) \`$VAR\`-prefix → RCE via \`rg --pre\`:
  //       \`rg . "$Z--pre=bash" FILE\` → executes \`bash FILE\`. rg's config has
  //       no regex and no callback. SINGLE-STEP ARBITRARY CODE EXECUTION.
  //
  //   (3) \`$VAR\`-infix defeats additionalCommandIsDangerousCallback regex:
  //       \`ps ax"$Z"e\` → token \`ax$Ze\`. The ps callback regex
  //       \`/^[a-zA-Z]*e[a-zA-Z]*$/\` fails on \`$\` → "not dangerous". Bash runs
  //       \`ps axe\` → env vars for all processes. A fix limited to \`$\`-PREFIXED
  //       tokens would NOT close this.
  //
  // We check ALL tokens after the command prefix. Any \`$\` means we cannot
  // determine the runtime token value, so we cannot verify read-only safety.
  // This check must run BEFORE validateFlags and BEFORE callbacks.
  for (let i = commandTokens; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token) continue
    // Reject any token containing $ (variable expansion)
    if (token.includes('$')) {
      return false
    }
    // Reject tokens with BOTH \`{\` and \`,\` (brace expansion obfuscation).
    // \`git diff {@'{'0},--output=/tmp/pwned}\` → shell-quote strips quotes
    // → token \`{@{0},--output=/tmp/pwned}\` has \`{\` + \`,\` → brace expansion.
    // This is defense-in-depth with validateBraceExpansion in bashSecurity.ts.
    if (token.includes('{') && (token.includes(',') || token.includes('..'))) {
      return false
    }
  }`,
      },
    },
    {
      id: 'runtime',
      title: '运行时：路径约束与沙箱',
      explanation:
        'checkPathConstraints 在规则检查之后对原始命令复核：进程替换 >(cmd) 直接 ask，因为 echo secret > >(tee .git/config) 的写入目标不出现在重定向里；有 AST 数据时直接用 AST 的重定向与 argv，绕开 shell-quote 的单引号反斜杠 bug；管道各段被 allow 后仍须对原始命令跑路径检查，因为分段处理会剥掉重定向导致 >> 漏检。沙箱决策在 shouldUseSandbox：未启用、模型传 dangerouslyDisableSandbox 且策略允许、或命中排除清单时不用沙箱。排除清单的匹配也做不动点剥离，但文件顶部明确声明它是便利特性而非安全边界。开启 autoAllowBashIfSandboxed 时，无显式 deny/ask 规则的命令直接在沙箱内放行——把信任从逐条审批转移到限制爆炸半径。沙箱违规不会被静默吞掉：违规信息写进 stderr，模型在后续轮次能读到失败原因。',
      code: {
        file: 'src/tools/BashTool/shouldUseSandbox.ts',
        lines: [130, 141],
        snippet: `export function shouldUseSandbox(input: Partial<SandboxInput>): boolean {
  if (!SandboxManager.isSandboxingEnabled()) {
    return false
  }

  // Don't sandbox if explicitly overridden AND unsandboxed commands are allowed by policy
  if (
    input.dangerouslyDisableSandbox &&
    SandboxManager.areUnsandboxedCommandsAllowed()
  ) {
    return false
  }`,
        context: `export function shouldUseSandbox(input: Partial<SandboxInput>): boolean {
  if (!SandboxManager.isSandboxingEnabled()) {
    return false
  }

  // Don't sandbox if explicitly overridden AND unsandboxed commands are allowed by policy
  if (
    input.dangerouslyDisableSandbox &&
    SandboxManager.areUnsandboxedCommandsAllowed()
  ) {
    return false
  }

  if (!input.command) {
    return false
  }

  // Don't sandbox if the command contains user-configured excluded commands
  if (containsExcludedCommand(input.command)) {
    return false
  }

  return true
}`,
      },
    },
    {
      id: 'sed',
      title: 'sed 特例与 PowerShell 镜像',
      explanation:
        'sed -i 语义上是文件编辑而非 shell 执行，为此单建一条通道：parseSedEditCommand 严格解析（必须含 -i、恰好一个表达式一个文件、s/pattern/replacement/flags 形式、flags 只许 [gpimIM1-9]），遇到 glob、未知 flag、多文件一律返回 null 回退普通 bash 流程。解析成功后用户可见名称直接渲染成 FileEdit 工具名，弹窗走 diff 预览——用户批准的是预览里的新文件内容而不是 sed 命令本身；批准后写入 _simulatedSedEdit 字段，applySedEdit 直接写文件，sed 根本不执行。该字段被刻意从模型可见 schema 剔除，否则模型可用无害命令配任意文件写绕过权限与沙箱。PowerShellTool 是同构镜像，但威胁模型按 PowerShell 语义重写：拒绝子表达式、脚本块、splatting，Set-Location 与写 cmdlet 组合不自动放行，还专门检测刚创建的符号链接造成的 TOCTOU。',
    },
  ],
}

export default subsystem
