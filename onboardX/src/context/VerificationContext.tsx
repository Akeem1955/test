import { createContext, useContext, useEffect, useMemo, useReducer } from 'react'

export type StepStatus = 'locked' | 'current' | 'passed' | 'failed'

type FeedbackTone = 'success' | 'warning' | 'error' | 'info'

interface Feedback {
  tone: FeedbackTone
  message: string
}

interface LevelMeta {
  step: number
  title: string
  subtitle: string
  points: number
  penalty: number
}

interface Coordinates {
  lat: number
  lng: number
}

type AttemptKey = 'address' | 'face'

interface TrustLogEntry {
  id: string
  step: number
  label: string
  outcome: 'success' | 'failure'
  delta: number
  note: string
  timestamp: number
}

interface VerificationState {
  firstName: string
  surname: string
  email: string
  address: string
  googleName: string
  googleAvatar: string
  idUploaded: boolean
  idDocumentName: string
  idPreviewUrl: string
  faceVerified: boolean
  faceImageName: string
  facePreviewUrl: string
  locationMatch: boolean
  locationCoords: Coordinates | null
  score: number
  cutoff: number
  currentStep: number
  totalSteps: number
  maxScore: number
  stepStatuses: StepStatus[]
  stepScore: number[]
  attempts: Record<AttemptKey, number>
  feedback: Feedback | null
  trustLog: TrustLogEntry[]
  hydrated: boolean
}

interface BasicInfoPayload {
  firstName: string
  surname: string
}

interface GoogleProfilePayload {
  email: string
  name: string
  avatar: string
}

interface IdDocumentPayload {
  fileName: string
  previewUrl: string
}

interface FaceDocumentPayload {
  fileName: string
  previewUrl: string
  verified: boolean
}

interface LocationPayload {
  coords: Coordinates
  match: boolean
}

interface OutcomePayload {
  step: number
  outcome: 'success' | 'failure'
  message: string
  tone?: FeedbackTone
  scoreOverride?: number
  penaltyOverride?: number
}

interface VerificationContextValue {
  state: VerificationState
  levelConfig: LevelMeta[]
  recordOutcome: (payload: OutcomePayload) => void
  setBasicInfo: (payload: BasicInfoPayload) => void
  registerGoogleProfile: (payload: GoogleProfilePayload) => void
  setAddress: (address: string) => void
  setIdDocument: (payload: IdDocumentPayload) => void
  setFaceDocument: (payload: FaceDocumentPayload) => void
  setLocationDecision: (payload: LocationPayload) => void
  incrementAttempt: (key: AttemptKey) => void
  goNext: () => void
  goBack: () => void
  goToStep: (step: number) => void
  reset: () => void
  clearFeedback: () => void
  setFeedback: (feedback: Feedback) => void
  maxScore: number
}

type Action =
  | { type: 'SET_BASIC_INFO'; payload: BasicInfoPayload }
  | { type: 'REGISTER_GOOGLE_PROFILE'; payload: GoogleProfilePayload }
  | { type: 'SET_ADDRESS'; payload: string }
  | { type: 'SET_ID_DOCUMENT'; payload: IdDocumentPayload }
  | { type: 'SET_FACE_DOCUMENT'; payload: FaceDocumentPayload }
  | { type: 'SET_LOCATION'; payload: LocationPayload }
  | { type: 'RECORD_OUTCOME'; payload: OutcomePayload }
  | { type: 'INCREMENT_ATTEMPT'; payload: AttemptKey }
  | { type: 'NEXT_STEP' }
  | { type: 'PREV_STEP' }
  | { type: 'GO_TO_STEP'; payload: number }
  | { type: 'SET_FEEDBACK'; payload: Feedback }
  | { type: 'CLEAR_FEEDBACK' }
  | { type: 'RESET' }
  | { type: 'HYDRATE'; payload: VerificationState }
  | { type: 'MARK_HYDRATED' }

declare global {
  interface Window {
    __ONBOARDX_DEBUG__?: boolean
  }
}

export const LEVEL_CONFIG: LevelMeta[] = [
  {
    step: 1,
    title: 'Level 1 · Basic Intel',
    subtitle: 'Bring your agent alias to life',
    points: 10,
    penalty: 5,
  },
  {
    step: 2,
    title: 'Level 2 · Google Sync',
    subtitle: 'Link your secret Google dossier',
    points: 15,
    penalty: 6,
  },
  {
    step: 3,
    title: 'Level 3 · Address Beacon',
    subtitle: 'Prove your hideout coordinates',
    points: 15,
    penalty: 6,
  },
  {
    step: 4,
    title: 'Level 4 · ID Uplink',
    subtitle: 'Beam up a government credential',
    points: 15,
    penalty: 7,
  },
  {
    step: 5,
    title: 'Level 5 · Face Scan',
    subtitle: 'Match the agent to the badge',
    points: 20,
    penalty: 10,
  },
  {
    step: 6,
    title: 'Level 6 · Location Ping',
    subtitle: 'Confirm you are on the right grid',
    points: 15,
    penalty: 7,
  },
  {
    step: 7,
    title: 'Level 7 · Final Grade',
    subtitle: 'Debrief, tally, celebrate',
    points: 0,
    penalty: 0,
  },
]

const MAX_SCORE = LEVEL_CONFIG.reduce((acc, level) => acc + level.points, 0)

const STORAGE_KEY = 'onboardx_verification_state_v1'

const fallbackStepStatuses = () =>
  LEVEL_CONFIG.map((level) => (level.step === 1 ? 'current' : 'locked')) as StepStatus[]

const fallbackStepScore = () => LEVEL_CONFIG.map(() => 0)

const createInitialState = (): VerificationState => ({
  firstName: '',
  surname: '',
  email: '',
  address: '',
  googleName: '',
  googleAvatar: '',
  idUploaded: false,
  idDocumentName: '',
  idPreviewUrl: '',
  faceVerified: false,
  faceImageName: '',
  facePreviewUrl: '',
  locationMatch: false,
  locationCoords: null,
  score: 0,
  cutoff: 70,
  currentStep: 1,
  totalSteps: LEVEL_CONFIG.length,
  maxScore: MAX_SCORE,
  stepStatuses: fallbackStepStatuses(),
  stepScore: fallbackStepScore(),
  attempts: {
    address: 0,
    face: 0,
  },
  feedback: null,
  trustLog: [],
  hydrated: false,
})

const sanitizeArray = <T,>(
  incoming: unknown,
  fallback: () => T,
  length: number,
  guard?: (value: unknown) => value is T,
): T[] => {
  if (!Array.isArray(incoming)) {
    return Array.from({ length }, fallback) as T[]
  }
  return Array.from({ length }, (_, idx) => {
    const value = incoming[idx]
    if (guard && !guard(value)) {
      return fallback()
    }
    return value ?? fallback()
  }) as T[]
}

const sanitizeState = (raw: unknown): VerificationState | null => {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const parsed = raw as Partial<VerificationState>
  const base = createInitialState()

  let stepStatuses = sanitizeArray<StepStatus>(
    parsed.stepStatuses,
    () => 'locked' as StepStatus,
    LEVEL_CONFIG.length,
    (value): value is StepStatus =>
      value === 'locked' || value === 'current' || value === 'passed' || value === 'failed',
  )

  if (stepStatuses.every((status) => status === 'locked')) {
    stepStatuses = [...stepStatuses]
    stepStatuses[0] = 'current'
  }

  const stepScore = sanitizeArray<number>(parsed.stepScore, () => 0, LEVEL_CONFIG.length, (value): value is number => typeof value === 'number')

  const total = Math.min(
    MAX_SCORE,
    Math.max(
      0,
      stepScore.reduce((sum, value) => sum + (typeof value === 'number' ? value : 0), 0),
    ),
  )

  const attempts: Record<AttemptKey, number> = {
    address: Math.max(0, Math.min(5, parsed.attempts?.address ?? 0)),
    face: Math.max(0, Math.min(5, parsed.attempts?.face ?? 0)),
  }

  const trustLog = Array.isArray(parsed.trustLog)
    ? parsed.trustLog
        .filter((entry): entry is TrustLogEntry =>
          entry &&
          typeof entry === 'object' &&
          typeof (entry as TrustLogEntry).id === 'string' &&
          typeof (entry as TrustLogEntry).step === 'number' &&
          ((entry as TrustLogEntry).outcome === 'success' || (entry as TrustLogEntry).outcome === 'failure') &&
          typeof (entry as TrustLogEntry).note === 'string' &&
          typeof (entry as TrustLogEntry).label === 'string' &&
          typeof (entry as TrustLogEntry).delta === 'number' &&
          typeof (entry as TrustLogEntry).timestamp === 'number',
        )
        .slice(0, 20)
    : []

  return {
    ...base,
    ...parsed,
  stepStatuses,
    stepScore,
    score: total,
    attempts,
    trustLog,
    feedback: null,
    hydrated: true,
    currentStep: Math.min(Math.max(parsed.currentStep ?? 1, 1), LEVEL_CONFIG.length),
  }
}

const reducer = (state: VerificationState, action: Action): VerificationState => {
  switch (action.type) {
    case 'SET_BASIC_INFO':
      return {
        ...state,
        firstName: action.payload.firstName,
        surname: action.payload.surname,
      }

    case 'REGISTER_GOOGLE_PROFILE':
      return {
        ...state,
        email: action.payload.email,
        googleName: action.payload.name,
        googleAvatar: action.payload.avatar,
      }

    case 'SET_ADDRESS':
      return {
        ...state,
        address: action.payload,
      }

    case 'SET_ID_DOCUMENT':
      return {
        ...state,
        idUploaded: true,
        idDocumentName: action.payload.fileName,
        idPreviewUrl: action.payload.previewUrl,
      }

    case 'SET_FACE_DOCUMENT':
      return {
        ...state,
        faceVerified: action.payload.verified,
        faceImageName: action.payload.fileName,
        facePreviewUrl: action.payload.previewUrl,
      }

    case 'SET_LOCATION':
      return {
        ...state,
        locationCoords: action.payload.coords,
        locationMatch: action.payload.match,
      }

    case 'RECORD_OUTCOME': {
      const { step, outcome, tone, message, scoreOverride, penaltyOverride } = action.payload
      const index = Math.min(Math.max(step - 1, 0), LEVEL_CONFIG.length - 1)
      const meta = LEVEL_CONFIG[index]
      const prevScoreForLevel = state.stepScore[index] ?? 0
      const stepScore = [...state.stepScore]

      let nextScoreForLevel = prevScoreForLevel

      if (outcome === 'success') {
        const desired = typeof scoreOverride === 'number' ? scoreOverride : meta.points
        nextScoreForLevel = Math.max(0, Math.min(meta.points, desired))
      } else {
        const penaltyBase = typeof penaltyOverride === 'number' ? penaltyOverride : meta.penalty
        const penalty = Math.max(0, penaltyBase)
        const lowerBound = -Math.max(penalty, Math.ceil(meta.points / 2))
        nextScoreForLevel = Math.max(lowerBound, prevScoreForLevel - penalty)
      }

      stepScore[index] = nextScoreForLevel
      const recalculatedScore = Math.max(
        0,
        Math.min(
          state.maxScore,
          stepScore.reduce((acc, value) => acc + value, 0),
        ),
      )

      const stepStatuses = [...state.stepStatuses]
      stepStatuses[index] = outcome === 'success' ? 'passed' : 'failed'

      const delta = nextScoreForLevel - prevScoreForLevel

      const feedbackTone: FeedbackTone = tone
        ? tone
        : outcome === 'success'
          ? 'success'
          : delta < 0
            ? 'error'
            : 'warning'

      const trustLogEntry: TrustLogEntry = {
        id: Math.random().toString(36).slice(2),
        step: meta.step,
        label: meta.title,
        outcome,
        delta,
        note: message,
        timestamp: Date.now(),
      }

      return {
        ...state,
        stepScore,
        score: recalculatedScore,
        stepStatuses,
        feedback: { tone: feedbackTone, message },
        trustLog: [trustLogEntry, ...state.trustLog].slice(0, 25),
      }
    }

    case 'INCREMENT_ATTEMPT':
      return {
        ...state,
        attempts: {
          ...state.attempts,
          [action.payload]: Math.min(5, state.attempts[action.payload] + 1),
        },
      }

    case 'NEXT_STEP': {
      const nextStep = Math.min(state.currentStep + 1, state.totalSteps)
      const stepStatuses = [...state.stepStatuses]
      if (stepStatuses[nextStep - 1] === 'locked') {
        stepStatuses[nextStep - 1] = 'current'
      }
      return {
        ...state,
        currentStep: nextStep,
        stepStatuses,
      }
    }

    case 'PREV_STEP': {
      const previousStep = Math.max(state.currentStep - 1, 1)
      const stepStatuses = [...state.stepStatuses]
      if (stepStatuses[previousStep - 1] === 'locked') {
        stepStatuses[previousStep - 1] = 'current'
      }
      if (stepStatuses[state.currentStep - 1] === 'current') {
        stepStatuses[state.currentStep - 1] = 'locked'
      }
      return {
        ...state,
        currentStep: previousStep,
        stepStatuses,
      }
    }

    case 'GO_TO_STEP': {
      const target = Math.min(Math.max(action.payload, 1), state.totalSteps)
      const stepStatuses = [...state.stepStatuses]
      if (stepStatuses[target - 1] === 'locked') {
        stepStatuses[target - 1] = 'current'
      }
      return {
        ...state,
        currentStep: target,
        stepStatuses,
      }
    }

    case 'SET_FEEDBACK':
      return {
        ...state,
        feedback: action.payload,
      }

    case 'CLEAR_FEEDBACK':
      return {
        ...state,
        feedback: null,
      }

    case 'RESET':
      return createInitialState()

    case 'HYDRATE':
      return action.payload

    case 'MARK_HYDRATED':
      return {
        ...state,
        hydrated: true,
      }

    default:
      return state
  }
}

const VerificationContext = createContext<VerificationContextValue | undefined>(undefined)

export const VerificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        dispatch({ type: 'MARK_HYDRATED' })
        return
      }
      const parsed = JSON.parse(raw)
      const sanitized = sanitizeState(parsed)
      if (sanitized) {
        dispatch({ type: 'HYDRATE', payload: sanitized })
        return
      }
      dispatch({ type: 'MARK_HYDRATED' })
    } catch (error) {
      if (window.__ONBOARDX_DEBUG__) {
        console.error('Failed to hydrate verification state', error)
      }
      dispatch({ type: 'MARK_HYDRATED' })
    }
  }, [])

  useEffect(() => {
    if (!state.hydrated) return
    const { feedback, idPreviewUrl, facePreviewUrl, ...persistable } = state
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...persistable,
          idPreviewUrl: '',
          facePreviewUrl: '',
        }),
      )
    } catch (error) {
      if (window.__ONBOARDX_DEBUG__) {
        console.error('Failed to persist verification state', error)
      }
    }
  }, [state])

  const value = useMemo<VerificationContextValue>(
    () => ({
      state,
      levelConfig: LEVEL_CONFIG,
      maxScore: MAX_SCORE,
      recordOutcome: (payload) => dispatch({ type: 'RECORD_OUTCOME', payload }),
      setBasicInfo: (payload) => dispatch({ type: 'SET_BASIC_INFO', payload }),
      registerGoogleProfile: (payload) => dispatch({ type: 'REGISTER_GOOGLE_PROFILE', payload }),
      setAddress: (address) => dispatch({ type: 'SET_ADDRESS', payload: address }),
      setIdDocument: (payload) => dispatch({ type: 'SET_ID_DOCUMENT', payload }),
      setFaceDocument: (payload) => dispatch({ type: 'SET_FACE_DOCUMENT', payload }),
      setLocationDecision: (payload) => dispatch({ type: 'SET_LOCATION', payload }),
      incrementAttempt: (key) => dispatch({ type: 'INCREMENT_ATTEMPT', payload: key }),
      goNext: () => dispatch({ type: 'NEXT_STEP' }),
      goBack: () => dispatch({ type: 'PREV_STEP' }),
      goToStep: (step) => dispatch({ type: 'GO_TO_STEP', payload: step }),
      reset: () => {
        localStorage.removeItem(STORAGE_KEY)
        dispatch({ type: 'RESET' })
      },
      clearFeedback: () => dispatch({ type: 'CLEAR_FEEDBACK' }),
      setFeedback: (feedback) => dispatch({ type: 'SET_FEEDBACK', payload: feedback }),
    }),
    [state],
  )

  return <VerificationContext.Provider value={value}>{children}</VerificationContext.Provider>
}

export const useVerification = (): VerificationContextValue => {
  const context = useContext(VerificationContext)
  if (!context) {
    throw new Error('useVerification must be used within a VerificationProvider')
  }
  return context
}
