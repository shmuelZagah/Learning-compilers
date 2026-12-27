import {useEffect, useMemo, useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/**
 * Generates high-density Smart Manufacturing / Compiler Telemetry dashboard CanvasTexture
 * matching the glowing blue-and-amber factory wall monitors in the reference images.
 */
export function createTelemetryDashboardTexture(
  variant: 'pipeline' | 'metrics' | 'blueprint',
  accentColor = '#38bdf8',
  anisotropy = 4,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 288);
  if (ctx) {
    // Deep sapphire glass background
    const bg = ctx.createLinearGradient(0, 0, 512, 288);
    bg.addColorStop(0, '#040b18');
    bg.addColorStop(1, '#081b33');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 288);

    // Subtle CAD grid
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.09;
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 288);
      ctx.stroke();
    }
    for (let y = 0; y < 288; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Outer frame + header bar
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 280);
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.fillRect(6, 6, 500, 34);

    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    const title =
      variant === 'pipeline'
        ? 'COMPILER TELEMETRY · FRONT-END -> IR -> CODEGEN'
        : variant === 'metrics'
          ? 'TOKEN THROUGHPUT & STAGE DIAGNOSTICS'
          : 'SYSTEM SCHEMATIC · AUTOMATED ASSEMBLY';
    ctx.fillText(title, 18, 24);

    // Amber status bar dot
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(472, 16, 20, 14);

    if (variant === 'pipeline') {
      // Left donut gauges
      [
        {cx: 74, cy: 108, pct: 0.78, col: accentColor, lbl: 'LEX'},
        {cx: 74, cy: 208, pct: 0.92, col: '#10b981', lbl: 'AST'},
      ].forEach((g) => {
        ctx.beginPath();
        ctx.arc(g.cx, g.cy, 32, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(g.cx, g.cy, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g.pct);
        ctx.strokeStyle = g.col;
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.font = '800 14px "JetBrains Mono", monospace';
        ctx.fillText(g.lbl, g.cx, g.cy);
      });

      // Center schematic blueprint block diagram
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.strokeRect(142, 68, 210, 120);
      [164, 216, 268, 312].forEach((bx, i) => {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.25)' : 'rgba(245,158,11,0.25)';
        ctx.fillRect(bx, 98, 28, 56);
        ctx.strokeStyle = i % 2 === 0 ? accentColor : '#f59e0b';
        ctx.strokeRect(bx, 98, 28, 56);
        if (i < 3) {
          ctx.beginPath();
          ctx.moveTo(bx + 28, 126);
          ctx.lineTo(bx + 52, 126);
          ctx.stroke();
        }
      });

      // Bottom waveform graph
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 142; x <= 352; x += 6) {
        const wy = 236 - Math.sin((x - 142) * 0.08) * 18 - Math.cos((x - 142) * 0.04) * 10;
        if (x === 142) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      // Right bar histogram
      const heights = [45, 72, 38, 92, 64, 80, 56, 98];
      heights.forEach((bh, i) => {
        ctx.fillStyle = i === 7 ? '#f59e0b' : i % 2 === 0 ? accentColor : '#10b981';
        ctx.fillRect(378 + i * 14, 250 - bh, 9, bh);
      });
    } else if (variant === 'metrics') {
      // Multi-series curve panel
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      ctx.fillRect(20, 56, 290, 108);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const px = 28 + i * 11.4;
        const py = 136 - Math.sin(i * 0.55) * 26 - (i * 1.4);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Right horizontal stage bars
      ['LEX', 'SYN', 'SEM', 'IR', 'OPT', 'GEN'].forEach((lbl, idx) => {
        const by = 60 + idx * 34;
        const pct = [0.92, 0.84, 0.76, 0.88, 0.65, 0.95][idx]!;
        ctx.fillStyle = '#bae6fd';
        ctx.textAlign = 'left';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText(lbl, 330, by + 10);
        ctx.fillStyle = 'rgba(148,163,184,0.2)';
        ctx.fillRect(372, by + 2, 120, 16);
        ctx.fillStyle = idx === 4 ? '#f59e0b' : accentColor;
        ctx.fillRect(372, by + 2, 120 * pct, 16);
      });

      // Lower bar matrix
      for (let i = 0; i < 14; i++) {
        const h = 24 + ((i * 37) % 68);
        ctx.fillStyle = i % 3 === 0 ? '#f59e0b' : '#38bdf8';
        ctx.fillRect(24 + i * 20, 264 - h, 13, h);
      }
    } else {
      // Blueprint isometric-style schematic
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 58, 280, 198);
      ctx.beginPath();
      ctx.moveTo(64, 175);
      ctx.lineTo(164, 118);
      ctx.lineTo(264, 175);
      ctx.lineTo(164, 232);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56,189,248,0.16)';
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(64, 135);
      ctx.lineTo(164, 78);
      ctx.lineTo(264, 135);
      ctx.lineTo(164, 192);
      ctx.closePath();
      ctx.fillStyle = 'rgba(245,158,11,0.14)';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();

      // Vertical connector struts
      [
        [64, 135, 175],
        [164, 78, 118],
        [264, 135, 175],
        [164, 192, 232],
      ].forEach(([x, y1, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x!, y1!);
        ctx.lineTo(x!, y2!);
        ctx.strokeStyle = '#7dd3fc';
        ctx.stroke();
      });

      // Right spec list
      [
        'PIPELINE : ACTIVE',
        'CYCLES   : 04218',
        'STAGES   : 06/06',
        'ERRORS   : 00000',
        'ROBOTICS : SYNCED',
      ].forEach((row, i) => {
        ctx.fillStyle = i === 4 ? '#6ee7b7' : '#bae6fd';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText(row, 326, 86 + i * 32);
      });
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Diagonal amber-and-obsidian industrial floor safety hazard stripe tape.
 */
export function createHazardStripeTexture(anisotropy = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#d97706';
    for (let x = -64; x < 320; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 32, 64);
      ctx.lineTo(x + 56, 0);
      ctx.lineTo(x + 24, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Articulated 6-part Industrial Robotic Arm inspired by the user's Smart Manufacturing references.
 * Gently sweeps its shoulder/elbow/wrist joints using direct ref mutation (zero React re-renders).
 */
export function RoboticArm3D({
  position,
  rotationY = 0,
  accentColor = '#38bdf8',
  phaseOffset = 0,
  reducedMotion = false,
  scale = 1,
}: {
  position: [number, number, number];
  rotationY?: number;
  accentColor?: string;
  phaseOffset?: number;
  reducedMotion?: boolean;
  scale?: number;
}) {
  const turretRef = useRef<THREE.Group>(null);
  const boomRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime + phaseOffset;
    if (turretRef.current) turretRef.current.rotation.y = Math.sin(t * 0.65) * 0.36;
    if (boomRef.current) boomRef.current.rotation.z = -0.22 + Math.sin(t * 0.95) * 0.14;
    if (armRef.current) armRef.current.rotation.z = 0.72 + Math.cos(t * 1.1) * 0.18;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Heavy bolted cylindrical base plinth */}
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 0.28, 18]} />
        <meshStandardMaterial color="#0b1120" roughness={0.5} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0.29, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.025, 8, 28]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.15} />
      </mesh>

      {/* Rotating turret waist */}
      <group ref={turretRef} position={[0, 0.3, 0]}>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.26, 0.34, 0.48, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.34} metalness={0.82} />
        </mesh>

        {/* Shoulder joint housing + articulated lower boom */}
        <group ref={boomRef} position={[0, 0.48, 0]} rotation={[0, 0, -0.22]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.42, 16]} />
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.82} />
          </mesh>
          <mesh position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.16, 0.02, 8, 24]} />
            <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.1} />
          </mesh>
          {/* Lower boom strut */}
          <mesh position={[0, 0.62, 0]}>
            <boxGeometry args={[0.2, 1.24, 0.22]} />
            <meshStandardMaterial color="#64748b" roughness={0.28} metalness={0.86} />
          </mesh>
          {/* Amber caution stripe collar */}
          <mesh position={[0, 0.96, 0]}>
            <boxGeometry args={[0.22, 0.1, 0.24]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.32} metalness={0.65} />
          </mesh>

          {/* Elbow servo + upper articulated forearm */}
          <group ref={armRef} position={[0, 1.22, 0]} rotation={[0, 0, 0.72]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.15, 0.15, 0.34, 16]} />
              <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.84} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.18]}>
              <torusGeometry args={[0.12, 0.018, 8, 20]} />
              <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.25} />
            </mesh>
            {/* Forearm boom */}
            <mesh position={[0, 0.48, 0]}>
              <boxGeometry args={[0.14, 0.96, 0.16]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.24} metalness={0.88} />
            </mesh>
            {/* Precision dual-prong emitter claw */}
            <group position={[0, 0.98, 0]}>
              <mesh>
                <cylinderGeometry args={[0.09, 0.12, 0.16, 12]} />
                <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.8} />
              </mesh>
              <mesh position={[0, 0.12, -0.07]}>
                <boxGeometry args={[0.04, 0.18, 0.03]} />
                <meshStandardMaterial color="#c9963e" roughness={0.25} metalness={0.92} />
              </mesh>
              <mesh position={[0, 0.12, 0.07]}>
                <boxGeometry args={[0.04, 0.18, 0.03]} />
                <meshStandardMaterial color="#c9963e" roughness={0.25} metalness={0.92} />
              </mesh>
              <mesh position={[0, 0.12, 0]}>
                <sphereGeometry args={[0.045, 10, 10]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={accentColor}
                  emissiveIntensity={1.5}
                />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * Translucent glowing cyan CAD Holographic Blueprint panel floating above the assembly line!
 * Directly inspired by Image 4 of the user's attached references.
 */
export function FloatingHoloPanel3D({
  position,
  rotationY = 0,
  width = 2.6,
  height = 1.45,
  variant = 'blueprint',
  accentColor = '#38bdf8',
  anisotropy = 4,
}: {
  position: [number, number, number];
  rotationY?: number;
  width?: number;
  height?: number;
  variant?: 'pipeline' | 'metrics' | 'blueprint';
  accentColor?: string;
  anisotropy?: number;
}) {
  const tex = useMemo(
    () => createTelemetryDashboardTexture(variant, accentColor, anisotropy),
    [variant, accentColor, anisotropy],
  );
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          map={tex}
          emissiveMap={tex}
          emissive="#ffffff"
          emissiveIntensity={0.95}
          transparent
          opacity={0.76}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Hairline glowing top & bottom brackets */}
      <mesh position={[0, height / 2 + 0.025, 0]}>
        <boxGeometry args={[width + 0.08, 0.035, 0.03]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[0, -height / 2 - 0.025, 0]}>
        <boxGeometry args={[width * 0.68, 0.03, 0.03]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.0} />
      </mesh>
    </group>
  );
}

/**
 * Overhead industrial ceiling pipe truss, silver coolant pipes & cable tray
 * matching Images 2 and 6.
 */
export function OverheadPipeTruss3D({
  x,
  y,
  z,
  length,
  axis = 'z',
  accentColor = '#38bdf8',
}: {
  x: number;
  y: number;
  z: number;
  length: number;
  axis?: 'x' | 'z';
  accentColor?: string;
}) {
  const rotY = axis === 'x' ? Math.PI / 2 : 0;
  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]}>
      {/* Main dark steel cable tray girder */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.42, 0.16, length]} />
        <meshStandardMaterial color="#0b1120" roughness={0.44} metalness={0.82} />
      </mesh>
      {/* Twin brushed steel coolant pipes flanking the truss */}
      <mesh position={[-0.32, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.055, 0.055, length, 10]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.9} />
      </mesh>
      <mesh position={[0.32, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.055, 0.055, length, 10]} />
        <meshStandardMaterial color="#64748b" roughness={0.32} metalness={0.88} />
      </mesh>
      {/* Subtle underside emissive light tube */}
      <mesh position={[0, -0.09, 0]}>
        <boxGeometry args={[0.08, 0.03, length * 0.85]} />
        <meshStandardMaterial
          color="#e0f2fe"
          emissive={accentColor}
          emissiveIntensity={0.85}
        />
      </mesh>
    </group>
  );
}

/**
 * Flanking retro-futuristic computer console bay rows lining the wide 8m main corridor (Image 6).
 */
export function CorridorConsoleBank3D({
  x,
  zStart,
  zEnd,
  side,
  accentColor = '#38bdf8',
  anisotropy = 4,
}: {
  x: number;
  zStart: number;
  zEnd: number;
  side: 1 | -1;
  accentColor?: string;
  anisotropy?: number;
}) {
  const tex = useMemo(
    () => createTelemetryDashboardTexture('metrics', accentColor, anisotropy),
    [accentColor, anisotropy],
  );
  useEffect(() => () => tex.dispose(), [tex]);

  const count = Math.max(1, Math.floor(Math.abs(zEnd - zStart) / 1.8));
  const items = useMemo(
    () =>
      Array.from({length: count}, (_, i) => {
        const t = count === 1 ? 0.5 : (i + 0.5) / count;
        return zStart + (zEnd - zStart) * t;
      }),
    [count, zStart, zEnd],
  );
  const faceYaw = side === 1 ? -Math.PI / 2 : Math.PI / 2;

  return (
    <group>
      {items.map((cz) => (
        <group key={cz} position={[x, 0, cz]} rotation={[0, faceYaw, 0]}>
          {/* Desk cabinet base */}
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[1.25, 0.84, 0.62]} />
            <meshStandardMaterial color="#131e33" roughness={0.48} metalness={0.72} />
          </mesh>
          {/* Brass desktop rim */}
          <mesh position={[0, 0.86, 0.04]}>
            <boxGeometry args={[1.3, 0.04, 0.72]} />
            <meshStandardMaterial color="#c9963e" roughness={0.26} metalness={0.88} />
          </mesh>
          {/* Tilted console monitor hood */}
          <mesh position={[0, 1.18, -0.08]} rotation={[-0.22, 0, 0]}>
            <boxGeometry args={[0.98, 0.58, 0.14]} />
            <meshStandardMaterial color="#0b1120" roughness={0.38} metalness={0.8} />
          </mesh>
          {/* Illuminated telemetry CRT/LCD display */}
          <mesh position={[0, 1.18, -0.005]} rotation={[-0.22, 0, 0]}>
            <planeGeometry args={[0.88, 0.48]} />
            <meshStandardMaterial
              map={tex}
              emissiveMap={tex}
              emissive="#ffffff"
              emissiveIntensity={0.82}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Safety floor hazard stripe band running beside conveyor zones (Images 2 & 4).
 */
export function FloorHazardStripe3D({
  x,
  z,
  length,
  width = 0.22,
  axis = 'x',
  anisotropy = 4,
}: {
  x: number;
  z: number;
  length: number;
  width?: number;
  axis?: 'x' | 'z';
  anisotropy?: number;
}) {
  const tex = useMemo(() => {
    const t = createHazardStripeTexture(anisotropy);
    t.repeat.set(Math.max(1, Math.round(length / 1.2)), 1);
    return t;
  }, [anisotropy, length]);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <mesh
      position={[x, 0.009, z]}
      rotation={[-Math.PI / 2, 0, axis === 'z' ? Math.PI / 2 : 0]}
    >
      <planeGeometry args={[length, width]} />
      <meshStandardMaterial map={tex} roughness={0.62} metalness={0.18} />
    </mesh>
  );
}
