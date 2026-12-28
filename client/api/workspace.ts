import type { Department, Member } from '../../shared/types'
import { api } from './http'
export const loadOrg = () => api<{ members: Member[]; departments: Department[] }>('organizations')
export const createOrg = (name: string) => api('organizations', { name })
export const addDepartment = (name: string) => api('organizations/departments', { name })
export const assign = (user: number, department: number) => api('organizations/assign', { user, department })
export const issue = (email: string, department: number) => api<{ token: string }>('invitations', { email, department })
export const preview = (token: string) => api<{ organization: string; departmentName: string }>('invitations/preview', { token })
export const accept = (token: string) => api('invitations/accept', { token })
