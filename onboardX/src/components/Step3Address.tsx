import { useEffect, useState } from 'react'
import { useVerification } from '../context/VerificationContext'

const MAX_ATTEMPTS = 5

const Step3Address: React.FC = () => {
  const { state, setAddress, recordOutcome, incrementAttempt, setFeedback, goNext } = useVerification()
  const [address, setAddressInput] = useState(state.address)
  const [isVerifying, setIsVerifying] = useState(false)
  useEffect(() => {
    setAddressInput(state.address)
  }, [state.address])

  const attempts = state.attempts.address
  const isLockedOut = attempts >= MAX_ATTEMPTS
  const stepIndex = 2
  const isPassed = state.stepStatuses[stepIndex] === 'passed'

  const validateAddress = (candidate: string) => {
    const trimmed = candidate.trim()
    const hasNumber = /\d/.test(trimmed)
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length
    return hasNumber && wordCount >= 3 && trimmed.length >= 10
  }

  const handleVerify = () => {
    if (isLockedOut) {
      setFeedback({
        tone: 'error',
        message: '🚫 Address verification locked. Ping support or restart the mission.',
      })
      return
    }

    setIsVerifying(true)

    window.setTimeout(() => {
      const isValid = validateAddress(address)

      if (isValid) {
        const normalized = address.trim()
        setAddress(normalized)
        recordOutcome({
          step: 3,
          outcome: 'success',
          message: '🕵🏽‍♂️ Stellar! Address triangulated and cleared.',
        })
        setIsVerifying(false)
        window.setTimeout(() => {
          if (!isPassed) {
            goNext()
          }
        }, 600)
        return
      }

      incrementAttempt('address')
      recordOutcome({
        step: 3,
        outcome: 'failure',
        message: '⚠️ That location ping looks fuzzy — include house number and city.',
      })
      setIsVerifying(false)
    }, 700)
  }

  return (
    <section className="level-card">
      <header className="level-card__header">
        <h2>Address Verification</h2>
        <p>We cross-reference your base location with global intel. Keep it precise.</p>
      </header>

      <label className="input-field">
        <span>Registered Address</span>
        <textarea
          rows={4}
          value={address}
          disabled={isVerifying || isLockedOut}
          onChange={(event) => setAddressInput(event.target.value)}
          placeholder="221B Baker Street, London NW1 6XE, United Kingdom"
        />
      </label>

      <div className="level-card__footer">
        <button type="button" className="btn-primary" onClick={handleVerify} disabled={isVerifying || isLockedOut}>
          {isVerifying ? 'Validating…' : isPassed ? 'Re-run Address Check' : 'Validate Address'}
        </button>
        <p className="hint-text">
          Attempts left: {Math.max(0, MAX_ATTEMPTS - attempts)} / {MAX_ATTEMPTS}
        </p>
      </div>
    </section>
  )
}

export default Step3Address
