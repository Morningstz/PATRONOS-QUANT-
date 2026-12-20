import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './kopi.css'
import KopiApp from './KopiApp.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <KopiApp />
  </StrictMode>,
)
