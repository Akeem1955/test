import type { StepStatus } from '../context/VerificationContext'
import './LevelBadge.css'

interface LevelBadgeProps {
  step: number
  title: string
  subtitle: string
  status: StepStatus
  points: number
}

const statusEmoji: Record<StepStatus, string> = {
  locked: '🔒',
  current: '🛠️',
  passed: '🌟',
  failed: '⚠️',
}

const LevelBadge: React.FC<LevelBadgeProps> = ({ step, title, subtitle, status, points }) => {
  const classes = ['level-badge', `level-${status}`].join(' ')

  return (
    <div className={classes} data-level={step}>
      <div className="badge-header">
        <span className="badge-step">Level {step}</span>
        <span className="badge-icon" aria-hidden="true">
          {statusEmoji[status]}
        </span>
      </div>
      <div className="badge-meta">
        <p className="badge-title">{title}</p>
        <p className="badge-subtitle">{subtitle}</p>
      </div>
      <div className="badge-points">{points} pts</div>
    </div>
  )
}

export default LevelBadge
