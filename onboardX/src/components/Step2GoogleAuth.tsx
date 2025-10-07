import { useMemo, useState } from 'react'
import { useVerification } from '../context/VerificationContext'

type MockProfile = {
  name: string
  email: string
  avatar: string
  match: boolean
}

const avatarPool = [
  'https://i.pravatar.cc/120?img=32',
  'https://i.pravatar.cc/120?img=14',
  'https://i.pravatar.cc/120?img=55',
  'https://i.pravatar.cc/120?img=45',
]

const nonMatchAliases = ['Nova Cipher', 'Alex Quantum', 'Riley Photon', 'Morgan Flux', 'Kai Nebula']

const Step2GoogleAuth: React.FC = () => {
  const { state, levelConfig, registerGoogleProfile, recordOutcome, setFeedback, goNext } = useVerification()
  const [profile, setProfile] = useState<MockProfile | null>(
    state.email
      ? {
          name: state.googleName || `${state.firstName} ${state.surname}`.trim(),
          email: state.email,
          avatar: state.googleAvatar || avatarPool[0],
          match: true,
        }
      : null,
  )
  const [isAuthenticating, setIsAuthenticating] = useState(false)

  const stepIndex = 1
  const isPassed = state.stepStatuses[stepIndex] === 'passed'
  const levelMeta = levelConfig[stepIndex]

  const agentHandle = useMemo(() => {
    const first = state.firstName.trim()
    const last = state.surname.trim()
    return first && last ? `${first} ${last}` : null
  }, [state.firstName, state.surname])

  const triggerAuth = () => {
    if (!agentHandle) {
      setFeedback({
        tone: 'warning',
        message: '⚠️ We need your real name in Level 1 before we can ping Google HQ.',
      })
      return
    }

    setIsAuthenticating(true)

    window.setTimeout(() => {
      const shouldMatch = Math.random() > 0.25
      const alias = shouldMatch ? agentHandle : nonMatchAliases[Math.floor(Math.random() * nonMatchAliases.length)]
      const emailBase = agentHandle
        .toLowerCase()
        .replace(/[^a-z]/g, '.')
        .replace(/\.+/g, '.')
        .replace(/^\.|\.$/g, '')
      const email = `${emailBase || 'agent.alpha'}@gmail.com`

      const mockProfile: MockProfile = {
        name: alias,
        email,
        avatar: avatarPool[Math.floor(Math.random() * avatarPool.length)],
        match: shouldMatch,
      }

      setProfile(mockProfile)
      setIsAuthenticating(false)

      if (mockProfile.match) {
        registerGoogleProfile({ email: mockProfile.email, name: mockProfile.name, avatar: mockProfile.avatar })
        recordOutcome({
          step: 2,
          outcome: 'success',
          message: `✅ Level Up! Google confirms you are indeed ${agentHandle}.`,
        })
        window.setTimeout(() => {
          if (!isPassed) {
            goNext()
          }
        }, 600)
      } else {
        recordOutcome({
          step: 2,
          outcome: 'failure',
          message: "⚠️ Oops! That Google profile doesn't match your ID — try again, Agent.",
        })
        setFeedback({
          tone: 'warning',
          message: '⚠️ Tap "Run Google Scan" again once you switch to the right account.',
        })
      }
    }, 800)
  }

  return (
    <section className="level-card">
      <header className="level-card__header">
        <h2>{levelMeta.title}</h2>
        <p>Jack into Google to fetch your secret dossier and confirm your cover identity.</p>
      </header>

      <div className="oauth-panel">
        <button type="button" className="btn-action" onClick={triggerAuth} disabled={isAuthenticating}>
          {isAuthenticating ? 'Syncing with Google…' : isPassed ? 'Re-run Google Sync' : 'Run Google Scan'}
        </button>
        <p className="hint-text">We run a simulated OAuth — no credentials leave the browser.</p>
      </div>

      {profile && (
        <div className={`profile-card ${profile.match ? 'profile-valid' : 'profile-mismatch'}`}>
          <img src={profile.avatar} alt={profile.name} className="profile-avatar" />
          <div className="profile-info">
            <span className="profile-name">{profile.name}</span>
            <span className="profile-email">{profile.email}</span>
            <span className="profile-status">{profile.match ? '✅ Name alignment confirmed' : '⚠️ Alias mismatch detected'}</span>
          </div>
        </div>
      )}
    </section>
  )
}

export default Step2GoogleAuth
