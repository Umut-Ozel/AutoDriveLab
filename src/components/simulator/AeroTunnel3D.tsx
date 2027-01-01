'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Pause, Play } from 'lucide-react';
import type { Dictionary } from '@/i18n/get-dictionary';
import type { AeroResult } from '@/lib/physics/aero';

interface AeroTunnel3DProps {
  result: AeroResult;
  dict: Dictionary['simulator']['aero']['views'];
  speedUnit: string;
  preview?: boolean;
}

type CameraPreset = '34' | 'side' | 'top';

const CAMERA_TARGETS: Record<
  CameraPreset,
  { pos: [number, number, number]; look: [number, number, number] }
> = {
  '34': { pos: [4.6, 2.15, 4.35], look: [0.1, 0.55, 0] },
  side: { pos: [0.05, 1.05, 5.9], look: [0.05, 0.58, 0] },
  top: { pos: [0.2, 6.9, 0.01], look: [0.2, 0.35, 0] },
};

/**
 * Generates an extruded sleek side-profile silhouette matching all 6 vehicle segments.
 */
function buildBodyShape(
  length: number,
  height: number,
  segment: AeroResult['segment']
): THREE.Shape {
  const halfL = length * 0.5;
  const floorY = 0.22;
  const beltY = segment === 'suv' ? height * 0.58 : height * 0.52;
  const roofY = height;

  const s = new THREE.Shape();
  // Car faces -X (front at -halfL, rear at +halfL) so wind flows along +X
  s.moveTo(-halfL, floorY + 0.05);
  s.lineTo(-halfL + 0.14, floorY + 0.28);

  if (segment === 'supercar') {
    s.lineTo(-halfL * 0.42, beltY * 0.92);
    s.lineTo(-halfL * 0.04, roofY);
    s.lineTo(halfL * 0.35, roofY * 0.94);
    s.lineTo(halfL * 0.88, beltY * 1.05);
    s.lineTo(halfL, beltY * 0.84);
  } else if (segment === 'suv') {
    s.lineTo(-halfL * 0.48, beltY * 0.98);
    s.lineTo(-halfL * 0.18, roofY);
    s.lineTo(halfL * 0.72, roofY * 0.97);
    s.lineTo(halfL * 0.96, beltY * 1.02);
    s.lineTo(halfL, floorY + 0.2);
  } else if (segment === 'hatchback') {
    // Compact hatchback with steep rear hatch
    s.lineTo(-halfL * 0.48, beltY * 0.96);
    s.lineTo(-halfL * 0.12, roofY);
    s.lineTo(halfL * 0.62, roofY * 0.97);
    s.lineTo(halfL * 0.94, beltY * 0.96);
    s.lineTo(halfL, floorY + 0.18);
  } else if (segment === 'wagon') {
    // Long-roof performance wagon / Avant / Touring
    s.lineTo(-halfL * 0.45, beltY * 0.95);
    s.lineTo(-halfL * 0.14, roofY);
    s.lineTo(halfL * 0.68, roofY * 0.96);
    s.lineTo(halfL * 0.95, beltY * 0.98);
    s.lineTo(halfL, floorY + 0.18);
  } else if (segment === 'sedan') {
    s.lineTo(-halfL * 0.46, beltY * 0.95);
    s.lineTo(-halfL * 0.12, roofY);
    s.lineTo(halfL * 0.36, roofY * 0.98);
    s.lineTo(halfL * 0.76, beltY * 1.06);
    s.lineTo(halfL, beltY * 0.88);
  } else {
    // Coupe / GT
    s.lineTo(-halfL * 0.44, beltY * 0.94);
    s.lineTo(-halfL * 0.08, roofY);
    s.lineTo(halfL * 0.32, roofY * 0.96);
    s.lineTo(halfL * 0.82, beltY * 1.04);
    s.lineTo(halfL, beltY * 0.85);
  }

  s.lineTo(halfL, floorY + 0.08);
  s.lineTo(halfL - 0.12, floorY);
  s.lineTo(-halfL + 0.12, floorY);
  s.closePath();

  return s;
}

/**
 * Evaluates approximate upper surface height Y at longitudinal coordinate X for streamlines.
 */
function profileHeightAtX(
  x: number,
  halfL: number,
  height: number,
  segment: AeroResult['segment']
): number {
  if (x < -halfL - 0.45 || x > halfL + 0.35) {
    return 0;
  }
  const u = (x + halfL) / (2 * halfL); // 0 at nose, 1 at tail
  if (u <= 0) {
    return Math.max(0, (1 + u / 0.22) * height * 0.24);
  }
  if (u >= 1) {
    return Math.max(0, (1 - (u - 1) / 0.25) * height * 0.45);
  }

  if (segment === 'suv' || segment === 'wagon' || segment === 'hatchback') {
    if (u < 0.28) return height * (0.3 + (u / 0.28) * 0.32);
    if (u < 0.42) return height * (0.62 + ((u - 0.28) / 0.14) * 0.38);
    if (u < 0.86) return height * 1.0;
    return height * (1.0 - ((u - 0.86) / 0.14) * 0.38);
  }

  // Smooth aerodynamic coupe / supercar / sedan canopy curve
  if (u < 0.28) return height * (0.24 + (u / 0.28) * 0.32);
  if (u < 0.48) return height * (0.56 + ((u - 0.28) / 0.2) * 0.44);
  if (u < 0.68) return height * (1.0 - ((u - 0.48) / 0.2) * 0.08);
  return height * (0.92 - ((u - 0.68) / 0.32) * 0.34);
}

export function AeroTunnel3D({
  result,
  dict,
  speedUnit,
  preview = false,
}: AeroTunnel3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('34');
  const [playing, setPlaying] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  // Live mutable refs read inside the WebGL animation loop without recreating scene
  const liveRef = useRef({
    result,
    cameraPreset,
    playing,
  });

  useEffect(() => {
    liveRef.current.result = result;
  }, [result]);

  useEffect(() => {
    liveRef.current.cameraPreset = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    liveRef.current.playing = playing;
  }, [playing]);

  // Rebuild car chassis only when vehicle segment / dimensions change
  const chassisKey = `${result.segment}-${result.dimensionsMm.length}-${result.dimensionsMm.width}-${result.dimensionsMm.height}-${result.dimensionsMm.wheelbase}`;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(180, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B0B0D');
    scene.fog = new THREE.Fog('#0B0B0D', 9.5, 22);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    const initCam = CAMERA_TARGETS[liveRef.current.cameraPreset];
    camera.position.set(...initCam.pos);
    camera.lookAt(...initCam.look);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, preview ? 1.5 : 2)
    );
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Track disposable geometries & materials
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Lighting
    scene.add(new THREE.AmbientLight(0xd4d4d8, 0.75));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(4, 8, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.8);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);
    const redAccentLight = new THREE.PointLight(0xdc2626, 1.2, 8);
    redAccentLight.position.set(3.2, 0.8, 0);
    scene.add(redAccentLight);

    // --- 1. Rolling 3D Perspective Telemetry Road / Grid ---
    const roadGroup = new THREE.Group();
    scene.add(roadGroup);

    const floorGeo = trackGeo(new THREE.PlaneGeometry(36, 18));
    const floorMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#0E0E12' })
    );
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.005;
    roadGroup.add(floorMesh);

    // Longitudinal static lane lines (Z fixed, along X)
    const longLineMat = trackMat(
      new THREE.LineBasicMaterial({
        color: '#27272A',
        transparent: true,
        opacity: 0.75,
      })
    );
    for (let z = -6; z <= 6; z += 0.8) {
      const pts = [new THREE.Vector3(-16, 0, z), new THREE.Vector3(16, 0, z)];
      const g = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      roadGroup.add(new THREE.Line(g, longLineMat));
    }

    // Transverse rolling grid lines (scroll along +X with car speed)
    const transLines: THREE.Line[] = [];
    const transLineMat = trackMat(
      new THREE.LineBasicMaterial({
        color: '#3F3F46',
        transparent: true,
        opacity: 0.65,
      })
    );
    const gridSpacing = 1.0;
    const gridCount = 28;
    const gridSpan = gridSpacing * gridCount;
    for (let i = 0; i < gridCount; i++) {
      const xPos = -gridSpan / 2 + i * gridSpacing;
      const pts = [new THREE.Vector3(0, 0, -6), new THREE.Vector3(0, 0, 6)];
      const g = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
      const line = new THREE.Line(g, transLineMat);
      line.position.x = xPos;
      transLines.push(line);
      roadGroup.add(line);
    }

    // --- 2. Procedural 3D Wireframe + Translucent Dark Vehicle Chassis ---
    const { dimensionsMm, segment } = liveRef.current.result;
    const scale = 1 / 1000; // mm -> meters
    const carLen = dimensionsMm.length * scale;
    const carWid = dimensionsMm.width * scale;
    const carHgt = dimensionsMm.height * scale;
    const carWb = dimensionsMm.wheelbase * scale;
    const halfL = carLen * 0.5;
    const halfW = carWid * 0.5;

    const carGroup = new THREE.Group();
    scene.add(carGroup);

    const bodyShape = buildBodyShape(carLen, carHgt, segment);
    const bodyDepth = carWid * 0.92;
    const bodyGeo = trackGeo(
      new THREE.ExtrudeGeometry(bodyShape, {
        depth: bodyDepth,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.055,
        bevelThickness: 0.055,
      })
    );
    bodyGeo.translate(0, 0, -bodyDepth / 2);

    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#141418',
        metalness: 0.65,
        roughness: 0.35,
        transparent: true,
        opacity: 0.78,
      })
    );
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    carGroup.add(bodyMesh);

    const bodyEdges = trackGeo(new THREE.EdgesGeometry(bodyGeo, 16));
    const bodyWireMat = trackMat(
      new THREE.LineBasicMaterial({
        color: '#E4E4E7',
        transparent: true,
        opacity: 0.72,
      })
    );
    carGroup.add(new THREE.LineSegments(bodyEdges, bodyWireMat));

    // LED Headlight bar (front = -halfL) & Taillight bar (rear = +halfL)
    const headGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.05, carWid * 0.76));
    const headMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E0F2FE' }));
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.position.set(-halfL + 0.06, 0.44, 0);
    carGroup.add(headMesh);

    const tailGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.055, carWid * 0.8));
    const tailMat = trackMat(new THREE.MeshBasicMaterial({ color: '#DC2626' }));
    const tailMesh = new THREE.Mesh(tailGeo, tailMat);
    tailMesh.position.set(halfL - 0.02, carHgt * 0.56, 0);
    carGroup.add(tailMesh);

    // Active Rear Aero Wing (pitches visually by aeroPackage)
    const wingGroup = new THREE.Group();
    wingGroup.position.set(halfL - 0.16, carHgt * 0.78, 0);
    const wingBladeGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.032, carWid * 0.86));
    const wingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1F1F24',
        metalness: 0.7,
        roughness: 0.3,
      })
    );
    const wingBlade = new THREE.Mesh(wingBladeGeo, wingMat);
    const wingEdges = trackGeo(new THREE.EdgesGeometry(wingBladeGeo));
    const wingWireMat = trackMat(
      new THREE.LineBasicMaterial({ color: '#DC2626', transparent: true, opacity: 0.9 })
    );
    wingBlade.add(new THREE.LineSegments(wingEdges, wingWireMat));
    wingGroup.add(wingBlade);

    // Wing pylons
    const pylonGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.2, 0.024));
    for (const zSign of [-1, 1]) {
      const pylon = new THREE.Mesh(pylonGeo, wingMat);
      pylon.position.set(-0.02, -0.1, zSign * carWid * 0.26);
      carGroup.add(
        (() => {
          const g = new THREE.Group();
          g.position.set(halfL - 0.16, carHgt * 0.78, 0);
          g.add(pylon);
          return g;
        })()
      );
    }
    carGroup.add(wingGroup);

    // 4 Rotating 3D Wireframe Wheels
    const wheelRadius = 0.34;
    const wheelWidth = 0.26;
    const wheelGeo = trackGeo(
      new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 18, 1)
    );
    wheelGeo.rotateX(Math.PI / 2);
    const wheelEdgeGeo = trackGeo(new THREE.EdgesGeometry(wheelGeo, 12));
    const wheelCoreMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#0E0E11', transparent: true, opacity: 0.9 })
    );
    const wheelWireMat = trackMat(
      new THREE.LineBasicMaterial({ color: '#A1A1AA', transparent: true, opacity: 0.85 })
    );
    const spokeGeo = trackGeo(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-wheelRadius * 0.85, 0, wheelWidth * 0.51),
        new THREE.Vector3(wheelRadius * 0.85, 0, wheelWidth * 0.51),
        new THREE.Vector3(0, -wheelRadius * 0.85, wheelWidth * 0.51),
        new THREE.Vector3(0, wheelRadius * 0.85, wheelWidth * 0.51),
      ])
    );
    const spokeMat = trackMat(new THREE.LineBasicMaterial({ color: '#DC2626' }));

    const wheels: THREE.Group[] = [];
    const wheelXPositions = [-carWb * 0.5, carWb * 0.5];
    const wheelZPositions = [-halfW + 0.08, halfW - 0.08];
    for (const wx of wheelXPositions) {
      for (const wz of wheelZPositions) {
        const wGroup = new THREE.Group();
        wGroup.position.set(wx, wheelRadius, wz);
        wGroup.add(new THREE.Mesh(wheelGeo, wheelCoreMat));
        wGroup.add(new THREE.LineSegments(wheelEdgeGeo, wheelWireMat));
        const spokes = new THREE.LineSegments(spokeGeo, spokeMat);
        if (wz < 0) spokes.scale.z = -1;
        wGroup.add(spokes);
        wheels.push(wGroup);
        carGroup.add(wGroup);
      }
    }

    // --- 3. 3D CFD Airflow Streamlines & Moving Pulse Particles ---
    const streamlineCount = 15;
    const segmentsPerLine = 34;
    const xStart = -halfL - 2.6;
    const xEnd = halfL + 3.4;

    interface StreamlineSpec {
      zBase: number;
      yBase: number;
      phase: number;
      line: THREE.Line;
      positions: Float32Array;
      mat: THREE.LineBasicMaterial;
      pulse: THREE.Mesh;
    }

    const streamlines: StreamlineSpec[] = [];
    const pulseGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 8));

    const zLanes = [-0.72, -0.36, 0, 0.36, 0.72];
    const yLayers = [0.24, 0.56, 0.92];

    let sIdx = 0;
    for (const zFrac of zLanes) {
      for (const yFrac of yLayers) {
        if (sIdx >= streamlineCount) break;
        const zBase = zFrac * halfW;
        const yBase = 0.25 + yFrac * carHgt * 0.85;
        const positions = new Float32Array(segmentsPerLine * 3);
        const geo = trackGeo(new THREE.BufferGeometry());
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const mat = trackMat(
          new THREE.LineBasicMaterial({
            color: '#38BDF8',
            transparent: true,
            opacity: zFrac === 0 ? 0.75 : 0.48,
          })
        );
        const line = new THREE.Line(geo, mat);
        scene.add(line);

        const pulseMat = trackMat(new THREE.MeshBasicMaterial({ color: '#E0F2FE' }));
        const pulse = new THREE.Mesh(pulseGeo, pulseMat);
        scene.add(pulse);

        streamlines.push({
          zBase,
          yBase,
          phase: (sIdx * 0.37) % 1,
          line,
          positions,
          mat,
          pulse,
        });
        sIdx++;
      }
    }

    // --- 4. 3D Force Vectors (Red Drag Arrow & Blue Downforce Arrows) ---
    const dragArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(-halfL - 0.15, carHgt * 0.55, 0),
      1.0,
      0xdc2626,
      0.28,
      0.16
    );
    scene.add(dragArrow);

    const frontDownArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(-carWb * 0.45, carHgt + 0.95, 0),
      0.6,
      0x38bdf8,
      0.22,
      0.13
    );
    scene.add(frontDownArrow);

    const rearDownArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(halfL - 0.16, carHgt + 1.05, 0),
      0.8,
      0x38bdf8,
      0.24,
      0.14
    );
    scene.add(rearDownArrow);

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, Math.round(entry.contentRect.width));
      const h = Math.max(180, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Smooth camera lerp state
    const targetPos = new THREE.Vector3(...initCam.pos);
    const targetLook = new THREE.Vector3(...initCam.look);
    const currentLook = new THREE.Vector3(...initCam.look);

    const laminarColor = new THREE.Color('#38BDF8');
    const midColor = new THREE.Color('#F59E0B');
    const turbulentColor = new THREE.Color('#DC2626');
    const workColor = new THREE.Color();

    let rafId = 0;
    let lastTime = performance.now();
    let flowClock = 0;
    let roadOffset = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const { result: r, cameraPreset: preset, playing: isPlaying } = liveRef.current;

      // Camera smooth transition
      const camCfg = CAMERA_TARGETS[preset];
      targetPos.set(...camCfg.pos);
      targetLook.set(...camCfg.look);
      camera.position.lerp(targetPos, Math.min(1, dt * 6));
      currentLook.lerp(targetLook, Math.min(1, dt * 6));
      camera.lookAt(currentLook);

      // Speeds
      const carSpeedMs = r.inputs.testSpeedKmh / 3.6;
      const relSpeedMs = r.atTestSpeed.relativeAirSpeedKmh / 3.6;

      // Wing pitch by aero package
      const targetWingAngle =
        r.inputs.aeroPackage === 'high_downforce'
          ? 0.24
          : r.inputs.aeroPackage === 'low_drag'
            ? 0.03
            : 0.12;
      wingGroup.rotation.z += (targetWingAngle - wingGroup.rotation.z) * Math.min(1, dt * 8);

      if (isPlaying) {
        // Scroll road grid at visual speed proportional to car speed
        const roadStep = carSpeedMs * 0.24 * dt;
        roadOffset = (roadOffset + roadStep) % gridSpacing;
        for (let i = 0; i < transLines.length; i++) {
          transLines[i].position.x = -gridSpan / 2 + i * gridSpacing + roadOffset;
        }

        // Rotate wheels proportionally
        const wheelDelta = (carSpeedMs / wheelRadius) * 0.24 * dt;
        for (const w of wheels) {
          w.rotation.z += wheelDelta;
        }

        // Advance CFD flow clock
        flowClock += dt * (0.8 + relSpeedMs * 0.038);
      }

      // Compute stress factor (0 = calm laminar, 1 = high drag/turbulence)
      const dragIntensity = Math.min(
        1,
        Math.max(0, (r.atTestSpeed.dragForceN / 4200) * 0.7 + ((r.effectiveCd - 0.22) / 0.28) * 0.35)
      );

      if (dragIntensity < 0.5) {
        workColor.lerpColors(laminarColor, midColor, dragIntensity * 2);
      } else {
        workColor.lerpColors(midColor, turbulentColor, (dragIntensity - 0.5) * 2);
      }

      // Update 3D CFD Streamlines + Wake Turbulence
      const wakeAmp = 0.05 + dragIntensity * 0.24;
      for (const sl of streamlines) {
        sl.mat.color.copy(workColor);
        const pos = sl.positions;

        for (let j = 0; j < segmentsPerLine; j++) {
          const u = j / (segmentsPerLine - 1);
          const x = xStart + u * (xEnd - xStart);

          // Deflect vertically over car body & wing
          const bodyTop = profileHeightAtX(x, halfL, carHgt, segment);
          const zAtten = Math.max(0, 1 - Math.abs(sl.zBase) / (halfW * 1.15));
          const clearance = bodyTop > 0 ? bodyTop + 0.12 + (sl.yBase - 0.25) * 0.42 : sl.yBase;
          let y = sl.yBase + (clearance - sl.yBase) * zAtten;
          let z = sl.zBase;

          // Rear wake turbulence behind tail (+halfL)
          if (x > halfL * 0.85) {
            const wakeProgress = Math.min(1, (x - halfL * 0.85) / 2.6);
            const wave = Math.sin(x * 3.1 - flowClock * 7.5 + sl.phase * Math.PI * 2);
            y = Math.max(0.14, y + wave * wakeAmp * wakeProgress);
            z += Math.cos(x * 2.4 - flowClock * 6.0 + sl.phase * 9) * wakeAmp * 0.65 * wakeProgress;
          }

          pos[j * 3] = x;
          pos[j * 3 + 1] = y;
          pos[j * 3 + 2] = z;
        }

        (sl.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

        // Position flowing pulse particle along the streamline
        const pFrac = (flowClock * 0.42 + sl.phase) % 1;
        const pIdx = Math.min(
          segmentsPerLine - 1,
          Math.floor(pFrac * (segmentsPerLine - 1))
        );
        sl.pulse.position.set(
          pos[pIdx * 3],
          pos[pIdx * 3 + 1],
          pos[pIdx * 3 + 2]
        );
        (sl.pulse.material as THREE.MeshBasicMaterial).color.copy(workColor);
      }

      // Scale 3D Force Vectors dynamically
      const dragLen = Math.min(2.6, Math.max(0.45, 0.45 + (r.atTestSpeed.dragForceN / 3500) * 1.9));
      dragArrow.position.set(-halfL - 0.15 - dragLen, carHgt * 0.52, 0);
      dragArrow.setLength(dragLen, Math.min(0.32, dragLen * 0.3), 0.16);

      const dfKgf = r.atTestSpeed.downforceKgf;
      const frontLen = Math.min(1.4, Math.max(0.28, 0.25 + (dfKgf * (r.frontDownforcePct / 100) / 140) * 0.9));
      const rearLen = Math.min(1.7, Math.max(0.32, 0.28 + (dfKgf * (r.rearDownforcePct / 100) / 180) * 1.15));

      frontDownArrow.position.set(-carWb * 0.42, carHgt * 0.72 + frontLen, 0);
      frontDownArrow.setLength(frontLen, Math.min(0.24, frontLen * 0.35), 0.13);

      rearDownArrow.position.set(halfL - 0.16, carHgt * 0.9 + rearLen, 0);
      rearDownArrow.setLength(rearLen, Math.min(0.26, rearLen * 0.35), 0.14);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      dragArrow.dispose();
      frontDownArrow.dispose();
      rearDownArrow.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [chassisKey]);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-[#0B0B0D] ${
        preview ? 'min-h-[240px]' : 'min-h-[290px]'
      }`}
    >
      <div ref={mountRef} className="h-full w-full" />

      {/* Top-Left Live Flow Overlay Pill */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
        <span className="telemetry-num rounded border border-silver/20 bg-carbon/85 px-2 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-sm">
          {Math.round(result.inputs.testSpeedKmh)} {speedUnit}
          <span className="mx-1.5 text-silver/50">|</span>
          <span className="text-sky-300">Cd {result.effectiveCd.toFixed(2)}</span>
        </span>
      </div>

      {/* Bottom-Left Vector Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded border border-silver/15 bg-carbon/80 px-2.5 py-1 font-mono text-[10px] text-silver backdrop-blur-sm">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-racing" />
          {dict.dragVector}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          {dict.downforceVector}
        </span>
      </div>

      {/* Bottom-Right Compact Camera & Play/Pause Controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
        {!preview && (
          <div className="inline-flex items-center rounded-md border border-silver/20 bg-carbon/90 p-0.5 backdrop-blur-sm">
            {(
              [
                { id: '34', label: dict.cam34 },
                { id: 'side', label: dict.camSide },
                { id: 'top', label: dict.camTop },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraPreset(cam.id)}
                className={`rounded px-2 py-1 font-mono text-[10px] font-medium transition-colors ${
                  cameraPreset === cam.id
                    ? 'bg-racing text-white'
                    : 'text-silver hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? dict.pause : dict.play}
          title={playing ? dict.pause : dict.play}
          className="inline-flex h-[28px] items-center gap-1 rounded-md border border-silver/20 bg-carbon/90 px-2.5 font-mono text-[10px] font-medium text-white backdrop-blur-sm transition-colors hover:border-silver/45"
        >
          {playing ? (
            <>
              <Pause className="h-3 w-3 text-silver" />
              {!preview && <span className="hidden sm:inline">{dict.pause}</span>}
            </>
          ) : (
            <>
              <Play className="h-3 w-3 fill-current text-racing" />
              {!preview && <span className="hidden sm:inline">{dict.play}</span>}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
