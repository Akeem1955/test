import { useEffect, useState } from 'react'
import { useVerification } from '../context/VerificationContext'

const Step6Location: React.FC = () => {
  const { state, setLocationDecision, recordOutcome, setFeedback, goNext } = useVerification()
  const [isPinging, setIsPinging] = useState(false)
  const [coordsPreview, setCoordsPreview] = useState(state.locationCoords)

  const stepIndex = 5
  const isPassed = state.stepStatuses[stepIndex] === 'passed'

  useEffect(() => {
    setCoordsPreview(state.locationCoords)
  }, [state.locationCoords])

  const evaluateMatch = (address: string) => address.trim().length >= 15

  const handleLocationMatch = (latitude: number, longitude: number) => {
    const match = evaluateMatch(state.address)

    setLocationDecision({
      coords: { lat: latitude, lng: longitude },
      match,
    })

    if (match) {
      recordOutcome({
        step: 6,
        outcome: 'success',
        message: '🌍 You’re right where you said you’d be. Mission control is impressed.',
      })
      window.setTimeout(() => {
        if (!isPassed) {
          goNext()
        }
      }, 600)
    } else {
      recordOutcome({
        step: 6,
        outcome: 'failure',
        message: '⚠️ Location ping mismatched the registered address. Double-check your details.',
      })
    }
  }

  const requestLocation = () => {
    if (!state.address) {
      setFeedback({
        tone: 'warning',
        message: '⚠️ Log your address before we launch a location ping.',
      })
      return
    }

    if (!('geolocation' in navigator)) {
      setFeedback({
        tone: 'error',
        message: '🚫 Geolocation not supported in this browser. Try a modern device.',
      })
      return
    }

    setIsPinging(true)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        setCoordsPreview({ lat: latitude, lng: longitude })
        handleLocationMatch(latitude, longitude)
        setIsPinging(false)
      },
      (error) => {
        setIsPinging(false)
        setFeedback({
          tone: 'error',
          message: `🚫 Unable to retrieve location (${error.message}). Please allow location access.`,
        })
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <section className="level-card">
      <header className="level-card__header">
        <h2>Location Match</h2>
        <p>We ping your device to ensure you’re operating from the registered zone.</p>
      </header>

      <div className="location-panel">
        <button type="button" className="btn-primary" onClick={requestLocation} disabled={isPinging}>
          {isPinging ? 'Triangulating…' : isPassed ? 'Re-run Location Ping' : 'Ping Current Location'}
        </button>
        {coordsPreview && (
          <div className="location-readout">
            <span>Latitude: {coordsPreview.lat.toFixed(4)}</span>
            <span>Longitude: {coordsPreview.lng.toFixed(4)}</span>
          </div>
        )}
      </div>

      {!evaluateMatch(state.address) && (
        <p className="hint-text warning">Tip: Make sure your address is complete — include building number, street, and city.</p>
      )}
    </section>
  )
}

export default Step6Location
