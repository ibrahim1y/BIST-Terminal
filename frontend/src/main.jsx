import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Yazı tipleri.
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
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
