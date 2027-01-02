import { createRoot } from 'react-dom/client'
import '../app.css'
import { startTheme } from '../themes'
import { Storylines } from './Storylines'

startTheme()
createRoot(document.getElementById('root')!).render(<Storylines />)
