import './ProgressBar.css'

interface ProgressBarProps {
  value: number
  max: number
  label?: string
  size?: 'sm' | 'md' | 'lg'
  tone?: 'primary' | 'success' | 'warning' | 'error'
}

const ProgressBar: React.FC<ProgressBarProps> = ({ value, max, label, size = 'md', tone = 'primary' }) => {
  const safeMax = Math.max(max, 1)
  const safeValue = Math.max(0, Math.min(value, safeMax))
  const percentage = Math.round((safeValue / safeMax) * 100)

  const className = ['progress-shell', `progress-${size}`, `progress-${tone}`].join(' ')

  return (
    <div className={className}>
      {label && <div className="progress-label">{label}</div>}
      <div className="progress-track" aria-valuemin={0} aria-valuemax={safeMax} aria-valuenow={safeValue} role="progressbar">
        <div className="progress-meter" style={{ width: `${percentage}%` }} />
      </div>
      <span className="progress-value">{percentage}%</span>
    </div>
  )
}

export default ProgressBar
