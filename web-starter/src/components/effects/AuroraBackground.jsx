// Latar "aurora": beberapa blob warna yang di-blur dan bergerak pelan.
// Murni CSS (Tailwind), jadi ringan.
export default function AuroraBackground({ children, className = '' }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-1/3 left-1/4 h-[60vmax] w-[60vmax] rounded-full bg-violet-600/30 blur-3xl animate-aurora" />
        <div className="absolute top-1/4 -right-1/4 h-[50vmax] w-[50vmax] rounded-full bg-cyan-500/20 blur-3xl animate-aurora [animation-delay:-6s]" />
        <div className="absolute -bottom-1/3 -left-1/4 h-[50vmax] w-[50vmax] rounded-full bg-fuchsia-500/20 blur-3xl animate-aurora [animation-delay:-12s]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgb(9_9_11)_75%)]" />
      </div>
      {children}
    </div>
  )
}
