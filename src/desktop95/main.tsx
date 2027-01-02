import './win95.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { AppGuard } from './shell/Crash'

createRoot(document.getElementById('root')!).render(<StrictMode><AppGuard><App /></AppGuard></StrictMode>)
