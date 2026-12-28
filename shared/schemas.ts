import { z } from 'zod'
const name = z.string().trim().min(1).max(80)
const email = z.string().trim().toLowerCase().email().max(254)
const id = z.number().int().positive()
export const login = z.strictObject({ email, password: z.string().min(1).max(256) })
export const signup = login.extend({ name, password: z.string().min(12).max(256) })
export const named = z.strictObject({ name })
export const invite = z.strictObject({ email, department: id })
export const accept = z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/) })
export const assign = z.strictObject({ user: id, department: id })

export const teamInput = z.strictObject({department:id.optional(),name:z.string().trim().min(1).max(80),description:z.string().trim().max(500)})
export const targetInput = z.strictObject({target:z.number().int().positive()})
export const decisionInput = z.strictObject({accept:z.boolean()})
export const messageInput = z.strictObject({body:z.string().trim().min(1).max(1500)})

