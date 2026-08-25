import { useParams } from 'react-router-dom'

export default function SubsystemPage() {
  const { id } = useParams()
  return (
    <main className="page">
      <h1>子系统 {id}（待实现）</h1>
    </main>
  )
}
