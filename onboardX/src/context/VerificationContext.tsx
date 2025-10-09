import { createContext, useCallback, useContext, useMemo, useReducer } from 'react'
import {
  FLOW_STEPS,
  TOTAL_STEPS,
  getStepDefinition,
  getStepIndex,
  isLastStepOfTier,
  stepOrder,
  type LimitOutcome,
  type StepDefinition,
  type StepId,
  type TierNumber,
} from '../config/flow'

export type StepPhase = 'pending' | 'active' | 'loading' | 'success' | 'error' | 'blocked'

export interface StepState {
  phase: StepPhase
  attempts: number
  message?: string
  error?: string
}

export interface ManualReviewState {
  title: string
  message: string
  tierLocked: TierNumber
}

export interface VerificationData {
  email?: string
  otp?: string
  bvn?: string
  nin?: string
  ninSlip?: File | null
  ninSlipUrl?: string
  address?: string
  location?: {
    lat: number
    lng: number
  } | null
  tier2FaceVideo?: Blob | null
  tier2FaceVideoUrl?: string
  addressIdNumber?: string
  addressIdFile?: File | null
  addressIdFileUrl?: string
  receiptForwarded?: boolean
  tier3FaceVideo?: Blob | null
  tier3FaceVideoUrl?: string
}

interface TimelineEntry {
  stepId: StepId
  outcome: 'success' | 'failure'
  note: string
  timestamp: number
}

interface VerificationState {
  currentStepIndex: number
  steps: Record<StepId, StepState>
  tierStatuses: Record<TierNumber, 'locked' | 'current' | 'completed'>
  manualReview: ManualReviewState | null
  data: VerificationData
  timeline: TimelineEntry[]
}

interface StepResult {
  message?: string
  data?: Partial<VerificationData>
  timelineNote?: string
}

interface StepOptions {
  autoAdvance?: boolean
  successMessage?: string
}

interface VerificationContextValue {
  definitions: StepDefinition[]
  stepOrder: StepId[]
  state: VerificationState
  currentStep: StepDefinition
  currentStepState: StepState
  manualReview: ManualReviewState | null
  performStep: (stepId: StepId, task: () => Promise<StepResult | void> | StepResult | void, options?: StepOptions) => Promise<boolean>
  updateData: (data: Partial<VerificationData>) => void
  getStepState: (stepId: StepId) => StepState
  getAttemptsLeft: (stepId: StepId) => number | null
  goNext: () => void
  goBack: () => void
  goToStep: (stepId: StepId) => void
  canGoNext: boolean
  canGoBack: boolean
  isAtEnd: boolean
  reset: () => void
}

type Action =
  | { type: 'BEGIN_STEP'; stepId: StepId }
  | { type: 'COMPLETE_STEP'; stepId: StepId; message?: string; data?: Partial<VerificationData>; timelineNote?: string }
  | { type: 'FAIL_STEP'; stepId: StepId; error: string; limitReached: boolean; manualReview: ManualReviewState | null }
  | { type: 'ADVANCE_STEP'; fromStep: StepId }
  | { type: 'GO_BACK' }
  | { type: 'GO_TO_STEP'; stepId: StepId }
  | { type: 'SET_DATA'; data: Partial<VerificationData> }
  | { type: 'SET_MANUAL_REVIEW'; manualReview: ManualReviewState | null }
  | { type: 'RESET' }

const initialStepState = (): Record<StepId, StepState> =>
  FLOW_STEPS.reduce((acc, step, index) => {
    acc[step.id] = {
      phase: index === 0 ? 'active' : 'pending',
      attempts: 0,
      message: undefined,
      error: undefined,
    }
    return acc
  }, {} as Record<StepId, StepState>)

const initialTierStatuses: Record<TierNumber, 'locked' | 'current' | 'completed'> = {
  1: 'current',
  2: 'locked',
  3: 'locked',
}

const createInitialState = (): VerificationState => ({
  currentStepIndex: 0,
  steps: initialStepState(),
  tierStatuses: { ...initialTierStatuses },
  manualReview: null,
  data: {
    ninSlip: null,
    ninSlipUrl: undefined,
    location: null,
    tier2FaceVideo: null,
    tier2FaceVideoUrl: undefined,
    addressIdFile: null,
    addressIdFileUrl: undefined,
    tier3FaceVideo: null,
    tier3FaceVideoUrl: undefined,
  },
  timeline: [],
})

const ensureTierStatuses = (
  tierStatuses: Record<TierNumber, 'locked' | 'current' | 'completed'>,
  tier: TierNumber,
  status: 'locked' | 'current' | 'completed',
) => {
  const next = { ...tierStatuses }
  next[tier] = status
  return next
}

const appendTimeline = (timeline: TimelineEntry[], entry: TimelineEntry): TimelineEntry[] => [entry, ...timeline].slice(0, 32)

const applyManualReviewOutcome = (
  state: VerificationState,
  manualReview: ManualReviewState | null,
  stepId: StepId,
): VerificationState => {
  if (!manualReview) {
    return state
  }

  const definition = getStepDefinition(stepId)
  const nextTierStatuses = { ...state.tierStatuses }

  Object.entries(nextTierStatuses).forEach(([tierKey, value]) => {
    const tierNumber = Number(tierKey) as TierNumber
    if (tierNumber > manualReview.tierLocked) {
      nextTierStatuses[tierNumber] = 'locked'
    } else if (value === 'locked' && tierNumber <= manualReview.tierLocked) {
      nextTierStatuses[tierNumber] = tierNumber === manualReview.tierLocked ? 'current' : 'completed'
    }
  })

  const targetIndex = stepOrder.indexOf(definition.id)
  const currentIndex = Math.min(state.currentStepIndex, targetIndex)

  return {
    ...state,
    tierStatuses: nextTierStatuses,
    manualReview,
    currentStepIndex: currentIndex,
  }
}

const reducer = (state: VerificationState, action: Action): VerificationState => {
  switch (action.type) {
    case 'BEGIN_STEP': {
      const current = state.steps[action.stepId]
      return {
        ...state,
        steps: {
          ...state.steps,
          [action.stepId]: {
            ...current,
            phase: 'loading',
            error: undefined,
          },
        },
      }
    }

    case 'COMPLETE_STEP': {
      const current = state.steps[action.stepId]
      const definition = getStepDefinition(action.stepId)
      const message = action.message ?? definition.successHeadline
      const nextSteps = {
        ...state.steps,
        [action.stepId]: {
          ...current,
          phase: 'success',
          attempts: current.attempts,
          message: message ?? current.message,
          error: undefined,
        },
      }

      let nextTierStatuses = { ...state.tierStatuses }
      if (isLastStepOfTier(action.stepId)) {
        nextTierStatuses = ensureTierStatuses(nextTierStatuses, definition.tier, 'completed')
        if (definition.tier < 3) {
          const nextTier = (definition.tier + 1) as TierNumber
          if (nextTierStatuses[nextTier] === 'locked') {
            nextTierStatuses = ensureTierStatuses(nextTierStatuses, nextTier, 'current')
          }
        }
      } else {
        nextTierStatuses = ensureTierStatuses(nextTierStatuses, definition.tier, 'current')
      }

      const timelineEntry: TimelineEntry = {
        stepId: action.stepId,
        outcome: 'success',
        note: action.timelineNote ?? message ?? definition.title,
        timestamp: Date.now(),
      }

      return {
        ...state,
        steps: nextSteps,
        data: {
          ...state.data,
          ...(action.data ?? {}),
        },
        tierStatuses: nextTierStatuses,
        manualReview: state.manualReview && state.manualReview.tierLocked < definition.tier ? state.manualReview : null,
        timeline: appendTimeline(state.timeline, timelineEntry),
      }
    }

    case 'FAIL_STEP': {
      const current = state.steps[action.stepId]
      const attempts = current.attempts + 1
      const phase: StepPhase = action.limitReached ? 'blocked' : 'error'
      const definition = getStepDefinition(action.stepId)
      const timelineEntry: TimelineEntry = {
        stepId: action.stepId,
        outcome: 'failure',
        note: action.error,
        timestamp: Date.now(),
      }

      const nextState: VerificationState = {
        ...state,
        steps: {
          ...state.steps,
          [action.stepId]: {
            ...current,
            attempts,
            phase,
            error: action.error,
            message: undefined,
          },
        },
        timeline: appendTimeline(state.timeline, timelineEntry),
      }

      if (action.manualReview) {
        return applyManualReviewOutcome(nextState, action.manualReview, action.stepId)
      }

      if (definition.limitOutcome === 'manual-review' && action.limitReached) {
        const manualReview: ManualReviewState = {
          title: 'Manual verification required',
          message: definition.limitMessage ?? 'We need a specialist to complete this step.',
          tierLocked: definition.tier,
        }
        return applyManualReviewOutcome(nextState, manualReview, action.stepId)
      }

      if (definition.limitOutcome === 'lock-tier' && action.limitReached) {
        const manualReview: ManualReviewState = {
          title: 'Verification paused',
          message: definition.limitMessage ?? 'We cannot progress to the next tier right now.',
          tierLocked: (definition.tier - 1) as TierNumber,
        }
        return applyManualReviewOutcome(nextState, manualReview, action.stepId)
      }

      return nextState
    }

    case 'ADVANCE_STEP': {
      const currentIndex = state.currentStepIndex
      if (currentIndex >= TOTAL_STEPS - 1) {
        return state
      }
      const nextIndex = currentIndex + 1
      const nextStepId = stepOrder[nextIndex]
      const nextStepState = state.steps[nextStepId]

      const updatedSteps = {
        ...state.steps,
        [nextStepId]: {
          ...nextStepState,
          phase: nextStepState.phase === 'success' ? nextStepState.phase : 'active',
        },
      }

      const nextDefinition = getStepDefinition(nextStepId)
      const nextTierStatuses = ensureTierStatuses(state.tierStatuses, nextDefinition.tier, 'current')

      return {
        ...state,
        currentStepIndex: nextIndex,
        steps: updatedSteps,
        tierStatuses: nextTierStatuses,
      }
    }

    case 'GO_BACK': {
      if (state.currentStepIndex === 0) {
        return state
      }
      const previousIndex = state.currentStepIndex - 1
      const previousStepId = stepOrder[previousIndex]
      const previousState = state.steps[previousStepId]

      return {
        ...state,
        currentStepIndex: previousIndex,
        steps: {
          ...state.steps,
          [previousStepId]: {
            ...previousState,
            phase: previousState.phase === 'success' ? previousState.phase : 'active',
          },
        },
      }
    }

    case 'GO_TO_STEP': {
      const index = getStepIndex(action.stepId)
      if (index === -1) {
        return state
      }
      const targetStep = state.steps[action.stepId]
      return {
        ...state,
        currentStepIndex: index,
        steps: {
          ...state.steps,
          [action.stepId]: {
            ...targetStep,
            phase: targetStep.phase === 'success' ? targetStep.phase : 'active',
          },
        },
      }
    }

    case 'SET_DATA':
      return {
        ...state,
        data: {
          ...state.data,
          ...action.data,
        },
      }

    case 'SET_MANUAL_REVIEW':
      return applyManualReviewOutcome(state, action.manualReview, stepOrder[state.currentStepIndex])

    case 'RESET':
      return createInitialState()

    default:
      return state
  }
}

const readableError = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message || 'Something went wrong'
  }
  if (typeof error === 'string') {
    return error
  }
  try {
    return JSON.stringify(error)
  } catch {
    return 'Something went wrong'
  }
}

const VerificationContext = createContext<VerificationContextValue | undefined>(undefined)

export const VerificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState)

  const currentStep = FLOW_STEPS[state.currentStepIndex]
  const currentStepState = state.steps[currentStep.id]

  const performStep = useCallback<VerificationContextValue['performStep']>(
    async (stepId, task, options) => {
      const definition = getStepDefinition(stepId)
      const stepState = state.steps[stepId]

      if (state.manualReview && definition.tier > state.manualReview.tierLocked) {
        return false
      }

      if (definition.attemptLimit !== undefined && stepState.attempts >= definition.attemptLimit) {
        return false
      }

      if (stepState.phase === 'blocked') {
        return false
      }

      dispatch({ type: 'BEGIN_STEP', stepId })
      try {
        const resultRaw = await Promise.resolve(typeof task === 'function' ? task() : undefined)
        const result = resultRaw ?? {}
        const message = options?.successMessage ?? result.message ?? definition.successHeadline
        dispatch({
          type: 'COMPLETE_STEP',
          stepId,
          message,
          data: result.data,
          timelineNote: result.timelineNote,
        })

        const shouldAdvance =
          (options?.autoAdvance ?? definition.autoAdvance ?? false) && getStepIndex(stepId) < stepOrder.length - 1

        if (shouldAdvance) {
          dispatch({ type: 'ADVANCE_STEP', fromStep: stepId })
        }
        return true
      } catch (error) {
        const message = readableError(error)
        const limit = definition.attemptLimit
        const attempts = state.steps[stepId].attempts + 1
        const limitReached = typeof limit === 'number' ? attempts >= limit : false

        let manualReview: ManualReviewState | null = null
        if (limitReached && definition.limitOutcome) {
          manualReview = buildManualReview(definition.limitOutcome, definition.limitMessage, definition.tier)
        }

        dispatch({
          type: 'FAIL_STEP',
          stepId,
          error: message,
          limitReached,
          manualReview,
        })
        return false
      }
    },
    [state.steps, state.manualReview],
  )

  const updateData = useCallback<VerificationContextValue['updateData']>((data) => {
    dispatch({ type: 'SET_DATA', data })
  }, [])

  const getStepState = useCallback<VerificationContextValue['getStepState']>(
    (stepId) => state.steps[stepId],
    [state.steps],
  )

  const getAttemptsLeft = useCallback<VerificationContextValue['getAttemptsLeft']>(
    (stepId) => {
      const definition = getStepDefinition(stepId)
      if (definition.attemptLimit === undefined) {
        return null
      }
      const attemptsLeft = definition.attemptLimit - state.steps[stepId].attempts
      return Math.max(0, attemptsLeft)
    },
    [state.steps],
  )

  const canGoBack = state.currentStepIndex > 0

  const canGoNext = useMemo(() => {
    if (state.manualReview) {
      const nextIndex = state.currentStepIndex + 1
      if (nextIndex >= stepOrder.length) {
        return false
      }
      const nextStep = FLOW_STEPS[nextIndex]
      if (nextStep.tier > state.manualReview.tierLocked) {
        return false
      }
    }

    if (state.currentStepIndex >= stepOrder.length - 1) {
      return false
    }

    return currentStepState.phase === 'success'
  }, [state.currentStepIndex, state.manualReview, currentStepState.phase])

  const goNext = useCallback(() => {
    if (!canGoNext) {
      return
    }
    dispatch({ type: 'ADVANCE_STEP', fromStep: currentStep.id })
  }, [canGoNext, currentStep.id])

  const goBack = useCallback(() => {
    if (!canGoBack) {
      return
    }
    dispatch({ type: 'GO_BACK' })
  }, [canGoBack])

  const goToStep = useCallback<VerificationContextValue['goToStep']>(
    (stepId) => {
      const definition = getStepDefinition(stepId)
      if (state.manualReview && definition.tier > state.manualReview.tierLocked) {
        return
      }
      dispatch({ type: 'GO_TO_STEP', stepId })
    },
    [state.manualReview],
  )

  const reset = useCallback(() => {
    dispatch({ type: 'RESET' })
  }, [])

  const value = useMemo<VerificationContextValue>(
    () => ({
      definitions: FLOW_STEPS,
      stepOrder,
      state,
      currentStep,
      currentStepState,
      manualReview: state.manualReview,
      performStep,
      updateData,
      getStepState,
      getAttemptsLeft,
      goNext,
      goBack,
      goToStep,
      canGoNext,
      canGoBack,
      isAtEnd: state.currentStepIndex >= stepOrder.length - 1,
      reset,
    }),
    [state, currentStep, currentStepState, performStep, updateData, getStepState, getAttemptsLeft, goNext, goBack, goToStep, canGoNext, canGoBack],
  )

  return <VerificationContext.Provider value={value}>{children}</VerificationContext.Provider>
}

const buildManualReview = (outcome: LimitOutcome, message: string | undefined, tier: TierNumber): ManualReviewState => {
  if (outcome === 'lock-tier') {
    const targetTier = (tier - 1) as TierNumber
    return {
      title: 'Progress paused at Tier 2',
      message: message ?? 'We hit the limit for this location check. We\'ll keep you at the previous tier and follow up manually.',
      tierLocked: targetTier < 1 ? 1 : targetTier,
    }
  }

  if (outcome === 'block-step') {
    return {
      title: 'Step blocked',
      message: message ?? 'We need a live agent to finish this step.',
      tierLocked: tier,
    }
  }

  return {
    title: 'Manual verification required',
    message: message ?? 'We need a specialist to finish this verification.',
    tierLocked: tier,
  }
}

export const useVerification = (): VerificationContextValue => {
  const context = useContext(VerificationContext)
  if (!context) {
    throw new Error('useVerification must be used within a VerificationProvider')
  }
  return context
}
