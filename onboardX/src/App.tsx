import './App.css'
import VerificationFlow from './pages/VerificationFlow'
import { VerificationProvider } from './context/VerificationContext'

function App() {
  return (
    <VerificationProvider>
      <div className="app-shell">
        <VerificationFlow />
      </div>
    </VerificationProvider>
  )
}

export default App
