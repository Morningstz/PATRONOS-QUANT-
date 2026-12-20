import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './mcp.css'
import McpShowcase from './McpShowcase'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <McpShowcase />
  </StrictMode>,
)
