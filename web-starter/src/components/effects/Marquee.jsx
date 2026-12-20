// Barisan teks/logo yang bergeser terus tanpa putus.
export default function Marquee({ items, className = '' }) {
  const list = [...items, ...items]
  return (
    <div className={`relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_15%,black_85%,transparent)] ${className}`}>
      <div className="flex w-max gap-10 animate-marquee hover:[animation-play-state:paused]">
        {list.map((item, i) => (
          <span key={i} className="whitespace-nowrap text-xl font-semibold text-zinc-400">
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}
