import type { ButtonHTMLAttributes } from 'react'
import './button.css'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'quiet'
}

export function Button({ variant = 'primary', className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      data-ui="Button"
      data-variant={variant}
      className={['chirp-button', className].filter(Boolean).join(' ')}
      {...rest}
    />
  )
}
