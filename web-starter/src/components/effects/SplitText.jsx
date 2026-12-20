import { motion } from 'motion/react'

// Setiap huruf muncul satu-satu (stagger) memakai Motion.
export default function SplitText({ text, className = '', delay = 0 }) {
  const words = text.split(' ')
  let i = 0
  return (
    <span className={className} aria-label={text}>
      {words.map((word, w) => (
        <span key={w} className="inline-block whitespace-nowrap" aria-hidden>
          {[...word].map((ch) => {
            const idx = i++
            return (
              <motion.span
                key={idx}
                className="inline-block"
                initial={{ opacity: 0, y: 40, rotateX: -90, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
                transition={{ delay: delay + idx * 0.035, type: 'spring', stiffness: 200, damping: 18 }}
              >
                {ch}
              </motion.span>
            )
          })}
          {w < words.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </span>
  )
}
