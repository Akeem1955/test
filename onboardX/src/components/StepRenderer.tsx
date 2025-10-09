import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactElement } from 'react'
import type { StepId } from '../config/flow'
import { useVerification, type VerificationData } from '../context/VerificationContext'
import { delay, post } from '../services/apiClient'
import StepCard from './StepCard'
import VideoRecorder from './VideoRecorder'

type StepComponent = () => ReactElement

const maskEmail = (email: string) => {
  const [user, domain] = email.split('@')
  if (!domain) return email
  if (user.length <= 2) {
    return `${user.charAt(0)}***@${domain}`
  }
  return `${user.charAt(0)}***${user.charAt(user.length - 1)}@${domain}`
}

const formatFileSize = (bytes: number) => {
  if (!Number.isFinite(bytes)) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const callEndpoint = async (endpoint: string | undefined, payload?: unknown) => {
  if (!endpoint) {
    await delay(600)
    return
  }
  await post(endpoint, payload)
}

const revokeIfNeeded = (url?: string | null) => {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url)
  }
}

const useStepController = (stepId: StepId) => {
  const verification = useVerification()
  const definition = useMemo(() => {
    const step = verification.definitions.find((item) => item.id === stepId)
    if (!step) {
      throw new Error(`Unknown step: ${stepId}`)
    }
    return step
  }, [verification.definitions, stepId])

  const stepState = verification.getStepState(stepId)
  const attemptsLeft = verification.getAttemptsLeft(stepId)

  const perform = useCallback(
    (task: () => Promise<{ message?: string; data?: Partial<VerificationData>; timelineNote?: string } | void> | { message?: string; data?: Partial<VerificationData>; timelineNote?: string } | void, options?: { autoAdvance?: boolean; successMessage?: string }) =>
      verification.performStep(stepId, task, options),
    [verification, stepId],
  )

  return {
    ...verification,
    definition,
    stepState,
    attemptsLeft,
    perform,
  }
}

const Tier1EmailStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier1-email')
  const [email, setEmail] = useState(state.data.email ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setEmail(state.data.email ?? '')
  }, [state.data.email])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = email.trim().toLowerCase()
    if (!trimmed || !/^[\w.%-]+@[\w.-]+\.[A-Za-z]{2,}$/u.test(trimmed)) {
      setLocalError('Please enter a valid email address.')
      return
    }
    setLocalError(null)

    await perform(async () => {
      await callEndpoint(definition.endpoint, { email: trimmed })
      return {
        message: `OTP sent to ${maskEmail(trimmed)}. It expires in 10 minutes.`,
        data: { email: trimmed },
      }
    }, { autoAdvance: true })
  }

  return (
  <StepCard title={definition.title} subtitle={definition.subtitle} helperText="We'll never share or sell your information." stepState={stepState} attemptsLeft={attemptsLeft}>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="input-field">
          <span>Email address</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="agent@domain.com"
            autoComplete="email"
            required
            disabled={stepState.phase === 'loading'}
          />
        </label>
        {localError && <p className="field-error">{localError}</p>}
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={stepState.phase === 'loading'}>
            {definition.ctaLabel ?? 'Send OTP'}
          </button>
        </div>
      </form>
    </StepCard>
  )
}

const Tier1OtpStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier1-otp')
  const [otp, setOtp] = useState(state.data.otp ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setOtp(state.data.otp ?? '')
  }, [state.data.otp])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const normalized = otp.trim()
    if (!/^[0-9]{6}$/.test(normalized)) {
      setLocalError('Your OTP should be exactly 6 digits.')
      return
    }
    if (!state.data.email) {
      setLocalError('Please submit your email first.')
      return
    }
    setLocalError(null)

    await perform(async () => {
      await callEndpoint(definition.endpoint, { email: state.data.email, otp: normalized })
      return {
        message: `OTP confirmed for ${maskEmail(state.data.email!)}.`,
        data: { otp: normalized },
      }
    }, { autoAdvance: true })
  }

  return (
    <StepCard
      title={definition.title}
      subtitle={definition.subtitle}
  helperText="Didn't get the code? You can request a new one from the previous step."
      stepState={stepState}
      attemptsLeft={attemptsLeft}
    >
      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="input-field">
          <span>One-time password</span>
          <input
            inputMode="numeric"
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/[^0-9]/g, ''))}
            placeholder="123456"
            autoComplete="one-time-code"
            maxLength={6}
            required
            disabled={stepState.phase === 'loading'}
          />
        </label>
        {state.data.email && <p className="hint-text">Sent to: {maskEmail(state.data.email)}</p>}
        {localError && <p className="field-error">{localError}</p>}
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={stepState.phase === 'loading'}>
            {definition.ctaLabel ?? 'Verify OTP'}
          </button>
        </div>
      </form>
    </StepCard>
  )
}

const Tier1BvnStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier1-bvn')
  const [bvn, setBvn] = useState(state.data.bvn ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setBvn(state.data.bvn ?? '')
  }, [state.data.bvn])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const sanitized = bvn.replace(/[^0-9]/g, '')
    if (sanitized.length !== 11) {
      setLocalError('BVN should have 11 digits.')
      return
    }
    setLocalError(null)

    await perform(async () => {
      await callEndpoint(definition.endpoint, { bvn: sanitized, email: state.data.email })
      return {
        message: 'BVN verified successfully.',
        data: { bvn: sanitized },
      }
    }, { autoAdvance: true })
  }

  return (
    <StepCard title={definition.title} subtitle={definition.subtitle} stepState={stepState} attemptsLeft={attemptsLeft}>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="input-field">
          <span>Bank Verification Number</span>
          <input
            inputMode="numeric"
            maxLength={11}
            value={bvn}
            onChange={(event) => setBvn(event.target.value.replace(/[^0-9]/g, ''))}
            placeholder="22345678901"
            autoComplete="off"
            required
            disabled={stepState.phase === 'loading'}
          />
        </label>
        {localError && <p className="field-error">{localError}</p>}
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={stepState.phase === 'loading'}>
            {definition.ctaLabel ?? 'Submit BVN'}
          </button>
        </div>
      </form>
    </StepCard>
  )
}

const Tier1UpgradeStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier1-upgrade')

  const handleContinue = async () => {
    await perform(async () => {
      await callEndpoint(definition.endpoint, { email: state.data.email })
      return {
        message: definition.successHeadline ?? 'Tier 1 complete!',
      }
    }, { autoAdvance: true, successMessage: definition.successHeadline })
  }

  return (
    <StepCard title={definition.title} subtitle={definition.subtitle} helperText={definition.helperText} stepState={stepState} attemptsLeft={attemptsLeft}>
      <div className="success-panel">
  <p>You're now cleared for Tier 2 checks. We'll keep your email verified for subsequent requests.</p>
        <button type="button" className="btn-primary" onClick={handleContinue} disabled={stepState.phase === 'loading'}>
          {definition.ctaLabel ?? 'Proceed to Tier 2'}
        </button>
      </div>
    </StepCard>
  )
}

const Tier2NinStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier2-nin')
  const [nin, setNin] = useState(state.data.nin ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setNin(state.data.nin ?? '')
  }, [state.data.nin])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const sanitized = nin.replace(/[^0-9]/g, '')
    if (sanitized.length !== 11) {
      setLocalError('NIN should have 11 digits.')
      return
    }
    setLocalError(null)

    await perform(async () => {
      await callEndpoint(definition.endpoint, { nin: sanitized, email: state.data.email })
      return {
        message: 'NIN submitted successfully.',
        data: { nin: sanitized },
      }
    }, { autoAdvance: true })
  }

  return (
    <StepCard title={definition.title} subtitle={definition.subtitle} stepState={stepState} attemptsLeft={attemptsLeft}>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="input-field">
          <span>National Identification Number (NIN)</span>
          <input
            inputMode="numeric"
            value={nin}
            onChange={(event) => setNin(event.target.value.replace(/[^0-9]/g, ''))}
            placeholder="11345678901"
            maxLength={11}
            required
            disabled={stepState.phase === 'loading'}
          />
        </label>
        {localError && <p className="field-error">{localError}</p>}
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={stepState.phase === 'loading'}>
            {definition.ctaLabel ?? 'Submit NIN'}
          </button>
        </div>
      </form>
    </StepCard>
  )
}

const Tier2SlipStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier2-slip')
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      setLocalError('Please choose a file to upload.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setLocalError('Please upload a file under 5 MB.')
      event.target.value = ''
      return
    }
    setLocalError(null)

    const formData = new FormData()
    formData.append('ninSlip', file)
    if (state.data.nin) {
      formData.append('nin', state.data.nin)
    }

    let url: string | null = null
    const previousUrl = state.data.ninSlipUrl

    const success = await perform(async () => {
      await callEndpoint(definition.endpoint, formData)
      url = URL.createObjectURL(file)
      return {
        message: 'NIN slip uploaded successfully.',
        data: { ninSlip: file, ninSlipUrl: url ?? undefined },
      }
    }, { autoAdvance: true })

    if (!success && url) {
      revokeIfNeeded(url)
    }
    if (success) {
      revokeIfNeeded(previousUrl)
    }
  }

  return (
    <StepCard
      title={definition.title}
      subtitle={definition.subtitle}
      helperText="Accepted formats: JPG, PNG, PDF. Max size 5 MB."
      stepState={stepState}
      attemptsLeft={attemptsLeft}
    >
      <div className="upload-stack">
        <label className="upload-dropzone">
          <input ref={fileInputRef} type="file" accept="image/*,application/pdf" onChange={handleFileChange} disabled={stepState.phase === 'loading'} />
          <span>{state.data.ninSlip ? 'Replace NIN slip' : 'Choose NIN slip'}</span>
        </label>
        {localError && <p className="field-error">{localError}</p>}
        {state.data.ninSlip && (
          <div className="file-preview">
            <div className="file-preview__meta">
              <strong>{state.data.ninSlip.name}</strong>
              <span>{formatFileSize(state.data.ninSlip.size)}</span>
            </div>
            {state.data.ninSlip.type.startsWith('image/') && state.data.ninSlipUrl && (
              <img src={state.data.ninSlipUrl} alt="Uploaded NIN slip preview" />
            )}
          </div>
        )}
      </div>
    </StepCard>
  )
}

const Tier2FaceStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state, updateData } = useStepController('tier2-face')
  const [latestCapture, setLatestCapture] = useState<{ blob: Blob; url: string } | null>(null)

  useEffect(() => {
    if (state.data.tier2FaceVideo && state.data.tier2FaceVideoUrl) {
      setLatestCapture({ blob: state.data.tier2FaceVideo, url: state.data.tier2FaceVideoUrl })
    }
  }, [state.data.tier2FaceVideo, state.data.tier2FaceVideoUrl])

  const handleCapture = (payload: { blob: Blob; url: string }) => {
    setLatestCapture(payload)
  }

  const handleReset = () => {
    if (latestCapture) {
      revokeIfNeeded(latestCapture.url)
    }
    setLatestCapture(null)
    revokeIfNeeded(state.data.tier2FaceVideoUrl)
    updateData({ tier2FaceVideo: null, tier2FaceVideoUrl: undefined })
  }

  const handleSubmit = async () => {
    if (!latestCapture) {
      return
    }
    if (!state.data.ninSlip) {
      return
    }

    const formData = new FormData()
    formData.append('liveVideo', latestCapture.blob, 'face-check.webm')
    formData.append('ninSlip', state.data.ninSlip)

    const previousUrl = state.data.tier2FaceVideoUrl
    const success = await perform(async () => {
      await callEndpoint(definition.endpoint, formData)
      return {
        message: 'Live selfie video received.',
        data: {
          tier2FaceVideo: latestCapture.blob,
          tier2FaceVideoUrl: latestCapture.url,
        },
      }
    }, { autoAdvance: true })

    if (success) {
      revokeIfNeeded(previousUrl)
    } else {
      revokeIfNeeded(latestCapture.url)
      setLatestCapture(null)
    }
  }

  const missingSlip = !state.data.ninSlip

  return (
    <StepCard
      title={definition.title}
      subtitle={definition.subtitle}
  helperText="We'll match this clip with your NIN slip and BVN."
      stepState={stepState}
      attemptsLeft={attemptsLeft}
    >
      {missingSlip && <p className="field-error">Upload your NIN slip first so we can match the video.</p>}
      <VideoRecorder
        label="Record 5-second video"
        disabled={stepState.phase === 'loading' || missingSlip}
        onCapture={handleCapture}
        onReset={handleReset}
        existingUrl={state.data.tier2FaceVideoUrl}
      />
      <div className="form-actions">
        <button type="button" className="btn-primary" onClick={handleSubmit} disabled={stepState.phase === 'loading' || !latestCapture || missingSlip}>
          {definition.ctaLabel ?? 'Submit video'}
        </button>
      </div>
    </StepCard>
  )
}

const Tier2UpgradeStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier2-upgrade')

  const handleConfirm = async () => {
    await perform(async () => {
      await callEndpoint(definition.endpoint, {
        email: state.data.email,
        nin: state.data.nin,
        hasVideo: Boolean(state.data.tier2FaceVideo),
      })
      return {
        message: definition.successHeadline ?? 'Tier 2 upgrade confirmed!',
      }
    }, { autoAdvance: true, successMessage: definition.successHeadline })
  }

  return (
    <StepCard title={definition.title} subtitle={definition.subtitle} stepState={stepState} attemptsLeft={attemptsLeft}>
      <div className="status-panel">
        <ul className="status-list">
          <li>Email: {state.data.email ? maskEmail(state.data.email) : 'Pending'}</li>
          <li>NIN: {state.data.nin ?? 'Pending'}</li>
          <li>NIN slip: {state.data.ninSlip ? state.data.ninSlip.name : 'Pending'}</li>
          <li>Live selfie: {state.data.tier2FaceVideo ? 'Captured' : 'Pending'}</li>
        </ul>
        <button type="button" className="btn-primary" onClick={handleConfirm} disabled={stepState.phase === 'loading'}>
          {definition.ctaLabel ?? 'Confirm Tier 2 upgrade'}
        </button>
      </div>
    </StepCard>
  )
}

const Tier3AddressStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier3-address')
  const [address, setAddress] = useState(state.data.address ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setAddress(state.data.address ?? '')
  }, [state.data.address])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = address.trim()
    if (trimmed.length < 10) {
      setLocalError('Please enter your full residential address.')
      return
    }
    setLocalError(null)

    await perform(async () => {
      await callEndpoint(definition.endpoint, { address: trimmed })
      return {
        message: 'Address submitted for verification.',
        data: { address: trimmed },
      }
    }, { autoAdvance: true })
  }

  return (
    <StepCard title={definition.title} subtitle={definition.subtitle} stepState={stepState} attemptsLeft={attemptsLeft}>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label className="input-field">
          <span>Residential address</span>
          <textarea
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            rows={4}
            placeholder="House number, street, city, state"
            required
            disabled={stepState.phase === 'loading'}
          />
        </label>
        {localError && <p className="field-error">{localError}</p>}
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={stepState.phase === 'loading'}>
            {definition.ctaLabel ?? 'Submit address'}
          </button>
        </div>
      </form>
    </StepCard>
  )
}

const requestLocation = (): Promise<{ lat: number; lng: number }> => {
  if (!navigator.geolocation) {
    return Promise.reject(new Error('Geolocation is not supported on this device.'))
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        })
      },
      (error) => {
        reject(new Error(error.message || 'We could not access your location.'))
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  })
}

const Tier3LocationStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier3-location')
  const [localError, setLocalError] = useState<string | null>(null)

  const handleSubmit = async () => {
    setLocalError(null)
    if (!state.data.address) {
      setLocalError('Please submit your address first.')
      return
    }

    await perform(async () => {
      const coords = await requestLocation()
      await callEndpoint(definition.endpoint, { address: state.data.address, coords })
      return {
        message: 'Location ping received.',
        data: { location: coords },
      }
    }, { autoAdvance: true })
  }

  return (
    <StepCard
      title={definition.title}
      subtitle={definition.subtitle}
  helperText="We'll never store or share your raw coordinates beyond this verification."
      stepState={stepState}
      attemptsLeft={attemptsLeft}
    >
      {localError && <p className="field-error">{localError}</p>}
      {state.data.location && (
        <dl className="location-readout">
          <div>
            <dt>Latitude</dt>
            <dd>{state.data.location.lat}</dd>
          </div>
          <div>
            <dt>Longitude</dt>
            <dd>{state.data.location.lng}</dd>
          </div>
        </dl>
      )}
      <button type="button" className="btn-primary" onClick={handleSubmit} disabled={stepState.phase === 'loading'}>
        {definition.ctaLabel ?? 'Send location'}
      </button>
    </StepCard>
  )
}

const Tier3IdStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier3-id')
  const [idNumber, setIdNumber] = useState(state.data.addressIdNumber ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setIdNumber(state.data.addressIdNumber ?? '')
  }, [state.data.addressIdNumber])

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      setLocalError('Please choose an ID document to upload.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setLocalError('Please upload a file under 5 MB.')
      event.target.value = ''
      return
    }
    if (!idNumber.trim()) {
      setLocalError('Add the ID reference before uploading.')
      return
    }
    setLocalError(null)

    const formData = new FormData()
    formData.append('addressId', file)
    formData.append('reference', idNumber.trim())

    let url: string | null = null
    const previousUrl = state.data.addressIdFileUrl

    const success = await perform(async () => {
      await callEndpoint(definition.endpoint, formData)
      url = URL.createObjectURL(file)
      return {
        message: 'Address-linked ID uploaded.',
        data: {
          addressIdNumber: idNumber.trim(),
          addressIdFile: file,
          addressIdFileUrl: url ?? undefined,
        },
      }
    }, { autoAdvance: true })

    if (!success && url) {
      revokeIfNeeded(url)
    }
    if (success) {
      revokeIfNeeded(previousUrl)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!state.data.addressIdFile) {
      setLocalError('Upload the ID document to continue.')
    }
  }

  return (
    <StepCard
      title={definition.title}
      subtitle={definition.subtitle}
      helperText="Utility bill, bank statement, or any government document that shows your name, photo, and address."
      stepState={stepState}
      attemptsLeft={attemptsLeft}
    >
      <form className="upload-stack" onSubmit={handleSubmit}>
        <label className="input-field">
          <span>ID reference</span>
          <input
            value={idNumber}
            onChange={(event) => setIdNumber(event.target.value)}
            placeholder="e.g. Bank statement"
            required
            disabled={stepState.phase === 'loading'}
          />
        </label>
        <label className="upload-dropzone">
          <input type="file" accept="image/*,application/pdf" onChange={handleFileChange} disabled={stepState.phase === 'loading'} />
          <span>{state.data.addressIdFile ? 'Replace ID document' : 'Attach ID document'}</span>
        </label>
        {localError && <p className="field-error">{localError}</p>}
        {state.data.addressIdFile && (
          <div className="file-preview">
            <div className="file-preview__meta">
              <strong>{state.data.addressIdFile.name}</strong>
              <span>{formatFileSize(state.data.addressIdFile.size)}</span>
            </div>
            {state.data.addressIdFile.type.startsWith('image/') && state.data.addressIdFileUrl && (
              <img src={state.data.addressIdFileUrl} alt="Uploaded ID document preview" />
            )}
          </div>
        )}
      </form>
    </StepCard>
  )
}

const Tier3ReceiptStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier3-receipt')
  const [reference, setReference] = useState('')

  const handleSubmit = async () => {
    await perform(async () => {
      await callEndpoint(definition.endpoint, {
        email: state.data.email,
        reference: reference.trim() || undefined,
      })
      return {
        message: 'Receipt forwarding acknowledged.',
        data: { receiptForwarded: true },
      }
    }, { autoAdvance: true })
  }

  return (
    <StepCard
      title={definition.title}
      subtitle={definition.subtitle}
      helperText="Tip: search your inbox for a recent delivery or utility receipt and forward it."
      stepState={stepState}
      attemptsLeft={attemptsLeft}
    >
      <div className="form-grid">
        <label className="input-field">
          <span>Optional reference</span>
          <input
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="e.g. Order ID, courier name"
            disabled={stepState.phase === 'loading'}
          />
        </label>
      </div>
      <div className="form-actions">
        <button type="button" className="btn-primary" onClick={handleSubmit} disabled={stepState.phase === 'loading'}>
          {definition.ctaLabel ?? "I've forwarded the receipt"}
        </button>
      </div>
    </StepCard>
  )
}

const Tier3FaceRecheckStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state, updateData } = useStepController('tier3-face-recheck')
  const [latestCapture, setLatestCapture] = useState<{ blob: Blob; url: string } | null>(null)
  const [slipError, setSlipError] = useState<string | null>(null)

  useEffect(() => {
    if (state.data.tier3FaceVideo && state.data.tier3FaceVideoUrl) {
      setLatestCapture({ blob: state.data.tier3FaceVideo, url: state.data.tier3FaceVideoUrl })
    }
  }, [state.data.tier3FaceVideo, state.data.tier3FaceVideoUrl])

  const handleCapture = (payload: { blob: Blob; url: string }) => {
    setLatestCapture(payload)
  }

  const handleReset = () => {
    if (latestCapture) {
      revokeIfNeeded(latestCapture.url)
      setLatestCapture(null)
    }
    revokeIfNeeded(state.data.tier3FaceVideoUrl)
    updateData({ tier3FaceVideo: null, tier3FaceVideoUrl: undefined })
  }

  const handleSubmit = async () => {
    if (!latestCapture) {
      return
    }
    if (!state.data.ninSlip) {
      setSlipError('Upload your NIN slip earlier in this tier before submitting the video.')
      return
    }
    setSlipError(null)

    const formData = new FormData()
    formData.append('liveVideo', latestCapture.blob, 'face-review.webm')
    formData.append('ninSlip', state.data.ninSlip)

    const previousUrl = state.data.tier3FaceVideoUrl

    const success = await perform(async () => {
      await callEndpoint(definition.endpoint, formData)
      return {
        message: 'Face re-check submitted.',
        data: {
          tier3FaceVideo: latestCapture.blob,
          tier3FaceVideoUrl: latestCapture.url,
        },
      }
    }, { autoAdvance: true })

    if (success) {
      revokeIfNeeded(previousUrl)
    } else {
      revokeIfNeeded(latestCapture.url)
      setLatestCapture(null)
    }
  }

  return (
    <StepCard
      title={definition.title}
      subtitle={definition.subtitle}
  helperText="Make sure you're in a well-lit area. We'll pair this video with your NIN slip again."
      stepState={stepState}
      attemptsLeft={attemptsLeft}
    >
      <VideoRecorder
        label="Record new 5-second video"
        disabled={stepState.phase === 'loading'}
        onCapture={handleCapture}
        onReset={handleReset}
        existingUrl={state.data.tier3FaceVideoUrl}
      />
      {state.data.ninSlip && (
        <div className="file-preview">
          <div className="file-preview__meta">
            <strong>{state.data.ninSlip.name}</strong>
            <span>{formatFileSize(state.data.ninSlip.size)}</span>
          </div>
          {state.data.ninSlip.type.startsWith('image/') && state.data.ninSlipUrl && (
            <img src={state.data.ninSlipUrl} alt="NIN slip preview" />
          )}
        </div>
      )}
      {slipError && <p className="field-error">{slipError}</p>}
      <div className="form-actions">
        <button type="button" className="btn-primary" onClick={handleSubmit} disabled={stepState.phase === 'loading' || !latestCapture}>
          {definition.ctaLabel ?? 'Submit verification'}
        </button>
      </div>
    </StepCard>
  )
}

const Tier3UpgradeStep: StepComponent = () => {
  const { definition, stepState, attemptsLeft, perform, state } = useStepController('tier3-upgrade')

  const handleConfirm = async () => {
    await perform(async () => {
      await callEndpoint(definition.endpoint, {
        email: state.data.email,
        address: state.data.address,
        hasFaceVideo: Boolean(state.data.tier3FaceVideo),
      })
      return {
        message: definition.successHeadline ?? 'Tier 3 upgrade confirmed!',
      }
    }, { successMessage: definition.successHeadline })
  }

  return (
    <StepCard title={definition.title} subtitle={definition.subtitle} stepState={stepState} attemptsLeft={attemptsLeft}>
      <div className="status-panel">
        <ul className="status-list">
          <li>Address: {state.data.address ? 'Captured' : 'Pending'}</li>
          <li>Location ping: {state.data.location ? 'Captured' : 'Pending'}</li>
          <li>Address ID: {state.data.addressIdFile ? 'Uploaded' : 'Pending'}</li>
          <li>Receipt: {state.data.receiptForwarded ? 'Forwarded' : 'Pending'}</li>
          <li>Live selfie: {state.data.tier3FaceVideo ? 'Captured' : 'Pending'}</li>
        </ul>
        <button type="button" className="btn-primary" onClick={handleConfirm} disabled={stepState.phase === 'loading'}>
          {definition.ctaLabel ?? 'Confirm Tier 3 upgrade'}
        </button>
      </div>
    </StepCard>
  )
}

const stepComponents: Record<StepId, StepComponent> = {
  'tier1-email': Tier1EmailStep,
  'tier1-otp': Tier1OtpStep,
  'tier1-bvn': Tier1BvnStep,
  'tier1-upgrade': Tier1UpgradeStep,
  'tier2-nin': Tier2NinStep,
  'tier2-slip': Tier2SlipStep,
  'tier2-face': Tier2FaceStep,
  'tier2-upgrade': Tier2UpgradeStep,
  'tier3-address': Tier3AddressStep,
  'tier3-location': Tier3LocationStep,
  'tier3-id': Tier3IdStep,
  'tier3-receipt': Tier3ReceiptStep,
  'tier3-face-recheck': Tier3FaceRecheckStep,
  'tier3-upgrade': Tier3UpgradeStep,
}

const StepRenderer: React.FC<{ stepId: StepId }> = ({ stepId }) => {
  const Component = stepComponents[stepId]
  if (!Component) {
    return <p>We couldn't find this step. Please restart the verification flow.</p>
  }
  return <Component />
}

export default StepRenderer
