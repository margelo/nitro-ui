import { createRoot } from 'react-dom/client'
import { App } from './App'

const root = document.getElementById('root')
if (root === null) throw new Error('The dashboard page has no #root element')
createRoot(root).render(<App />)
