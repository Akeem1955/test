import type { ReactNode } from 'react'
import type { StepState } from '../context/VerificationContext'

const cx = (...classes: Array<string | false | null | undefined>): string => classes.filter(Boolean).join(' ')

const statusLabel: Record<StepState['phase'], string> = {
  pending: 'Pending',
  active: 'In progress',
  loading: 'Submitting…',
  success: 'Completed',
  error: 'Needs attention',
  blocked: 'Manual review',
}

interface StepCardProps {
  title: string
  subtitle?: string
  helperText?: string
  stepState: StepState
  attemptsLeft?: number | null
  children: ReactNode
  footer?: ReactNode
}

const StepCard: React.FC<StepCardProps> = ({ title, subtitle, helperText, stepState, attemptsLeft = null, children, footer }) => {
  const { phase, message, error } = stepState
  const isLoading = phase === 'loading'
  const phaseClass = `step-card--${phase}`

  return (
    <article className={cx('step-card', phaseClass)} aria-busy={isLoading} aria-live="polite">
      <header className="step-card__header">
        <div className="step-card__title-block">
          <span className={cx('step-card__status', `is-${phase}`)}>{statusLabel[phase]}</span>
          <h2>{title}</h2>
          {subtitle && <p className="step-card__subtitle">{subtitle}</p>}
        </div>
        {typeof attemptsLeft === 'number' && (
          <span className={cx('step-card__attempts', attemptsLeft === 0 && 'is-none')}>
            {attemptsLeft === 0 ? 'No attempts left' : `${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} left`}
          </span>
        )}
      </header>

      {message && <div className={cx('step-card__notice', 'success')}>{message}</div>}
      {error && <div className={cx('step-card__notice', phase === 'blocked' ? 'blocked' : 'error')}>{error}</div>}

      <div className="step-card__body">{children}</div>

      {helperText && <p className="step-card__helper">{helperText}</p>}

      {footer && <footer className="step-card__footer">{footer}</footer>}

      {isLoading && (
        <div className="step-card__loading" role="status">
          <span className="spinner" />
          <span className="sr-only">Submitting…</span>
        </div>
      )}
    </article>
  )
}

export default StepCard
