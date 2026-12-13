import { useCallback } from 'react'
import { mock } from '../lib/mock'
import { useConfirm } from './Ui'

const KEY = 'dewly.aiConsent'

/** Asks once before anything goes to Claude; resolves true when it may. */
export function useAiConsent() {
  const confirm = useConfirm()
  return useCallback(async () => {
    if (mock || localStorage.getItem(KEY) === 'yes') return true
    const ok = await confirm({
      title: 'Use Claude to fill things in?',
      body: 'Product photos you take here, and the names and details of your products, are sent to Claude, an AI by Anthropic, to read labels, look products up online and suggest a routine. Your selfies are never sent.',
      yes: 'Allow',
    })
    if (ok) localStorage.setItem(KEY, 'yes')
    return ok
  }, [confirm])
}
