import { createRoot } from 'react-dom/client'
import { App } from './App'
import './app.css'
import { startTheme } from './themes'

startTheme()
createRoot(document.getElementById('root')!).render(<App />)
