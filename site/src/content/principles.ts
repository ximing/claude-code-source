export const principles = [
  {
    title: '主循环是状态机，不是聊天循环',
    detail:
      'queryLoop() 的 while(true) 靠 7 个 continue 决策点推进；压缩、权限、流式恢复都挂在状态机的边上。',
  },
  {
    title: '一切皆工具，工具一切皆契约',
    detail:
      'LLM 与系统的全部交互走统一 Tool 接口；调度按 isConcurrencySafe 分区并发，批次边界即同步点。',
  },
  {
    title: '权限是独立管线，不是工具内部的 if',
    detail:
      'allow/deny/ask 在工具执行之外决策：规则层、分类器、交互三层叠加，deny 永远最先。',
  },
] as const
