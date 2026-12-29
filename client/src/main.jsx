import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { pace } from './utils/pace.js'

pace.change(pace.current)

// The new look can be seen at /?look=new before it takes over.
const look = new URLSearchParams(window.location.search).get('look') === 'new' ? import('./styles/new.js') : import('./styles/old.js');
look.finally(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>,
));
