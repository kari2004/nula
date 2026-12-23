export const FLOW_LEVELS = ['none', 'spotting', 'light', 'medium', 'heavy'] as const
export type FlowLevel = (typeof FLOW_LEVELS)[number]

export const FLOW_META: Record<
  FlowLevel,
  { label: string; shortLabel: string; intensity: number; isBleed: boolean }
> = {
  none: { label: 'None', shortLabel: 'None', intensity: 0, isBleed: false },
  spotting: { label: 'Spotting', shortLabel: 'Spot', intensity: 1, isBleed: false },
  light: { label: 'Light', shortLabel: 'Light', intensity: 2, isBleed: true },
  medium: { label: 'Medium', shortLabel: 'Med', intensity: 3, isBleed: true },
  heavy: { label: 'Heavy', shortLabel: 'Heavy', intensity: 4, isBleed: true },
}

export const DEFAULT_SYMPTOMS = [
  'Acne Flare',
  'Hair Shedding',
  'Facial Hair',
  'Bloating',
  'Pelvic Pain',
  'Headache',
  'Brain Fog',
  'Anxiety',
  'Low Mood',
  'Sugar Cravings',
  'Insomnia',
  'Hot Flashes',
] as const

export const DEFAULT_SUPPLEMENTS = [
  'Inositol',
  'Metformin',
  'Magnesium',
  'Iron',
  'Vitamin D',
] as const

export interface DoctorQuestion {
  id: string
  text: string
  checked: boolean
}

export const STARTER_DOCTOR_QUESTIONS: DoctorQuestion[] = [
  {
    id: 'q-labs',
    text: 'Could we review hormone labs (androgens, LH/FSH, thyroid, prolactin, fasting insulin)?',
    checked: true,
  },
  {
    id: 'q-irregular',
    text: 'Given my cycle gap variation, what options can support more predictable shedding?',
    checked: true,
  },
  {
    id: 'q-pain',
    text: 'My high-pain flare days are documented here — should we investigate endometriosis or cysts?',
    checked: true,
  },
  {
    id: 'q-supps',
    text: 'Are my current supplements and doses safe and effective to continue together?',
    checked: false,
  },
]

export interface DailyLog {
  date: string // YYYY-MM-DD
  flow: FlowLevel
  /** true = manual cycle start override, false = manual suppress auto-detect, undefined = auto */
  isCycleStart?: boolean
  pain: number // 0-10
  fatigue: number // 0-10
  symptoms: string[]
  supplements: string[]
  note: string
  checkedInAt?: string
  isDemo?: boolean
  updatedAt: string
}

export interface CycleRecord {
  startDate: string
  endDate: string | null // inclusive day before next cycle start
  gapDays: number | null // days from this startDate to next startDate
  bleedDays: number
  isIrregular: boolean
  irregularityLabel: 'short' | 'typical' | 'long' | 'ongoing'
  source: 'auto' | 'manual'
}

export interface CycleDayInfo {
  date: string
  cycleDay: number | null
  cycleStartDate: string | null
  isCycleStart: boolean
  startSource: 'auto' | 'manual' | null
  isAfterLongStretch: boolean
}

export interface SymptomStat {
  name: string
  count: number
  percentage: number // percentage of logged days in range
}

export interface PreBleedSymptomStat {
  name: string
  daysCount: number
  totalPreBleedDays: number
  percentage: number
}

export interface SupplementStat {
  name: string
  count: number
}

export interface DailyTrendPoint {
  date: string
  flow: FlowLevel
  pain: number
  fatigue: number
  logged: boolean
  isFlare: boolean
}

export type RangeDays = 30 | 90 | 180

export interface PatternSummary {
  rangeDays: RangeDays
  startDate: string
  endDate: string
  loggedDays: number
  cycles: CycleRecord[] // cycles whose startDate falls in range (chronological)
  allCyclesCount: number
  cycleCount: number
  completedCycleCount: number
  shortestGap: number | null
  longestGap: number | null
  averageGap: number | null
  variabilitySpread: number | null
  topSymptoms: SymptomStat[]
  allSymptoms: SymptomStat[]
  avgPain: number | null
  peakPain: number | null
  avgFatigue: number | null
  peakFatigue: number | null
  highPainDays: number
  supplementCounts: SupplementStat[]
  highFlareNotes: Array<{ date: string; pain: number; fatigue: number; flow: FlowLevel; note: string }>
  preBleedSymptoms: PreBleedSymptomStat[]
  preBleedDaysAnalyzed: number
  trendPoints: DailyTrendPoint[]
}

export interface PinConfig {
  hashHex: string
  saltHex: string
  updatedAt: string
}

export interface PatientHeader {
  name: string
  ageOrDob: string
  rememberOnDevice: boolean
}

export type ThemeMode = 'light' | 'dark'
export type NavTab = 'today' | 'insights' | 'brief' | 'vault'

export interface AppSettings {
  theme: ThemeMode
  customSymptoms: string[]
  customSupplements: string[]
  doctorQuestions: DoctorQuestion[]
  hasExportedPdfOnce: boolean
  pin: PinConfig | null
  patientHeader: PatientHeader | null
  demoActive: boolean
  dismissedInAppBanner: boolean
  dismissedSafeCard: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  customSymptoms: [],
  customSupplements: [],
  doctorQuestions: STARTER_DOCTOR_QUESTIONS,
  hasExportedPdfOnce: false,
  pin: null,
  patientHeader: null,
  demoActive: false,
  dismissedInAppBanner: false,
  dismissedSafeCard: false,
}

export interface BackupEnvelope {
  app: 'nula'
  schema: 'nula_backup_v1'
  exportedAt: string
  logs: DailyLog[]
  settings: Partial<
    Pick<
      AppSettings,
      'theme' | 'customSymptoms' | 'customSupplements' | 'doctorQuestions' | 'patientHeader'
    >
  >
}

export const CLINICAL_DISCLAIMER =
  'Patient-recorded personal symptom diary for appointment preparation only. Not a medical device, diagnosis, or contraception tool.'
