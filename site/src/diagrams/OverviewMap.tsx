import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'

export const layerNames = [
  '入口层',
  'Agent 循环层',
  '工具层',
  '上下文层',
  '安全层',
  '扩展层',
  '外围',
] as const

export interface OverviewNode {
  layer: number // 0-based，对应 layerNames
  col: number
  title: string
  status: 'active' | 'pending'
  link?: string
  article?: number
  why: string
}

export const overviewNodes: OverviewNode[] = [
  // 入口层
  {
    layer: 0,
    col: 0,
    title: '启动链路',
    status: 'active',
    link: '/subsystems/bootstrap',
    why: '51 万行代码如何毫秒级冷启动',
  },
  // Agent 循环层
  {
    layer: 1,
    col: 0,
    title: 'Agent 主循环',
    status: 'active',
    link: '/subsystems/agent-loop',
    why: 'while(true) 状态机如何推进一轮对话',
  },
  {
    layer: 1,
    col: 1,
    title: '流式与 API',
    status: 'active',
    link: '/subsystems/streaming',
    article: 3,
    why: 'SSE 流如何变成可恢复的消息序列',
  },
  // 工具层
  {
    layer: 2,
    col: 0,
    title: '工具系统',
    status: 'active',
    link: '/subsystems/tool-system',
    why: '一切皆工具：统一接口与并发调度',
  },
  {
    layer: 2,
    col: 1,
    title: 'Bash 三层防线',
    status: 'active',
    link: '/subsystems/bash-security',
    article: 5,
    why: '一条命令过三道闸：解析、检测、权限',
  },
  {
    layer: 2,
    col: 2,
    title: '文件与搜索工具',
    status: 'active',
    link: '/subsystems/file-tools',
    article: 6,
    why: '读写与检索工具的最小完备集',
  },
  // 上下文层
  {
    layer: 3,
    col: 0,
    title: '提示词装配',
    status: 'active',
    link: '/subsystems/system-prompt',
    article: 7,
    why: '系统提示词如何分层拼装而成',
  },
  {
    layer: 3,
    col: 1,
    title: '缓存与成本',
    status: 'active',
    link: '/subsystems/prompt-caching',
    article: 8,
    why: 'prompt cache 命中如何省钱省时',
  },
  {
    layer: 3,
    col: 2,
    title: '上下文压缩',
    status: 'active',
    link: '/subsystems/compaction',
    why: '逼近窗口上限时如何无损瘦身',
  },
  {
    layer: 3,
    col: 3,
    title: '记忆系统',
    status: 'active',
    link: '/subsystems/memory',
    article: 10,
    why: '跨会话的记忆如何写入与召回',
  },
  // 安全层
  {
    layer: 4,
    col: 0,
    title: '权限管线',
    status: 'active',
    link: '/subsystems/permission',
    why: '一次工具调用如何变成 allow / deny / ask',
  },
  {
    layer: 4,
    col: 1,
    title: '沙箱与出口代理',
    status: 'active',
    link: '/subsystems/sandbox',
    article: 12,
    why: '不可信命令如何在隔离环境中执行',
  },
  // 扩展层
  {
    layer: 5,
    col: 0,
    title: 'MCP',
    status: 'active',
    link: '/subsystems/mcp',
    article: 13,
    why: '外部工具如何经协议接入主循环',
  },
  {
    layer: 5,
    col: 1,
    title: 'Skills',
    status: 'active',
    link: '/subsystems/skills',
    article: 14,
    why: '按需加载的能力包如何被发现',
  },
  {
    layer: 5,
    col: 2,
    title: 'Subagent',
    status: 'active',
    link: '/subsystems/subagent',
    article: 15,
    why: '子代理如何隔离上下文并行作业',
  },
  {
    layer: 5,
    col: 3,
    title: 'Hooks',
    status: 'active',
    link: '/subsystems/hooks',
    article: 16,
    why: '事件钩子如何介入工具生命周期',
  },
  // 外围
  {
    layer: 6,
    col: 0,
    title: '会话持久化',
    status: 'active',
    link: '/subsystems/session-storage',
    article: 17,
    why: '会话如何落盘并无损恢复',
  },
  {
    layer: 6,
    col: 1,
    title: 'TUI 渲染',
    status: 'active',
    link: '/subsystems/tui',
    article: 18,
    why: '终端界面如何逐帧渲染与交互',
  },
  {
    layer: 6,
    col: 2,
    title: '任务系统',
    status: 'active',
    link: '/subsystems/tasks',
    article: 19,
    why: '后台任务如何调度与追踪',
  },
  {
    layer: 6,
    col: 3,
    title: '隐藏面',
    status: 'active',
    link: '/subsystems/hidden-surface',
    article: 20,
    why: '那些不在主干上的边角机制',
  },
]

const NODE_W = 140
const NODE_H = 56

export function nodeX(node: OverviewNode) {
  return 40 + node.col * 150
}

export function nodeY(node: OverviewNode) {
  return 40 + node.layer * 105
}

interface Tip {
  x: number
  y: number
  text: string
}

export default function OverviewMap() {
  const [tip, setTip] = useState<Tip | null>(null)
  const mapRef = useRef<HTMLDivElement>(null)

  // 滚动（含容器横滚）/缩放时 fixed 浮层不随锚点移动，直接关掉
  useEffect(() => {
    const dismiss = () => setTip(null)
    window.addEventListener('scroll', dismiss, { capture: true, passive: true })
    window.addEventListener('resize', dismiss, { passive: true })
    return () => {
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [])

  const show = (node: OverviewNode) => {
    // SVG 坐标 1:1 → viewport 坐标，浮层 portal 到 body 脱离 overflow 容器
    const r = mapRef.current?.getBoundingClientRect()
    const ox = r ? r.left : 0
    const oy = r ? r.top : 0
    setTip({ x: ox + nodeX(node) + NODE_W / 2, y: oy + nodeY(node), text: node.why })
  }
  const hide = () => setTip(null)

  const renderNode = (node: OverviewNode) => {
    const x = nodeX(node)
    const y = nodeY(node)
    const tone = `var(--layer-${node.layer + 1})`
    const handlers = {
      onMouseEnter: () => show(node),
      onMouseLeave: hide,
      onFocus: () => show(node),
      onBlur: hide,
    }

    const body = (
      <>
        <rect
          x={x}
          y={y}
          width={NODE_W}
          height={NODE_H}
          rx={6}
          className={
            node.status === 'active' ? 'map-node-rect' : 'map-node-rect pending'
          }
          style={node.status === 'active' ? { stroke: tone } : undefined}
        />
        <text
          x={x + NODE_W / 2}
          y={y + (node.status === 'active' ? 34 : 24)}
          textAnchor="middle"
          className={
            node.status === 'active' ? 'map-node-title' : 'map-node-title pending'
          }
        >
          {node.title}
        </text>
        {node.status === 'pending' && (
          <text
            x={x + NODE_W / 2}
            y={y + 42}
            textAnchor="middle"
            className="map-node-sub"
          >
            待补 · 文章 {String(node.article).padStart(2, '0')}
          </text>
        )}
      </>
    )

    if (node.status === 'active') {
      return (
        <Link key={node.title} to={node.link!}>
          <g className="map-node" {...handlers}>
            {body}
          </g>
        </Link>
      )
    }
    return (
      <g
        key={node.title}
        className="map-node pending"
        role="img"
        aria-label={`待补：对应文章 ${String(node.article).padStart(2, '0')}`}
        tabIndex={0}
        {...handlers}
      >
        {body}
      </g>
    )
  }

  return (
    <div className="overview-map" ref={mapRef} style={{ width: 1160, height: 780 }}>
      <svg
        viewBox="0 0 1160 780"
        width={1160}
        height={780}
        role="img"
        aria-label="Claude Code 七层架构总览图"
      >
        {/* 层底色与层标题 */}
        {layerNames.map((name, i) => {
          const y = 40 + i * 105
          const tone = `var(--layer-${i + 1})`
          return (
            <g key={name}>
              <rect
                x={16}
                y={y - 14}
                width={1128}
                height={84}
                rx={10}
                style={{ fill: tone, fillOpacity: 0.07, stroke: tone, strokeOpacity: 0.3 }}
              />
              <text
                x={1128}
                y={y + 34}
                textAnchor="end"
                className="map-layer-title"
                style={{ fill: tone }}
              >
                {name}
              </text>
            </g>
          )
        })}

        {/* 第 0 列纵向主干连线 */}
        {layerNames.slice(0, -1).map((_, i) => {
          const y1 = 40 + i * 105 + NODE_H
          const y2 = 40 + (i + 1) * 105
          return (
            <line
              key={i}
              x1={110}
              y1={y1}
              x2={110}
              y2={y2}
              className="map-spine"
            />
          )
        })}

        {/* 横切虚线：工具层 → 安全层，权限横切工具执行 */}
        <path
          d="M 40 278 L 28 278 L 28 488 L 40 488"
          fill="none"
          strokeDasharray="5 4"
          className="map-crosscut"
        />
        <text
          x={24}
          y={383}
          textAnchor="middle"
          className="map-crosscut-label"
          transform="rotate(-90 24 383)"
        >
          权限横切工具执行
        </text>

        {overviewNodes.map(renderNode)}
      </svg>

      {tip &&
        createPortal(
          <div
            className="map-tip"
            style={{
              left: tip.x,
              top: tip.y - 8,
              transform: 'translate(-50%, -100%)',
            }}
          >
            {tip.text}
          </div>,
          document.body,
        )}
    </div>
  )
}
