import { useCallback, useEffect, useRef, useState } from 'react'

interface VideoRecorderProps {
  duration?: number
  disabled?: boolean
  label?: string
  existingUrl?: string | null
  onCapture: (payload: { blob: Blob; url: string }) => void
  onReset?: () => void
}

const supportsMediaRecorder = (): boolean => typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices

const VideoRecorder: React.FC<VideoRecorderProps> = ({
  duration = 5000,
  disabled = false,
  label = 'Start capture',
  existingUrl = null,
  onCapture,
  onReset,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const countdownTimer = useRef<number | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(existingUrl)
  const [isRecording, setIsRecording] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const clearCountdown = () => {
    if (countdownTimer.current) {
      window.clearInterval(countdownTimer.current)
      countdownTimer.current = null
    }
  }

  const stopStream = () => {
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop())
    recorderRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }
  }

  const revokePreview = useCallback(() => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  useEffect(() => {
    setPreviewUrl(existingUrl ?? null)
  }, [existingUrl])

  useEffect(() => {
    return () => {
      clearCountdown()
      stopStream()
      revokePreview()
    }
  }, [revokePreview])

  const handleStart = async () => {
    if (disabled || isRecording) {
      return
    }

    if (!supportsMediaRecorder()) {
      setError('Live video capture is not supported in this browser.')
      return
    }

    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      const chunks: Blob[] = []
      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp8',
      })
      recorderRef.current = recorder

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data)
        }
      }

      recorder.onstop = () => {
        setIsRecording(false)
        clearCountdown()
        setCountdown(null)
        stopStream()

        const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' })
        revokePreview()
        const url = URL.createObjectURL(blob)
        setPreviewUrl(url)
        onCapture({ blob, url })
      }

      recorder.start()
      setIsRecording(true)
      const totalSeconds = Math.ceil(duration / 1000)
      setCountdown(totalSeconds)

      let remaining = totalSeconds
      countdownTimer.current = window.setInterval(() => {
        remaining -= 1
        setCountdown(remaining > 0 ? remaining : null)
        if (remaining <= 0 && countdownTimer.current) {
          clearCountdown()
        }
      }, 1000)

      window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop()
        }
      }, duration)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to access your camera. Please check your permissions.')
      setIsRecording(false)
      clearCountdown()
      setCountdown(null)
      stopStream()
    }
  }

  const handleReset = () => {
    revokePreview()
    setPreviewUrl(null)
    stopStream()
    clearCountdown()
    setCountdown(null)
    setIsRecording(false)
    setError(null)
    onReset?.()
  }

  return (
    <div className="video-recorder">
      <div className="video-recorder__player">
        <video ref={videoRef} playsInline muted autoPlay={false} controls={!!previewUrl} src={previewUrl ?? undefined} />
        {isRecording && (
          <span className="video-recorder__badge">
            Recording…
            {typeof countdown === 'number' && <span className="video-recorder__countdown">{countdown}s</span>}
          </span>
        )}
      </div>

      {error && <p className="video-recorder__error">{error}</p>}

      <div className="video-recorder__actions">
        <button type="button" className="btn-primary" onClick={handleStart} disabled={disabled || isRecording}>
          {isRecording ? 'Recording…' : label}
        </button>
        <button type="button" className="btn-ghost" onClick={handleReset} disabled={isRecording || (!previewUrl && !existingUrl)}>
          Reset
        </button>
      </div>
    </div>
  )
}

export default VideoRecorder
