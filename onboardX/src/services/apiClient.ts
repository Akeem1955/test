const DEFAULT_API_BASE = typeof window !== 'undefined' ? `${window.location.origin}/api` : 'http://localhost:4000/api'

export class ApiError extends Error {
  status?: number
  details?: unknown

  constructor(message: string, status?: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

const delay = async (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const resolveBaseUrl = () => {
  const configured = (import.meta.env.VITE_ONBOARDX_API_BASE as string | undefined)?.trim()
  if (configured) {
    return configured.replace(/\/$/, '')
  }
  return DEFAULT_API_BASE
}

const withTimeout = <T>(promise: Promise<T>, signal: AbortSignal, timeoutMs = 15000): Promise<T> =>
  Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      const timeout = setTimeout(() => {
        reject(new ApiError('The request timed out. Please try again.', 408))
      }, timeoutMs)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timeout)
          reject(new ApiError('The request was cancelled.', 499))
        },
        { once: true },
      )
    }),
  ])

const extractError = async (response: Response): Promise<string> => {
  try {
    const payload = await response.clone().json()
    if (payload && typeof payload.message === 'string') {
      return payload.message
    }
  } catch {
    // Fallback to text below
  }
  const text = await response.text()
  return text || `Request failed with status ${response.status}`
}

export interface PostOptions {
  signal?: AbortSignal
  headers?: Record<string, string>
}

export const post = async <T = unknown>(endpoint: string, payload?: unknown, options: PostOptions = {}): Promise<T> => {
  const controller = new AbortController()
  const signal = options.signal ?? controller.signal
  const baseUrl = resolveBaseUrl()
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`

  const fetchPromise = (async () => {
    const isFormData = typeof FormData !== 'undefined' && payload instanceof FormData
    const response = await fetch(url, {
      method: 'POST',
      body: isFormData ? (payload as FormData) : payload !== undefined ? JSON.stringify(payload) : undefined,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(options.headers ?? {}),
      },
      signal,
      credentials: 'include',
    })

    if (!response.ok) {
      const message = await extractError(response)
      throw new ApiError(message, response.status)
    }

    if (response.status === 204) {
      return undefined as T
    }

    const text = await response.text()
    if (!text) {
      return undefined as T
    }

    try {
      return JSON.parse(text) as T
    } catch {
      return text as unknown as T
    }
  })()

  try {
    return await withTimeout(fetchPromise, signal)
  } catch (error) {
    if (import.meta.env.DEV) {
      console.info('[onboardX] falling back to mocked response for', endpoint, error)
      await delay(700)
      return { mock: true } as T
    }
    throw error
  } finally {
    if (!options.signal) {
      controller.abort()
    }
  }
}

export { delay }
