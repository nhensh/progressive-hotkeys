'use client'

import { useEffect } from 'react'
import { initHotkeys } from '../core-hotkeys'

export function HotkeysInit() {
  useEffect(() => initHotkeys().destroy, [])
  return null
}
