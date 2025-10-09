import StepRenderer from '../components/StepRenderer'
import StepTimeline from '../components/StepTimeline'
import { useVerification } from '../context/VerificationContext'

const tierNames: Record<1 | 2 | 3, string> = {
  1: 'Tier 1 · Fundamentals',
  2: 'Tier 2 · Identity depth',
  3: 'Tier 3 · Address & presence',
}

const VerificationFlow: React.FC = () => {
  const {
    state,
    currentStep,
    currentStepState,
    manualReview,
    goBack,
    goNext,
    canGoBack,
    canGoNext,
    isAtEnd,
    stepOrder,
    reset,
  } = useVerification()

  const currentIndex = state.currentStepIndex + 1
  const totalSteps = stepOrder.length

  return (
    <main className="flow-container">
      <header className="flow-header">
        <div>
          <p className="flow-kicker">OnboardX · Instant Verification</p>
          <h1>KYC verification workflow</h1>
          <p className="flow-subtitle">
            Complete each tier to unlock higher spending limits. Step {currentIndex} of {totalSteps}.
          </p>
        </div>
        <div className="tier-badges">
          {(Object.entries(state.tierStatuses) as Array<[string, 'locked' | 'current' | 'completed']>).map(([tier, status]) => {
            const tierNumber = Number(tier) as 1 | 2 | 3
            return (
              <div key={tier} className={`tier-badge tier-badge--${status}`}>
                <span className="tier-badge__label">{tierNames[tierNumber]}</span>
                <span className="tier-badge__status">{status === 'current' ? 'In progress' : status === 'completed' ? 'Completed' : 'Locked'}</span>
              </div>
            )
          })}
        </div>
      </header>

      {manualReview && (
        <aside className="manual-banner">
          <div>
            <h2>{manualReview.title}</h2>
            <p>{manualReview.message}</p>
          </div>
          <span className="manual-tier">Tier locked at {tierNames[manualReview.tierLocked]}</span>
        </aside>
      )}

      <section className="flow-content">
        <StepTimeline />
        <div className="step-panel">
          <StepRenderer stepId={currentStep.id} />
        </div>
      </section>

      <footer className="flow-nav">
        <button type="button" className="btn-ghost" onClick={goBack} disabled={!canGoBack}>
          Back
        </button>
        <div className="flow-nav__actions">
          {isAtEnd && currentStepState.phase === 'success' && (
            <button type="button" className="btn-ghost" onClick={reset}>
              Restart flow
            </button>
          )}
          <button type="button" className="btn-primary" onClick={goNext} disabled={!canGoNext}>
            {isAtEnd ? 'Finish' : 'Next step'}
          </button>
        </div>
      </footer>
    </main>
  )
}

export default VerificationFlow
