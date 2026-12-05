import { lazy, Suspense, useCallback, useEffect, useReducer } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Boot } from './components/Boot'
import { Setup } from './components/Setup'
import { TopBar } from './components/TopBar'
import { StandardMatch } from './components/StandardMatch'
import { CrossExam } from './components/CrossExam'
import { Judging } from './components/Judging'
import { Credit } from './components/Brand'
import { NexusOrb } from './components/NexusOrb'
import { OrientationBox } from './components/OrientationBox'
import { VoiceProvider } from './lib/voice'
import { EASE } from './lib/hooks'
import { appReducer, type AppState } from './state/machine'

const Dashboard = lazy(() => import('./components/Dashboard'))

const BOOT_KEY = 'argon.booted'

function initialState(): AppState {
  try {
    if (sessionStorage.getItem(BOOT_KEY)) return { screen: 'setup', last: null }
  } catch {
    /* storage unavailable: show boot */
  }
  return { screen: 'boot' }
}

export default function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, initialState)

  const bootDone = useCallback(() => {
    try {
      sessionStorage.setItem(BOOT_KEY, '1')
    } catch {
      /* ignore */
    }
    dispatch({ type: 'BOOT_DONE' })
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [state.screen])

  const home = state.screen === 'setup' || state.screen === 'boot' ? undefined : () => dispatch({ type: 'NEW_TOPIC' })

  return (
    <VoiceProvider>
      <div className="relative min-h-[100dvh]">
        {/* Ambient light: one warm glow, no gradients beyond the palette. */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-[520px]"
          style={{ background: 'radial-gradient(60% 100% at 50% 0%, rgba(201,169,106,0.07), transparent 70%)' }}
        />

        {state.screen === 'boot' ? (
          <Boot onDone={bootDone} />
        ) : (
          <>
            <TopBar onHome={home} />
            <OrientationBox />
            <AnimatePresence mode="wait">
              <motion.div
                key={state.screen === 'match' ? `match-${state.matchKey}` : state.screen}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="relative"
              >
                {state.screen === 'setup' && (
                  <Setup initial={state.last} onStart={(config) => dispatch({ type: 'START', config })} />
                )}
                {state.screen === 'match' &&
                  (state.config.mode === 'standard' ? (
                    <StandardMatch
                      config={state.config}
                      onComplete={(entries) => dispatch({ type: 'MATCH_COMPLETE', entries })}
                    />
                  ) : (
                    <CrossExam
                      config={state.config}
                      onComplete={(entries) => dispatch({ type: 'MATCH_COMPLETE', entries })}
                    />
                  ))}
                {state.screen === 'judging' && (
                  <Judging
                    config={state.config}
                    entries={state.entries}
                    onDone={(judge) => dispatch({ type: 'JUDGED', judge })}
                  />
                )}
                {state.screen === 'dashboard' && (
                  <Suspense
                    fallback={
                      <div className="flex min-h-[70vh] items-center justify-center">
                        <NexusOrb state="judging" size={140} label="Preparing report" />
                      </div>
                    }
                  >
                    <Dashboard
                      config={state.config}
                      entries={state.entries}
                      judge={state.judge}
                      onRematch={() => dispatch({ type: 'REMATCH' })}
                      onNewTopic={() => dispatch({ type: 'NEW_TOPIC' })}
                    />
                  </Suspense>
                )}
              </motion.div>
            </AnimatePresence>
            {state.screen === 'setup' && (
              <footer className="border-t border-line py-8">
                <Credit className="text-center" />
              </footer>
            )}
          </>
        )}
      </div>
    </VoiceProvider>
  )
}
