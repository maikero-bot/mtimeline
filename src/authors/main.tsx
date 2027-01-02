import { createRoot } from 'react-dom/client'
import '../app.css'
import { startTheme } from '../themes'
import { startWheel } from '../wheel'
import { AuthorsPage } from './AuthorsPage'

startTheme()
startWheel()
createRoot(document.getElementById('root')!).render(<AuthorsPage />)
