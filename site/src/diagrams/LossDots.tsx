interface LossDotsProps {
  loss: 0 | 1 | 2 | 3
}

/** 损失点阵 ●●○（3 格，loss 级实心）——零文字的权衡分级 */
export function LossDots({ loss }: LossDotsProps) {
  return (
    <span className="loss-dots" role="img" aria-label={`损失级别 ${loss}/3`}>
      {[0, 1, 2].map(i => (
        <span key={i} className={i < loss ? 'loss-dot filled' : 'loss-dot'} />
      ))}
    </span>
  )
}
