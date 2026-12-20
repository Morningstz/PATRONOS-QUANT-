import { useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, useGSAP)

// GSAP "pin": scroll ke bawah tapi kontennya bergerak ke samping.
export default function HorizontalScroll({ children }) {
  const wrap = useRef(null)
  const track = useRef(null)

  useGSAP(
    () => {
      const distance = () => track.current.scrollWidth - window.innerWidth
      gsap.to(track.current, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: wrap.current,
          pin: true,
          scrub: 1,
          end: () => '+=' + distance(),
          invalidateOnRefresh: true,
        },
      })
    },
    { scope: wrap },
  )

  return (
    <section ref={wrap} className="overflow-hidden">
      <div ref={track} className="flex h-screen w-max items-center gap-8 px-[10vw]">
        {children}
      </div>
    </section>
  )
}
