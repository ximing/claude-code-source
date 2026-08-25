interface CodeChipProps {
  file: string
  lines: [number, number]
}

export function CodeChip({ file, lines }: CodeChipProps) {
  return (
    <code className="code-chip">
      {file}:{lines[0]}-{lines[1]}
    </code>
  )
}
