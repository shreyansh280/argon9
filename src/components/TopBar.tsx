import { useEffect, useState, type ReactNode } from 'react'
import { Volume2, VolumeX, WifiOff } from 'lucide-react'
import { Credit, Wordmark } from './Brand'
import { useVoice } from '../lib/voice'
import { onMockChange } from '../lib/api'
import { useOnline } from '../lib/hooks'

export function TopBar({ onHome, children }: { onHome?: () => void; children?: ReactNode }) {
  const voice = useVoice()
  const online = useOnline()
  const [mock, setMock] = useState(false)
  useEffect(() => onMockChange(setMock), [])

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-gold focus:px-4 focus:py-2 focus:text-bg">
        Skip to content
      </a>
      <header className="relative z-30 border-b border-line">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
          {onHome ? (
            <button type="button" onClick={onHome} className="rounded-md" aria-label="ARGON, return to setup">
              <Wordmark />
            </button>
          ) : (
            <Wordmark />
          )}
          <Credit className="hidden border-l border-line pl-3 md:block" />
          <div className="ml-auto flex items-center gap-2">
            {children}
            {mock && (
              <span className="chip border-gold/40 text-gold" title="No API key configured: NEXUS runs a deterministic local engine.">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-gold" />
                Mock mode
              </span>
            )}
            {voice.supported && (
              <button
                type="button"
                onClick={voice.toggle}
                aria-pressed={voice.enabled}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-300 ease-argon ${
                  voice.enabled ? 'border-gold/50 text-gold' : 'border-line text-muted hover:text-ink'
                }`}
                aria-label={voice.enabled ? 'NEXUS voice on' : 'NEXUS voice off'}
                title={voice.enabled ? 'Voice on' : 'Voice off'}
              >
                {voice.enabled ? <Volume2 size={16} strokeWidth={1.25} /> : <VolumeX size={16} strokeWidth={1.25} />}
              </button>
            )}
          </div>
        </div>
        {!online && (
          <div role="status" className="flex items-center justify-center gap-2 border-t border-line bg-surface py-2 text-[12.5px] text-muted">
            <WifiOff size={14} strokeWidth={1.25} aria-hidden="true" /> You are offline. Your draft is kept; NEXUS resumes when you reconnect.
          </div>
        )}
      </header>
    </>
  )
}
