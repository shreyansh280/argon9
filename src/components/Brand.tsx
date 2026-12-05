export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <circle cx="9" cy="9" r="7.5" fill="none" stroke="#C9A96A" strokeWidth="1" opacity=".55" />
        <circle cx="9" cy="9" r="3.2" fill="#C9A96A" />
      </svg>
      <span className="font-brand text-[13px] tracking-[0.32em] text-ink">ARGON</span>
    </span>
  )
}

/** Creator credit, set in Michroma. */
export function Credit({ className = '' }: { className?: string }) {
  return (
    <p className={`font-brand text-[9.5px] uppercase tracking-[0.34em] text-muted ${className}`}>
      Created by <span className="text-gold">Shreyansh</span>
    </p>
  )
}
