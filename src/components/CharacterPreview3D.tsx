import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  CrewmateRig,
  applyRigAppearance,
  createCrewmateMesh,
} from '../game/models';
import { HatId, OutfitId, PetId, SUIT_COLORS } from '../game/types';

interface CharacterPreview3DProps {
  colorId: string;
  hatId: HatId;
  outfitId: OutfitId;
  petId: PetId;
}

function makeContactShadow(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export const CharacterPreview3D: React.FC<CharacterPreview3DProps> = ({
  colorId,
  hatId,
  outfitId,
  petId,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CrewmateRig | null>(null);
  const rotYRef = useRef(0.32);
  const autoSpinRef = useRef(true);
  const dragRef = useRef<{ active: boolean; lastX: number }>({
    active: false,
    lastX: 0,
  });

  // Initialize isolated lightweight Three.js stage
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth || 280;
    const height = mount.clientHeight || 360;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 1.52, 4.95);
    camera.lookAt(0, 0.96, 0);

    // Crisp 3-point studio lighting for showcase clarity
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e6, 1.65);
    key.position.set(3.5, 5.5, 4.5);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-4, 3, -3.5);
    scene.add(rim);

    // Sci-fi rotating pedestal base
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 0.16, 32),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.35,
        metalness: 0.8,
      })
    );
    pedBase.position.y = -0.08;
    scene.add(pedBase);

    const pedGlow = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.032, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.85,
      })
    );
    pedGlow.rotation.x = Math.PI / 2;
    pedGlow.position.y = 0.015;
    scene.add(pedGlow);

    const shadowTex = makeContactShadow();
    const initialSuit = SUIT_COLORS.find((c) => c.id === colorId) ?? SUIT_COLORS[0];
    const rig = createCrewmateMesh(initialSuit, shadowTex, true);
    rig.ringMesh.visible = false;
    applyRigAppearance(rig, initialSuit, hatId, outfitId, petId);
    scene.add(rig.group);
    rigRef.current = rig;

    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 280;
      const h = mount.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const animate = () => {
      if (disposed) return;
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;

      if (autoSpinRef.current && !dragRef.current.active) {
        rotYRef.current += dt * 0.45;
      }

      rig.group.rotation.y = rotYRef.current;
      rig.bodyGroup.position.y = Math.sin(t * 2.4) * 0.035;
      if (rig.petSlot.children.length > 0) {
        rig.petSlot.position.y = Math.sin(t * 3.6) * 0.08;
        rig.petSlot.rotation.y = Math.sin(t * 1.4) * 0.25;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      shadowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      rigRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live update clothes, hat, suit color, and pet without recreating WebGL context
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const suit = SUIT_COLORS.find((c) => c.id === colorId) ?? SUIT_COLORS[0];
    applyRigAppearance(rig, suit, hatId, outfitId, petId);
  }, [colorId, hatId, outfitId, petId]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, lastX: e.clientX };
    autoSpinRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    rotYRef.current += dx * 0.015;
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div
      ref={mountRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="relative h-64 md:h-full min-h-[250px] w-full cursor-grab active:cursor-grabbing select-none"
      title="Drag to rotate your character"
    />
  );
};
