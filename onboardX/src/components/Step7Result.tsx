import { useMemo } from 'react'
import ProgressBar from './ProgressBar'
import { useVerification } from '../context/VerificationContext'

const Step7Result: React.FC = () => {
  const { state, levelConfig, reset, goToStep } = useVerification()

  const verdict = useMemo(() => {
    if (state.score >= state.cutoff) {
      return {
        tone: 'success' as const,
        headline: '✅ Verified successfully! Trust Council salutes you.',
        copy: 'Your dossier is spotless. Welcome aboard, elite agent.',
      }
    }
    return {
      tone: 'warning' as const,
      headline: '⚠️ Manual review required.',
      copy: 'Close call! A human analyst will finish the final checks.',
    }
  }, [state.score, state.cutoff])

  const missionSummary = useMemo(
    () =>
      levelConfig.map((level, index) => ({
        level,
        status: state.stepStatuses[index],
        score: state.stepScore[index],
      })),
    [levelConfig, state.stepScore, state.stepStatuses],
  )

  return (
    <section className="level-card final-card">
      <header className={`level-card__header verdict-${verdict.tone}`}>
        <h2>Mission Complete</h2>
        <p>{verdict.headline}</p>
        <span className="verdict-copy">{verdict.copy}</span>
      </header>

      <div className="final-score">
        <ProgressBar value={state.score} max={state.maxScore} size="lg" tone={verdict.tone === 'success' ? 'success' : 'warning'} />
        <div className="score-numbers">
          <span className="score-current">{state.score}</span>
          <span className="score-divider">/</span>
          <span className="score-max">{state.maxScore}</span>
        </div>
        <p className="cutoff">Cutoff for instant clearance: {state.cutoff}</p>
      </div>

      <div className="final-summary-grid">
        {missionSummary.map(({ level, status, score }) => (
          <div key={level.step} className={`summary-chip summary-${status}`}>
            <div className="summary-head">
              <span className="summary-step">Level {level.step}</span>
              <span className="summary-title">{level.title.replace('Level ' + level.step + ' · ', '')}</span>
            </div>
            <span className="summary-score">{score} / {level.points} pts</span>
            <span className="summary-status">Status: {status}</span>
          </div>
        ))}
      </div>

      <div className="final-log">
        <h3>Mission feed</h3>
        <ul>
          {state.trustLog.slice(0, 6).map((entry) => (
            <li key={entry.id}>
              <span className={`log-delta ${entry.delta >= 0 ? 'delta-positive' : 'delta-negative'}`}>
                {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} pts
              </span>
              <span className="log-label">Level {entry.step}</span>
              <span className="log-note">{entry.note}</span>
            </li>
          ))}
          {state.trustLog.length === 0 && <li>No intel recorded yet. Run through the levels to populate the feed.</li>}
        </ul>
      </div>

      <footer className="final-actions">
        <button type="button" className="btn-primary" onClick={() => goToStep(1)}>
          Review Journey
        </button>
        <button type="button" className="btn-ghost" onClick={reset}>
          Restart Verification
        </button>
      </footer>
    </section>
  )
}

export default Step7Result
