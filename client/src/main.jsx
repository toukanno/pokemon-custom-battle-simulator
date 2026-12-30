import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css'
import './styles/team.css'
import './styles/selection.css'
import './styles/battle.css'
import './styles/phone.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { pace } from './utils/pace.js'

pace.change(pace.current)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>,
)
