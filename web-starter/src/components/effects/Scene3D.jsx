import { Canvas, useFrame } from '@react-three/fiber'
import { Float, MeshDistortMaterial, Sparkles } from '@react-three/drei'
import { useRef } from 'react'

function Blob() {
  const ref = useRef()
  useFrame(({ pointer }) => {
    // Bola mengikuti arah kursor sedikit
    ref.current.rotation.x += (pointer.y * 0.6 - ref.current.rotation.x) * 0.05
    ref.current.rotation.y += (pointer.x * 0.6 - ref.current.rotation.y) * 0.05
  })
  return (
    <Float speed={2} rotationIntensity={0.6} floatIntensity={1.5}>
      <mesh ref={ref} scale={1.6}>
        <icosahedronGeometry args={[1, 64]} />
        <MeshDistortMaterial color="#8b5cf6" roughness={0.1} metalness={0.6} distort={0.45} speed={2} />
      </mesh>
    </Float>
  )
}

// Adegan 3D dengan React Three Fiber (Three.js versi React).
export default function Scene3D({ className = '' }) {
  return (
    <div className={className}>
      <Canvas camera={{ position: [0, 0, 5], fov: 45 }} dpr={[1, 2]}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[3, 3, 5]} intensity={2} />
        <pointLight position={[-4, -2, -3]} color="#22d3ee" intensity={30} />
        <Blob />
        <Sparkles count={60} scale={6} size={2} speed={0.4} color="#c4b5fd" />
      </Canvas>
    </div>
  )
}
