import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ColorwaySpec } from '../data/products';
import { Rotate3d, Layers, Eye, Sparkles } from 'lucide-react';

export type CameraAnglePreset = 'profile' | 'quarter' | 'top' | 'heel';

interface LuxuryShoe3DStageProps {
  colorway: ColorwaySpec;
  exploded: boolean;
  onToggleExploded: () => void;
  cameraPreset: CameraAnglePreset;
  onChangeCameraPreset: (preset: CameraAnglePreset) => void;
  activeHotspot: 'vamp' | 'chassis' | 'heel' | null;
  onSelectHotspot: (spot: 'vamp' | 'chassis' | 'heel' | null) => void;
  compact?: boolean;
}

// Procedural subtle leather grain bump texture
function createLeatherBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 105 + Math.floor(Math.random() * 50);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

// Procedural woven carbon fiber bump/pattern texture
function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#141417';
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const shift = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = shift ? '#282930' : '#101014';
      ctx.fillRect(x, y, 7, 7);
      ctx.fillStyle = shift ? '#383a44' : '#1b1c22';
      ctx.fillRect(x + 1, y + 1, 5, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  return tex;
}

// Procedural studio reflection environment map for gleaming 24K gold & patina leather
function createStudioEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060608);

  const softboxMat1 = new THREE.MeshBasicMaterial({ color: 0xfff5e0 });
  const softbox1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 4), softboxMat1);
  softbox1.position.set(0, 8, 4);
  softbox1.lookAt(0, 0, 0);
  envScene.add(softbox1);

  const rimGoldMat = new THREE.MeshBasicMaterial({ color: 0xd4af37 });
  const rimStrip = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.2), rimGoldMat);
  rimStrip.position.set(-7, 4, -6);
  rimStrip.lookAt(0, 0, 0);
  envScene.add(rimStrip);

  const coolFillMat = new THREE.MeshBasicMaterial({ color: 0x9ab4d8 });
  const coolFill = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), coolFillMat);
  coolFill.position.set(8, 3, 5);
  coolFill.lookAt(0, 0, 0);
  envScene.add(coolFill);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export const LuxuryShoe3DStage: React.FC<LuxuryShoe3DStageProps> = ({
  colorway,
  exploded,
  onToggleExploded,
  cameraPreset,
  onChangeCameraPreset,
  activeHotspot,
  onSelectHotspot,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Refs synced into the animation loop
  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;

  const cameraPresetRef = useRef(cameraPreset);
  cameraPresetRef.current = cameraPreset;

  const materialsRef = useRef<{
    upper?: THREE.MeshPhysicalMaterial;
    secondary?: THREE.MeshPhysicalMaterial;
    sole?: THREE.MeshStandardMaterial;
    gold?: THREE.MeshStandardMaterial;
    lining?: THREE.MeshStandardMaterial;
  }>({});

  // Smoothly update live materials whenever colorway changes
  useEffect(() => {
    const mats = materialsRef.current;
    if (mats.upper) {
      mats.upper.color.set(colorway.upperHex);
      mats.upper.roughness = colorway.roughness;
      mats.upper.metalness = colorway.metalness;
    }
    if (mats.secondary) {
      mats.secondary.color.set(colorway.secondaryHex);
    }
    if (mats.sole) {
      mats.sole.color.set(colorway.soleHex);
    }
    if (mats.gold) {
      mats.gold.color.set(colorway.hardwareHex);
    }
    if (mats.lining) {
      mats.lining.color.set(colorway.liningHex);
    }
  }, [colorway]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 480;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100);
    camera.position.set(4.3, 1.9, 5.4);
    camera.lookAt(0, 0.1, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.appendChild(renderer.domElement);

    // Environment reflections
    const envMap = createStudioEnvMap(renderer);
    scene.environment = envMap;

    // Dramatic Luxury Atelier Lighting
    const ambient = new THREE.AmbientLight(0xfff8eb, 0.45);
    scene.add(ambient);

    const keyLight = new THREE.SpotLight(0xfff4e0, 52, 25, Math.PI / 4, 0.65, 1.4);
    keyLight.position.set(5, 7.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const goldRimLight = new THREE.SpotLight(0xd4af37, 38, 20, Math.PI / 3, 0.7, 1.3);
    goldRimLight.position.set(-5.5, 3.8, -4.5);
    scene.add(goldRimLight);

    const coolEdgeLight = new THREE.DirectionalLight(0xc9dbf5, 1.4);
    coolEdgeLight.position.set(-3, 2, 6);
    scene.add(coolEdgeLight);

    const underGlow = new THREE.PointLight(0xd4af37, 3.2, 6);
    underGlow.position.set(0, -1.1, 0);
    scene.add(underGlow);

    // Procedural Textures
    const leatherBump = createLeatherBumpTexture();
    const carbonTex = createCarbonWeaveTexture();

    // Shared Luxury Materials
    const upperMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.upperHex),
      roughness: colorway.roughness,
      metalness: colorway.metalness,
      clearcoat: 0.55,
      clearcoatRoughness: 0.25,
      bumpMap: leatherBump,
      bumpScale: 0.008,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xfff1d6),
    });

    const secondaryMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorway.secondaryHex),
      roughness: 0.28,
      metalness: 0.2,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
      map: carbonTex,
      bumpMap: carbonTex,
      bumpScale: 0.012,
    });

    const soleMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.soleHex),
      roughness: 0.42,
      metalness: 0.16,
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.hardwareHex),
      roughness: 0.18,
      metalness: 0.94,
      envMapIntensity: 1.8,
    });

    const liningMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorway.liningHex),
      roughness: 0.52,
      metalness: 0.05,
    });

    materialsRef.current = {
      upper: upperMat,
      secondary: secondaryMat,
      sole: soleMat,
      gold: goldMat,
      lining: liningMat,
    };

    // =======================================================================
    // BUILD BESPOKE MULTI-LAYER SCULPTURAL LUXURY SHOE ("L'AETHELGARD 3D")
    // =======================================================================
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const shoeAssembly = new THREE.Group();
    rootGroup.add(shoeAssembly);

    // Sub-groups for interactive exploded anatomy view!
    const outsoleGroup = new THREE.Group();
    const torsionGoldGroup = new THREE.Group();
    const upperBodyGroup = new THREE.Group();
    const heelCarbonGroup = new THREE.Group();
    const lacingHardwareGroup = new THREE.Group();

    shoeAssembly.add(
      outsoleGroup,
      torsionGoldGroup,
      upperBodyGroup,
      heelCarbonGroup,
      lacingHardwareGroup
    );

    // Helper: create footprint shape (anatomical asymmetrical luxury Italian last)
    const createFootprintShape = (scale = 1.0, lengthOffset = 0) => {
      const s = new THREE.Shape();
      // X goes from heel (-1.75) to sleek almond toe (+1.85)
      s.moveTo(-1.72 * scale, 0);
      // Lateral side curve
      s.bezierCurveTo(
        -1.72 * scale,
        0.52 * scale,
        -1.05 * scale,
        0.58 * scale,
        -0.35 * scale,
        0.48 * scale
      );
      s.bezierCurveTo(
        0.35 * scale,
        0.66 * scale,
        1.25 * scale,
        0.58 * scale,
        (1.78 + lengthOffset) * scale,
        0.16 * scale
      );
      // Sleek Italian almond toe tip
      s.bezierCurveTo(
        (1.94 + lengthOffset) * scale,
        0.04 * scale,
        (1.94 + lengthOffset) * scale,
        -0.08 * scale,
        (1.76 + lengthOffset) * scale,
        -0.2 * scale
      );
      // Medial arch curve (graceful waist nip)
      s.bezierCurveTo(
        1.2 * scale,
        -0.56 * scale,
        0.35 * scale,
        -0.62 * scale,
        -0.25 * scale,
        -0.36 * scale
      );
      s.bezierCurveTo(
        -0.95 * scale,
        -0.46 * scale,
        -1.72 * scale,
        -0.48 * scale,
        -1.72 * scale,
        0
      );
      return s;
    };

    // 1. ARCHITECTURAL SPLIT OUTSOLE & CANTILEVERED HEEL POD
    const forefootShape = createFootprintShape(1.02, 0.04);
    const outsoleExtrude = new THREE.ExtrudeGeometry(forefootShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 5,
      curveSegments: 36,
    });
    outsoleExtrude.rotateX(Math.PI / 2);

    // Sculpt dynamic rocker & hollowed arch profile on the sole vertices
    const solePos = outsoleExtrude.attributes.position;
    for (let i = 0; i < solePos.count; i++) {
      const x = solePos.getX(i);
      const y = solePos.getY(i);
      const z = solePos.getZ(i);

      // Toe spring upward curve
      let rocker = 0;
      if (x > 0.7) {
        rocker = Math.pow(x - 0.7, 2) * 0.16;
      }
      // Dramatic cantilevered negative-space arch carve under midfoot/heel
      let archCarve = 0;
      if (x < -0.15 && x > -1.35 && y < -0.05) {
        const t = Math.sin(((x + 1.35) / 1.2) * Math.PI);
        archCarve = t * 0.16;
      }
      // Rear heel aerodynamic flare
      let heelLift = 0;
      if (x < -0.5) {
        heelLift = Math.pow((-x - 0.5) / 1.3, 1.5) * 0.18;
      }
      // Subtle rear flare outward
      if (x < -1.2) {
        solePos.setZ(i, z * 1.07);
      }

      solePos.setY(i, y + rocker + archCarve + heelLift - 0.34);
    }
    outsoleExtrude.computeVertexNormals();
    const soleMesh = new THREE.Mesh(outsoleExtrude, soleMat);
    soleMesh.castShadow = true;
    soleMesh.receiveShadow = true;
    outsoleGroup.add(soleMesh);

    // Micro-lug tread accents along forefoot bottom
    for (let i = 0; i < 7; i++) {
      const lugGeo = new THREE.BoxGeometry(0.09, 0.045, 0.85 - i * 0.05);
      const lug = new THREE.Mesh(lugGeo, soleMat);
      const lx = 0.25 + i * 0.2;
      const ly = -0.57 + (lx > 0.7 ? Math.pow(lx - 0.7, 2) * 0.15 : 0);
      lug.position.set(lx, ly, 0);
      outsoleGroup.add(lug);
    }

    // 2. SIGNATURE 24K BRUSHED GOLD CANTILEVERED TORSION BRIDGE
    const bridgeCurveLat = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.45, -0.35, 0.49),
      new THREE.Vector3(-0.25, -0.22, 0.44),
      new THREE.Vector3(-0.98, 0.02, 0.51),
      new THREE.Vector3(-1.68, 0.22, 0.46),
      new THREE.Vector3(-1.82, 0.18, 0.0),
      new THREE.Vector3(-1.68, 0.22, -0.46),
      new THREE.Vector3(-0.98, 0.02, -0.51),
      new THREE.Vector3(-0.25, -0.22, -0.44),
      new THREE.Vector3(0.45, -0.35, -0.49),
    ]);
    const goldBridgeGeo = new THREE.TubeGeometry(bridgeCurveLat, 90, 0.058, 16, false);
    const goldBridgeMesh = new THREE.Mesh(goldBridgeGeo, goldMat);
    goldBridgeMesh.castShadow = true;
    torsionGoldGroup.add(goldBridgeMesh);

    // Lower gold suspension loop under heel arch (matches flagship image!)
    const lowerArchLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.45, -0.26, 0.43),
      new THREE.Vector3(-0.85, -0.42, 0.45),
      new THREE.Vector3(-1.35, -0.32, 0.46),
      new THREE.Vector3(-1.48, -0.02, 0.48),
    ]);
    const loopGeoR = new THREE.TubeGeometry(lowerArchLoop, 48, 0.048, 14, false);
    const loopMeshR = new THREE.Mesh(loopGeoR, goldMat);
    torsionGoldGroup.add(loopMeshR);

    const lowerArchLoopL = new THREE.CatmullRomCurve3(
      lowerArchLoop.points.map((p) => new THREE.Vector3(p.x, p.y, -p.z))
    );
    const loopGeoL = new THREE.TubeGeometry(lowerArchLoopL, 48, 0.048, 14, false);
    const loopMeshL = new THREE.Mesh(loopGeoL, goldMat);
    torsionGoldGroup.add(loopMeshL);

    // Crossbar torsion plate under arch
    const plateGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.88, 20);
    plateGeo.rotateX(Math.PI / 2);
    const torsionPin = new THREE.Mesh(plateGeo, goldMat);
    torsionPin.position.set(-0.85, -0.41, 0);
    torsionGoldGroup.add(torsionPin);

    // 3. HAND-LASTED ITALIAN CALFSKIN UPPER (SCULPTED LOFTED LATHE/SURFACE)
    const upperGeo = new THREE.SphereGeometry(1, 72, 48);
    const uPos = upperGeo.attributes.position;

    for (let i = 0; i < uPos.count; i++) {
      const ox = uPos.getX(i); // -1 .. 1 along length
      const oy = uPos.getY(i); // -1 .. 1 height
      const oz = uPos.getZ(i); // -1 .. 1 width

      // Map ox to shoe length [-1.68 .. +1.76]
      const x = ox * 1.72 + 0.04;

      // Width profile along shoe length
      let halfWidth = 0.54;
      if (x > 0.5) {
        // Taper toward sleek Italian almond toe
        const t = Math.min(1, (x - 0.5) / 1.28);
        halfWidth = 0.55 * (1 - Math.pow(t, 1.75) * 0.72);
      } else if (x < -0.1 && x > -0.9) {
        // Tailored medial waist nip
        halfWidth = 0.47;
      } else if (x <= -0.9) {
        halfWidth = 0.49 * (1 - Math.pow((-x - 0.9) / 0.85, 2) * 0.25);
      }

      // Slight anatomical asymmetry
      const asymOffset = x > 0.1 ? 0.03 * Math.sin(((x - 0.1) / 1.6) * Math.PI) : 0;
      const z = oz * halfWidth + asymOffset;

      // Upper silhouette height profile (sleek vamp -> rising instep -> sculpted ankle collar -> high Achilles tab)
      let topProfile = 0.25;
      if (x >= 0.45) {
        // Low sleek almond vamp
        const t = Math.max(0, Math.min(1, (1.76 - x) / 1.31));
        topProfile = -0.14 + Math.pow(t, 0.72) * 0.56;
      } else if (x > -0.65) {
        // Rising throat/instep ridge
        const t = (0.45 - x) / 1.1;
        topProfile = 0.42 + Math.sin(t * Math.PI * 0.68) * 0.52;
      } else {
        // Ankle collar dip & high sculpted Achilles heel crest!
        const t = Math.min(1, (-x - 0.65) / 1.05);
        const dip = Math.sin(t * Math.PI) * 0.24;
        const crest = Math.pow(t, 2.4) * 0.46;
        topProfile = 0.82 - dip + crest;
      }

      // Sole baseline height
      let bottomProfile = -0.34;
      if (x > 0.7) bottomProfile += Math.pow(x - 0.7, 2) * 0.16;
      if (x < -0.5) bottomProfile += Math.pow((-x - 0.5) / 1.3, 1.5) * 0.22;

      let y = oy >= 0 ? bottomProfile + (topProfile - bottomProfile) * Math.pow(oy, 0.75) : bottomProfile;

      // Carve ankle opening cavity at top-rear so interior leather lining shows!
      if (x < -0.38 && x > -1.48 && oy > 0.58 && Math.abs(oz) < 0.72) {
        const cx = (x + 0.94) / 0.54;
        const cz = oz / 0.72;
        const dist = cx * cx + cz * cz;
        if (dist < 1.0) {
          y -= (1.0 - dist) * 0.48;
        }
      }

      uPos.setXYZ(i, x, y, z);
    }
    upperGeo.computeVertexNormals();
    const upperMesh = new THREE.Mesh(upperGeo, upperMat);
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    upperBodyGroup.add(upperMesh);

    // Interior Supple Calfskin Ankle Collar Lining & Footbed
    const collarTorusGeo = new THREE.TorusGeometry(0.41, 0.068, 20, 48);
    collarTorusGeo.rotateX(Math.PI / 2);
    collarTorusGeo.scale(1.25, 1.0, 0.82);
    const collarRim = new THREE.Mesh(collarTorusGeo, liningMat);
    collarRim.position.set(-0.92, 0.68, 0);
    collarRim.rotation.z = -0.22;
    upperBodyGroup.add(collarRim);

    const insoleGeo = new THREE.CapsuleGeometry(0.3, 1.9, 8, 20);
    insoleGeo.rotateZ(Math.PI / 2);
    insoleGeo.scale(1, 0.15, 1.1);
    const insoleMesh = new THREE.Mesh(insoleGeo, liningMat);
    insoleMesh.position.set(-0.2, 0.18, 0);
    upperBodyGroup.add(insoleMesh);

    // Sculpted Padded Tongue rising proudly at instep
    const tongueGeo = new THREE.BoxGeometry(0.78, 0.09, 0.48, 16, 4, 12);
    const tPos = tongueGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const tx = tPos.getX(i);
      const ty = tPos.getY(i);
      const tz = tPos.getZ(i);
      // Curve across width & round top edge
      const archZ = -Math.pow(tz * 1.6, 2) * 0.18;
      const taper = tx < 0 ? 1 - Math.pow(-tx / 0.45, 2) * 0.25 : 1;
      tPos.setXYZ(i, tx, ty + archZ, tz * taper);
    }
    tongueGeo.computeVertexNormals();
    const tongueMesh = new THREE.Mesh(tongueGeo, upperMat);
    tongueMesh.position.set(-0.42, 0.88, 0);
    tongueMesh.rotation.z = -0.68;
    tongueMesh.castShadow = true;
    upperBodyGroup.add(tongueMesh);

    // Gold-Edged Shield Crest on Tongue (Matches flagship image!)
    const crestGeo = new THREE.ConeGeometry(0.11, 0.035, 3);
    crestGeo.rotateX(Math.PI / 2);
    crestGeo.rotateZ(Math.PI);
    const crestGold = new THREE.Mesh(crestGeo, goldMat);
    crestGold.position.set(-0.56, 1.01, 0);
    crestGold.rotation.z = -0.68;
    lacingHardwareGroup.add(crestGold);

    // 4. 3K WOVEN CARBON-FIBER HEEL COUNTER & GOLD PIPING
    const heelCupGeo = new THREE.CylinderGeometry(0.47, 0.51, 0.58, 40, 12, true, Math.PI * 0.58, Math.PI * 0.84);
    const hPos = heelCupGeo.attributes.position;
    for (let i = 0; i < hPos.count; i++) {
      const hx = hPos.getX(i);
      const hy = hPos.getY(i);
      const hz = hPos.getZ(i);
      // Taper gently upward & sweep forward
      const sweep = hy * 0.22;
      hPos.setXYZ(i, hx - 1.22 + sweep, hy + 0.22, hz * 0.96);
    }
    heelCupGeo.computeVertexNormals();
    const carbonCup = new THREE.Mesh(heelCupGeo, secondaryMat);
    carbonCup.castShadow = true;
    heelCarbonGroup.add(carbonCup);

    // Gold Piping Trim along Carbon Heel Counter Seam
    const seamCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.05, -0.06, 0.48),
      new THREE.Vector3(-1.22, 0.26, 0.45),
      new THREE.Vector3(-1.46, 0.58, 0.32),
    ]);
    const seamTubeR = new THREE.Mesh(new THREE.TubeGeometry(seamCurveR, 28, 0.014, 10, false), goldMat);
    heelCarbonGroup.add(seamTubeR);

    const seamCurveL = new THREE.CatmullRomCurve3(
      seamCurveR.points.map((p) => new THREE.Vector3(p.x, p.y, -p.z))
    );
    const seamTubeL = new THREE.Mesh(new THREE.TubeGeometry(seamCurveL, 28, 0.014, 10, false), goldMat);
    heelCarbonGroup.add(seamTubeL);

    // 5. 24K BRUSHED GOLD EYELETS & WAXED FLAT LACES (7 PAIRS)
    const eyeletGeo = new THREE.TorusGeometry(0.036, 0.013, 12, 24);
    const laceMat = new THREE.MeshStandardMaterial({
      color: 0x151518,
      roughness: 0.75,
      metalness: 0.05,
    });

    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const ex = 0.42 - t * 0.78;
      const ey = 0.41 + t * 0.46;
      const ez = 0.24 + (1 - Math.abs(t - 0.5)) * 0.03;

      // Right gold eyelet
      const eyeR = new THREE.Mesh(eyeletGeo, goldMat);
      eyeR.position.set(ex, ey, ez);
      eyeR.rotation.set(0.55, 0.35, -0.5);
      lacingHardwareGroup.add(eyeR);

      // Left gold eyelet
      const eyeL = new THREE.Mesh(eyeletGeo, goldMat);
      eyeL.position.set(ex, ey, -ez);
      eyeL.rotation.set(-0.55, -0.35, -0.5);
      lacingHardwareGroup.add(eyeL);

      // Waxed tailored lace strap bridging across instep
      const laceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ex, ey + 0.01, ez - 0.01),
        new THREE.Vector3(ex + 0.02, ey + 0.055, 0),
        new THREE.Vector3(ex, ey + 0.01, -ez + 0.01),
      ]);
      const laceGeo = new THREE.TubeGeometry(laceCurve, 20, 0.018, 8, false);
      laceGeo.scale(1.35, 0.55, 1);
      const laceMesh = new THREE.Mesh(laceGeo, laceMat);
      lacingHardwareGroup.add(laceMesh);
    }

    // Luxury Engraved Gold Lace Dubrae Lock at Bottom Lace
    const dubraeGeo = new THREE.BoxGeometry(0.07, 0.024, 0.22);
    const dubrae = new THREE.Mesh(dubraeGeo, goldMat);
    dubrae.position.set(0.45, 0.45, 0);
    dubrae.rotation.z = -0.45;
    lacingHardwareGroup.add(dubrae);

    // 6. FLOATING GALLERY PEDESTAL RING & AMBIENT GOLD DUST PARTICLES
    const ringGeo = new THREE.RingGeometry(1.85, 1.88, 96);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = -0.95;
    scene.add(ringMesh);

    const innerRingGeo = new THREE.RingGeometry(1.15, 1.165, 80);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.position.y = -0.95;
    scene.add(innerRing);

    const shadowPlaneGeo = new THREE.PlaneGeometry(8, 8);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.45 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = -0.96;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // Subtle floating 24K gold dust particles
    const particleCount = 65;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 1.4 + Math.random() * 2.4;
      const theta = Math.random() * Math.PI * 2;
      pPositions[i * 3] = Math.cos(theta) * r;
      pPositions[i * 3 + 1] = -0.8 + Math.random() * 2.6;
      pPositions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xe6c667,
      size: 0.032,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Initial dramatic gallery angle
    shoeAssembly.rotation.y = -0.45;
    shoeAssembly.rotation.z = 0.08;

    // =======================================================================
    // INTERACTIVE POINTER DRAG ORBIT + INERTIA + CAMERA PRESETS
    // =======================================================================
    let dragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = -0.48;
    let targetRotX = 0.12;
    let currentRotY = -0.48;
    let currentRotX = 0.12;
    let targetZoom = compact ? 5.6 : 5.1;
    let currentZoom = targetZoom;
    let lastUserInteract = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      setIsDragging(true);
      prevX = e.clientX;
      prevY = e.clientY;
      lastUserInteract = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotY += dx * 0.009;
      targetRotX = Math.max(-0.55, Math.min(0.85, targetRotX + dy * 0.007));
      lastUserInteract = performance.now();
    };

    const onPointerUp = () => {
      dragging = false;
      setIsDragging(false);
    };

    const onWheel = (e: WheelEvent) => {
      // Only zoom when hovering directly with modifier or gentle pinch so page scroll remains effortless
      if (e.ctrlKey || Math.abs(e.deltaY) < 40) {
        e.preventDefault();
        targetZoom = Math.max(3.6, Math.min(7.2, targetZoom + e.deltaY * 0.004));
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    // Apply camera preset angles when clicked
    let appliedPreset: CameraAnglePreset | null = null;

    let animId = 0;
    let explodeFactor = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const now = performance.now();

      // Sync preset selection
      if (appliedPreset !== cameraPresetRef.current) {
        appliedPreset = cameraPresetRef.current;
        lastUserInteract = now;
        if (appliedPreset === 'quarter') {
          targetRotY = -0.52;
          targetRotX = 0.14;
        } else if (appliedPreset === 'profile') {
          targetRotY = 0.0;
          targetRotX = 0.04;
        } else if (appliedPreset === 'top') {
          targetRotY = -0.35;
          targetRotX = 0.78;
        } else if (appliedPreset === 'heel') {
          targetRotY = -2.35;
          targetRotX = 0.16;
        }
      }

      // Gentle luxury showroom auto-turntable when idle
      if (!dragging && now - lastUserInteract > 3200) {
        targetRotY += 0.0032;
      }

      currentRotY += (targetRotY - currentRotY) * 0.08;
      currentRotX += (targetRotX - currentRotX) * 0.08;
      currentZoom += (targetZoom - currentZoom) * 0.08;

      rootGroup.rotation.y = currentRotY;
      rootGroup.rotation.x = currentRotX;

      // Floating levitation motion
      rootGroup.position.y = Math.sin(elapsed * 1.5) * 0.075 + 0.08;

      // Smooth Exploded-View Engineering Animation!
      const targetExplode = explodedRef.current ? 1 : 0;
      explodeFactor += (targetExplode - explodeFactor) * 0.08;

      outsoleGroup.position.y = -explodeFactor * 0.48;
      torsionGoldGroup.position.y = -explodeFactor * 0.22;
      upperBodyGroup.position.y = explodeFactor * 0.14;
      heelCarbonGroup.position.set(-explodeFactor * 0.34, explodeFactor * 0.18, 0);
      lacingHardwareGroup.position.y = explodeFactor * 0.44;

      // Subtle ring & particle orbit
      particles.rotation.y = elapsed * 0.08;
      ringMesh.rotation.z = elapsed * 0.1;

      camera.position.set(0, 0.65, currentZoom);
      camera.lookAt(0, 0.02, 0);

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      leatherBump.dispose();
      carbonTex.dispose();
      envMap.dispose();
      renderer.dispose();
      if (container.contains(domEl)) {
        container.removeChild(domEl);
      }
    };
  }, [compact]);

  return (
    <div className="relative w-full h-full select-none group">
      {/* Subtle radial champagne spotlight behind 3D stage */}
      <div
        className="pointer-events-none absolute inset-0 opacity-75 transition-opacity duration-700"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${colorway.hardwareHex}22 0%, rgba(15,15,20,0.4) 45%, transparent 72%)`,
        }}
      />

      {/* Interactive WebGL Canvas */}
      <div
        ref={mountRef}
        className={`w-full h-full ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        title="Drag in 360° to inspect sculpture"
      />

      {/* Top HUD Telemetry Badge */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between text-[11px] font-mono tracking-[0.2em] uppercase text-champagne-300/80">
        <div className="flex items-center gap-2 luxury-glass-subtle px-3 py-1.5 rounded-full">
          <span className="h-2 w-2 rounded-full bg-champagne-400 animate-pulse" />
          <span>REAL-TIME 3D ATELIER ENGINE</span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 luxury-glass-subtle px-3 py-1.5 rounded-full text-champagne-200/70">
          <Rotate3d className="w-3.5 h-3.5 text-champagne-400" />
          <span>DRAG 360°</span>
        </div>
      </div>

      {/* Interactive Craftsmanship Anatomy Hotspots */}
      {!compact && (
        <div className="pointer-events-none absolute inset-0">
          {/* Vamp Hotspot */}
          <button
            type="button"
            onClick={() => onSelectHotspot(activeHotspot === 'vamp' ? null : 'vamp')}
            className="pointer-events-auto absolute top-[44%] left-[64%] -translate-x-1/2 -translate-y-1/2 group/spot"
            aria-label="Inspect Tuscan Box-Calf Vamp"
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-champagne-400 opacity-50" />
              <span
                className={`relative inline-flex rounded-full h-3.5 w-3.5 border transition-transform duration-300 ${
                  activeHotspot === 'vamp'
                    ? 'bg-champagne-400 border-white scale-125'
                    : 'bg-obsidian-950/90 border-champagne-400 group-hover/spot:scale-125'
                }`}
              />
            </span>
          </button>

          {/* 24K Torsion Bridge Hotspot */}
          <button
            type="button"
            onClick={() => onSelectHotspot(activeHotspot === 'chassis' ? null : 'chassis')}
            className="pointer-events-auto absolute top-[62%] left-[46%] -translate-x-1/2 -translate-y-1/2 group/spot"
            aria-label="Inspect 24K Gold Torsion Bridge"
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-champagne-400 opacity-50" />
              <span
                className={`relative inline-flex rounded-full h-3.5 w-3.5 border transition-transform duration-300 ${
                  activeHotspot === 'chassis'
                    ? 'bg-champagne-400 border-white scale-125'
                    : 'bg-obsidian-950/90 border-champagne-400 group-hover/spot:scale-125'
                }`}
              />
            </span>
          </button>

          {/* Carbon Heel Hotspot */}
          <button
            type="button"
            onClick={() => onSelectHotspot(activeHotspot === 'heel' ? null : 'heel')}
            className="pointer-events-auto absolute top-[42%] left-[29%] -translate-x-1/2 -translate-y-1/2 group/spot"
            aria-label="Inspect 3K Carbon Heel Stabilizer"
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-champagne-400 opacity-50" />
              <span
                className={`relative inline-flex rounded-full h-3.5 w-3.5 border transition-transform duration-300 ${
                  activeHotspot === 'heel'
                    ? 'bg-champagne-400 border-white scale-125'
                    : 'bg-obsidian-950/90 border-champagne-400 group-hover/spot:scale-125'
                }`}
              />
            </span>
          </button>
        </div>
      )}

      {/* Bottom Interactive 3D Stage Controls Dock */}
      <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
        {/* Camera Angle Presets */}
        <div className="flex items-center gap-1 luxury-glass rounded-full p-1">
          {(
            [
              { id: 'quarter', label: '3/4 Sculpt' },
              { id: 'profile', label: 'Side' },
              { id: 'top', label: 'Aerial' },
              { id: 'heel', label: '24K Heel' },
            ] as { id: CameraAnglePreset; label: string }[]
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeCameraPreset(preset.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium tracking-wider uppercase transition-all ${
                cameraPreset === preset.id
                  ? 'bg-champagne-400 text-obsidian-950 font-semibold shadow-sm'
                  : 'text-champagne-200/75 hover:text-champagne-100'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Exploded 3D Anatomy Toggle */}
        <button
          type="button"
          onClick={onToggleExploded}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-mono tracking-widest uppercase transition-all border ${
            exploded
              ? 'bg-champagne-400 text-obsidian-950 border-champagne-300 font-semibold shadow-[0_0_25px_rgba(212,175,55,0.45)]'
              : 'luxury-glass text-champagne-200 border-champagne-400/30 hover:border-champagne-400'
          }`}
        >
          {exploded ? <Sparkles className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5 text-champagne-400" />}
          <span>{exploded ? 'Assemble Last' : 'Explode 3D Layers'}</span>
        </button>
      </div>
    </div>
  );
};
