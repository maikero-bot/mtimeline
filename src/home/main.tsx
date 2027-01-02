import { createRoot } from 'react-dom/client'
import '../app.css'
import { startTheme } from '../themes'
import { startWheel } from '../wheel'
import { Home } from './Home'

// Marvel was at this address before. Links into it from then still work.
if (location.hash.length > 1) location.replace(`./marvel/${location.hash}`)
else {
  startTheme()
  startWheel()
  createRoot(document.getElementById('root')!).render(<Home />)
}
