import type { Subsystem } from '../types'

const subsystem: Subsystem = {
  id: 'tui',
  title: 'TUI 渲染',
  tagline: '终端没有DOM，React怎么画？一帧=布局+缓冲+差量',
  summary:
    '重度 fork 的 Ink：自研 reconciler、打包 Int32Array screen buffer、帧间 diff 到 stdout，外加终端能力探测、长列表虚拟化、键位/vim/语音输入',
  articleRef: { index: 18, file: '18-tui-rendering.md' },
  hero: {
    kind: 'heroFlow',
    lanes: [
      { id: 'render', title: '渲染管线' },
      { id: 'buffer', title: '缓冲差量' },
      { id: 'detect', title: '终端协议' },
      { id: 'input', title: '输入系统' },
    ],
    nodes: [
      {
        id: 'reconciler',
        kind: 'stage',
        lane: 'render',
        label: 'reconciler',
        badge: '重度fork',
        hover: {
          what: '自定义 host config：宿主节点是 DOMElement/TextNode，各挂一个 Yoga 节点。',
          why: '终端没有任意矩形嵌套语义：Text 内嵌套文本降级 ink-virtual-text，Box 禁嵌 Text 内。',
          numbers: [
            'commit 级 profiling：慢布局 >20ms、慢绘制 >10ms 进 CLAUDE_CODE_COMMIT_LOG',
            'debugOwnerChain 沿 Fiber 链收集组件名，回答"谁导致这次重绘"',
          ],
          source: 'reconciler.ts:224, 338-345',
        },
        anchor: 'pipeline',
      },
      {
        id: 'frames',
        kind: 'mechanism',
        lane: 'render',
        label: '帧调度',
        badge: 'throttle',
        hover: {
          what: 'scheduleRender：按帧间隔节流的 queueMicrotask(onRender)。',
          why: 'resetAfterCommit 早于 layout 阶段，同步渲染会让 cursor 滞后一个 commit。',
          numbers: ['microtask 在同一事件循环 tick 内，吞吐不变'],
          source: 'ink.tsx:203-216',
        },
        anchor: 'pipeline',
      },
      {
        id: 'yoga',
        kind: 'stage',
        lane: 'render',
        label: 'Yoga布局',
        badge: '2578行',
        loss: 1,
        hover: {
          what: '不用原生 WASM/编译模块：yoga-layout 的纯 TypeScript 单遍 flexbox 移植。',
          tradeoff: '消除原生模块构建/分发矩阵 ⇄ 自行保证与上游语义对齐',
          numbers: [
            '覆盖 Ink 实际用子集；flex-wrap/baseline 等为对齐而实现但 Ink 未用',
            '不实现 aspect-ratio、content-box、RTL',
          ],
          source: 'native-ts/yoga-layout/index.ts:1-38',
        },
      },
      {
        id: 'virt',
        kind: 'mechanism',
        lane: 'render',
        label: '长列表虚拟化',
        badge: '±80行',
        loss: 1,
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全部消息' }],
          after: [
            { kind: 'keep', size: 3, label: '视窗' },
            { kind: 'drop', size: 7 },
          ],
        },
        hover: {
          what: '几千条消息窗口化：估高故意取低 3 行，overscan 上下 80 行，scrollTop 量化后才作快照。',
          why: '高估导致视口底部留白，低估只是多挂几项进 overscan。',
          numbers: [
            '单次 commit 最多新挂 25 项：MessageRow 首渲染约 1.5ms，194 项约 290ms 阻塞',
          ],
          source: 'useVirtualScroll.ts:14-58',
        },
        anchor: 'virtual',
      },
      {
        id: 'screenbuf',
        kind: 'mechanism',
        lane: 'buffer',
        label: '打包单元格',
        badge: '2×Int32',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '对象数组' }],
          after: [
            { kind: 'keep', size: 2, label: 'Int32' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: '屏幕是 Int32Array：每格 2 个 Int32（charId+style/hyperlink/width）',
          why: '200×120 屏避免分配 24000 个对象，diff 比较只有 2 次整数加载。',
          numbers: [
            'StylePool bit 0 编码"对空格可见"，一次位掩码跳过不可见空格',
            '宽字符=Wide 本体+SpacerTail 占位+软换行边界 SpacerHead',
          ],
          source: 'screen.ts:332-348, 122-141',
        },
        anchor: 'screen',
      },
      {
        id: 'blit',
        kind: 'mechanism',
        lane: 'buffer',
        label: '子树blit',
        badge: '整块拷贝',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全量渲染' }],
          after: [
            { kind: 'keep', size: 2, label: 'blit' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: '节点不脏且 Yoga 位置尺寸与缓存一致时，从 prevScreen 直接拷贝整块矩形不重渲染。',
          source: 'render-node-to-output.ts:452-482',
        },
        anchor: 'screen',
      },
      {
        id: 'diff',
        kind: 'mechanism',
        lane: 'buffer',
        label: '帧间diff',
        badge: 'stdout',
        bars: {
          before: [{ kind: 'keep', size: 10, label: '全屏' }],
          after: [
            { kind: 'keep', size: 2, label: '差异' },
            { kind: 'drop', size: 8 },
          ],
        },
        hover: {
          what: 'LogUpdate.render 把两帧差变成 stdout 字节流：逐格diff、跳spacer、用缓存样式转移串',
          numbers: [
            '未写入格两 word 全 0，diffEach 位级直接比较无需归一化',
            '视口变矮/变宽无法预测重排→全量重绘',
            '变化落在 scrollback 行（光标不可达）→全量重绘',
          ],
          source: 'log-update.ts:123-128, 221-248',
        },
        anchor: 'screen',
      },
      {
        id: 'decstbm',
        kind: 'decision',
        lane: 'buffer',
        label: '硬件滚动?',
        badge: 'DECSTBM',
        hover: {
          what: 'ScrollBox 滚动时发硬件滚动序列，prev buffer 用 shiftRows 模拟同一位移。',
          why: '发给终端的序列与 prev buffer 的 shiftRows 必须一致，否则下帧 diff 基准错。',
          numbers: [
            'CSI top;bot r 设滚动区 + CSI n S/T 滚动',
            'decstbmSafe=false（无 DEC 2026 同步更新）退回普通 diff',
          ],
          source: 'log-update.ts:149-185',
        },
        anchor: 'screen',
      },
      {
        id: 'tokenizer',
        kind: 'stage',
        lane: 'detect',
        label: 'tokenizer',
        badge: '流式',
        hover: {
          what: '逃逸序列流式状态机只做边界切分不做语义：ground/escape/csi/ss3/osc/dcs/apc。',
          numbers: [
            '增量 feed+flush 保留不完整序列，分包不会切断序列',
            'x10Mouse 只在 stdin 侧开：输出侧 \\x1b[M 是 CSI DL，会吞显示文本',
          ],
          source: 'termio/tokenize.ts:16-24, 37-44',
        },
        anchor: 'termio',
      },
      {
        id: 'querier',
        kind: 'mechanism',
        lane: 'detect',
        label: '能力探测',
        badge: 'DA1哨兵',
        hover: {
          what: '查询与键盘输入共享 stdin：每批查询以 DA1（CSI c）哨兵收尾，不用超时。',
          why: '自 VT100 起所有终端按序应答 DA1：响应先于 DA1=支持，DA1 先到=不支持。',
          numbers: [
            'DECXCPR 用 CSI ? 6 n：普通 DSR 响应与 Shift+F3 无法区分',
            'XTVERSION 走 pty 识别 xterm.js，SSH 场景依然有效',
          ],
          source: 'terminal-querier.ts:9-12, 83-113',
        },
        anchor: 'termio',
      },
      {
        id: 'terminal',
        kind: 'terminal',
        lane: 'detect',
        label: '真实终端',
        hover: {
          what: '最终消费者，能力参差不齐：探测结果回流渲染层，如滚轮 drain 的 xterm.js 特判。',
          numbers: ['xterm.js 固定步长平滑 drain；iTerm2/Ghostty 按比例 drain'],
          source: 'render-node-to-output.ts:20-25, 106-150',
        },
      },
      {
        id: 'keys',
        kind: 'mechanism',
        lane: 'input',
        label: '键位系统',
        badge: '四层',
        hover: {
          what: '默认绑定按 context 组织+平台/feature-flag 差异；用户绑定 chokidar 监听热重载。',
          numbers: [
            'ctrl+c/ctrl+d 不可重绑；ctrl+m 与 Enter 同发 CR 被禁',
            '等写入稳定（500ms 阈值/200ms 轮询）避免读到半截 JSON',
            '解析纯函数：后出现的绑定覆盖先出现的，action:null 显式解绑',
          ],
          source: 'reservedShortcuts.ts:16-67; loadUserBindings.ts:41-56',
        },
        anchor: 'input',
      },
      {
        id: 'vim',
        kind: 'mechanism',
        lane: 'input',
        label: 'vim状态机',
        badge: '11态',
        hover: {
          what: '显式转移表：d→operator，d2→operatorCount，d2w在fromOperatorCount合成执行',
          why: '返回闭包而非直接执行：副作用何时应用（撤销分组边界）由调用方决定。',
          numbers: ['e/E/$ inclusive、j/k/G linewise、gj/gk characterwise exclusive 均有显式标注'],
          source: 'vim/types.ts:59-75; transitions.ts:59-88',
        },
        anchor: 'input',
      },
      {
        id: 'voice',
        kind: 'mechanism',
        lane: 'input',
        label: '按住说话',
        badge: '200ms',
        hover: {
          what: '按住录音松开提交：终端无法上报物理松开，靠按键自动重复重置计时器，200ms 无新事件自动停止。',
          numbers: [
            'STT 走 voice_stream WebSocket（Deepgram 后端）',
            'locale 语言名映射 BCP-47，须落在服务端 allowlist 否则 1008 关闭、回退 en',
            '原生音频模块延迟加载：dlopen 会触发 TCC 麦克风弹窗',
          ],
          source: 'useVoice.ts:1-7, 34-93, 160',
        },
        anchor: 'input',
      },
    ],
    edges: [
      { from: 'virt', to: 'reconciler', label: '窗口化渲染', tone: 'main', hover: '只渲染 messages.slice(start,end)，上下 spacer 补足高度' },
      { from: 'reconciler', to: 'frames', label: 'commit驱动', tone: 'main' },
      { from: 'frames', to: 'yoga', label: '先布局', tone: 'main' },
      { from: 'yoga', to: 'screenbuf', label: '再渲染', tone: 'main', hover: 'onRender 一帧：renderer 画进 back buffer，再套选区/搜索高亮 overlay' },
      { from: 'screenbuf', to: 'blit', label: '不脏子树', tone: 'main' },
      { from: 'blit', to: 'diff', label: '双帧比较', tone: 'main' },
      { from: 'diff', to: 'decstbm', label: '滚动变化', tone: 'main' },
      { from: 'decstbm', to: 'terminal', label: '硬件滚动', tone: 'main', hover: '双重记账：终端收滚动序列，prev buffer 收等价 shiftRows，必须严格一致' },
      { from: 'diff', to: 'terminal', label: '逐格diff', tone: 'main' },
      { from: 'decstbm', to: 'diff', label: '无2026退回', tone: 'fallback', hover: '无 DEC 2026 同步更新时中间态会造成可见跳动，退回普通 diff' },
      { from: 'terminal', to: 'tokenizer', label: 'stdin字节', tone: 'muted', hover: '查询响应与键盘输入共享 stdin，靠 DA1 哨兵解决归属' },
      { from: 'tokenizer', to: 'querier', label: '响应解析', tone: 'main' },
      { from: 'querier', to: 'diff', label: '探测回流', tone: 'muted', hover: '终端识别结果回流渲染层：滚轮 drain 的 xterm.js 特判依赖 XTVERSION' },
      { from: 'tokenizer', to: 'keys', label: '按键事件', tone: 'main' },
      { from: 'vim', to: 'reconciler', label: '文本变更', tone: 'muted' },
      { from: 'voice', to: 'reconciler', label: '语音提交', tone: 'muted', hover: '按住说话松开提交，STT 文本进输入框' },
    ],
  },
  why: {
    problem:
      '终端没有 DOM、没有 CSS，只有字节流和网格单元格；要在其上跑 React，就得自研 reconciler、布局、screen buffer 与 diff。性能约束同样硬：200×120 的屏幕不能分配 24000 个对象，几千条消息的对话不能全量挂载，滚动一帧不能重写整个区域。而且终端能力参差不齐——查询响应和键盘输入共享 stdin，连"终端支持什么"都要用协议技巧探测。',
    tradeoffs: [
      {
        choice: '重度 fork Ink 全栈自研',
        gaveUp: '沿用上游 Ink 打补丁',
        reason:
          'reconciler、screen buffer、输出 diff、逃逸序列解析、布局引擎全部自研或重写，换来打包 Int32Array、DECSTBM 硬件滚动、选区 overlay 等终端特化优化空间；代价是与上游分道扬镳——布局引擎是 2578 行的纯 TS 移植，语义对齐要自己保证。',
      },
      {
        choice: 'microtask 延迟渲染',
        gaveUp: 'commit 内同步渲染',
        reason:
          'resetAfterCommit 早于 React 的 layout 阶段，同步渲染会让 useDeclaredCursor 设置的 cursor 状态滞后一个 commit，原生光标比输入框插入符慢一键；microtask 在同一事件循环 tick 内执行，吞吐不变。',
      },
      {
        choice: 'resize 同步处理',
        gaveUp: '常规的 debounce 防抖',
        reason:
          'debounce 会打开一个窗口：stdout.columns 已是新值而 Yoga 还是旧值，期间任何节流渲染（spinner、时钟）都会被 log-update 判定为宽度变化而清屏，debounce 触发后再清一次，形成双重闪烁；同步处理保证尺寸状态始终一致。',
      },
    ],
  },
  what: {
    kind: 'flow',
    steps: [
      { id: 's1', title: '窗口化挂载', note: 'slice(start,end)+spacer 补高', anchor: 'virtual' },
      { id: 's2', title: 'commit 布局', note: 'resetAfterCommit 先 Yoga 后渲染', anchor: 'pipeline' },
      { id: 's3', title: '打包缓冲', note: 'Int32Array 每格 2 个 word', anchor: 'screen' },
      { id: 's4', title: '帧间 diff', note: 'prev/next 差量变 stdout 字节', anchor: 'screen' },
      { id: 's5', title: '硬件滚动', note: 'DECSTBM+shiftRows 双重记账', anchor: 'screen' },
    ],
  },
  how: [
    {
      id: 'pipeline',
      title: '自研 reconciler 与帧管线',
      explanation:
        '渲染管线的骨架是 react-reconciler 的自定义 host config：宿主节点不是 DOM，而是 createNode 产出的 DOMElement/TextNode，每个元素挂一个 Yoga 布局节点。针对终端的特化包括：Text 内的嵌套文本降级为 ink-virtual-text，Box 禁止嵌在 Text 内——终端没有任意矩形嵌套语义。resetAfterCommit 是管线驱动点：先 onComputeLayout 跑 Yoga 布局，再 onRender 渲染，布局发生在 React commit 阶段，useLayoutEffect 能读到当帧布局。帧调度用 microtask 而非同步渲染（原因见下方代码注释）。resize 刻意不 debounce：debounce 窗口内 stdout.columns 已是新值而 Yoga 还是旧值，期间的节流渲染会被判宽度变化清屏、debounce 触发再清一次，形成双重闪烁。另有 commit 级 profiling（慢布局 >20ms、慢绘制 >10ms）与 debugOwnerChain（沿 Fiber 链收集组件名，回答"谁导致重绘"）。',
      code: {
        file: 'src/ink/ink.tsx',
        lines: [203, 216],
        snippet: `    // scheduleRender is called from the reconciler's resetAfterCommit, which
    // runs BEFORE React's layout phase (ref attach + useLayoutEffect). Any
    // state set in layout effects — notably the cursorDeclaration from
    // useDeclaredCursor — would lag one commit behind if we rendered
    // synchronously. Deferring to a microtask runs onRender after layout
    // effects have committed, so the native cursor tracks the caret without
    // a one-keystroke lag. Same event-loop tick, so throughput is unchanged.
    // Test env uses onImmediateRender (direct onRender, no throttle) so
    // existing synchronous lastFrame() tests are unaffected.
    const deferredRender = (): void => queueMicrotask(this.onRender);
    this.scheduleRender = throttle(deferredRender, FRAME_INTERVAL_MS, {
      leading: true,
      trailing: true
    });`,
      },
    },
    {
      id: 'screen',
      title: '打包 screen buffer 与帧间 diff',
      explanation:
        'screen.ts（1486 行）是渲染性能重心。屏幕不是对象数组，而是打包的 Int32Array：每格 2 个 Int32，charId 来自 CharPool 字符串驻留池（ASCII 走 128 项直查表快路径），StylePool 把"样式对空格是否可见"编码进 ID 的 bit 0，渲染器一次位掩码跳过不可见空格；样式转移序列按 (fromId,toId) 缓存成字符串，首次之后零分配。未写入格两个 word 全 0，与"显式清除"位级不可区分，diffEach 无需归一化直接比整数。附加结构 damage（写入区包围盒）、noSelect（1 字节位图，拖选复制出干净代码）、softWrap（复制时拼回软换行）都由 blit/shiftRows 随单元格一起拷贝。LogUpdate.render 把两帧差变成 stdout：scrollTop 变化时发 DECSTBM 硬件滚动并在 prev buffer 用 shiftRows 等价模拟，双重记账必须严格一致；变化落在光标不可达的 scrollback 行则全量重绘。',
      code: {
        file: 'src/ink/screen.ts',
        lines: [332, 348],
        snippet: `// --- Packed cell layout ---
// Each cell is 2 consecutive Int32 elements in the cells array:
//   word0 (cells[ci]):     charId (full 32 bits)
//   word1 (cells[ci + 1]): styleId[31:17] | hyperlinkId[16:2] | width[1:0]
const STYLE_SHIFT = 17
const HYPERLINK_SHIFT = 2
const HYPERLINK_MASK = 0x7fff // 15 bits
const WIDTH_MASK = 3 // 2 bits

// Pack styleId, hyperlinkId, and width into a single Int32
function packWord1(
  styleId: number,
  hyperlinkId: number,
  width: number,
): number {
  return (styleId << STYLE_SHIFT) | (hyperlinkId << HYPERLINK_SHIFT) | width
}`,
      },
    },
    {
      id: 'termio',
      title: 'termio 与 DA1 哨兵探测',
      explanation:
        'termio 是一套 ANSI 逃逸序列处理库。tokenize.ts 是流式 tokenizer：状态机覆盖 ground/escape/csi/ss3/osc/dcs/apc，只做序列边界切分不做语义解释；支持增量 feed+flush，缓冲区保留不完整序列，分包不会切断序列。x10Mouse 只在 stdin 侧开启——同一字节在输入流是鼠标事件前缀、在输出流是 CSI DL，方向语义分歧被显式建模为选项而非隐式约定。terminal-querier.ts 解决"终端查询与键盘输入共享 stdin"的响应归属：不用超时，每批查询以 DA1（CSI c）哨兵收尾，自 VT100 起所有终端按序应答 DA1，响应先于 DA1 到达即支持。DECXCPR 特意用 CSI ? 6 n 私有形式，因为普通 DSR 响应与 Shift+F3 无法区分；XTVERSION 走 pty 识别 xterm.js，SSH 场景依然有效，滚轮 drain 的特判就依赖它。',
      code: {
        file: 'src/ink/terminal-querier.ts',
        lines: [47, 54],
        snippet: `/** DECRQM: request DEC private mode status (CSI ? mode $ p).
 *  Terminal replies with DECRPM (CSI ? mode ; status $ y) or ignores. */
export function decrqm(mode: number): TerminalQuery<DecrpmResponse> {
  return {
    request: csi(\`?\${mode}$p\`),
    match: (r): r is DecrpmResponse => r.type === 'decrpm' && r.mode === mode,
  }
}`,
      },
    },
    {
      id: 'virtual',
      title: '长对话虚拟化',
      explanation:
        '对话 transcript 可能有几千条消息，VirtualMessageList（1081 行）与 useVirtualScroll 配合做窗口化渲染：未测量项估高故意取低（3 行）——高估会让视口底部留白，低估只是多挂几项进 overscan（上下各 80 行）；scrollTop 按 OVERSCAN_ROWS>>1 量化后才作为 useSyncExternalStore 快照，否则每次滚轮 tick 都触发完整 React commit + Yoga 布局 + Ink diff；单次 commit 最多新挂 25 项（SLIDE_STEP），因为每个 MessageRow 首渲染约 1.5ms，一次挂 194 项会造成约 290ms 同步阻塞。组件只渲染 messages.slice(start,end)，上下 spacer 补足高度；搜索文本预先 lowercase 缓存，每次击键只做 indexOf，n/N 跳转若目标未挂载先 scrollToIndex 触发挂载，再在 passive effect 里扫描定位高亮。',
      code: {
        file: 'src/hooks/useVirtualScroll.ts',
        lines: [13, 24],
        snippet: `/**
 * Estimated height (rows) for items not yet measured. Intentionally LOW:
 * overestimating causes blank space (we stop mounting too early and the
 * viewport bottom shows empty spacer), while underestimating just mounts
 * a few extra items into overscan. The asymmetry means we'd rather err low.
 */
const DEFAULT_ESTIMATE = 3
/**
 * Extra rows rendered above and below the viewport. Generous because real
 * heights can be 10x the estimate for long tool results.
 */
const OVERSCAN_ROWS = 80`,
      },
    },
    {
      id: 'input',
      title: '键位、vim 与语音输入',
      explanation:
        '键位系统分四层：默认绑定按 context 组织并处理平台差异（Windows 图片粘贴是 alt+v，ctrl+v 是系统粘贴）；feature flag 控制在构建期决定是否编入；用户绑定从 ~/.claude/keybindings.json 加载，chokidar 等写入稳定（500ms 阈值、200ms 轮询）后热重载，避免读到编辑器"写临时文件+rename"的半截 JSON；解析是纯函数，后出现的绑定覆盖先出现的，action:null 显式解绑。校验层枚举不可重绑键：ctrl+c/ctrl+d 硬编码、ctrl+m 与 Enter 同发 CR、macOS 系统拦截的 cmd 组合。vim 编辑是显式状态转移表：CommandState 11 个状态把"操作符+次数+动作"文法编码成状态，transition 返回闭包由调用方决定何时执行副作用（撤销分组边界）；motions 是纯函数并显式标注 inclusive/linewise 语义。语音输入是 hook：按住录音、松开提交，用按键自动重复兼容终端无法上报物理松开的限制，200ms 无新事件自动停止；语言名映射 BCP-47 且须落在服务端 allowlist，否则回退 en。',
      code: {
        file: 'src/vim/transitions.ts',
        lines: [59, 88],
        snippet: `export function transition(
  state: CommandState,
  input: string,
  ctx: TransitionContext,
): TransitionResult {
  switch (state.type) {
    case 'idle':
      return fromIdle(input, ctx)
    case 'count':
      return fromCount(state, input, ctx)
    case 'operator':
      return fromOperator(state, input, ctx)
    case 'operatorCount':
      return fromOperatorCount(state, input, ctx)
    case 'operatorFind':
      return fromOperatorFind(state, input, ctx)
    case 'operatorTextObj':
      return fromOperatorTextObj(state, input, ctx)
    case 'find':
      return fromFind(state, input, ctx)
    case 'g':
      return fromG(state, input, ctx)
    case 'operatorG':
      return fromOperatorG(state, input, ctx)
    case 'replace':
      return fromReplace(state, input, ctx)
    case 'indent':
      return fromIndent(state, input, ctx)
  }
}`,
      },
    },
  ],
}

export default subsystem
