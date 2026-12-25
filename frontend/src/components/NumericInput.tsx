import { useEffect, useState } from 'react'

interface NumericInputProps {
  value: number
  min: number
  max?: number
  step?: number
  allowDecimal?: boolean
  className?: string
  onChange: (next: number) => void
}

/**
 * Keyboard-friendly numeric input: keeps raw text while typing/backspacing
 * and clamps to [min, max] only on blur so multi-digit typing never snaps mid-keystroke.
 */
export function NumericInput({
  value,
  min,
  max,
  step,
  allowDecimal = false,
  className = '',
  onChange,
}: NumericInputProps) {
  const [text, setText] = useState<string>(String(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) {
      setText(String(value))
    }
  }, [value, focused])

  const clamp = (n: number) => {
    let clamped = Math.max(min, n)
    if (max !== undefined) clamped = Math.min(max, clamped)
    return clamped
  }

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      step={step}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const raw = e.target.value
        const pattern = allowDecimal ? /^[0-9]*\.?[0-9]*$/ : /^[0-9]*$/
        if (!pattern.test(raw)) return
        setText(raw)
        if (raw === '' || raw === '.') return
        const parsed = Number(raw)
        if (!Number.isNaN(parsed) && parsed >= min && (max === undefined || parsed <= max)) {
          onChange(parsed)
        }
      }}
      onBlur={() => {
        setFocused(false)
        const parsed = Number(text)
        const finalVal = text === '' || Number.isNaN(parsed) ? value : clamp(parsed)
        setText(String(finalVal))
        if (finalVal !== value) {
          onChange(finalVal)
        }
      }}
      className={className}
    />
  )
}
