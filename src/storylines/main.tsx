import { createRoot } from 'react-dom/client'
import '../app.css'
import { startTheme } from '../themes'
import { startWheel } from '../wheel'
import { Storylines } from './Storylines'

startTheme()
startWheel()
createRoot(document.getElementById('root')!).render(<Storylines />)
