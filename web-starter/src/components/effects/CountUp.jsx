import { useEffect, useRef } from 'react'
import { animate, useInView } from 'motion/react'

// Angka yang menghitung naik saat terlihat di layar.
export default function CountUp({ to, duration = 2, suffix = '', className = '' }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true })

  useEffect(() => {
    if (!inView) return
    const controls = animate(0, to, {
      duration,
      ease: 'easeOut',
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = Math.round(v).toLocaleString('id-ID') + suffix
      },
    })
    return () => controls.stop()
  }, [inView, to, duration, suffix])

  return <span ref={ref} className={className}>0{suffix}</span>
}
