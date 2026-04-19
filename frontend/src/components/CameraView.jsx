import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
import { RefreshCw, Maximize, Volume2, VolumeX, MonitorPlay, Smartphone } from 'lucide-react'

function CameraView({ camera, isOnline, onRestart, onToggleStream }) {
  const videoRef = useRef(null)
  const hlsRef = useRef(null)
  const [status, setStatus] = useState('connecting')
  const [muted, setMuted] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [hdNotSupported, setHdNotSupported] = useState(false)
  const containerRef = useRef(null)
  const errorTimeoutRef = useRef(null)

  // Request stream on mount (streams stay running until manually stopped)
  useEffect(() => {
    if (!camera) return

    // Request stream to start
    fetch(`/api/streams/${camera.id}/request`, { method: 'POST' })
      .catch(() => {})
  }, [camera?.id])

  useEffect(() => {
    if (!camera) return

    const video = videoRef.current
    const streamUrl = `/streams/${camera.id}/index.m3u8`

    const initHls = () => {
      if (hlsRef.current) {
        hlsRef.current.destroy()
      }

      if (Hls.isSupported()) {
        const hls = new Hls({
          liveDurationInfinity: true,
          liveBackBufferLength: 0,
          maxBufferLength: 4,           // Reduced buffer for lower latency
          maxMaxBufferLength: 8,        // Reduced max buffer
          lowLatencyMode: true,
          enableWorker: true,
          backBufferLength: 0,          // No back buffer
          liveSyncDuration: 1,          // Sync closer to live edge
          liveMaxLatencyDuration: 5,    // Max 5s behind live
          manifestLoadingTimeOut: 10000,
          manifestLoadingMaxRetry: 3,
          levelLoadingTimeOut: 10000,
          fragLoadingTimeOut: 20000
        })

        hls.loadSource(streamUrl)
        hls.attachMedia(video)

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setStatus('online')
          if (errorTimeoutRef.current) {
            clearTimeout(errorTimeoutRef.current)
            errorTimeoutRef.current = null
          }
          video.play().catch(() => {})
        })

        hls.on(Hls.Events.ERROR, (event, data) => {
          if (data.fatal) {
            setStatus('error')

            // If HD stream fails and we're not in substream mode, auto-switch to SD
            if (!camera.substream && !errorTimeoutRef.current) {
              errorTimeoutRef.current = setTimeout(() => {
                setHdNotSupported(true)
                onToggleStream?.(camera.id, true) // Switch back to SD
              }, 5000)
            }

            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              // Request stream restart and retry loading
              fetch(`/api/streams/${camera.id}/request`, { method: 'POST' })
                .catch(() => {})
              setTimeout(() => {
                hls.startLoad()
              }, 3000)
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError()
            }
          }
        })

        hlsRef.current = hls
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = streamUrl
        video.addEventListener('loadedmetadata', () => {
          setStatus('online')
          if (errorTimeoutRef.current) {
            clearTimeout(errorTimeoutRef.current)
            errorTimeoutRef.current = null
          }
          video.play().catch(() => {})
        })
        video.addEventListener('error', () => {
          setStatus('error')
          if (!camera.substream && !errorTimeoutRef.current) {
            errorTimeoutRef.current = setTimeout(() => {
              setHdNotSupported(true)
              onToggleStream?.(camera.id, true)
            }, 5000)
          }
        })
      }
    }

    setStatus('connecting')
    const timeout = setTimeout(initHls, 2000)

    return () => {
      clearTimeout(timeout)
      if (errorTimeoutRef.current) {
        clearTimeout(errorTimeoutRef.current)
        errorTimeoutRef.current = null
      }
      if (hlsRef.current) {
        hlsRef.current.destroy()
        hlsRef.current = null
      }
    }
  }, [camera?.id, camera?.substream])

  const handleFullscreen = () => {
    if (!containerRef.current) return

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen()
      setIsFullscreen(true)
    } else {
      document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const getStatusColor = () => {
    if (status === 'online') return 'online'
    if (status === 'error') return 'offline'
    return 'connecting'
  }

  if (!camera) {
    return (
      <div className="camera-cell flex items-center justify-center">
        <span className="text-gray-500">No camera selected</span>
      </div>
    )
  }

  return (
    <div ref={containerRef} className="camera-cell">
      <video
        ref={videoRef}
        muted={muted}
        playsInline
        autoPlay
      />

      <div className="camera-overlay">
        <div className="flex items-center gap-2">
          <span className={`status-indicator ${getStatusColor()}`}></span>
          <span className="font-medium">{camera.name}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              if (hdNotSupported && camera.substream) {
                alert('HD stream not available for this camera')
              } else {
                setHdNotSupported(false)
                onToggleStream?.(camera.id, !camera.substream)
              }
            }}
            className={`px-2 py-1 rounded text-xs font-bold ${
              camera.substream
                ? hdNotSupported ? 'bg-gray-600' : 'bg-yellow-600'
                : 'bg-green-600'
            }`}
            title={
              hdNotSupported && camera.substream
                ? 'HD not supported on this camera'
                : camera.substream
                  ? 'Switch to Main Stream (HD)'
                  : 'Switch to Sub Stream (SD)'
            }
          >
            {camera.substream ? 'SD' : 'HD'}
          </button>

          <button
            onClick={() => setMuted(!muted)}
            className="p-1 hover:bg-white/20 rounded"
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <button
            onClick={handleFullscreen}
            className="p-1 hover:bg-white/20 rounded"
            title="Fullscreen"
          >
            <Maximize size={16} />
          </button>

          <button
            onClick={() => onRestart?.(camera.id)}
            className="p-1 hover:bg-white/20 rounded"
            title="Restart stream"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {status === 'connecting' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2"></div>
            <span className="text-sm">Connecting...</span>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70">
          <div className="text-center">
            <span className="text-red-400 block mb-2">
              {!camera.substream ? 'HD stream unavailable - switching to SD...' : 'Stream unavailable'}
            </span>
            <button
              onClick={() => onRestart?.(camera.id)}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-sm"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {hdNotSupported && camera.substream && status === 'online' && (
        <div className="absolute bottom-0 left-0 right-0 bg-yellow-600/80 text-white text-xs p-2 text-center">
          HD stream not available - using SD
        </div>
      )}
    </div>
  )
}

export default CameraView
