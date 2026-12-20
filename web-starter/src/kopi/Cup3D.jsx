import { Canvas, useFrame } from '@react-three/fiber'
import { Float } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

// Cangkir dibuat dari LatheGeometry: profil 2D yang diputar 360°.
function Cup() {
  const g = useRef()
  const profile = useMemo(
    () =>
      [
        [0, 0], [0.62, 0], [0.7, 0.05], [0.82, 0.6], [0.95, 1.25], [0.98, 1.3],
        [0.9, 1.3], [0.86, 1.2], [0.74, 0.62], [0.62, 0.14], [0, 0.14],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    [],
  )
  useFrame(({ pointer }, dt) => {
    g.current.rotation.y += dt * 0.35
    g.current.rotation.x += (pointer.y * 0.25 - g.current.rotation.x) * 0.05
  })
  return (
    <group ref={g} position={[0, -0.55, 0]}>
      <mesh castShadow>
        <latheGeometry args={[profile, 64]} />
        <meshStandardMaterial color="#fbf6ea" roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      {/* kopi di dalam */}
      <mesh position={[0, 1.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.86, 48]} />
        <meshStandardMaterial color="#3b1d0e" roughness={0.2} />
      </mesh>
      {/* gagang */}
      <mesh position={[0.98, 0.68, 0]} rotation={[0, 0, -0.1]}>
        <torusGeometry args={[0.3, 0.07, 16, 32, Math.PI * 1.4]} />
        <meshStandardMaterial color="#fbf6ea" roughness={0.35} />
      </mesh>
      {/* tatakan */}
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[1.45, 1.25, 0.08, 64]} />
        <meshStandardMaterial color="#f4b81c" roughness={0.5} />
      </mesh>
    </group>
  )
}

function Bean({ position, speed }) {
  const ref = useRef()
  useFrame((_, dt) => {
    ref.current.rotation.x += dt * speed
    ref.current.rotation.z += dt * speed * 0.6
  })
  return (
    <Float speed={speed * 2} floatIntensity={2}>
      <group ref={ref} position={position} scale={[0.18, 0.13, 0.24]}>
        <mesh>
          <sphereGeometry args={[1, 24, 24]} />
          <meshStandardMaterial color="#5a2e14" roughness={0.45} />
        </mesh>
        {/* garis tengah biji kopi */}
        <mesh position={[0, 1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.12, 1, 0.05]}>
          <cylinderGeometry args={[1, 1, 1.9, 8]} />
          <meshStandardMaterial color="#2a1206" />
        </mesh>
      </group>
    </Float>
  )
}

function Steam() {
  const pts = useRef()
  const count = 80
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      a[i * 3] = (Math.random() - 0.5) * 0.8
      a[i * 3 + 1] = Math.random() * 1.6
      a[i * 3 + 2] = (Math.random() - 0.5) * 0.8
    }
    return a
  }, [])
  useFrame((state, dt) => {
    const p = pts.current.geometry.attributes.position
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) + dt * 0.35
      if (y > 1.6) y = 0
      p.setY(i, y)
      p.setX(i, p.getX(i) + Math.sin(state.clock.elapsedTime * 2 + i) * 0.002)
    }
    p.needsUpdate = true
  })
  return (
    <points ref={pts} position={[0, 0.7, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.06} color="#fbf6ea" transparent opacity={0.45} depthWrite={false} />
    </points>
  )
}

export default function Cup3D({ className = '' }) {
  const beans = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({
      position: [Math.cos(i * 0.7) * (2 + (i % 3) * 0.4), Math.sin(i * 1.3) * 1.4, Math.sin(i) * 1.2 - 0.6],
      speed: 0.4 + (i % 4) * 0.2,
    })),
    [],
  )
  return (
    <div className={className}>
      <Canvas camera={{ position: [0, 1.2, 5.2], fov: 40 }} dpr={[1, 2]}>
        <ambientLight intensity={0.55} />
        <directionalLight position={[3, 5, 4]} intensity={2.2} color="#fff1d0" />
        <pointLight position={[-3, 1, 2]} intensity={18} color="#ff5a36" />
        <Float speed={1.4} rotationIntensity={0.3} floatIntensity={0.6}>
          <Cup />
          <Steam />
        </Float>
        {beans.map((b, i) => (
          <Bean key={i} {...b} />
        ))}
      </Canvas>
    </div>
  )
}
