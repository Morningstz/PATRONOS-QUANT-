import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, useGSAP)

// GSAP ScrollTrigger: kata-kata menyala satu per satu mengikuti scroll.
export default function ScrollReveal({ text, className = '' }) {
  const ref = useRef(null)

  useGSAP(
    () => {
      gsap.fromTo(
        '.word',
        { opacity: 0.12 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: 'none',
          scrollTrigger: { trigger: ref.current, start: 'top 80%', end: 'bottom 45%', scrub: true },
        },
      )
    },
    { scope: ref },
  )

  return (
    <p ref={ref} className={className}>
      {text.split(' ').map((w, i) => (
        <span key={i} className="word">
          {w}{' '}
        </span>
      ))}
    </p>
  )
}
