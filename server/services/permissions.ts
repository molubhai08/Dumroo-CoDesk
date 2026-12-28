import { permissions } from '../../shared/permissions'
import type { User } from '../../shared/types'
export function allowed(user: User, action: string) {
  const list: readonly string[] = user.membership ? permissions[user.membership.role] : []
  return list.includes(action)
}
