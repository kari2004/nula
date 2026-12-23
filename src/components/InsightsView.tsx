import { motion } from 'motion/react'
import {
  Activity,
  CalendarHeart,
  Flame,
  HeartHandshake,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNula } from '../context/useNula'
import { computePatternSummary } from '../lib/analytics'
import { formatMediumDate, formatShortDate, getDayNumber, todayKey } from '../lib/dates'
import { FLOW_META } from '../types/nula'
import type { DailyTrendPoint, RangeDays } from '../types/nula'

const RANGES: RangeDays[] = [30, 90, 180]

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const midX = (prev.x + curr.x) / 2
    d += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`
  }
  return d
}

function TrendSparkline({
  points,
  onSelectDate,
}: {
  points: DailyTrendPoint[]
  onSelectDate: (date: string) => void
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const logged = useMemo(() => points.filter((p) => p.logged), [points])

  if (logged.length < 2) {
    return (
      <p className="py-8 text-center text-xs text-[var(--nula-ink-muted)]">
        Log at least 2 days in this window to reveal your pain &amp; fatigue trend curve.
      </p>
    )
  }

  const W = 640
  const H = 170
  const padL = 28
  const padR = 14
  const padT = 16
  const padB = 26
  const plotW = W - padL - padR
  const plotH = H - padT - padB

  const xForIndex = (i: number) =>
    points.length > 1 ? padL + (i / (points.length - 1)) * plotW : padL + plotW / 2
  const yForScore = (score: number) => padT + plotH - (score / 10) * plotH

  const painCoords = points
    .map((p, i) => (p.logged ? { x: xForIndex(i), y: yForScore(p.pain), p, i } : null))
    .filter((v): v is { x: number; y: number; p: DailyTrendPoint; i: number } => v !== null)

  const fatigueCoords = points
    .map((p, i) => (p.logged ? { x: xForIndex(i), y: yForScore(p.fatigue), p, i } : null))
    .filter((v): v is { x: number; y: number; p: DailyTrendPoint; i: number } => v !== null)

  const painPath = buildSmoothPath(painCoords)
  const fatiguePath = buildSmoothPath(fatigueCoords)
  const painArea = `${painPath} L ${painCoords[painCoords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${painCoords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[var(--nula-ink-body)]">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--nula-accent)]" />
            Pain / Cramps
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--nula-ink-body)]">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--nula-peach)]" />
            Fatigue
          </span>
        </div>
        {hovered && hovered.logged ? (
          <span className="rounded-full bg-[var(--nula-surface-soft)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--nula-ink)]">
            {formatShortDate(hovered.date)} · Pain {hovered.pain} · Fatigue {hovered.fatigue}
          </span>
        ) : (
          <span className="text-[10px] text-[var(--nula-ink-muted)]">
            Hover or tap a dot to inspect or jump
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Pain and fatigue trend chart"
      >
        <defs>
          <linearGradient id="nulaPainGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--nula-accent)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--nula-accent)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal guide lines */}
        {[0, 5, 7, 10].map((tick) => {
          const y = yForScore(tick)
          return (
            <g key={tick}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y}
                y2={y}
                stroke={tick === 7 ? 'var(--nula-peach)' : 'var(--nula-border-soft)'}
                strokeWidth={tick === 7 ? 0.9 : 0.7}
                strokeDasharray={tick === 7 ? '4 4' : undefined}
                opacity={tick === 7 ? 0.55 : 0.9}
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9.5"
                fill="var(--nula-ink-muted)"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {tick}
              </text>
            </g>
          )
        })}

        {/* Area & Curves */}
        <path d={painArea} fill="url(#nulaPainGrad)" />
        <path
          d={fatiguePath}
          fill="none"
          stroke="var(--nula-peach)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeOpacity={0.85}
        />
        <path
          d={painPath}
          fill="none"
          stroke="var(--nula-accent)"
          strokeWidth={2.5}
          strokeLinecap="round"
        />

        {/* Interactive flare / pain points */}
        {painCoords.map((pt) => {
          const active = hoveredIdx === pt.i
          const showDot = pt.p.isFlare || active || points.length <= 45
          if (!showDot) return null
          return (
            <circle
              key={pt.p.date}
              cx={pt.x}
              cy={pt.y}
              r={pt.p.isFlare ? (active ? 5.5 : 4) : active ? 4.5 : 2.6}
              fill={pt.p.isFlare ? 'var(--nula-peach)' : 'var(--nula-accent)'}
              stroke="var(--nula-surface-elevated)"
              strokeWidth={1.5}
              className="cursor-pointer transition-all"
              onMouseEnter={() => setHoveredIdx(pt.i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectDate(pt.p.date)}
            />
          )
        })}

        {/* Invisible hit targets across logged points for easy touch */}
        {painCoords.map((pt) => (
          <circle
            key={`hit-${pt.p.date}`}
            cx={pt.x}
            cy={pt.y}
            r={10}
            fill="transparent"
            className="cursor-pointer"
            onMouseEnter={() => setHoveredIdx(pt.i)}
            onMouseLeave={() => setHoveredIdx(null)}
            onClick={() => onSelectDate(pt.p.date)}
          />
        ))}

        {/* X axis labels */}
        <text
          x={padL}
          y={H - 6}
          fontSize="9.5"
          fill="var(--nula-ink-muted)"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {formatShortDate(points[0].date)}
        </text>
        <text
          x={padL + plotW / 2}
          y={H - 6}
          textAnchor="middle"
          fontSize="9.5"
          fill="var(--nula-ink-muted)"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {formatShortDate(points[Math.floor(points.length / 2)].date)}
        </text>
        <text
          x={W - padR}
          y={H - 6}
          textAnchor="end"
          fontSize="9.5"
          fill="var(--nula-ink-muted)"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          {formatShortDate(points[points.length - 1].date)}
        </text>
      </svg>
    </div>
  )
}

function flowDotColor(flow: DailyTrendPoint['flow'], logged: boolean): string {
  if (flow === 'heavy') return '#b83b67'
  if (flow === 'medium') return '#d44c7c'
  if (flow === 'light') return '#e87ca3'
  if (flow === 'spotting') return '#f6b6ce'
  if (logged) return 'var(--nula-accent-soft)'
  return 'var(--nula-surface-soft)'
}

export function InsightsView() {
  const { logs, privacyBlur, setSelectedDate, setActiveTab, loadDemoData } = useNula()
  const [range, setRange] = useState<RangeDays>(90)
  const today = todayKey()

  const summary = useMemo(
    () => computePatternSummary(logs, range, today),
    [logs, range, today],
  )

  const blurClass = privacyBlur ? 'nula-blur' : 'nula-unblur'

  const handleOpenDay = (date: string) => {
    setSelectedDate(date)
    setActiveTab('today')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-5 pb-6"
    >
      {/* Header + Animated Range Switcher */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--nula-berry)]">
            100% Local Pattern Engine
          </p>
          <h1 className="font-display text-3xl leading-tight font-medium tracking-tight sm:text-4xl">
            Timeline &amp; Insights
          </h1>
          <p className="mt-0.5 text-xs text-[var(--nula-ink-muted)]">
            Calm, irregular-first rhythm math computed entirely on your device.
          </p>
        </div>

        <div className="inline-flex self-start rounded-full border border-[var(--nula-border-soft)] bg-[var(--nula-surface)] p-1 shadow-[var(--nula-shadow-soft)]">
          {RANGES.map((r) => {
            const active = range === r
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`relative rounded-full px-3.5 py-1.5 font-mono text-xs font-medium transition ${
                  active ? 'text-[var(--nula-accent-text)]' : 'text-[var(--nula-ink-muted)] hover:text-[var(--nula-ink)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nula-range"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--nula-accent)]"
                  />
                )}
                <span className="relative z-10">{r}d</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Empty state if zero logs */}
      {logs.length === 0 ? (
        <section className="nula-hero-card rounded-3xl p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]">
            <HeartHandshake className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-medium">Your rhythm starts gently</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--nula-ink-body)]">
            Log a few days in Today — or load our realistic PCOS sample to explore irregular cycle
            analytics and generate a sample Doctor Brief PDF right away.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setActiveTab('today')}
              className="rounded-full bg-[var(--nula-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--nula-accent-text)] shadow-[var(--nula-shadow-soft)]"
            >
              Check in for Today
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => void loadDemoData()}
              className="rounded-full border border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] px-5 py-2.5 text-sm font-medium text-[var(--nula-ink)]"
            >
              Load PCOS Sample
            </motion.button>
          </div>
        </section>
      ) : (
        <>
          {/* Summary Stats Grid */}
          <div className={`grid grid-cols-2 gap-3 sm:grid-cols-4 ${blurClass}`}>
            <div className="nula-card rounded-3xl p-4">
              <p className="text-[11px] font-medium text-[var(--nula-ink-muted)]">Avg Cycle Gap</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--nula-ink)]">
                {summary.averageGap !== null ? `${summary.averageGap}d` : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--nula-ink-muted)]">
                {summary.completedCycleCount} completed
              </p>
            </div>
            <div className="nula-card rounded-3xl p-4">
              <p className="text-[11px] font-medium text-[var(--nula-ink-muted)]">Shortest / Longest</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--nula-ink)]">
                {summary.shortestGap !== null && summary.longestGap !== null
                  ? `${summary.shortestGap}–${summary.longestGap}`
                  : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--nula-ink-muted)]">
                {summary.variabilitySpread !== null
                  ? `Spread: ${summary.variabilitySpread}d`
                  : 'Need 2+ starts'}
              </p>
            </div>
            <div className="nula-card rounded-3xl p-4">
              <p className="text-[11px] font-medium text-[var(--nula-ink-muted)]">High-Pain Days</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--nula-peach)]">
                {summary.highPainDays}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--nula-ink-muted)]">
                Pain score 7–10
              </p>
            </div>
            <div className="nula-card rounded-3xl p-4">
              <p className="text-[11px] font-medium text-[var(--nula-ink-muted)]">Logged Days</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[var(--nula-ink)]">
                {summary.loggedDays}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--nula-ink-muted)]">
                of last {range} days
              </p>
            </div>
          </div>

          {/* Cycle Rhythm Card */}
          <section className="nula-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-berry-soft)] text-[var(--nula-berry)]">
                  <CalendarHeart className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-medium">Cycle Rhythm</h2>
                  <p className="text-xs text-[var(--nula-ink-muted)]">
                    Calmly notes stretches under 21d or over 35d
                  </p>
                </div>
              </div>
              {range < 180 && summary.allCyclesCount > summary.cycleCount && (
                <button
                  type="button"
                  onClick={() => setRange(180)}
                  className="rounded-full bg-[var(--nula-accent-soft)] px-3 py-1 text-[11px] font-medium text-[var(--nula-berry)]"
                >
                  View all in 180d
                </button>
              )}
            </div>

            {summary.cycles.length === 0 ? (
              <p className="mt-4 text-xs text-[var(--nula-ink-muted)]">
                No cycle starts found in the last {range} days. Try switching to 180d or toggling
                &ldquo;Period started today&rdquo; in Today view.
              </p>
            ) : (
              <div className={`mt-4 flex flex-col gap-2.5 ${blurClass}`}>
                {[...summary.cycles].reverse().map((cycle) => {
                  const badgeStyle =
                    cycle.irregularityLabel === 'ongoing'
                      ? 'bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]'
                      : cycle.isIrregular
                        ? 'bg-[var(--nula-peach-soft)] text-[var(--nula-peach-text)]'
                        : 'bg-[var(--nula-sage-soft)] text-[var(--nula-sage)]'

                  const badgeLabel =
                    cycle.irregularityLabel === 'ongoing'
                      ? 'Current'
                      : cycle.irregularityLabel === 'short'
                        ? '< 21d stretch'
                        : cycle.irregularityLabel === 'long'
                          ? '> 35d stretch'
                          : '21–35d'

                  return (
                    <button
                      key={cycle.startDate}
                      type="button"
                      onClick={() => handleOpenDay(cycle.startDate)}
                      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-4 py-3 text-left transition hover:border-[var(--nula-border)]"
                    >
                      <div>
                        <p className="font-mono text-sm font-medium text-[var(--nula-ink)]">
                          {formatMediumDate(cycle.startDate)}
                        </p>
                        <p className="text-xs text-[var(--nula-ink-muted)]">
                          {cycle.bleedDays} bleed {cycle.bleedDays === 1 ? 'day' : 'days'} ·{' '}
                          {cycle.source === 'manual' ? 'manual start' : 'auto-detected'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-semibold text-[var(--nula-ink)]">
                          {cycle.gapDays !== null ? `${cycle.gapDays}d gap` : 'Ongoing'}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* Pain & Fatigue Trend Sparkline */}
          <section className="nula-card rounded-3xl p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-accent-soft)] text-[var(--nula-accent)]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-lg font-medium">Pain &amp; Fatigue Trend</h2>
                <p className="text-xs text-[var(--nula-ink-muted)]">
                  Dashed peach line marks the 7/10 flare threshold
                </p>
              </div>
            </div>
            <div className={blurClass}>
              <TrendSparkline points={summary.trendPoints} onSelectDate={handleOpenDay} />
            </div>
          </section>

          {/* Blush Calendar Heatmap */}
          <section className="nula-card rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-medium">Blush Heatmap</h2>
                  <p className="text-xs text-[var(--nula-ink-muted)]">
                    Tap any square to view or edit that day
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--nula-ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#f6b6ce]" /> Spot
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#e87ca3]" /> Light
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#b83b67]" /> Heavy
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--nula-peach)]" /> Flare 7+
                </span>
              </div>
            </div>

            <div className={`mt-4 grid grid-cols-10 gap-1.5 sm:grid-cols-15 ${blurClass}`}>
              {summary.trendPoints.map((pt) => {
                const label = `${formatMediumDate(pt.date)} — ${FLOW_META[pt.flow].label}${
                  pt.logged ? `, pain ${pt.pain}/10` : ', not logged'
                }`
                return (
                  <button
                    key={pt.date}
                    type="button"
                    title={label}
                    aria-label={label}
                    onClick={() => handleOpenDay(pt.date)}
                    className="relative flex aspect-square items-center justify-center rounded-lg border border-[var(--nula-border-soft)]/70 transition hover:scale-110 hover:border-[var(--nula-accent)]"
                    style={{ backgroundColor: flowDotColor(pt.flow, pt.logged) }}
                  >
                    {range <= 30 && (
                      <span
                        className="font-mono text-[9px]"
                        style={{
                          color:
                            pt.flow === 'medium' || pt.flow === 'heavy'
                              ? '#fff'
                              : 'var(--nula-ink-muted)',
                        }}
                      >
                        {getDayNumber(pt.date)}
                      </span>
                    )}
                    {pt.isFlare && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full border border-white bg-[var(--nula-peach)]"
                      />
                    )}
                  </button>
                )
              })}
            </div>
          </section>

          {/* Top 4 Symptoms & Pre-Bleed Pattern */}
          <div className={`grid gap-5 md:grid-cols-2 ${blurClass}`}>
            <section className="nula-card rounded-3xl p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-accent-soft)] text-[var(--nula-accent)]">
                  <Activity className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-medium">Top Symptoms</h2>
                  <p className="text-xs text-[var(--nula-ink-muted)]">Most frequent in last {range}d</p>
                </div>
              </div>

              {summary.topSymptoms.length === 0 ? (
                <p className="text-xs text-[var(--nula-ink-muted)]">
                  Tag symptoms on Today view to see your top patterns here.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {summary.topSymptoms.map((sym) => (
                    <div key={sym.name}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--nula-ink)]">{sym.name}</span>
                        <span className="font-mono text-[var(--nula-ink-muted)]">
                          {sym.count}d ({sym.percentage}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--nula-surface-soft)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(6, sym.percentage)}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className="h-full rounded-full bg-[var(--nula-accent)]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="nula-card rounded-3xl p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-peach-soft)] text-[var(--nula-peach)]">
                  <Flame className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-medium">Pre-Bleed Window</h2>
                  <p className="text-xs text-[var(--nula-ink-muted)]">
                    Days -7 to -1 before cycle start ({summary.preBleedDaysAnalyzed} logged)
                  </p>
                </div>
              </div>

              {summary.preBleedSymptoms.length === 0 ? (
                <p className="text-xs text-[var(--nula-ink-muted)]">
                  Once you have logged days ahead of a cycle start, Nula highlights repeating
                  pre-bleed patterns here.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {summary.preBleedSymptoms.slice(0, 4).map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-2xl bg-[var(--nula-surface-soft)] px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-medium text-[var(--nula-ink)]">{item.name}</span>
                      <span className="font-mono text-[var(--nula-peach-text)]">
                        {item.daysCount}/{item.totalPreBleedDays}d ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </motion.div>
  )
}
