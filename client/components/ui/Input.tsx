import type { ComponentProps } from 'react'
export function Input({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return <label>{label}<input required maxLength={80} {...props} /></label>
}
