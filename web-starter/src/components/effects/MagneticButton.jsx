import { useRef } from 'react'
import { motion, useMotionValue, useSpring } from 'motion/react'

// Tombol yang "tertarik" ke arah kursor seperti magnet.
export default function MagneticButton({ children, className = '', strength = 0.35, ...props }) {
  const ref = useRef(null)
  const x = useSpring(useMotionValue(0), { stiffness: 250, damping: 15 })
  const y = useSpring(useMotionValue(0), { stiffness: 250, damping: 15 })

  function onMove(e) {
    const r = ref.current.getBoundingClientRect()
    x.set((e.clientX - (r.left + r.width / 2)) * strength)
    y.set((e.clientY - (r.top + r.height / 2)) * strength)
  }
  function onLeave() {
    x.set(0)
    y.set(0)
  }

  return (
    <motion.button
      ref={ref}
      style={{ x, y }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      whileTap={{ scale: 0.94 }}
      className={`relative rounded-full px-7 py-3 font-semibold transition-colors ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  )
}
