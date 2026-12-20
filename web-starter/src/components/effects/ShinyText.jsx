// Teks dengan kilau gradien yang berjalan.
export default function ShinyText({ children, className = '' }) {
  return (
    <span
      className={`bg-[linear-gradient(110deg,#a78bfa,45%,#f0abfc,55%,#67e8f9,65%,#a78bfa)] bg-[length:200%_100%] bg-clip-text text-transparent animate-shine ${className}`}
    >
      {children}
    </span>
  )
}
