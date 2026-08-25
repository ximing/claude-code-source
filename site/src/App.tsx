import { HashRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import SubsystemPage from './pages/SubsystemPage'
import AboutPage from './pages/AboutPage'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/subsystems/:id" element={<SubsystemPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </HashRouter>
  )
}
