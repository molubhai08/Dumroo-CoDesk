import { api } from './http'
import type { User } from '../../shared/types'
export const current = () => api<User>('auth/me').catch(e => { if (e.status === 401) return null; throw e })
export const signOut = () => api('auth/logout', {}).catch(e => { if (e.status !== 401) throw e })
export const credentials = (signup: boolean, data: FormData) => api(signup ? 'auth/signup' : 'auth/login', Object.fromEntries(data))
