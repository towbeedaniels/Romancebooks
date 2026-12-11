import type { CSSProperties } from 'react'

type LogoProps = {
  size?: number
  variant?: 'color' | 'mono' | 'white'
  className?: string
  style?: CSSProperties
}

// Ìtàn Call mark: two open pages curling into a rising call arc ending in a
// terracotta dot — the call before a story begins (Ìtàn, "story, story!").
export function Logo({ size = 40, variant = 'color', className, style }: LogoProps) {
  const left = variant === 'mono' ? 'currentColor' : variant === 'white' ? '#FFFFFF' : '#4A6B8A'
  const right = variant === 'mono' ? 'currentColor' : variant === 'white' ? '#FFFFFF' : '#3C5874'
  const spine = variant === 'mono' ? 'transparent' : variant === 'white' ? '#4A6B8A' : '#F7F3EC'
  const accent = variant === 'mono' ? 'currentColor' : '#BE5A35'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path
        d="M256 300 C215 255 155 240 100 258 L100 150 C155 132 215 147 256 192 Z"
        fill={left}
        opacity={variant === 'mono' ? 0.9 : 1}
      />
      <path
        d="M256 300 C297 255 357 240 412 258 L412 150 C357 132 297 147 256 192 Z"
        fill={right}
        opacity={variant === 'mono' ? 0.6 : 1}
      />
      <path d="M256 192 L256 300" stroke={spine} strokeWidth="10" strokeLinecap="round" />
      <path
        d="M256 192 C256 120 320 90 380 105"
        stroke={accent}
        strokeWidth="24"
        strokeLinecap="round"
      />
      <circle cx="392" cy="108" r="28" fill={accent} />
    </svg>
  )
}

export default Logo
