import { useMemo } from 'react'
import type { StepId, TierNumber } from '../config/flow'
import { useVerification } from '../context/VerificationContext'

const tierLabels: Record<TierNumber, string> = {
  1: 'Tier 1 · Essentials',
  2: 'Tier 2 · Identity depth',
  3: 'Tier 3 · Address & advanced checks',
}

const tierStatusLabel: Record<'locked' | 'current' | 'completed', string> = {
  locked: 'Locked',
  current: 'In progress',
  completed: 'Completed',
}

const stepPhaseLabel = {
  pending: 'Pending',
  active: 'In progress',
  loading: 'Submitting…',
  success: 'Completed',
  error: 'Needs attention',
  blocked: 'Manual review',
} as const

const tiers: TierNumber[] = [1, 2, 3]

const StepTimeline: React.FC = () => {
  const { state, currentStep, goToStep, definitions } = useVerification()

  const grouped = useMemo(() => {
    return tiers.map((tier) => ({
      tier,
      status: state.tierStatuses[tier],
      steps: definitions.filter((step) => step.tier === tier),
    }))
  }, [definitions, state.tierStatuses])

  const handleNavigate = (stepId: StepId) => {
    const phase = state.steps[stepId].phase
    const resilientPhases: Array<typeof phase> = ['pending']
    if (resilientPhases.includes(phase) && stepId !== currentStep.id) {
      return
    }
    goToStep(stepId)
  }

  return (
    <aside className="timeline" aria-label="Verification progress">
      {grouped.map(({ tier, status, steps }) => (
        <section key={tier} className={`timeline__tier timeline__tier--${status}`}>
          <header className="timeline__tier-header">
            <h3>{tierLabels[tier]}</h3>
            <span className={`timeline__tier-status is-${status}`}>{tierStatusLabel[status]}</span>
          </header>

          <ol className="timeline__step-list">
            {steps.map((step) => {
              const stepState = state.steps[step.id]
              const isCurrent = currentStep.id === step.id
              return (
                <li
                  key={step.id}
                  className={`timeline__step timeline__step--${stepState.phase}${isCurrent ? ' is-current' : ''}`}
                >
                  <button
                    type="button"
                    className="timeline__step-button"
                    onClick={() => handleNavigate(step.id)}
                    disabled={stepState.phase === 'pending' && !isCurrent}
                  >
                    <span className="timeline__step-title">{step.title}</span>
                    <span className="timeline__step-meta">{stepPhaseLabel[stepState.phase]}</span>
                    {stepState.phase === 'error' && stepState.error && (
                      <span className="timeline__step-note">{stepState.error}</span>
                    )}
                    {stepState.phase === 'blocked' && stepState.error && (
                      <span className="timeline__step-note warning">{stepState.error}</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </aside>
  )
}

export default StepTimeline
