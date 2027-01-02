import { createRoot } from 'react-dom/client'
import '../app.css'
import { startTheme } from '../themes'
import { Home } from './Home'

// Marvel was at this address before. Links into it from then still work.
if (location.hash.length > 1) location.replace(`./marvel/${location.hash}`)
else {
  startTheme()
  createRoot(document.getElementById('root')!).render(<Home />)
}
