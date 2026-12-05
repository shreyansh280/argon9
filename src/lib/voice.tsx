import { createContext, useContext, useRef, type ReactNode } from 'react'
import { useSpeech, type AmpRef } from './speech'

type Voice = ReturnType<typeof useSpeech> & { amp: AmpRef }

const VoiceContext = createContext<Voice | null>(null)

export function VoiceProvider({ children }: { children: ReactNode }) {
  const amp = useRef(0)
  const speech = useSpeech(amp)
  return <VoiceContext.Provider value={{ ...speech, amp }}>{children}</VoiceContext.Provider>
}

export function useVoice(): Voice {
  const v = useContext(VoiceContext)
  if (!v) throw new Error('useVoice must be used inside VoiceProvider')
  return v
}
