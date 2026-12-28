import { useContext, useState } from 'react'
import { AuthContext } from '../context/AuthContext'
export const useSession = () => useContext(AuthContext)
export function useAction() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.') } finally { setBusy(false) }
  }
  return { run, busy, error }
}
