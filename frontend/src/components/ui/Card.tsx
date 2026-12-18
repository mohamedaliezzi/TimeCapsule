import type { HTMLAttributes, ReactNode } from 'react'

interface Props extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  hover?: boolean
}

export function Card({ children, className = '', hover, ...rest }: Props) {
  return (
    <div className={`tc-card ${hover ? 'tc-card-hover' : ''} ${className}`} {...rest}>
      {children}
    </div>
  )
}
