import { AnimatePresence, motion } from 'motion/react'
import { Pause, Play, Sparkles, Wind, X } from 'lucide-react'
import { useEffect, useState } from 'react'

type Phase = 'inhale' | 'hold' | 'exhale'

const PHASES: Array<{ key: Phase; label: string; seconds: number; scale: number; hint: string }> = [
  { key: 'inhale', label: 'Breathe in', seconds: 4, scale: 1.24, hint: 'Slowly through your nose' },
  { key: 'hold', label: 'Hold softly', seconds: 7, scale: 1.24, hint: 'Let your shoulders drop' },
  { key: 'exhale', label: 'Breathe out', seconds: 8, scale: 0.9, hint: 'Unclench your jaw slowly' },
]

const TOTAL_SESSION_SECONDS = 60

interface BreathingOrbProps {
  autoSuggested: boolean
  expanded: boolean
  onToggle: () => void
}

function BreathingOrbPanel({ onClose }: { onClose: () => void }) {
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= TOTAL_SESSION_SECONDS) {
          setRunning(false)
          return TOTAL_SESSION_SECONDS
        }
        return prev + 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])

  // Compute current 4-7-8 phase from elapsed seconds
  const cycleLen = 4 + 7 + 8 // 19s
  const cyclePos = elapsed % cycleLen
  let phaseIndex = 0
  let phaseRemaining = PHASES[0].seconds
  if (cyclePos < 4) {
    phaseIndex = 0
    phaseRemaining = 4 - cyclePos
  } else if (cyclePos < 11) {
    phaseIndex = 1
    phaseRemaining = 7 - (cyclePos - 4)
  } else {
    phaseIndex = 2
    phaseRemaining = 8 - (cyclePos - 11)
  }

  const currentPhase = PHASES[phaseIndex]
  const finished = elapsed >= TOTAL_SESSION_SECONDS
  const secondsLeft = Math.max(0, TOTAL_SESSION_SECONDS - elapsed)

  const handleStartPause = () => {
    if (finished) {
      setElapsed(0)
      setRunning(true)
      return
    }
    setRunning((v) => !v)
  }

  return (
    <motion.div
      key="orb-panel"
      initial={{ opacity: 0, height: 0, scale: 0.98 }}
      animate={{ opacity: 1, height: 'auto', scale: 1 }}
      exit={{ opacity: 0, height: 0, scale: 0.98 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden"
    >
      <div className="nula-card relative mt-2 rounded-3xl p-5 sm:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close breathing circle"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--nula-surface-soft)] text-[var(--nula-ink-muted)] transition hover:text-[var(--nula-ink)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--nula-accent-soft)] px-3 py-1 text-[11px] font-semibold tracking-wide text-[var(--nula-berry)] uppercase">
            <Sparkles className="h-3 w-3" />
            4-7-8 Calm Circle
          </span>

          <p className="mt-2 max-w-xs text-xs text-[var(--nula-ink-muted)]">
            A quiet one-minute pause purely for comfort — stop anytime you like.
          </p>

          <div className="relative my-6 flex h-44 w-44 items-center justify-center">
            {/* Outer halo */}
            <motion.div
              animate={{
                scale: running ? currentPhase.scale * 1.12 : 1,
                opacity: running ? 0.52 : 0.28,
              }}
              transition={{
                duration: running ? currentPhase.seconds : 0.8,
                ease: 'easeInOut',
              }}
              className="absolute h-32 w-32 rounded-full bg-[var(--nula-blossom)] blur-xl"
            />
            {/* Main breathing orb */}
            <motion.div
              animate={{
                scale: running ? currentPhase.scale : 1,
              }}
              transition={{
                duration: running ? currentPhase.seconds : 0.8,
                ease: 'easeInOut',
              }}
              className="relative flex h-28 w-28 flex-col items-center justify-center rounded-full border border-white/70 shadow-[0_12px_36px_rgba(224,90,136,0.28)]"
              style={{
                background:
                  'radial-gradient(circle at 35% 30%, #fffafd 0%, #f9c0d6 55%, #e05a88 100%)',
              }}
            >
              <span className="font-mono text-2xl font-semibold text-[#3d1f2b]">
                {finished ? '✓' : running ? phaseRemaining : '60s'}
              </span>
              <span className="text-[11px] font-medium text-[#5c2c3e]">
                {finished ? 'All done' : running ? currentPhase.label : 'Ready'}
              </span>
            </motion.div>
          </div>

          <p className="min-h-[1.25rem] text-sm font-medium text-[var(--nula-ink)]">
            {finished
              ? 'Hope that gave you a softer minute.'
              : running
                ? currentPhase.hint
                : 'Inhale 4s • Hold 7s • Exhale 8s'}
          </p>

          <div className="mt-4 flex items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleStartPause}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--nula-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--nula-accent-text)] shadow-[var(--nula-shadow-soft)]"
            >
              {running ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  {finished ? 'Go again' : elapsed > 0 ? 'Resume' : 'Start 1 minute'}
                </>
              )}
            </motion.button>
            <span className="font-mono text-xs text-[var(--nula-ink-muted)]">
              {secondsLeft}s left
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export function BreathingOrb({ autoSuggested, expanded, onToggle }: BreathingOrbProps) {
  return (
    <div className="w-full">
      <AnimatePresence initial={false}>
        {!expanded ? (
          <motion.button
            key="pill"
            type="button"
            onClick={onToggle}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            whileTap={{ scale: 0.96 }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] px-4 py-2 text-xs font-medium text-[var(--nula-ink)] shadow-[var(--nula-shadow-soft)] transition hover:border-[var(--nula-accent)]"
          >
            <Wind className="h-3.5 w-3.5 text-[var(--nula-accent)]" />
            <span>
              {autoSuggested ? 'Rough day? Take a 1-min breather' : 'Need a breather?'}
            </span>
          </motion.button>
        ) : (
          <BreathingOrbPanel onClose={onToggle} />
        )}
      </AnimatePresence>
    </div>
  )
}
