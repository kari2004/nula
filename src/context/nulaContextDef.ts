import { createContext } from 'react'
import type {
  AppSettings,
  DailyLog,
  DoctorQuestion,
  NavTab,
  PatientHeader,
  PinConfig,
  ThemeMode,
} from '../types/nula'

export type SaveStatus = 'idle' | 'saving' | 'saved'

export interface ToastMessage {
  id: number
  text: string
  tone: 'blush' | 'sage' | 'peach'
}

export interface NulaContextValue {
  ready: boolean
  logs: DailyLog[]
  logsByDate: Map<string, DailyLog>
  settings: AppSettings
  activeTab: NavTab
  setActiveTab: (tab: NavTab) => void
  selectedDate: string
  setSelectedDate: (date: string) => void
  privacyBlur: boolean
  togglePrivacyBlur: () => void
  isLocked: boolean
  unlockApp: () => void
  lockNow: () => void
  saveStatus: SaveStatus
  vaultBytes: number
  toast: ToastMessage | null
  showToast: (text: string, tone?: ToastMessage['tone']) => void
  dismissToast: () => void
  /** Transient (memory-only) patient header when rememberOnDevice is false */
  sessionPatientHeader: PatientHeader
  updatePatientHeader: (header: PatientHeader) => Promise<void>
  canPromptInstall: boolean
  promptInstallApp: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
  dismissInAppBanner: () => Promise<void>
  dismissSafeCard: () => Promise<void>
  upsertLog: (date: string, patch: Partial<Omit<DailyLog, 'date' | 'updatedAt'>>) => void
  checkInLog: (date: string) => Promise<DailyLog>
  getLogOrDraft: (date: string) => DailyLog
  setTheme: (theme: ThemeMode) => Promise<void>
  addCustomSymptom: (label: string) => Promise<void>
  addCustomSupplement: (label: string) => Promise<void>
  updateDoctorQuestions: (questions: DoctorQuestion[]) => Promise<void>
  markPdfExported: () => Promise<void>
  savePin: (pin: PinConfig | null) => Promise<void>
  loadDemoData: () => Promise<void>
  clearDemoData: () => Promise<void>
  importBackupLogs: (
    logs: DailyLog[],
    settingsPatch: Partial<AppSettings>,
    mode: 'merge' | 'replace',
  ) => Promise<void>
  wipeAllData: () => Promise<void>
}

export const NulaContext = createContext<NulaContextValue | null>(null)
