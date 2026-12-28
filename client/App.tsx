import { BrowserRouter } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { User } from '../shared/types'
import { current } from './api/auth'
import { AuthContext } from './context/AuthContext'
import { Pages } from './routes'
import { ViewState } from './components/ui/ViewState'
export function App() {
  const [user, setUser] = useState<User | null>()
  const [error, setError] = useState('')
  async function refresh() { setUser(await current()) }
  useEffect(() => { refresh().catch(() => setError('Cannot reach CoDesk. Refresh to retry.')) }, [])
  if (user === undefined) return <ViewState loading error={error} />
  return <AuthContext.Provider value={{ user, refresh }}><BrowserRouter><Pages /></BrowserRouter></AuthContext.Provider>
}
