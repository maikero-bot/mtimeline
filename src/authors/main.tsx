import { createRoot } from 'react-dom/client'
import '../app.css'
import { startTheme } from '../themes'
import { AuthorsPage } from './AuthorsPage'

startTheme()
createRoot(document.getElementById('root')!).render(<AuthorsPage />)
