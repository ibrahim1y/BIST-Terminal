import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
// Bankanın içinde gömülü açılınca kişisel hesapla çalışır.
import Diyalog from './Diyalog.jsx'
import HesapKapisi from './HesapKapisi.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {window.parent !== window ? <HesapKapisi /> : <><App /><Diyalog /></>}
  </StrictMode>,
)
