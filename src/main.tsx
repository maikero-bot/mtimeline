import { createRoot } from 'react-dom/client'
import { App } from './App'
import './app.css'
import { startTheme } from './themes'
import { startWheel } from './wheel'

startTheme()
startWheel()
createRoot(document.getElementById('root')!).render(<App />)
