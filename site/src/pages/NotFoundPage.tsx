import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="page">
      <h1>页面不存在</h1>
      <p><Link to="/">返回总览</Link></p>
    </main>
  )
}
