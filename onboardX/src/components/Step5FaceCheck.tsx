import { useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useVerification } from '../context/VerificationContext'

const MAX_ATTEMPTS = 5
const FACE_FLAG_PATTERN = /(mask|fake|stock|ai|avatar)/i

const Step5FaceCheck: React.FC = () => {
  const { state, setFaceDocument, recordOutcome, incrementAttempt, setFeedback, goNext } = useVerification()
  const [faceFile, setFaceFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState(state.facePreviewUrl)
  const [isChecking, setIsChecking] = useState(false)

  const attempts = state.attempts.face
  const isLockedOut = attempts >= MAX_ATTEMPTS
  const stepIndex = 4
  const isPassed = state.stepStatuses[stepIndex] === 'passed'

  useEffect(() => {
    if (!faceFile) {
      setPreviewUrl(state.facePreviewUrl)
    }
  }, [faceFile, state.facePreviewUrl])

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }

    const url = URL.createObjectURL(file)
    setFaceFile(file)
    setPreviewUrl(url)
  }

  const runFaceCheck = () => {
    if (!state.idUploaded) {
      setFeedback({
        tone: 'warning',
        message: "⚠️ Upload your ID first so we know who we're matching!",
      })
      return
    }

    if (!faceFile && !state.faceImageName) {
      setFeedback({
        tone: 'warning',
        message: '⚠️ Drop a selfie or live capture to start the vibe check.',
      })
      return
    }

    if (isLockedOut) {
      setFeedback({
        tone: 'error',
        message: '🚫 Facial verification locked. Restart the flow to try again.',
      })
      return
    }

    setIsChecking(true)

    window.setTimeout(() => {
      const file = faceFile
      const suspicious = file ? FACE_FLAG_PATTERN.test(file.name) || file.size < 40_000 : false

      if (!suspicious) {
        const payload = file || null
        const fileName = payload ? payload.name : state.faceImageName || 'Existing Selfie'
        const storedPreview = payload ? previewUrl : state.facePreviewUrl

        setFaceDocument({ fileName, previewUrl: storedPreview, verified: true })
        recordOutcome({
          step: 5,
          outcome: 'success',
          message: '🕵🏽‍♂️ Nice move, Detective — your selfie just passed the vibe check! 🔥',
        })
        setIsChecking(false)
        window.setTimeout(() => {
          if (!isPassed) {
            goNext()
          }
        }, 600)
        return
      }

      incrementAttempt('face')
      recordOutcome({
        step: 5,
        outcome: 'failure',
        message: '🚨 Our scanners flagged that selfie as suspicious. Lose the disguise and try again.',
        penaltyOverride: 12,
      })
      setIsChecking(false)
    }, 950)
  }

  return (
    <section className="level-card">
      <header className="level-card__header">
        <h2>Live Facial Verification</h2>
        <p>Match your face to the ID photo. Extra style points for good lighting.</p>
      </header>

      <div className="upload-stack">
        <label className="upload-dropzone">
          <input type="file" accept="image/*" onChange={handleFile} />
          <span>{faceFile ? faceFile.name : state.faceImageName || 'Capture or upload a selfie…'}</span>
        </label>
        {previewUrl && (
          <div className="preview-frame">
            <img src={previewUrl} alt="Selfie preview" />
          </div>
        )}
      </div>

      <footer className="level-card__footer">
        <button type="button" className="btn-primary" onClick={runFaceCheck} disabled={isChecking || isLockedOut}>
          {isChecking ? 'Analyzing facial mesh…' : isPassed ? 'Re-run Face Match' : 'Validate Face'}
        </button>
        <p className="hint-text">Attempts left: {Math.max(0, MAX_ATTEMPTS - attempts)} / {MAX_ATTEMPTS}</p>
      </footer>
    </section>
  )
}

export default Step5FaceCheck
