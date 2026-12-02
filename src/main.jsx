import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { BrowserRouter } from 'react-router-dom'
import ScrollToTop from './Components/ScrollToTop/ScrollToTop.jsx'
import './index.css'
// Registers the shared request cache (and its wishlist invalidation hook)
// before any page code runs.
import './utils/apiCache'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
    <ScrollToTop />
    <App />
    </BrowserRouter>
  </StrictMode>,
)
