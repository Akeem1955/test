import { useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useVerification } from '../context/VerificationContext'

const SUSPICIOUS_PATTERN = /(fake|test|demo|sample|mask|scam)/i

const Step4IDUpload: React.FC = () => {
  const { state, setIdDocument, recordOutcome, setFeedback, goNext } = useVerification()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState(state.idPreviewUrl)
  const [isVerifying, setIsVerifying] = useState(false)

  const stepIndex = 3
  const isPassed = state.stepStatuses[stepIndex] === 'passed'

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(state.idPreviewUrl)
    }
  }, [selectedFile, state.idPreviewUrl])

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }

    const url = URL.createObjectURL(file)
    setSelectedFile(file)
    setPreviewUrl(url)
  }

  const handleVerify = () => {
    if (!selectedFile && !state.idUploaded) {
      setFeedback({
        tone: 'warning',
        message: '⚠️ Upload a PVC, NIN, or driver’s license to continue.',
      })
      return
    }

    setIsVerifying(true)

    window.setTimeout(() => {
      const file = selectedFile
      const isSuspicious = file ? SUSPICIOUS_PATTERN.test(file.name) || file.size < 50_000 : false

      if (!isSuspicious) {
        const payloadFile = file || null
        const fileName = payloadFile ? payloadFile.name : state.idDocumentName || 'Existing ID'
        const storedPreview = payloadFile ? previewUrl : state.idPreviewUrl

        setIdDocument({ fileName, previewUrl: storedPreview })
        recordOutcome({
          step: 4,
          outcome: 'success',
          message: '✅ Level Up! ID uplink authenticated — you sparkle in 4K.',
        })
        setIsVerifying(false)
        window.setTimeout(() => {
          if (!isPassed) {
            goNext()
          }
        }, 600)
        return
      }

      recordOutcome({
        step: 4,
        outcome: 'failure',
        message: '⚠️ HQ flagged that document. Try a clearer scan or different ID.',
      })
      setIsVerifying(false)
    }, 900)
  }

  return (
    <section className="level-card">
      <header className="level-card__header">
        <h2>ID Upload</h2>
        <p>Beam up a photo of your official ID. Our scanners love crisp edges.</p>
      </header>

      <div className="upload-stack">
        <label className="upload-dropzone">
          <input type="file" accept="image/*" onChange={handleFileChange} />
          <span>{selectedFile ? selectedFile.name : state.idDocumentName || 'Choose image file…'}</span>
        </label>

        {previewUrl && (
          <div className="preview-frame">
            <img src={previewUrl} alt="ID preview" />
          </div>
        )}
      </div>

      <footer className="level-card__footer">
        <button type="button" className="btn-primary" onClick={handleVerify} disabled={isVerifying}>
          {isVerifying ? 'Scanning holograms…' : isPassed ? 'Re-run ID Scan' : 'Verify ID'}
        </button>
        <p className="hint-text">Tip: Avoid glare and keep all edges visible.</p>
      </footer>
    </section>
  )
}

export default Step4IDUpload
