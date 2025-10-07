import { useEffect } from 'react'
import type { ComponentType } from 'react'
import LevelBadge from '../components/LevelBadge'
import ProgressBar from '../components/ProgressBar'
import Step1BasicInfo from '../components/Step1BasicInfo'
import Step2GoogleAuth from '../components/Step2GoogleAuth'
import Step3Address from '../components/Step3Address'
import Step4IDUpload from '../components/Step4IDUpload'
import Step5FaceCheck from '../components/Step5FaceCheck'
import Step6Location from '../components/Step6Location'
import Step7Result from '../components/Step7Result'
import { useVerification } from '../context/VerificationContext'

const stepComponentMap: Record<number, ComponentType> = {
  1: Step1BasicInfo,
  2: Step2GoogleAuth,
  3: Step3Address,
  4: Step4IDUpload,
  5: Step5FaceCheck,
  6: Step6Location,
  7: Step7Result,
}

const VerificationFlow: React.FC = () => {
  const { state, levelConfig, maxScore, clearFeedback, goBack, goNext } = useVerification()
  const CurrentStep = stepComponentMap[state.currentStep]
  const currentMeta = levelConfig[state.currentStep - 1]

  const canGoBack = state.currentStep > 1
  const isFinalStep = state.currentStep === state.totalSteps
  const currentStatus = state.stepStatuses[state.currentStep - 1]
  const canGoNext = !isFinalStep && currentStatus === 'passed'

  useEffect(() => {
    if (!state.feedback) return
    const timer = window.setTimeout(() => {
      clearFeedback()
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [state.feedback, clearFeedback])

  return (
    <main className="flow-shell">
      <section className="flow-header">
        <div>
          <p className="flow-kicker">OnboardX · Digital Trust Arena</p>
          <h1>{currentMeta.title}</h1>
          <p className="flow-subtitle">{currentMeta.subtitle}</p>
        </div>
        <div className="flow-score">
          <span className="score-label">Trust Score</span>
          <span className="score-value">{state.score}</span>
          <span className="score-max">/{maxScore}</span>
        </div>
      </section>

      <ProgressBar value={state.score} max={maxScore} label="Progress toward 90" size="lg" />

      <div className="badge-strip">
        {levelConfig.map((level) => (
          <LevelBadge
            key={level.step}
            step={level.step}
            title={level.title.replace(`Level ${level.step} · `, '')}
            subtitle={level.subtitle}
            status={state.stepStatuses[level.step - 1]}
            points={level.points}
          />
        ))}
      </div>

      {state.feedback && (
        <aside className={`feedback-banner feedback-${state.feedback.tone}`}>
          <span>{state.feedback.message}</span>
          <button type="button" onClick={clearFeedback}>
            Dismiss
          </button>
        </aside>
      )}

      <div className="flow-stage">
        {CurrentStep ? <CurrentStep /> : <p>Unknown level. Please restart verification.</p>}
      </div>

      {!isFinalStep && (
        <nav className="flow-nav">
          <button type="button" className="btn-ghost" onClick={goBack} disabled={!canGoBack}>
            Previous Level
          </button>
          <button type="button" className="btn-primary" onClick={goNext} disabled={!canGoNext}>
            {canGoNext ? 'Advance to next level' : 'Complete current level to proceed'}
          </button>
        </nav>
      )}
    </main>
  )
}

export default VerificationFlow
