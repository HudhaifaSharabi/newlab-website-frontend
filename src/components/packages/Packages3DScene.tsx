"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface HelixProps {
  isDark: boolean;
}

function DNAHelixSculpture({ isDark }: HelixProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const mouseRef = useRef({ x: 0, y: 0 });

  // Track mouse globally across the viewport so the 3D helix always reacts smoothly
  // even when the cursor is over text or buttons
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      mouseRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  // Precompute double helix geometry once
  const { strandA, strandB, rungs, ambientOrbs } = useMemo(() => {
    const count = 20;
    const height = 6.8;
    const radius = 1.2;
    const turns = 2.0;

    const a: [number, number, number][] = [];
    const b: [number, number, number][] = [];
    const r: { pos: [number, number, number]; rotY: number; len: number }[] = [];

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const y = (t - 0.5) * height;
      const angle = t * Math.PI * 2 * turns;

      a.push([Math.cos(angle) * radius, y, Math.sin(angle) * radius]);
      b.push([
        Math.cos(angle + Math.PI) * radius,
        y,
        Math.sin(angle + Math.PI) * radius,
      ]);

      if (i % 2 === 0) {
        r.push({ pos: [0, y, 0], rotY: -angle, len: radius * 2 });
      }
    }

    const orbs = [
      { pos: [-2.3, 1.7, -1.0] as [number, number, number], scale: 0.32, crimson: false },
      { pos: [2.4, -1.3, -0.7] as [number, number, number], scale: 0.28, crimson: true },
      { pos: [-2.0, -1.9, 0.6] as [number, number, number], scale: 0.22, crimson: false },
      { pos: [2.1, 2.0, -1.2] as [number, number, number], scale: 0.24, crimson: false },
      { pos: [1.5, 0.2, 1.4] as [number, number, number], scale: 0.16, crimson: true },
    ];

    return { strandA: a, strandB: b, rungs: r, ambientOrbs: orbs };
  }, []);

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;

    const mx = mouseRef.current.x;
    const my = mouseRef.current.y;
    const t = state.clock.elapsedTime;

    // Gentle floating motion + responsive mouse-reactive tilt, spin, and shift
    g.position.y = THREE.MathUtils.lerp(g.position.y, Math.sin(t * 1.1) * 0.22 + my * 0.35, 0.06);
    g.position.x = THREE.MathUtils.lerp(g.position.x, mx * 0.45, 0.06);

    g.rotation.y += delta * 0.28 + mx * delta * 0.35;
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, 0.12 - my * 0.38, 0.07);
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, -0.24 - mx * 0.25, 0.07);

    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.18;
    }
  });

  const primaryColor = isDark ? "#38bdf8" : "#1a658d";
  const secondaryColor = isDark ? "#cbd5e1" : "#0f3d57";
  const accentColor = "#b9292f";
  const rungColor = isDark ? "#64748b" : "#94a3b8";

  return (
    <group ref={groupRef} rotation={[0.12, 0, -0.24]} scale={1.05}>
      {/* Strand A */}
      {strandA.map((pos, idx) => (
        <mesh key={`a-${idx}`} position={pos}>
          <sphereGeometry args={[idx % 4 === 0 ? 0.17 : 0.13, 20, 20]} />
          <meshPhysicalMaterial
            color={idx % 5 === 0 ? accentColor : primaryColor}
            roughness={0.14}
            metalness={0.22}
            clearcoat={1}
            clearcoatRoughness={0.08}
          />
        </mesh>
      ))}

      {/* Strand B */}
      {strandB.map((pos, idx) => (
        <mesh key={`b-${idx}`} position={pos}>
          <sphereGeometry args={[idx % 4 === 2 ? 0.17 : 0.12, 20, 20]} />
          <meshPhysicalMaterial
            color={idx % 6 === 1 ? accentColor : secondaryColor}
            roughness={0.16}
            metalness={0.28}
            clearcoat={0.95}
            clearcoatRoughness={0.1}
          />
        </mesh>
      ))}

      {/* Connecting Molecular Rungs */}
      {rungs.map((rung, idx) => (
        <mesh
          key={`r-${idx}`}
          position={rung.pos}
          rotation={[0, rung.rotY, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.024, 0.024, rung.len, 8]} />
          <meshStandardMaterial
            color={rungColor}
            roughness={0.3}
            metalness={0.45}
            transparent
            opacity={0.5}
          />
        </mesh>
      ))}

      {/* Orbital Ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 2.3, 0.3, 0]}>
        <torusGeometry args={[2.1, 0.012, 12, 72]} />
        <meshStandardMaterial
          color={primaryColor}
          transparent
          opacity={0.35}
          metalness={0.5}
          roughness={0.25}
        />
      </mesh>

      {/* Glossy Floating Biomarker Orbs (no heavy transmission pass -> instant 60fps) */}
      {ambientOrbs.map((orb, idx) => (
        <mesh key={`orb-${idx}`} position={orb.pos} scale={orb.scale}>
          <sphereGeometry args={[1, 20, 20]} />
          <meshPhysicalMaterial
            color={orb.crimson ? accentColor : primaryColor}
            roughness={0.1}
            metalness={0.18}
            clearcoat={1}
            clearcoatRoughness={0.05}
            transparent
            opacity={0.88}
          />
        </mesh>
      ))}
    </group>
  );
}

export default function Packages3DScene({ isDark }: { isDark: boolean }) {
  return (
    <div className="h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 7.6], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        {/* Pure local studio lighting -> renders immediately with ZERO external HDRI download */}
        <hemisphereLight
          color={isDark ? "#7dd3fc" : "#e0f2fe"}
          groundColor={isDark ? "#0f172a" : "#cbd5e1"}
          intensity={isDark ? 0.9 : 1.1}
        />
        <ambientLight intensity={isDark ? 0.45 : 0.65} />
        <directionalLight position={[6, 8, 6]} intensity={1.6} color="#ffffff" />
        <directionalLight position={[-6, -4, 4]} intensity={0.9} color="#38bdf8" />
        <pointLight position={[3, -3, 4]} intensity={1.1} color="#b9292f" />
        <DNAHelixSculpture isDark={isDark} />
      </Canvas>
    </div>
  );
}
