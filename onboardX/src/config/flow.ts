export type TierNumber = 1 | 2 | 3

export type LimitOutcome = 'manual-review' | 'lock-tier' | 'block-step'

export type StepId =
	| 'tier1-email'
	| 'tier1-otp'
	| 'tier1-bvn'
	| 'tier1-upgrade'
	| 'tier2-nin'
	| 'tier2-slip'
	| 'tier2-face'
	| 'tier2-upgrade'
	| 'tier3-address'
	| 'tier3-location'
	| 'tier3-id'
	| 'tier3-receipt'
	| 'tier3-face-recheck'
	| 'tier3-upgrade'

export interface StepDefinition {
	id: StepId
	tier: TierNumber
	title: string
	subtitle?: string
	helperText?: string
	endpoint?: string
	ctaLabel?: string
	autoAdvance?: boolean
	attemptLimit?: number
	limitOutcome?: LimitOutcome
	limitMessage?: string
	successTone?: 'success' | 'info'
	successHeadline?: string
}

export const FLOW_STEPS: StepDefinition[] = [
	{
		id: 'tier1-email',
		tier: 1,
		title: 'Enter your email address',
		subtitle: 'We\'ll send a one-time password (OTP) to get started.',
		endpoint: '/tier1/email',
		ctaLabel: 'Send OTP',
		autoAdvance: true,
	},
	{
		id: 'tier1-otp',
		tier: 1,
		title: 'Enter the OTP we sent',
		subtitle: 'Check your inbox and drop in the six-digit code.',
		endpoint: '/tier1/otp',
		ctaLabel: 'Verify OTP',
		autoAdvance: true,
	},
	{
		id: 'tier1-bvn',
		tier: 1,
		title: 'Provide your BVN',
		subtitle: 'We\'ll confirm it with the bank instantly.',
		endpoint: '/tier1/bvn',
		ctaLabel: 'Submit BVN',
		autoAdvance: true,
	},
	{
		id: 'tier1-upgrade',
		tier: 1,
		title: 'Tier 1 Approved',
		subtitle: 'Nice! Your basic verification is complete.',
		helperText: 'You can now move forward to Tier 2 requirements.',
		ctaLabel: 'Proceed to Tier 2',
		autoAdvance: true,
		successHeadline: 'Congrats, you are now Tier 1!',
	},
	{
		id: 'tier2-nin',
		tier: 2,
		title: 'Enter your NIN',
		subtitle: 'We\'ll match this with your BVN to confirm your identity.',
		endpoint: '/tier2/nin',
		ctaLabel: 'Submit NIN',
		autoAdvance: true,
	},
	{
		id: 'tier2-slip',
		tier: 2,
		title: 'Upload your NIN slip',
		subtitle: 'Make sure the slip is clear and readable.',
		endpoint: '/tier2/nin-slip',
		ctaLabel: 'Upload slip',
		autoAdvance: true,
	},
	{
		id: 'tier2-face',
		tier: 2,
		title: 'Record a short selfie video',
		subtitle: 'We need a five-second clip to confirm a live presence.',
		endpoint: '/tier2/face',
		ctaLabel: 'Submit video',
		autoAdvance: true,
	},
	{
		id: 'tier2-upgrade',
		tier: 2,
		title: 'Tier 2 status',
		subtitle: 'We\'ll check with the backend for your upgraded status.',
		endpoint: '/tier2/upgrade',
		ctaLabel: 'Confirm Tier 2 upgrade',
		autoAdvance: true,
		successHeadline: 'Tier 2 complete! Let\'s move to Tier 3.',
	},
	{
		id: 'tier3-address',
		tier: 3,
		title: 'Verify your home address',
		subtitle: 'Enter your address exactly as it appears on official documents.',
		endpoint: '/tier3/address',
		ctaLabel: 'Submit address',
		autoAdvance: true,
		attemptLimit: 5,
		limitOutcome: 'manual-review',
		limitMessage: 'We\'ve reached the max number of attempts. A specialist will review manually.',
	},
	{
		id: 'tier3-location',
		tier: 3,
		title: 'Share your live location',
		subtitle: 'We\'ll compare your GPS ping with the address provided.',
		endpoint: '/tier3/location',
		ctaLabel: 'Send location',
		autoAdvance: true,
		attemptLimit: 5,
		limitOutcome: 'lock-tier',
		limitMessage: 'Location verification failed too many times. We\'ll keep you at Tier 2 and escalate manually.',
	},
	{
		id: 'tier3-id',
		tier: 3,
		title: 'Upload another ID with your address',
		subtitle: 'Upload a document that shows both your photo and address.',
		endpoint: '/tier3/address-id',
		ctaLabel: 'Submit ID',
		autoAdvance: true,
		attemptLimit: 5,
		limitOutcome: 'manual-review',
		limitMessage: 'Extra ID attempts exceeded. A manual review has been triggered.',
	},
	{
		id: 'tier3-receipt',
		tier: 3,
		title: 'Forward a delivery receipt',
		subtitle: 'Email any recent delivery receipt to akimy.onboardx@gmail.com.',
		endpoint: '/tier3/receipt',
		ctaLabel: 'I\'ve forwarded the receipt',
		autoAdvance: true,
	},
	{
		id: 'tier3-face-recheck',
		tier: 3,
		title: 'Capture a new live selfie video',
		subtitle: 'Record another five-second video and pair it with your NIN slip.',
		endpoint: '/tier3/face-recheck',
		ctaLabel: 'Submit verification',
		autoAdvance: true,
	},
	{
		id: 'tier3-upgrade',
		tier: 3,
		title: 'Tier 3 status',
		subtitle: 'Final confirmation from the backend.',
		endpoint: '/tier3/upgrade',
		ctaLabel: 'Confirm Tier 3 upgrade',
		successHeadline: 'Congrats, you are now Tier 3!',
	},
]

export const stepOrder: StepId[] = FLOW_STEPS.map((step) => step.id)

export const stepsById: Record<StepId, StepDefinition> = FLOW_STEPS.reduce(
	(acc, step) => {
		acc[step.id] = step
		return acc
	},
	{} as Record<StepId, StepDefinition>,
)

export const stepsByTier: Record<TierNumber, StepDefinition[]> = {
	1: FLOW_STEPS.filter((step) => step.tier === 1),
	2: FLOW_STEPS.filter((step) => step.tier === 2),
	3: FLOW_STEPS.filter((step) => step.tier === 3),
}

export const getStepDefinition = (id: StepId): StepDefinition => stepsById[id]

export const getStepIndex = (id: StepId): number => stepOrder.indexOf(id)

export const getStepsForTier = (tier: TierNumber): StepDefinition[] => stepsByTier[tier]

export const isLastStepOfTier = (id: StepId): boolean => {
	const step = getStepDefinition(id)
	const tierSteps = stepsByTier[step.tier]
	return tierSteps[tierSteps.length - 1]?.id === id
}

export const TOTAL_STEPS = FLOW_STEPS.length
