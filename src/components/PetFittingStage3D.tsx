import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { AccessoryId, PetModelBreed } from '../types/petCare';
import { getBreedLabelVi } from '../utils/formatters';

interface PetFittingStage3DProps {
  breed: PetModelBreed;
  weightKg: number;
  heightCm: number;
  equippedAccessories: AccessoryId[];
}

export interface BreedSpec {
  species: 'dog' | 'cat';
  refWeightKg: number;
  refHeightCm: number;
  furPattern: 'solid' | 'husky' | 'corgi' | 'poodle' | 'tabby' | 'calico' | 'ragdoll' | 'gray_british';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  eyeColor: number;
  bodyLength: number;
  bodyRadius: number;
  legHeight: number;
  headRadius: number;
  headPos: [number, number, number];
  neckPos: [number, number, number];
  collarRadius: number;
  torsoCenterY: number;
  torsoRadiusScale: [number, number, number];
  isDogProportions: boolean;
}

export const BREED_SPECS: Record<PetModelBreed, BreedSpec> = {
  golden_dog: {
    species: 'dog',
    refWeightKg: 24,
    refHeightCm: 56,
    furPattern: 'solid',
    primaryColor: '#E09F3E',
    secondaryColor: '#FFF0CE',
    accentColor: '#C57B24',
    eyeColor: 0x3a2414,
    bodyLength: 0.62,
    bodyRadius: 0.25,
    legHeight: 0.36,
    headRadius: 0.22,
    headPos: [0, 0.88, 0.38],
    neckPos: [0, 0.69, 0.28],
    collarRadius: 0.195,
    torsoCenterY: 0.52,
    torsoRadiusScale: [1.0, 1.0, 1.0],
    isDogProportions: true,
  },
  corgi_dog: {
    species: 'dog',
    refWeightKg: 11,
    refHeightCm: 28,
    furPattern: 'corgi',
    primaryColor: '#D97B29',
    secondaryColor: '#FFF9F0',
    accentColor: '#B85D19',
    eyeColor: 0x3b2314,
    bodyLength: 0.68,
    bodyRadius: 0.24,
    legHeight: 0.19,
    headRadius: 0.21,
    headPos: [0, 0.70, 0.38],
    neckPos: [0, 0.54, 0.27],
    collarRadius: 0.19,
    torsoCenterY: 0.37,
    torsoRadiusScale: [1.05, 0.94, 1.12],
    isDogProportions: true,
  },
  poodle_dog: {
    species: 'dog',
    refWeightKg: 5.5,
    refHeightCm: 32,
    furPattern: 'poodle',
    primaryColor: '#A8512A',
    secondaryColor: '#C96D40',
    accentColor: '#7F391B',
    eyeColor: 0x241610,
    bodyLength: 0.46,
    bodyRadius: 0.19,
    legHeight: 0.33,
    headRadius: 0.18,
    headPos: [0, 0.78, 0.28],
    neckPos: [0, 0.61, 0.20],
    collarRadius: 0.155,
    torsoCenterY: 0.47,
    torsoRadiusScale: [0.92, 0.94, 0.9],
    isDogProportions: true,
  },
  husky_dog: {
    species: 'dog',
    refWeightKg: 22,
    refHeightCm: 55,
    furPattern: 'husky',
    primaryColor: '#6C7585',
    secondaryColor: '#F8FAFC',
    accentColor: '#2B303A',
    eyeColor: 0x4ea8de,
    bodyLength: 0.60,
    bodyRadius: 0.23,
    legHeight: 0.39,
    headRadius: 0.21,
    headPos: [0, 0.90, 0.37],
    neckPos: [0, 0.71, 0.26],
    collarRadius: 0.185,
    torsoCenterY: 0.54,
    torsoRadiusScale: [0.96, 1.0, 1.0],
    isDogProportions: true,
  },
  gray_cat: {
    species: 'cat',
    refWeightKg: 5.0,
    refHeightCm: 26,
    furPattern: 'gray_british',
    primaryColor: '#8B97AB',
    secondaryColor: '#EDF2F7',
    accentColor: '#6D788D',
    eyeColor: 0xd97706,
    bodyLength: 0.46,
    bodyRadius: 0.24,
    legHeight: 0.20,
    headRadius: 0.22,
    headPos: [0, 0.74, 0.22],
    neckPos: [0, 0.57, 0.15],
    collarRadius: 0.185,
    torsoCenterY: 0.39,
    torsoRadiusScale: [1.12, 0.98, 1.0],
    isDogProportions: false,
  },
  calico_cat: {
    species: 'cat',
    refWeightKg: 3.8,
    refHeightCm: 24,
    furPattern: 'calico',
    primaryColor: '#FFF8F2',
    secondaryColor: '#F48C37',
    accentColor: '#2B2D42',
    eyeColor: 0x65a30d,
    bodyLength: 0.46,
    bodyRadius: 0.20,
    legHeight: 0.21,
    headRadius: 0.19,
    headPos: [0, 0.72, 0.23],
    neckPos: [0, 0.56, 0.16],
    collarRadius: 0.165,
    torsoCenterY: 0.38,
    torsoRadiusScale: [0.96, 0.95, 1.0],
    isDogProportions: false,
  },
  orange_tabby: {
    species: 'cat',
    refWeightKg: 5.5,
    refHeightCm: 26,
    furPattern: 'tabby',
    primaryColor: '#F39C38',
    secondaryColor: '#FFF3DA',
    accentColor: '#B95E10',
    eyeColor: 0xb45309,
    bodyLength: 0.48,
    bodyRadius: 0.245,
    legHeight: 0.19,
    headRadius: 0.215,
    headPos: [0, 0.73, 0.22],
    neckPos: [0, 0.56, 0.15],
    collarRadius: 0.185,
    torsoCenterY: 0.385,
    torsoRadiusScale: [1.14, 1.0, 1.02],
    isDogProportions: false,
  },
  ragdoll_cat: {
    species: 'cat',
    refWeightKg: 4.8,
    refHeightCm: 27,
    furPattern: 'ragdoll',
    primaryColor: '#FAF3EB',
    secondaryColor: '#5B4033',
    accentColor: '#3E2A21',
    eyeColor: 0x3b82f6,
    bodyLength: 0.50,
    bodyRadius: 0.22,
    legHeight: 0.22,
    headRadius: 0.20,
    headPos: [0, 0.75, 0.24],
    neckPos: [0, 0.58, 0.17],
    collarRadius: 0.175,
    torsoCenterY: 0.40,
    torsoRadiusScale: [1.02, 0.98, 1.02],
    isDogProportions: false,
  },
};

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.bumpMap?.dispose();
        m.dispose();
      });
    }
  });
}

function createFurTexture(
  spec: BreedSpec,
  maxAnisotropy: number,
): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  ctx.fillStyle = spec.primaryColor;
  ctx.fillRect(0, 0, size, size);

  // Coat-specific pattern markings
  if (spec.furPattern === 'tabby') {
    ctx.fillStyle = spec.accentColor;
    for (let i = 0; i < 8; i++) {
      const y = (i / 8) * size;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.ellipse(size * 0.5, y + 10, size * 0.48, 8, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (spec.furPattern === 'calico') {
    const patches = [
      { x: 55, y: 70, rx: 46, ry: 34, color: spec.secondaryColor },
      { x: 195, y: 85, rx: 42, ry: 36, color: spec.accentColor },
      { x: 115, y: 185, rx: 52, ry: 32, color: spec.secondaryColor },
      { x: 205, y: 205, rx: 38, ry: 28, color: spec.accentColor },
    ];
    patches.forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (spec.furPattern === 'husky') {
    ctx.fillStyle = spec.secondaryColor;
    ctx.fillRect(0, size * 0.56, size, size * 0.44);
  } else if (spec.furPattern === 'corgi') {
    ctx.fillStyle = spec.secondaryColor;
    ctx.fillRect(0, size * 0.64, size, size * 0.36);
  } else if (spec.furPattern === 'ragdoll') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#E8DACD');
    grad.addColorStop(0.55, spec.primaryColor);
    grad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Fine directional fur strand micro-shading
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = spec.furPattern === 'poodle' ? 4 + rand() * 4 : 6 + rand() * 8;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(25,20,20,0.10)';
    ctx.lineWidth = spec.furPattern === 'poodle' ? 2.2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3, y + len);
    ctx.stroke();
  }

  // Bump canvas for subtle fur depth
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    bctx.fillStyle = rand() > 0.5 ? '#a8a8a8' : '#5c5c5c';
    if (spec.furPattern === 'poodle') {
      bctx.beginPath();
      bctx.arc(x, y, 2.2 + rand() * 2, 0, Math.PI * 2);
      bctx.fill();
    } else {
      bctx.fillRect(x, y, 1.5, 6 + rand() * 6);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { colorMap, bumpMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(43, 45, 66, 0.28)');
  grad.addColorStop(0.55, 'rgba(43, 45, 66, 0.12)');
  grad.addColorStop(1, 'rgba(43, 45, 66, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRealisticPet(
  breed: PetModelBreed,
  maxAnisotropy: number,
): { root: THREE.Group; tailPivot: THREE.Group; headGroup: THREE.Group } {
  const spec = BREED_SPECS[breed];
  const root = new THREE.Group();
  const { colorMap, bumpMap } = createFurTexture(spec, maxAnisotropy);

  const furMat = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: spec.furPattern === 'poodle' ? 0.018 : 0.008,
    roughness: spec.furPattern === 'poodle' ? 0.92 : 0.82,
    metalness: 0.02,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.secondaryColor),
    bumpMap,
    bumpScale: 0.005,
    roughness: 0.86,
    metalness: 0.01,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentColor),
    bumpMap,
    bumpScale: 0.006,
    roughness: 0.84,
    metalness: 0.02,
  });

  const wetNoseMat = new THREE.MeshPhysicalMaterial({
    color: spec.species === 'cat' && spec.furPattern !== 'ragdoll' ? 0xf2849e : 0x1c1e26,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.15,
  });

  const irisMat = new THREE.MeshStandardMaterial({
    color: spec.eyeColor,
    roughness: 0.25,
    metalness: 0.05,
  });

  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x0f1016,
    roughness: 0.12,
  });

  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1.0,
  });

  const innerEarMat = new THREE.MeshStandardMaterial({
    color: spec.species === 'cat' ? 0xffb8c6 : 0xf4cbb2,
    roughness: 0.72,
  });

  const padMat = new THREE.MeshStandardMaterial({
    color: spec.species === 'cat' ? 0xf4a0b5 : 0x2c2d38,
    roughness: 0.65,
  });

  // 1. Anatomically Sculpted Torso (LatheGeometry ribcage -> waist -> hindquarters)
  const r = spec.bodyRadius;
  const halfLen = spec.bodyLength * 0.54;
  const torsoProfile = [
    new THREE.Vector2(0.001, -halfLen * 1.15),
    new THREE.Vector2(r * 0.56, -halfLen * 1.02),
    new THREE.Vector2(r * 0.94, -halfLen * 0.58), // hindquarters
    new THREE.Vector2(r * (spec.isDogProportions ? 0.86 : 0.98), 0.0), // waist
    new THREE.Vector2(r * 1.02, halfLen * 0.58), // deep ribcage
    new THREE.Vector2(r * 0.74, halfLen * 1.02), // chest front
    new THREE.Vector2(0.001, halfLen * 1.14),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 28);
  torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, furMat);
  torso.position.set(0, spec.torsoCenterY, 0);
  torso.scale.set(...spec.torsoRadiusScale);
  torso.castShadow = true;
  torso.receiveShadow = true;
  root.add(torso);

  // Chest bib / ruff
  const chestBib = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.78, 22, 18),
    spec.furPattern === 'calico' || spec.furPattern === 'tabby' || spec.furPattern === 'corgi' || spec.furPattern === 'husky' || spec.furPattern === 'gray_british'
      ? secondaryMat
      : furMat,
  );
  chestBib.position.set(0, spec.torsoCenterY + 0.01, halfLen * 0.68);
  chestBib.scale.set(0.88, 0.95, 0.68);
  chestBib.castShadow = true;
  root.add(chestBib);

  // Poodle curly fleece puffs along back & chest
  if (spec.furPattern === 'poodle') {
    const puffOffsets: [number, number, number, number][] = [
      [0, spec.torsoCenterY + 0.14, 0.12, 0.13],
      [-0.09, spec.torsoCenterY + 0.09, 0.02, 0.11],
      [0.09, spec.torsoCenterY + 0.09, 0.02, 0.11],
      [0, spec.torsoCenterY + 0.11, -0.14, 0.12],
    ];
    puffOffsets.forEach(([px, py, pz, pr]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 16, 14), furMat);
      puff.position.set(px, py, pz);
      puff.castShadow = true;
      root.add(puff);
    });
  }

  // 2. Articulated 2-Segment Limbs + Sculpted Toed Paws (grounded at y = 0)
  const legSpreadX = r * 0.64;
  const frontZ = halfLen * 0.58;
  const backZ = -halfLen * 0.62;
  const legSpecs: { x: number; z: number; isFront: boolean }[] = [
    { x: -legSpreadX, z: frontZ, isFront: true },
    { x: legSpreadX, z: frontZ, isFront: true },
    { x: -legSpreadX * 1.06, z: backZ, isFront: false },
    { x: legSpreadX * 1.06, z: backZ, isFront: false },
  ];

  const legUpperLen = spec.legHeight * 0.56;
  const legLowerLen = spec.legHeight * 0.52;
  const legTopRadius = spec.isDogProportions ? r * 0.27 : r * 0.26;
  const pawRadius = legTopRadius * 1.15;

  legSpecs.forEach(({ x, z, isFront }) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0, z);
    root.add(legGroup);

    // Upper thigh / shoulder muscle
    const thighMat =
      spec.furPattern === 'corgi' || spec.furPattern === 'husky' ? furMat : furMat;
    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(legTopRadius * (isFront ? 1.15 : 1.32), 16, 14),
      thighMat,
    );
    shoulder.position.set(0, spec.legHeight + 0.04, isFront ? -0.02 : 0.02);
    shoulder.scale.set(0.88, 1.18, 1.15);
    shoulder.castShadow = true;
    legGroup.add(shoulder);

    // Upper limb segment
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(legTopRadius * 0.96, legTopRadius * 0.78, legUpperLen, 16),
      thighMat,
    );
    upper.position.set(0, legLowerLen + legUpperLen * 0.42, isFront ? 0.01 : -0.03);
    upper.rotation.x = isFront ? -0.14 : 0.22;
    upper.castShadow = true;
    legGroup.add(upper);

    // Lower limb segment (white socks for corgi/husky/gray_cat/calico)
    const sockMat =
      spec.furPattern === 'corgi' ||
      spec.furPattern === 'husky' ||
      spec.furPattern === 'gray_british' ||
      spec.furPattern === 'calico'
        ? secondaryMat
        : furMat;
    const lower = new THREE.Mesh(
      new THREE.CylinderGeometry(legTopRadius * 0.76, legTopRadius * 0.68, legLowerLen, 16),
      sockMat,
    );
    lower.position.set(0, legLowerLen * 0.52, isFront ? 0.02 : -0.02);
    lower.rotation.x = isFront ? 0.06 : -0.1;
    lower.castShadow = true;
    legGroup.add(lower);

    // Poodle ankle pom-pom cuff
    if (spec.furPattern === 'poodle') {
      const cuff = new THREE.Mesh(new THREE.SphereGeometry(legTopRadius * 1.18, 14, 12), furMat);
      cuff.position.set(0, 0.11, 0.01);
      cuff.scale.set(1.0, 0.85, 1.0);
      cuff.castShadow = true;
      legGroup.add(cuff);
    }

    // Sculpted Paw + 3 Toes grounded at y = 0
    const paw = new THREE.Mesh(new THREE.SphereGeometry(pawRadius, 16, 12), sockMat);
    paw.scale.set(0.96, 0.56, 1.28);
    paw.position.set(0, pawRadius * 0.52, 0.035);
    paw.castShadow = true;
    legGroup.add(paw);

    [-0.022, 0, 0.022].forEach((tx, idx) => {
      const toe = new THREE.Mesh(
        new THREE.SphereGeometry(pawRadius * 0.36, 10, 10),
        sockMat,
      );
      toe.position.set(tx, pawRadius * 0.34, 0.075 + (idx === 1 ? 0.012 : 0));
      legGroup.add(toe);
    });

    const sole = new THREE.Mesh(new THREE.SphereGeometry(pawRadius * 0.55, 10, 8), padMat);
    sole.scale.set(1.0, 0.25, 1.1);
    sole.position.set(0, 0.008, 0.035);
    legGroup.add(sole);
  });

  // 3. Neck Bridge
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.headRadius * 0.68, r * 0.78, 0.20, 20),
    furMat,
  );
  neck.position.set(...spec.neckPos);
  neck.rotation.x = spec.isDogProportions ? 0.36 : 0.22;
  neck.castShadow = true;
  root.add(neck);

  // 4. Anatomical Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(...spec.headPos);
  root.add(headGroup);

  const hr = spec.headRadius;
  const craniumMat = spec.furPattern === 'ragdoll' ? furMat : furMat;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(hr, 28, 24), craniumMat);
  cranium.scale.set(spec.isDogProportions ? 0.98 : 1.10, 0.94, 1.02);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Poodle fluffy crown topknot
  if (spec.furPattern === 'poodle') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.74, 18, 16), furMat);
    crown.position.set(0, hr * 0.62, 0.0);
    crown.scale.set(1.06, 0.72, 1.02);
    crown.castShadow = true;
    headGroup.add(crown);
  }

  // Cheeks & Muzzle Bridge
  const muzzleMat =
    spec.furPattern === 'ragdoll'
      ? secondaryMat
      : spec.furPattern === 'husky' || spec.furPattern === 'corgi' || spec.furPattern === 'gray_british' || spec.furPattern === 'calico' || spec.furPattern === 'tabby'
        ? secondaryMat
        : breed === 'golden_dog' || spec.furPattern === 'solid'
          ? secondaryMat
          : furMat;

  if (spec.isDogProportions) {
    // Tapered dog muzzle bridge
    const snoutLen = breed === 'poodle_dog' ? hr * 0.85 : hr * 1.12;
    const snout = new THREE.Mesh(
      new THREE.CapsuleGeometry(hr * 0.38, snoutLen * 0.55, 10, 18),
      muzzleMat,
    );
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -hr * 0.16, hr * 0.82);
    snout.scale.set(1.05, 1.0, 0.82);
    snout.castShadow = true;
    headGroup.add(snout);

    // Lower jaw / chin
    const jaw = new THREE.Mesh(
      new THREE.SphereGeometry(hr * 0.31, 14, 12),
      muzzleMat,
    );
    jaw.scale.set(0.92, 0.56, 1.2);
    jaw.position.set(0, -hr * 0.35, hr * 0.74);
    headGroup.add(jaw);

    // Husky facial blaze
    if (spec.furPattern === 'husky') {
      const blaze = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.32, 14, 12), secondaryMat);
      blaze.scale.set(0.55, 1.35, 0.6);
      blaze.position.set(0, hr * 0.16, hr * 0.78);
      headGroup.add(blaze);
    }
  } else {
    // Sculpted feline cheek puffs + muzzle bridge
    [-hr * 0.28, hr * 0.28].forEach((cx) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.36, 16, 14), muzzleMat);
      cheek.scale.set(1.06, 0.86, 0.94);
      cheek.position.set(cx, -hr * 0.22, hr * 0.78);
      headGroup.add(cheek);
    });
    const noseBridge = new THREE.Mesh(
      new THREE.CapsuleGeometry(hr * 0.18, hr * 0.28, 8, 14),
      spec.furPattern === 'ragdoll' ? secondaryMat : furMat,
    );
    noseBridge.position.set(0, 0.01, hr * 0.82);
    noseBridge.rotation.x = -0.35;
    headGroup.add(noseBridge);
  }

  // Glossy Wet Nose
  const nosePosZ = spec.isDogProportions ? hr * 1.24 : hr * 1.01;
  const nosePosY = spec.isDogProportions ? -hr * 0.06 : -hr * 0.10;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.17, 16, 14), wetNoseMat);
  nose.scale.set(1.24, 0.84, 0.92);
  nose.position.set(0, nosePosY, nosePosZ);
  headGroup.add(nose);

  // Expressive Layered Eyes (Iris + Pupil + Glossy Cornea)
  const eyeX = hr * 0.42;
  const eyeY = hr * 0.15;
  const eyeZ = hr * 0.78;
  const eyeR = spec.isDogProportions ? hr * 0.145 : hr * 0.19;

  [-eyeX, eyeX].forEach((ex) => {
    const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 18, 18), irisMat);
    iris.position.set(ex, eyeY, eyeZ);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.62, 14, 14), pupilMat);
    pupil.scale.set(spec.isDogProportions ? 1.0 : 0.62, 1.0, 0.6);
    pupil.position.set(ex, eyeY, eyeZ + eyeR * 0.56);
    headGroup.add(pupil);

    const cornea = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.04, 16, 16), corneaMat);
    cornea.position.set(ex, eyeY, eyeZ + 0.002);
    headGroup.add(cornea);

    const catchlight = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 0.25, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    catchlight.position.set(ex + eyeR * 0.3, eyeY + eyeR * 0.34, eyeZ + eyeR * 0.92);
    headGroup.add(catchlight);
  });

  // Cat Whiskers
  if (!spec.isDogProportions) {
    const whiskerMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
    });
    [-1, 1].forEach((side) => {
      [-0.02, -0.045, -0.07].forEach((wy, idx) => {
        const pts = [
          new THREE.Vector3(side * hr * 0.36, wy, hr * 0.85),
          new THREE.Vector3(side * hr * 1.38, wy + (idx - 1) * 0.022, hr * 0.62),
        ];
        headGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), whiskerMat));
      });
    });
  }

  // Breed-Accurate Ears
  if (breed === 'golden_dog' || breed === 'poodle_dog') {
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(
        new THREE.CapsuleGeometry(hr * 0.28, hr * 0.72, 10, 16),
        breed === 'poodle_dog' ? furMat : accentMat,
      );
      ear.scale.set(0.55, 1.0, 1.12);
      ear.position.set(side * hr * 0.94, -hr * 0.14, -hr * 0.06);
      ear.rotation.z = side * -0.22;
      ear.rotation.x = 0.15;
      ear.castShadow = true;
      headGroup.add(ear);
    });
  } else {
    // Upright Ears (Corgi, Husky, all 4 Cats)
    const earScale = breed === 'corgi_dog' ? 1.28 : breed === 'husky_dog' ? 1.08 : 0.95;
    [-1, 1].forEach((side, idx) => {
      const earMatChoice =
        spec.furPattern === 'calico'
          ? idx === 0
            ? secondaryMat
            : accentMat
          : spec.furPattern === 'ragdoll'
            ? secondaryMat
            : accentMat;
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(hr * 0.38 * earScale, hr * 0.85 * earScale, 12),
        earMatChoice,
      );
      outer.scale.set(0.92, 1.0, 0.56);
      outer.position.set(side * hr * 0.66, hr * 0.96, -0.02);
      outer.rotation.z = side * -0.28;
      outer.rotation.y = side * 0.25;
      outer.castShadow = true;
      headGroup.add(outer);

      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(hr * 0.22 * earScale, hr * 0.55 * earScale, 10),
        innerEarMat,
      );
      inner.scale.set(0.85, 1.0, 0.45);
      inner.position.set(side * hr * 0.66, hr * 0.92, 0.025);
      inner.rotation.z = side * -0.28;
      inner.rotation.y = side * 0.25;
      headGroup.add(inner);
    });
  }

  // 5. Breed-Accurate Tail Pivot
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, spec.torsoCenterY + r * 0.36, -halfLen * 0.98);
  root.add(tailPivot);

  if (breed === 'corgi_dog') {
    const nub = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), furMat);
    nub.scale.set(0.9, 0.9, 1.25);
    nub.position.set(0, 0.02, -0.04);
    nub.castShadow = true;
    tailPivot.add(nub);
  } else if (breed === 'poodle_dog') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.18, 10), furMat);
    stem.position.set(0, 0.09, -0.06);
    stem.rotation.x = -0.55;
    tailPivot.add(stem);

    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 14), furMat);
    pom.position.set(0, 0.17, -0.12);
    pom.castShadow = true;
    tailPivot.add(pom);
  } else {
    const tailPts =
      breed === 'husky_dog'
        ? [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0.18, -0.14),
            new THREE.Vector3(0.04, 0.36, -0.06),
            new THREE.Vector3(0.06, 0.42, 0.08),
          ]
        : [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.02, 0.12, -0.16),
            new THREE.Vector3(0.05, 0.28, -0.26),
            new THREE.Vector3(0.04, 0.40, -0.22),
          ];
    const tailRadius = spec.isDogProportions ? 0.058 : 0.046;
    const tailCurve = new THREE.CatmullRomCurve3(tailPts);
    const tailMesh = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 18, tailRadius, 12, false),
      spec.furPattern === 'ragdoll' ? secondaryMat : furMat,
    );
    tailMesh.castShadow = true;
    tailPivot.add(tailMesh);

    const tipPt = tailPts[tailPts.length - 1];
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(tailRadius * 0.95, 12, 12),
      spec.furPattern === 'husky' || breed === 'golden_dog' ? secondaryMat : furMat,
    );
    tip.position.copy(tipPt);
    tailPivot.add(tip);
  }

  return { root, tailPivot, headGroup };
}

function buildAccessoryGroup(id: AccessoryId, breed: PetModelBreed): THREE.Group {
  const group = new THREE.Group();
  const spec = BREED_SPECS[breed];
  const [hx, hy, hz] = spec.headPos;
  const [nx, ny, nz] = spec.neckPos;
  const hr = spec.headRadius;
  const r = spec.bodyRadius;

  if (id === 'collar_bell') {
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xe63946,
      roughness: 0.45,
      metalness: 0.1,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.2,
      metalness: 0.85,
    });

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius, 0.03, 14, 32),
      collarMat,
    );
    collar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.20);
    collar.position.set(nx, ny + 0.02, nz);
    collar.castShadow = true;
    group.add(collar);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16), goldMat);
    ring.position.set(nx, ny - 0.05, nz + spec.collarRadius + 0.01);
    group.add(ring);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.04, 18, 18), goldMat);
    bell.position.set(nx, ny - 0.095, nz + spec.collarRadius + 0.02);
    bell.castShadow = true;
    group.add(bell);
  }

  if (id === 'hoodie_orange') {
    const fabricMat = new THREE.MeshStandardMaterial({
      color: 0xff7a2f,
      roughness: 0.82,
      metalness: 0.02,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      roughness: 0.85,
    });

    const wrap = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.06, spec.bodyLength * 0.62, 12, 24),
      fabricMat,
    );
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, spec.torsoCenterY, -0.02);
    wrap.scale.set(
      spec.torsoRadiusScale[0] * 1.02,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.02,
    );
    wrap.castShadow = true;
    group.add(wrap);

    const hood = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.08, 0.055, 12, 24),
      fabricMat,
    );
    hood.rotation.x = Math.PI / 2 - 0.55;
    hood.position.set(nx, ny + 0.03, nz - 0.08);
    hood.castShadow = true;
    group.add(hood);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(r * 0.72, r * 0.36, 0.03), trimMat);
    pocket.position.set(0, spec.torsoCenterY + r * 0.98, -0.04);
    pocket.rotation.x = -Math.PI / 2;
    group.add(pocket);
  }

  if (id === 'party_hat') {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xff9f43, roughness: 0.65 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.7 });
    const pomMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.85 });

    const hatGroup = new THREE.Group();
    hatGroup.position.set(hx, hy + hr * 0.94, hz);
    hatGroup.rotation.x = -0.1;

    const cone = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.55, hr * 1.25, 24), hatMat);
    cone.position.y = hr * 0.55;
    cone.castShadow = true;
    hatGroup.add(cone);

    const brim = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.55, 0.02, 10, 24), stripeMat);
    brim.rotation.x = Math.PI / 2;
    hatGroup.add(brim);

    const pom = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.2, 14, 14), pomMat);
    pom.position.y = hr * 1.22;
    hatGroup.add(pom);

    group.add(hatGroup);
  }

  if (id === 'sunglasses') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e1e26,
      roughness: 0.25,
      metalness: 0.45,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x141720,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
    });

    const eyeX = hr * 0.43;
    const glasses = new THREE.Group();
    glasses.position.set(hx, hy + hr * 0.15, hz + hr * 0.96);

    [-eyeX, eyeX].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.27, 0.01, 10, 22), frameMat);
      rim.position.set(gx, 0, 0);
      glasses.add(rim);

      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(hr * 0.24, hr * 0.24, 0.012, 20),
        lensMat,
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(gx, 0, 0);
      glasses.add(lens);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, hr * 1.1), frameMat);
      arm.position.set(gx * 1.48, 0.008, -hr * 0.55);
      glasses.add(arm);
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(eyeX * 0.9, 0.012, 0.012), frameMat);
    bridge.position.set(0, 0.01, 0);
    glasses.add(bridge);

    group.add(glasses);
  }

  if (id === 'bowtie') {
    const bowMat = new THREE.MeshStandardMaterial({
      color: 0xd62828,
      roughness: 0.55,
      metalness: 0.08,
    });
    const bow = new THREE.Group();
    bow.position.set(nx, ny - 0.04, nz + spec.collarRadius + 0.02);

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.105, 4), bowMat);
      wing.rotation.z = side * (Math.PI / 2);
      wing.scale.set(0.8, 1.0, 0.55);
      wing.position.x = side * 0.058;
      wing.castShadow = true;
      bow.add(wing);
    });

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 14), bowMat);
    bow.add(knot);
    group.add(bow);
  }

  if (id === 'space_backpack') {
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x3a86ff,
      roughness: 0.28,
      metalness: 0.25,
    });
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.55,
      clearcoat: 1.0,
    });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.7 });

    const pack = new THREE.Group();
    pack.position.set(0, spec.torsoCenterY + r * 1.08, -0.02);
    pack.rotation.x = -0.08;

    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.09, 10, 20), shellMat);
    shell.scale.set(1.1, 0.65, 1.0);
    shell.rotation.x = Math.PI / 2;
    shell.castShadow = true;
    pack.add(shell);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      domeMat,
    );
    dome.position.y = 0.065;
    pack.add(dome);

    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(r * 1.04, 0.014, 8, 28),
      strapMat,
    );
    strap.rotation.y = Math.PI / 2;
    strap.position.set(0, -r * 1.05, 0.02);
    pack.add(strap);

    group.add(pack);
  }

  if (id === 'collar_leather_tag') {
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x8b4513,
      roughness: 0.62,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6b84d,
      roughness: 0.25,
      metalness: 0.85,
    });

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius, 0.032, 14, 32),
      leatherMat,
    );
    collar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.2);
    collar.position.set(nx, ny + 0.02, nz);
    collar.castShadow = true;
    group.add(collar);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.038, 0.022), brassMat);
    buckle.position.set(nx + spec.collarRadius * 0.65, ny + 0.02, nz + spec.collarRadius * 0.72);
    buckle.rotation.y = 0.65;
    group.add(buckle);

    const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 20), brassMat);
    tag.rotation.x = Math.PI / 2;
    tag.position.set(nx, ny - 0.085, nz + spec.collarRadius + 0.022);
    tag.castShadow = true;
    group.add(tag);
  }

  if (id === 'collar_ribbon_pastel') {
    const laceMat = new THREE.MeshStandardMaterial({
      color: 0xf9b4cb,
      roughness: 0.78,
    });
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xfffaf5,
      roughness: 0.7,
    });
    const centerMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.4,
    });

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius, 0.036, 14, 32),
      laceMat,
    );
    collar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.2);
    collar.position.set(nx, ny + 0.02, nz);
    collar.castShadow = true;
    group.add(collar);

    const daisy = new THREE.Group();
    daisy.position.set(nx, ny - 0.06, nz + spec.collarRadius + 0.024);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), petalMat);
      petal.position.set(Math.cos(a) * 0.025, Math.sin(a) * 0.025, 0);
      petal.scale.set(1, 1, 0.55);
      daisy.add(petal);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), centerMat);
    center.position.z = 0.008;
    daisy.add(center);
    group.add(daisy);
  }

  if (id === 'collar_reflective_sport') {
    const navyMat = new THREE.MeshStandardMaterial({
      color: 0x0f4c81,
      roughness: 0.48,
      metalness: 0.12,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.42,
      roughness: 0.25,
    });

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius, 0.032, 14, 32),
      navyMat,
    );
    collar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.2);
    collar.position.set(nx, ny + 0.02, nz);
    collar.castShadow = true;
    group.add(collar);

    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius + 0.008, 0.012, 10, 32),
      glowMat,
    );
    stripe.rotation.copy(collar.rotation);
    stripe.position.copy(collar.position);
    group.add(stripe);
  }

  if (id === 'outfit_tet') {
    const silkMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.42,
      metalness: 0.15,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.72,
    });

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.07, spec.bodyLength * 0.66, 12, 24),
      silkMat,
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(0, spec.torsoCenterY, -0.02);
    body.scale.set(
      spec.torsoRadiusScale[0] * 1.02,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.02,
    );
    body.castShadow = true;
    group.add(body);

    const mandarinCollar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.06, 0.036, 12, 26),
      goldTrimMat,
    );
    mandarinCollar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.22);
    mandarinCollar.position.set(nx, ny + 0.03, nz);
    group.add(mandarinCollar);

    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 22), goldTrimMat);
    coin.position.set(0, spec.torsoCenterY + r * 0.99, -0.04);
    group.add(coin);
  }

  if (id === 'outfit_christmas') {
    const knitRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 });
    const pineGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
    const furTrimMat = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.92 });
    const bellMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.2,
      metalness: 0.85,
    });

    const sweater = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.07, spec.bodyLength * 0.64, 12, 24),
      knitRedMat,
    );
    sweater.rotation.x = Math.PI / 2;
    sweater.position.set(0, spec.torsoCenterY, -0.02);
    sweater.scale.set(
      spec.torsoRadiusScale[0] * 1.02,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.02,
    );
    sweater.castShadow = true;
    group.add(sweater);

    const greenBand = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.09, 24, 1, true),
      pineGreenMat,
    );
    greenBand.rotation.x = Math.PI / 2;
    greenBand.position.set(0, spec.torsoCenterY, -0.03);
    greenBand.scale.set(spec.torsoRadiusScale[0] * 1.02, 1, spec.torsoRadiusScale[1] * 1.02);
    group.add(greenBand);

    const furCollar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.08, 0.052, 12, 24),
      furTrimMat,
    );
    furCollar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.22);
    furCollar.position.set(nx, ny + 0.02, nz);
    group.add(furCollar);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 14), bellMat);
    bell.position.set(nx, ny - 0.06, nz + spec.collarRadius + 0.03);
    group.add(bell);
  }

  if (id === 'outfit_raincoat') {
    const clearCoatMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef9c3,
      roughness: 0.16,
      metalness: 0.05,
      transparent: true,
      opacity: 0.65,
      clearcoat: 1.0,
    });
    const yellowTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.45,
    });

    const coat = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.09, spec.bodyLength * 0.66, 12, 24),
      clearCoatMat,
    );
    coat.rotation.x = Math.PI / 2;
    coat.position.set(0, spec.torsoCenterY, -0.02);
    coat.scale.set(
      spec.torsoRadiusScale[0] * 1.03,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.03,
    );
    group.add(coat);

    const hood = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.1, 0.048, 12, 24),
      yellowTrimMat,
    );
    hood.rotation.x = Math.PI / 2 - 0.55;
    hood.position.set(nx, ny + 0.03, nz - 0.08);
    group.add(hood);
  }

  if (id === 'tuxedo_velvet') {
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.72, metalness: 0.1 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.85 });

    const jacket = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.07, spec.bodyLength * 0.66, 12, 24),
      velvetMat,
    );
    jacket.rotation.x = Math.PI / 2;
    jacket.position.set(0, spec.torsoCenterY, -0.02);
    jacket.scale.set(
      spec.torsoRadiusScale[0] * 1.02,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.02,
    );
    jacket.castShadow = true;
    group.add(jacket);

    const lapel = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.05, 0.032, 12, 26),
      whiteMat,
    );
    lapel.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.22);
    lapel.position.set(nx, ny + 0.025, nz);
    group.add(lapel);

    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.095, 4), velvetMat);
      wing.rotation.z = side * (Math.PI / 2);
      wing.scale.set(0.75, 1.0, 0.55);
      wing.position.set(nx + side * 0.05, ny - 0.04, nz + spec.collarRadius + 0.025);
      group.add(wing);
    });
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), goldMat);
    stud.position.set(nx, ny - 0.04, nz + spec.collarRadius + 0.03);
    group.add(stud);
  }

  if (id === 'coat_trench_beige') {
    const camelMat = new THREE.MeshStandardMaterial({ color: 0xb98d5f, roughness: 0.78 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x5c3d24, roughness: 0.65 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc89b3c, roughness: 0.3, metalness: 0.7 });

    const coat = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.09, spec.bodyLength * 0.68, 12, 24),
      camelMat,
    );
    coat.rotation.x = Math.PI / 2;
    coat.position.set(0, spec.torsoCenterY, -0.02);
    coat.scale.set(
      spec.torsoRadiusScale[0] * 1.03,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.03,
    );
    coat.castShadow = true;
    group.add(coat);

    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(r * 1.08, 0.024, 10, 28),
      darkTrimMat,
    );
    belt.position.set(0, spec.torsoCenterY, -0.02);
    belt.scale.set(spec.torsoRadiusScale[0] * 1.03, spec.torsoRadiusScale[1] * 1.03, 1);
    group.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.042, 0.02), brassMat);
    buckle.position.set(0, spec.torsoCenterY + r * 1.07, -0.02);
    group.add(buckle);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.08, 0.04, 12, 24),
      camelMat,
    );
    collar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.32 : 0.2);
    collar.position.set(nx, ny + 0.03, nz);
    group.add(collar);
  }

  if (id === 'dress_silk_pearl') {
    const satinMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4e8d3,
      roughness: 0.28,
      metalness: 0.06,
      clearcoat: 0.6,
    });
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaf0,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 1.0,
    });

    const bodice = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.06, spec.bodyLength * 0.56, 12, 24),
      satinMat,
    );
    bodice.rotation.x = Math.PI / 2;
    bodice.position.set(0, spec.torsoCenterY, 0.04);
    bodice.scale.set(
      spec.torsoRadiusScale[0] * 1.02,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.02,
    );
    bodice.castShadow = true;
    group.add(bodice);

    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.06, r * 1.32, spec.bodyLength * 0.32, 24),
      satinMat,
    );
    skirt.rotation.x = Math.PI / 2;
    skirt.position.set(0, spec.torsoCenterY, -spec.bodyLength * 0.22);
    skirt.scale.set(spec.torsoRadiusScale[0] * 1.02, 1, spec.torsoRadiusScale[1] * 0.96);
    skirt.castShadow = true;
    group.add(skirt);

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), pearlMat);
      p.position.set(
        Math.cos(a) * r * 1.09 * spec.torsoRadiusScale[0],
        spec.torsoCenterY + Math.sin(a) * r * 1.09 * spec.torsoRadiusScale[1],
        -spec.bodyLength * 0.08,
      );
      group.add(p);
    }
  }

  if (id === 'scarf_cashmere_winter') {
    const knitMat = new THREE.MeshStandardMaterial({ color: 0xe6dac8, roughness: 0.92 });
    const wrap = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.08, 0.062, 16, 32),
      knitMat,
    );
    wrap.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.32 : 0.2);
    wrap.position.set(nx, ny + 0.02, nz);
    wrap.castShadow = true;
    group.add(wrap);

    [-1, 1].forEach((side) => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.16, 0.028), knitMat);
      tail.position.set(nx + side * 0.04, ny - 0.12, nz + spec.collarRadius + 0.02);
      tail.rotation.z = side * -0.14;
      tail.castShadow = true;
      group.add(tail);
    });
  }

  if (id === 'beret_paris_wool') {
    const woolMat = new THREE.MeshStandardMaterial({ color: 0x7f1d3a, roughness: 0.88 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 0.88 });

    const beretGroup = new THREE.Group();
    beretGroup.position.set(hx + hr * 0.14, hy + hr * 0.86, hz - hr * 0.05);
    beretGroup.rotation.set(-0.18, 0, -0.22);

    const disc = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.68, 22, 14), woolMat);
    disc.scale.set(1.08, 0.34, 1.08);
    disc.castShadow = true;
    beretGroup.add(disc);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.06, 10), woolMat);
    stem.position.y = hr * 0.24;
    beretGroup.add(stem);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 16), goldMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(hr * 0.22, 0.01, hr * 0.64);
    beretGroup.add(pin);

    group.add(beretGroup);
  }

  if (id === 'kimono_spring_sakura') {
    const pinkSilk = new THREE.MeshStandardMaterial({ color: 0xf3b4c2, roughness: 0.55 });
    const sageObi = new THREE.MeshStandardMaterial({ color: 0x99b193, roughness: 0.65 });
    const goldCord = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.72 });

    const robe = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.08, spec.bodyLength * 0.66, 12, 24),
      pinkSilk,
    );
    robe.rotation.x = Math.PI / 2;
    robe.position.set(0, spec.torsoCenterY, -0.02);
    robe.scale.set(
      spec.torsoRadiusScale[0] * 1.02,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.02,
    );
    robe.castShadow = true;
    group.add(robe);

    const obi = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.14, 24, 1, true),
      sageObi,
    );
    obi.rotation.x = Math.PI / 2;
    obi.position.set(0, spec.torsoCenterY, -0.04);
    obi.scale.set(spec.torsoRadiusScale[0] * 1.02, 1, spec.torsoRadiusScale[1] * 1.02);
    group.add(obi);

    const cord = new THREE.Mesh(new THREE.TorusGeometry(r * 1.12, 0.014, 10, 28), goldCord);
    cord.position.set(0, spec.torsoCenterY, -0.04);
    cord.scale.set(spec.torsoRadiusScale[0] * 1.02, spec.torsoRadiusScale[1] * 1.02, 1);
    group.add(cord);
  }

  if (id === 'shirt_linen_summer') {
    const linenMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.84 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.7 });

    const shirt = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.05, spec.bodyLength * 0.6, 12, 24),
      linenMat,
    );
    shirt.rotation.x = Math.PI / 2;
    shirt.position.set(0, spec.torsoCenterY, -0.01);
    shirt.scale.set(
      spec.torsoRadiusScale[0] * 1.01,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.01,
    );
    shirt.castShadow = true;
    group.add(shirt);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.04, 0.026, 10, 26),
      linenMat,
    );
    collar.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.2);
    collar.position.set(nx, ny + 0.02, nz);
    group.add(collar);

    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), woodMat);
    button.position.set(0, spec.torsoCenterY + r * 1.04, 0.05);
    group.add(button);
  }

  if (id === 'sweater_cable_emerald') {
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.88 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x0b524c, roughness: 0.9 });

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(r * 1.07, spec.bodyLength * 0.64, 12, 24),
      emeraldMat,
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(0, spec.torsoCenterY, -0.02);
    body.scale.set(
      spec.torsoRadiusScale[0] * 1.02,
      spec.torsoRadiusScale[2],
      spec.torsoRadiusScale[1] * 1.02,
    );
    body.castShadow = true;
    group.add(body);

    const turtleneck = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.07, 0.056, 14, 28),
      ribMat,
    );
    turtleneck.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.2);
    turtleneck.position.set(nx, ny + 0.03, nz);
    turtleneck.castShadow = true;
    group.add(turtleneck);
  }

  if (id === 'cape_velvet_midautumn') {
    const redVelvet = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.78 });

    const cape = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.88, r * 1.32, spec.bodyLength * 0.72, 24, 1, true, -Math.PI * 0.65, Math.PI * 1.3),
      redVelvet,
    );
    cape.rotation.x = Math.PI / 2;
    cape.rotation.y = Math.PI;
    cape.position.set(0, spec.torsoCenterY + 0.03, -0.04);
    cape.scale.set(spec.torsoRadiusScale[0] * 1.04, 1, spec.torsoRadiusScale[1] * 1.04);
    cape.castShadow = true;
    group.add(cape);

    const clasp = new THREE.Mesh(new THREE.TorusGeometry(spec.collarRadius * 1.04, 0.025, 10, 26), goldMat);
    clasp.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.2);
    clasp.position.set(nx, ny + 0.02, nz);
    group.add(clasp);

    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 14), goldMat);
    moon.position.set(nx, ny - 0.055, nz + spec.collarRadius + 0.022);
    group.add(moon);
  }

  if (id === 'collar_pearl_velvet') {
    const navyVelvet = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xfffaf2, roughness: 0.14, clearcoat: 1.0 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.24, metalness: 0.88 });

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius, 0.028, 12, 32),
      navyVelvet,
    );
    band.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.2);
    band.position.set(nx, ny + 0.02, nz);
    group.add(band);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), pearlMat);
      const local = new THREE.Vector3(
        Math.cos(a) * spec.collarRadius,
        Math.sin(a) * spec.collarRadius,
        0.022,
      );
      local.applyEuler(band.rotation);
      bead.position.set(nx + local.x, ny + 0.02 + local.y, nz + local.z);
      group.add(bead);
    }

    const charm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.018), goldMat);
    charm.position.set(nx, ny - 0.068, nz + spec.collarRadius + 0.022);
    group.add(charm);
  }

  if (id === 'leash_harness_y' || id === 'leash_retractable') {
    const isHarness = id === 'leash_harness_y';
    const strapColor = isHarness ? 0x1e3a5f : 0xff7a2f;
    const padColor = isHarness ? 0xff7a2f : 0x2b2d42;
    const strapMat = new THREE.MeshStandardMaterial({ color: strapColor, roughness: 0.6 });
    const padMat = new THREE.MeshStandardMaterial({ color: padColor, roughness: 0.72 });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.85,
    });

    const frontStrap = new THREE.Mesh(
      new THREE.TorusGeometry(spec.collarRadius * 1.04, 0.025, 10, 28),
      padMat,
    );
    frontStrap.rotation.x = Math.PI / 2 + (spec.isDogProportions ? 0.34 : 0.22);
    frontStrap.position.set(nx, ny + 0.01, nz);
    group.add(frontStrap);

    if (isHarness) {
      const chestGirth = new THREE.Mesh(
        new THREE.TorusGeometry(r * 1.04, 0.026, 10, 28),
        strapMat,
      );
      chestGirth.position.set(0, spec.torsoCenterY, 0.08);
      chestGirth.scale.set(spec.torsoRadiusScale[0] * 1.02, spec.torsoRadiusScale[1] * 1.02, 1);
      group.add(chestGirth);
    }

    const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), metalMat);
    dRing.position.set(0, spec.torsoCenterY + r * 1.02, 0.06);
    group.add(dRing);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, spec.torsoCenterY + r * 1.04, 0.06),
      new THREE.Vector3(0.08, spec.torsoCenterY + r * 1.35, -0.15),
      new THREE.Vector3(0.14, spec.torsoCenterY + r * 1.65, -0.38),
    ]);
    const leashGeo = new THREE.TubeGeometry(curve, 18, 0.013, 8, false);
    const leashCord = new THREE.Mesh(leashGeo, padMat);
    group.add(leashCord);

    const handle = new THREE.Mesh(
      isHarness
        ? new THREE.TorusGeometry(0.065, 0.015, 8, 20)
        : new THREE.BoxGeometry(0.11, 0.08, 0.045),
      strapMat,
    );
    handle.position.set(0.14, spec.torsoCenterY + r * 1.69, -0.41);
    group.add(handle);
  }

  return group;
}

export const PetFittingStage3D: React.FC<PetFittingStage3DProps> = ({
  breed,
  weightKg,
  heightCm,
  equippedAccessories,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [contextLost, setContextLost] = useState<boolean>(false);

  const autoRotateRef = useRef<boolean>(autoRotate);
  autoRotateRef.current = autoRotate;

  const sceneRefs = useRef<{
    scene?: THREE.Scene;
    renderer?: THREE.WebGLRenderer;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    petAssembly?: THREE.Group;
    petGroup?: THREE.Group;
    accessoriesGroup?: THREE.Group;
    tailPivot?: THREE.Group;
    headGroup?: THREE.Group;
  }>({});

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 440;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);
    scene.fog = new THREE.Fog(0xffffff, 7.5, 18);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 30);
    camera.position.set(1.65, 1.25, 2.35);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 3-Point Clean White Studio Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xf1f5f9, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.7);
    keyLight.position.set(2.8, 4.2, 3.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    const d = 1.9;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
    rimLight.position.set(-2.5, 2.2, -2.8);
    scene.add(rimLight);

    // Pedestal Stage
    const podiumGroup = new THREE.Group();
    const podiumMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72,
      metalness: 0.04,
    });
    const podiumRimMat = new THREE.MeshStandardMaterial({
      color: 0xcfece6,
      roughness: 0.6,
      metalness: 0.08,
    });
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.10, 0.14, 48), podiumMat);
    podium.position.y = -0.07;
    podium.receiveShadow = true;
    podiumGroup.add(podium);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.022, 12, 48), podiumRimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.0;
    podiumGroup.add(ring);

    const shadowTex = createContactShadowTexture();
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 32),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.004;
    podiumGroup.add(shadowDisc);
    scene.add(podiumGroup);

    const petAssembly = new THREE.Group();
    const petGroup = new THREE.Group();
    const accessoriesGroup = new THREE.Group();
    petAssembly.add(petGroup);
    petAssembly.add(accessoriesGroup);
    scene.add(petAssembly);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.56, 0.05);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.4;
    controls.maxDistance = 4.4;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.update();

    sceneRefs.current = {
      scene,
      renderer,
      camera,
      controls,
      petAssembly,
      petGroup,
      accessoriesGroup,
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, entry.contentRect.width);
        const h = Math.max(260, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
      controls.autoRotateSpeed = 1.5;
      controls.update();

      const tailPivot = sceneRefs.current.tailPivot;
      if (tailPivot) {
        tailPivot.rotation.z = Math.sin(elapsed * 5.0) * 0.22;
      }
      const headGroup = sceneRefs.current.headGroup;
      if (headGroup) {
        headGroup.rotation.z = Math.sin(elapsed * 1.8) * 0.035;
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      shadowTex.dispose();
      disposeGroup(scene);
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild pet & accessories when breed or equipped list changes
  useEffect(() => {
    const { renderer, petGroup, accessoriesGroup } = sceneRefs.current;
    if (!petGroup || !accessoriesGroup || !renderer) return;

    while (petGroup.children.length > 0) {
      const child = petGroup.children[0];
      petGroup.remove(child);
      disposeGroup(child);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const built = createRealisticPet(breed, maxAniso);
    petGroup.add(built.root);
    sceneRefs.current.tailPivot = built.tailPivot;
    sceneRefs.current.headGroup = built.headGroup;

    while (accessoriesGroup.children.length > 0) {
      const child = accessoriesGroup.children[0];
      accessoriesGroup.remove(child);
      disposeGroup(child);
    }

    equippedAccessories.forEach((accId) => {
      const acc = buildAccessoryGroup(accId, breed);
      accessoriesGroup.add(acc);
    });
  }, [breed, equippedAccessories]);

  // Apply real-time weight (kg) & height (cm) proportional scaling
  useEffect(() => {
    const { petAssembly, controls } = sceneRefs.current;
    if (!petAssembly) return;

    const spec = BREED_SPECS[breed];
    const heightRatio = THREE.MathUtils.clamp(heightCm / spec.refHeightCm, 0.68, 1.48);
    const massRatio = THREE.MathUtils.clamp(Math.cbrt(weightKg / spec.refWeightKg), 0.72, 1.42);
    const lengthRatio = THREE.MathUtils.clamp(heightRatio * 0.58 + massRatio * 0.42, 0.72, 1.42);

    petAssembly.scale.set(massRatio, heightRatio, lengthRatio);
    if (controls) {
      controls.target.set(0, 0.52 * heightRatio, 0.05);
    }
  }, [breed, weightKg, heightCm]);

  const handleResetView = () => {
    const { camera, controls } = sceneRefs.current;
    if (!camera || !controls) return;
    const spec = BREED_SPECS[breed];
    const heightRatio = THREE.MathUtils.clamp(heightCm / spec.refHeightCm, 0.68, 1.48);
    camera.position.set(1.65, 1.25, 2.35);
    controls.target.set(0, 0.52 * heightRatio, 0.05);
    controls.update();
  };

  return (
    <div className="relative w-full h-[410px] sm:h-[470px] rounded-md border border-[#CFECE6] bg-white overflow-hidden">
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 bg-white flex flex-col items-center justify-center p-6 text-center">
          <p className="font-display text-lg font-bold text-[#102A28]">
            Đang khôi phục khung hình 3D...
          </p>
          <p className="text-xs text-[#4E6B68] mt-1">
            Vui lòng đợi giây lát hoặc tải lại trang nếu trình duyệt tạm dừng WebGL.
          </p>
        </div>
      )}

      {/* Top Left Spec Readout */}
      <div className="absolute top-3 left-3 pointer-events-none bg-white/95 border border-[#CFECE6] rounded px-3 py-1.5 text-xs font-medium text-[#102A28]">
        <span>{getBreedLabelVi(breed)}</span>
        <span aria-hidden="true" className="mx-1.5 text-[#4E6B68]">·</span>
        <span className="tabular-nums font-semibold text-[#0F766E]">
          {weightKg}kg · {heightCm}cm
        </span>
      </div>

      {/* Bottom Camera Controls */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRotate(!autoRotate)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              autoRotate
                ? 'bg-[#0F766E] border-[#0F766E] text-white'
                : 'bg-white/95 border-[#CFECE6] text-[#102A28]'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{autoRotate ? 'Đang tự xoay' : 'Tự động xoay'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="px-3 py-1.5 rounded-xl bg-white/95 border border-[#CFECE6] hover:border-[#0F766E] text-xs font-semibold text-[#102A28] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại góc nhìn</span>
          </button>
        </div>

        <span className="hidden sm:inline-block bg-white/90 border border-[#CFECE6] rounded px-2.5 py-1 text-[11px] text-[#4E6B68]">
          Kéo xoay 360° · Cuộn thu phóng
        </span>
      </div>
    </div>
  );
};
