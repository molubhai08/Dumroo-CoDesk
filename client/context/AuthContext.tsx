import { createContext } from 'react'
import type { User } from '../../shared/types'
export const AuthContext = createContext<{ user: User | null; refresh: () => Promise<void> }>({ user: null, refresh: async () => { } })
