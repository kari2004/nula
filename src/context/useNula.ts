import { useContext } from 'react'
import { NulaContext } from './nulaContextDef'
import type { NulaContextValue } from './nulaContextDef'

export function useNula(): NulaContextValue {
  const ctx = useContext(NulaContext)
  if (!ctx) {
    throw new Error('useNula must be used inside NulaProvider')
  }
  return ctx
}
