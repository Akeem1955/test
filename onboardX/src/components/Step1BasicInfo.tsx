import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useVerification } from '../context/VerificationContext'

const Step1BasicInfo: React.FC = () => {
  const { state, setBasicInfo, recordOutcome, setFeedback, goNext } = useVerification()
  const [firstName, setFirstName] = useState(state.firstName)
  const [surname, setSurname] = useState(state.surname)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isCompleted = useMemo(() => state.stepStatuses[0] === 'passed', [state.stepStatuses])

  useEffect(() => {
    setFirstName(state.firstName)
    setSurname(state.surname)
  }, [state.firstName, state.surname])

  const validate = useCallback(() => {
    const trimmedFirst = firstName.trim()
    const trimmedLast = surname.trim()
    if (trimmedFirst.length < 2 || trimmedLast.length < 2) {
      setFeedback({
        tone: 'warning',
        message: '⚠️ Agent, we need a full first and last name to open your dossier.',
      })
      return null
    }
    return { first: trimmedFirst, last: trimmedLast }
  }, [firstName, surname, setFeedback])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validated = validate()
    if (!validated) return

    setIsSubmitting(true)

    window.setTimeout(() => {
      setBasicInfo({ firstName: validated.first, surname: validated.last })
      recordOutcome({
        step: 1,
        outcome: 'success',
        message: `✅ Level Up! Welcome to the Trust Arena, Agent ${validated.first}.`,
      })
      setIsSubmitting(false)

      if (!isCompleted) {
        window.setTimeout(() => goNext(), 600)
      }
    }, 600)
  }

  return (
    <form className="level-card" onSubmit={handleSubmit}>
      <header className="level-card__header">
        <h2>Basic Identity Upload</h2>
        <p>Drop in your government name so we can patch you into HQ.</p>
      </header>

      <div className="form-grid">
        <label className="input-field">
          <span>First Name</span>
          <input
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            placeholder="Ada"
            autoComplete="given-name"
            required
          />
        </label>

        <label className="input-field">
          <span>Surname</span>
          <input
            value={surname}
            onChange={(event) => setSurname(event.target.value)}
            placeholder="Lovelace"
            autoComplete="family-name"
            required
          />
        </label>
      </div>

      <footer className="level-card__footer">
        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Transmitting…' : isCompleted ? 'Update Codename' : 'Transmit to HQ'}
        </button>
        <p className="hint-text">We encrypt everything. Promise.</p>
      </footer>
    </form>
  )
}

export default Step1BasicInfo
