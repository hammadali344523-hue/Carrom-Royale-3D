import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BASELINE_HALF_SPAN,
  BASELINE_OFFSET,
  BOARD_HALF,
  COIN_RADIUS,
  FRAME_THICKNESS,
  POCKETS,
  POCKET_RADIUS,
  STRIKER_RADIUS,
  getBaselinePose,
} from '../game/constants';
import { computeAimPreview } from '../game/physics';
import type {
  BackgroundSkin,
  BoardSkin,
  GraphicsQuality,
  PieceState,
  SeatIndex,
  StrikerSkin,
} from '../types/carrom';

const DECK_TOP_Y = 0;
const COIN_HEIGHT = 0.024;
const STRIKER_HEIGHT = 0.028;

// Reusable scratch objects outside animation loop (Zero-GC discipline)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createTurnedDiscGeometry(radius: number, height: number): THREE.LatheGeometry {
  const r = radius;
  const h = height;
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(r * 0.92, 0),
    new THREE.Vector2(r, h * 0.18),
    new THREE.Vector2(r, h * 0.82),
    new THREE.Vector2(r * 0.9, h),
    new THREE.Vector2(r * 0.72, h),
    new THREE.Vector2(r * 0.68, h * 0.86),
    new THREE.Vector2(r * 0.56, h * 0.86),
    new THREE.Vector2(r * 0.52, h),
    new THREE.Vector2(0, h),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

function createBoardDeckTexture(skin: BoardSkin, maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const scale = size / 2; // 1.0 board unit = 512 px

  // Base wood / stone gradient
  const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.72);
  bgGrad.addColorStop(0, skin.surfaceHex);
  bgGrad.addColorStop(1, skin.surfaceSecondaryHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle wood grain lines
  ctx.save();
  ctx.globalAlpha = 0.045;
  ctx.strokeStyle = skin.ringHex;
  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * size;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + Math.sin(i * 0.3) * 6, size * 0.66, y - Math.cos(i * 0.25) * 6, size, y);
    ctx.stroke();
  }
  ctx.restore();

  // Outer fine border line
  ctx.strokeStyle = skin.ringHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  // Center Queen circle & outer break circle
  const queenR = COIN_RADIUS * 1.15 * scale;
  const breakR = COIN_RADIUS * 5.25 * scale;

  ctx.strokeStyle = skin.ringHex;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, breakR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = skin.inlayHex;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, breakR * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  // Patterned centerpiece inside break circle
  ctx.save();
  ctx.translate(cx, cy);
  if (skin.pattern === 'lotus' || skin.pattern === 'sunburst') {
    const petals = skin.pattern === 'sunburst' ? 16 : 12;
    for (let i = 0; i < petals; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / petals);
      ctx.beginPath();
      ctx.moveTo(0, queenR * 1.2);
      ctx.quadraticCurveTo(16, breakR * 0.52, 0, breakR * 0.88);
      ctx.quadraticCurveTo(-16, breakR * 0.52, 0, queenR * 1.2);
      ctx.fillStyle = i % 2 === 0 ? skin.inlayHex : skin.frameAccentHex;
      ctx.globalAlpha = 0.26;
      ctx.fill();
      ctx.restore();
    }
  } else if (skin.pattern === 'compass') {
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(0, -breakR * 0.88);
      ctx.lineTo(14, 0);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? skin.inlayHex : skin.ringHex;
      ctx.globalAlpha = 0.22;
      ctx.fill();
      ctx.restore();
    }
  } else if (skin.pattern === 'lattice') {
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = skin.inlayHex;
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * breakR * 0.45, Math.sin(a) * breakR * 0.45, breakR * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Classic 8-point star
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(0, -breakR * 0.86);
      ctx.lineTo(18, -queenR * 1.3);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? skin.inlayHex : skin.ringHex;
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // Center red Queen spot
  ctx.fillStyle = skin.inlayHex;
  ctx.beginPath();
  ctx.arc(cx, cy, queenR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = skin.frameAccentHex;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw 4 Baselines (top, bottom, left, right)
  const drawBaseline = (angleRad: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angleRad);

    const y = BASELINE_OFFSET * scale;
    const halfW = BASELINE_HALF_SPAN * scale;
    const bandHalf = STRIKER_RADIUS * 0.62 * scale;

    // Outer thick bar & inner thin bar
    ctx.strokeStyle = skin.ringHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-halfW, y + bandHalf);
    ctx.lineTo(halfW, y + bandHalf);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-halfW, y - bandHalf);
    ctx.lineTo(halfW, y - bandHalf);
    ctx.stroke();

    // End circles
    for (const endX of [-halfW, halfW]) {
      ctx.fillStyle = skin.inlayHex;
      ctx.beginPath();
      ctx.arc(endX, y, bandHalf, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = skin.ringHex;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.restore();
  };

  for (let i = 0; i < 4; i++) {
    drawBaseline((i * Math.PI) / 2);
  }

  // Draw 4 Diagonal Corner Foul Arrows pointing toward pockets
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.strokeStyle = skin.ringHex;
    ctx.lineWidth = 2.2;
    const rStart = 0.42 * scale;
    const rEnd = 1.05 * scale;
    ctx.beginPath();
    ctx.moveTo(rStart, 0);
    ctx.lineTo(rEnd, 0);
    ctx.stroke();

    // Decorative arc near arrow tip
    ctx.beginPath();
    ctx.arc(rEnd - 18, 0, 22, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.stroke();

    // Arrowhead
    ctx.fillStyle = skin.inlayHex;
    ctx.beginPath();
    ctx.moveTo(rEnd + 10, 0);
    ctx.lineTo(rEnd - 10, -8);
    ctx.lineTo(rEnd - 10, 8);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createStrikerTexture(skin: StrikerSkin, maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = skin.primaryHex;
  ctx.fillRect(0, 0, size, size);

  // Outer decorative ring
  ctx.strokeStyle = skin.rimHex;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = skin.secondaryHex;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.stroke();

  // Center emblem
  ctx.fillStyle = skin.secondaryHex;
  ctx.beginPath();
  const points = skin.emblem === 'star' ? 5 : skin.emblem === 'lotus' ? 8 : 6;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 52 : 22;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export interface CarromSceneCallbacks {
  onAimChange?: (state: { offset: number; angle: number; power: number; isAiming: boolean }) => void;
  onStrikePullRelease?: (offset: number, angle: number, power: number) => void;
  onStrikerDrag?: (offset: number) => void;
}

export class CarromScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private isSoftwareGl: boolean;
  private graphicsQuality: GraphicsQuality = 'high';
  private frameId = 0;
  private disposed = false;
  private startTimeMs = performance.now();
  private lastTickMs = performance.now();
  private resizeObserver: ResizeObserver;

  private boardGroup = new THREE.Group();
  private deckMaterial: THREE.MeshStandardMaterial;
  private frameMaterial: THREE.MeshStandardMaterial;
  private accentMaterial: THREE.MeshStandardMaterial;
  private pocketWellMaterial: THREE.MeshStandardMaterial;
  private tableMaterial: THREE.MeshStandardMaterial;

  private pieceGroups = new Map<string, THREE.Group>();
  private whiteCoinMat: THREE.MeshPhysicalMaterial;
  private blackCoinMat: THREE.MeshPhysicalMaterial;
  private queenCoinMat: THREE.MeshPhysicalMaterial;
  private coinRingMat: THREE.MeshStandardMaterial;
  private strikerBodyMat: THREE.MeshPhysicalMaterial;
  private strikerRimMat: THREE.MeshStandardMaterial;
  private strikerTopMat: THREE.MeshStandardMaterial;

  private coinGeometry: THREE.LatheGeometry;
  private strikerGeometry: THREE.LatheGeometry;

  // Aiming visuals
  private aimGroup = new THREE.Group();
  private aimLine: THREE.Line;
  private aimShaft: THREE.Mesh;
  private bounceLine: THREE.Line;
  private ghostDisc: THREE.Mesh;
  private placementRing: THREE.Mesh;
  private pullRing: THREE.Mesh;

  // Pooled particle burst (InstancedMesh, zero-GC)
  private particleMesh: THREE.InstancedMesh;
  private particleData: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; maxLife: number }[] = [];
  private particleCursor = 0;

  // Mode & Camera state
  private showcaseMode = false;
  private cameraPreset: 'angled' | 'topdown' = 'angled';
  private activeSeat: SeatIndex = 0;
  private camPos = new THREE.Vector3(0, 2.3, 1.55);
  private camTarget = new THREE.Vector3(0, 0, 0);
  private shakeTrauma = 0;

  // Interactive pointer drag aiming
  private interactiveEnabled = false;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private dragMode: 'none' | 'aim' | 'slide' = 'none';
  private activeStrikerOffset = 0;
  private activeAimAngle = -Math.PI / 2;
  private activePower = 0.6;
  private currentPieces: PieceState[] = [];
  private aimGuideEnabled = true;

  // Per-frame tick hook for physics step
  private onFrameHook: ((dt: number) => void) | null = null;
  private callbacks: CarromSceneCallbacks = {};

  constructor(
    container: HTMLElement,
    boardSkin: BoardSkin,
    strikerSkin: StrikerSkin,
    bgSkin: BackgroundSkin,
    options?: { showcase?: boolean; quality?: GraphicsQuality },
  ) {
    this.container = container;
    this.showcaseMode = Boolean(options?.showcase);
    this.graphicsQuality = options?.quality ?? 'high';
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(bgSkin.skyHex);
    this.scene.fog = new THREE.FogExp2(bgSkin.fogHex, 0.085);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    // Mandatory studio environment map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-point warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xdce8ff, 0x3b281c, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(bgSkin.accentLightHex, bgSkin.keyIntensity);
    this.keyLight.position.set(1.8, 3.6, 1.5);
    this.keyLight.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 10;
    const d = 1.45;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    this.rimLight.position.set(-2.2, 2.0, -2.0);
    this.scene.add(this.rimLight);

    // Shared materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.deckMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createBoardDeckTexture(boardSkin, maxAniso),
      roughness: 0.42,
      metalness: 0.04,
    });
    this.frameMaterial = new THREE.MeshStandardMaterial({
      color: boardSkin.frameHex,
      roughness: 0.34,
      metalness: 0.08,
    });
    this.accentMaterial = new THREE.MeshStandardMaterial({
      color: boardSkin.frameAccentHex,
      roughness: 0.22,
      metalness: 0.85,
    });
    this.pocketWellMaterial = new THREE.MeshStandardMaterial({
      color: boardSkin.pocketHex,
      roughness: 0.9,
      metalness: 0.02,
    });
    this.tableMaterial = new THREE.MeshStandardMaterial({
      color: bgSkin.tableHex,
      roughness: 0.82,
      metalness: 0.05,
    });

    this.whiteCoinMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4ecdc,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    });
    this.blackCoinMat = new THREE.MeshPhysicalMaterial({
      color: 0x201d1c,
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
    });
    this.queenCoinMat = new THREE.MeshPhysicalMaterial({
      color: 0xd63242,
      roughness: 0.26,
      metalness: 0.08,
      clearcoat: 0.6,
      clearcoatRoughness: 0.18,
    });
    this.coinRingMat = new THREE.MeshStandardMaterial({
      color: 0xd9ae5f,
      roughness: 0.35,
      metalness: 0.65,
    });

    this.strikerBodyMat = new THREE.MeshPhysicalMaterial({
      color: strikerSkin.primaryHex,
      roughness: 0.22,
      metalness: 0.1,
      clearcoat: 0.7,
      clearcoatRoughness: 0.14,
    });
    this.strikerRimMat = new THREE.MeshStandardMaterial({
      color: strikerSkin.rimHex,
      roughness: 0.28,
      metalness: 0.55,
    });
    this.strikerTopMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createStrikerTexture(strikerSkin, maxAniso),
      roughness: 0.3,
      metalness: 0.12,
    });

    this.coinGeometry = createTurnedDiscGeometry(COIN_RADIUS, COIN_HEIGHT);
    this.strikerGeometry = createTurnedDiscGeometry(STRIKER_RADIUS, STRIKER_HEIGHT);

    this.buildBoardAssembly();

    // Aiming visuals
    const aimGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.018, 0),
      new THREE.Vector3(0, 0.018, -0.5),
    ]);
    const aimMat = new THREE.LineDashedMaterial({
      color: 0xd97706,
      dashSize: 0.04,
      gapSize: 0.02,
      transparent: true,
      opacity: 0.95,
    });
    this.aimLine = new THREE.Line(aimGeo, aimMat);
    this.aimLine.computeLineDistances();

    this.aimShaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.004, 1),
      new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.85 }),
    );
    this.aimShaft.position.y = 0.014;

    const bounceGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.018, 0),
      new THREE.Vector3(0, 0.018, -0.2),
    ]);
    const bounceMat = new THREE.LineBasicMaterial({
      color: 0xd63a49,
      transparent: true,
      opacity: 0.85,
    });
    this.bounceLine = new THREE.Line(bounceGeo, bounceMat);

    this.ghostDisc = new THREE.Mesh(
      new THREE.RingGeometry(COIN_RADIUS * 0.65, COIN_RADIUS * 1.05, 24),
      new THREE.MeshBasicMaterial({ color: 0xd63a49, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.ghostDisc.rotation.x = -Math.PI / 2;
    this.ghostDisc.position.y = 0.01;

    this.placementRing = new THREE.Mesh(
      new THREE.RingGeometry(STRIKER_RADIUS * 1.18, STRIKER_RADIUS * 1.42, 32),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    this.placementRing.rotation.x = -Math.PI / 2;
    this.placementRing.position.y = 0.006;

    this.pullRing = new THREE.Mesh(
      new THREE.RingGeometry(STRIKER_RADIUS * 1.35, STRIKER_RADIUS * 1.6, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
    );
    this.pullRing.rotation.x = -Math.PI / 2;
    this.pullRing.position.y = 0.007;

    this.aimGroup.add(this.aimLine, this.aimShaft, this.bounceLine, this.ghostDisc, this.placementRing, this.pullRing);
    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);

    // Pooled InstancedMesh particles (48 instances)
    const pGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.006, 8);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 48);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 48; i++) {
      this.particleData.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
      _dummy.position.set(0, -10, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind pointer events for board aiming
    this.bindPointerEvents();

    // Responsive ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.handleResize();

    this.startTimeMs = performance.now();
    this.lastTickMs = this.startTimeMs;
    this.frameId = requestAnimationFrame(this.tick);
  }

  private buildBoardAssembly(): void {
    // 1. Ambient lounge table below board
    const tableGeo = new THREE.CylinderGeometry(3.6, 3.8, 0.16, 48);
    const tableMesh = new THREE.Mesh(tableGeo, this.tableMaterial);
    tableMesh.position.y = -0.17;
    tableMesh.receiveShadow = true;
    this.scene.add(tableMesh);

    // Soft contact shadow disc under the Carrom board
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.75, 2.75),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.088;
    this.scene.add(contactShadow);

    // 2. Playing deck surface (top at Y = 0)
    const deckGeo = new THREE.BoxGeometry(BOARD_HALF * 2, 0.06, BOARD_HALF * 2);
    const deckMesh = new THREE.Mesh(deckGeo, this.deckMaterial);
    deckMesh.position.y = -0.03;
    deckMesh.receiveShadow = true;
    this.boardGroup.add(deckMesh);

    // 3. Four raised mitered timber rails + inner cushions
    const outerSpan = BOARD_HALF * 2 + FRAME_THICKNESS * 2;
    const railHeight = 0.088;
    const railY = 0.012;

    const northSouthGeo = new THREE.BoxGeometry(outerSpan, railHeight, FRAME_THICKNESS);
    const eastWestGeo = new THREE.BoxGeometry(FRAME_THICKNESS, railHeight, BOARD_HALF * 2);

    const railConfigs: { geo: THREE.BufferGeometry; x: number; z: number }[] = [
      { geo: northSouthGeo, x: 0, z: -(BOARD_HALF + FRAME_THICKNESS / 2) },
      { geo: northSouthGeo, x: 0, z: BOARD_HALF + FRAME_THICKNESS / 2 },
      { geo: eastWestGeo, x: -(BOARD_HALF + FRAME_THICKNESS / 2), z: 0 },
      { geo: eastWestGeo, x: BOARD_HALF + FRAME_THICKNESS / 2, z: 0 },
    ];

    for (const rc of railConfigs) {
      const rail = new THREE.Mesh(rc.geo, this.frameMaterial);
      rail.position.set(rc.x, railY, rc.z);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.boardGroup.add(rail);
    }

    // Metallic brass corner brackets (4 corners)
    const cornerGeo = new THREE.BoxGeometry(FRAME_THICKNESS + 0.014, railHeight + 0.006, FRAME_THICKNESS + 0.014);
    const cornerOffset = BOARD_HALF + FRAME_THICKNESS / 2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bracket = new THREE.Mesh(cornerGeo, this.accentMaterial);
        bracket.position.set(sx * cornerOffset, railY, sz * cornerOffset);
        bracket.castShadow = true;
        this.boardGroup.add(bracket);
      }
    }

    // 4. Four corner pockets (dark felt well + metallic rim collar)
    const wellGeo = new THREE.CylinderGeometry(POCKET_RADIUS, POCKET_RADIUS * 0.88, 0.045, 28);
    const rimGeo = new THREE.TorusGeometry(POCKET_RADIUS + 0.004, 0.0055, 10, 28);
    for (const p of POCKETS) {
      const well = new THREE.Mesh(wellGeo, this.pocketWellMaterial);
      well.position.set(p.x, -0.021, p.z);
      this.boardGroup.add(well);

      const rim = new THREE.Mesh(rimGeo, this.accentMaterial);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(p.x, 0.002, p.z);
      this.boardGroup.add(rim);
    }

    this.scene.add(this.boardGroup);
  }

  private createPieceGroup(piece: PieceState): THREE.Group {
    const group = new THREE.Group();

    if (piece.type === 'striker') {
      const body = new THREE.Mesh(this.strikerGeometry, this.strikerBodyMat);
      body.castShadow = true;
      body.receiveShadow = true;

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(STRIKER_RADIUS * 0.9, 0.0045, 10, 28),
        this.strikerRimMat,
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = STRIKER_HEIGHT * 0.82;

      const cap = new THREE.Mesh(
        new THREE.CircleGeometry(STRIKER_RADIUS * 0.72, 24),
        this.strikerTopMat,
      );
      cap.rotation.x = -Math.PI / 2;
      cap.position.y = STRIKER_HEIGHT + 0.0012;

      group.add(body, collar, cap);
    } else {
      const mat =
        piece.type === 'queen'
          ? this.queenCoinMat
          : piece.type === 'white'
            ? this.whiteCoinMat
            : this.blackCoinMat;
      const body = new THREE.Mesh(this.coinGeometry, mat);
      body.castShadow = true;
      body.receiveShadow = true;

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(COIN_RADIUS * 0.6, 0.0032, 8, 24),
        this.coinRingMat,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = COIN_HEIGHT + 0.0008;

      const innerPip = new THREE.Mesh(
        new THREE.CylinderGeometry(COIN_RADIUS * 0.24, COIN_RADIUS * 0.24, 0.003, 16),
        piece.type === 'queen' ? this.coinRingMat : mat,
      );
      innerPip.position.y = COIN_HEIGHT + 0.0015;

      group.add(body, ring, innerPip);
    }

    group.position.set(piece.x, DECK_TOP_Y, piece.z);
    this.scene.add(group);
    return group;
  }

  syncPieces(pieces: PieceState[]): void {
    this.currentPieces = pieces;
    const seen = new Set<string>();

    for (const p of pieces) {
      seen.add(p.id);
      let group = this.pieceGroups.get(p.id);
      if (!group) {
        group = this.createPieceGroup(p);
        this.pieceGroups.set(p.id, group);
      }

      if (p.pocketed) {
        if (p.dropProgress >= 1) {
          group.visible = false;
        } else {
          group.visible = true;
          const dropY = -p.dropProgress * 0.075;
          const scale = 1 - p.dropProgress * 0.35;
          group.position.set(p.x, dropY, p.z);
          group.scale.setScalar(scale);
        }
      } else {
        group.visible = true;
        group.scale.setScalar(1);
        group.position.set(p.x, DECK_TOP_Y, p.z);
        group.rotation.y += p.spin * 0.016;
      }
    }

    for (const [id, group] of this.pieceGroups.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(group);
        this.pieceGroups.delete(id);
      }
    }
  }

  updateSkins(boardSkin: BoardSkin, strikerSkin: StrikerSkin, bgSkin: BackgroundSkin): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const oldDeckMap = this.deckMaterial.map;
    this.deckMaterial.map = createBoardDeckTexture(boardSkin, maxAniso);
    this.deckMaterial.needsUpdate = true;
    oldDeckMap?.dispose();

    this.frameMaterial.color.set(boardSkin.frameHex);
    this.accentMaterial.color.set(boardSkin.frameAccentHex);
    this.pocketWellMaterial.color.set(boardSkin.pocketHex);

    this.strikerBodyMat.color.set(strikerSkin.primaryHex);
    this.strikerRimMat.color.set(strikerSkin.rimHex);
    const oldStrikerMap = this.strikerTopMat.map;
    this.strikerTopMat.map = createStrikerTexture(strikerSkin, maxAniso);
    this.strikerTopMat.needsUpdate = true;
    oldStrikerMap?.dispose();

    (this.scene.background as THREE.Color).set(bgSkin.skyHex);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(bgSkin.fogHex);
    }
    this.tableMaterial.color.set(bgSkin.tableHex);
    this.keyLight.color.set(bgSkin.accentLightHex);
    this.keyLight.intensity = bgSkin.keyIntensity;
  }

  setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    const allowShadows = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.enabled = allowShadows;
    this.keyLight.castShadow = allowShadows;
    if (quality === 'high' && !this.isSoftwareGl) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    } else if (quality === 'medium' && !this.isSoftwareGl) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    } else {
      this.renderer.setPixelRatio(1);
    }
  }

  setCameraPreset(preset: 'angled' | 'topdown', seat: SeatIndex): void {
    this.cameraPreset = preset;
    this.activeSeat = seat;
  }

  setShowcaseMode(enabled: boolean): void {
    this.showcaseMode = enabled;
  }

  setInteractive(
    enabled: boolean,
    callbacks?: CarromSceneCallbacks,
  ): void {
    this.interactiveEnabled = enabled;
    if (callbacks) this.callbacks = callbacks;
    if (!enabled) {
      this.dragMode = 'none';
      this.aimGroup.visible = false;
    }
  }

  setAimGuideEnabled(enabled: boolean): void {
    this.aimGuideEnabled = enabled;
  }

  setAimVisual(params: {
    visible: boolean;
    strikerOffset: number;
    angle: number;
    power: number;
    pieces: PieceState[];
    showPowerRing?: boolean;
  }): void {
    this.activeStrikerOffset = params.strikerOffset;
    this.activeAimAngle = params.angle;
    this.activePower = params.power;
    this.currentPieces = params.pieces;

    if (!params.visible) {
      this.aimGroup.visible = false;
      return;
    }

    const pose = getBaselinePose(this.activeSeat, params.strikerOffset);
    const preview = computeAimPreview(params.pieces, pose.x, pose.z, params.angle, params.power);

    this.aimGroup.visible = true;
    this.placementRing.position.set(pose.x, 0.005, pose.z);
    (this.placementRing.material as THREE.MeshBasicMaterial).color.setHex(preview.valid ? 0x22c55e : 0xef4444);

    this.pullRing.visible = Boolean(params.showPowerRing);
    this.pullRing.position.set(pose.x, 0.006, pose.z);
    const pullScale = 0.75 + params.power * 1.15;
    this.pullRing.scale.setScalar(pullScale);

    const showGuide = this.aimGuideEnabled && preview.valid;
    this.aimLine.visible = showGuide;
    this.aimShaft.visible = showGuide;
    if (showGuide) {
      const posAttr = this.aimLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, preview.start.x, 0.015, preview.start.z);
      posAttr.setXYZ(1, preview.end.x, 0.015, preview.end.z);
      posAttr.needsUpdate = true;
      this.aimLine.computeLineDistances();

      const dx = preview.end.x - preview.start.x;
      const dz = preview.end.z - preview.start.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      this.aimShaft.position.set(
        (preview.start.x + preview.end.x) * 0.5,
        0.013,
        (preview.start.z + preview.end.z) * 0.5,
      );
      this.aimShaft.scale.set(1, 1, len);
      this.aimShaft.rotation.y = Math.atan2(dx, dz);
    }

    if (showGuide && preview.bounceEnd) {
      this.bounceLine.visible = true;
      const bAttr = this.bounceLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      bAttr.setXYZ(0, preview.end.x, 0.015, preview.end.z);
      bAttr.setXYZ(1, preview.bounceEnd.x, 0.015, preview.bounceEnd.z);
      bAttr.needsUpdate = true;
    } else {
      this.bounceLine.visible = false;
    }

    if (showGuide && preview.hitPoint) {
      this.ghostDisc.visible = true;
      this.ghostDisc.position.set(preview.hitPoint.x, 0.008, preview.hitPoint.z);
    } else {
      this.ghostDisc.visible = false;
    }
  }

  spawnBurst(x: number, z: number, colorHex: number, count = 12): void {
    const mat = this.particleMesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor % 48;
      this.particleCursor++;
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.35 + Math.random() * 0.7;
      this.particleData[idx] = {
        x,
        y: 0.025,
        z,
        vx: Math.cos(a) * spd,
        vy: 0.4 + Math.random() * 0.55,
        vz: Math.sin(a) * spd,
        life: 0.001,
        maxLife: 0.38 + Math.random() * 0.22,
      };
    }
  }

  addTrauma(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  setOnFrameHook(hook: ((dt: number) => void) | null): void {
    this.onFrameHook = hook;
  }

  private getBoardHitPoint(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(_rayPlane, hit)) {
      return hit;
    }
    return null;
  }

  private bindPointerEvents(): void {
    const canvas = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (!this.interactiveEnabled) return;
      const hit = this.getBoardHitPoint(e.clientX, e.clientY);
      if (!hit) return;

      const pose = getBaselinePose(this.activeSeat, this.activeStrikerOffset);
      const distToStriker = Math.hypot(hit.x - pose.x, hit.z - pose.z);

      // Check if clicking directly on the baseline rail away from striker -> slide striker
      const onBaselineBand =
        (this.activeSeat === 0 && Math.abs(hit.z - BASELINE_OFFSET) < 0.12 && Math.abs(hit.x) <= BASELINE_HALF_SPAN + 0.08) ||
        (this.activeSeat === 2 && Math.abs(hit.z + BASELINE_OFFSET) < 0.12 && Math.abs(hit.x) <= BASELINE_HALF_SPAN + 0.08) ||
        (this.activeSeat === 1 && Math.abs(hit.x - BASELINE_OFFSET) < 0.12 && Math.abs(hit.z) <= BASELINE_HALF_SPAN + 0.08) ||
        (this.activeSeat === 3 && Math.abs(hit.x + BASELINE_OFFSET) < 0.12 && Math.abs(hit.z) <= BASELINE_HALF_SPAN + 0.08);

      if (distToStriker < STRIKER_RADIUS * 3.0) {
        this.dragMode = 'aim';
        canvas.setPointerCapture(e.pointerId);
      } else if (onBaselineBand) {
        this.dragMode = 'slide';
        canvas.setPointerCapture(e.pointerId);
        this.updateBaselineFromHit(hit);
      } else {
        // Clicking anywhere on board aims directly toward that spot and allows drag pullback
        this.dragMode = 'aim';
        canvas.setPointerCapture(e.pointerId);
        const angle = Math.atan2(hit.z - pose.z, hit.x - pose.x);
        this.activeAimAngle = angle;
        this.callbacks.onAimChange?.({
          offset: this.activeStrikerOffset,
          angle: this.activeAimAngle,
          power: this.activePower,
          isAiming: true,
        });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.interactiveEnabled || this.dragMode === 'none') return;
      const hit = this.getBoardHitPoint(e.clientX, e.clientY);
      if (!hit) return;

      if (this.dragMode === 'slide') {
        this.updateBaselineFromHit(hit);
        return;
      }

      if (this.dragMode === 'aim') {
        const pose = getBaselinePose(this.activeSeat, this.activeStrikerOffset);
        const dx = pose.x - hit.x; // Pull-back vector (slingshot)
        const dz = pose.z - hit.z;
        const pullDist = Math.hypot(dx, dz);

        if (pullDist > 0.06) {
          // Determine if user is pulling behind striker or pointing forward
          const forwardVec = this.getSeatForwardVector(this.activeSeat);
          const dragDirX = hit.x - pose.x;
          const dragDirZ = hit.z - pose.z;
          const dotForward = dragDirX * forwardVec.x + dragDirZ * forwardVec.z;

          if (dotForward < -0.02) {
            // Slingshot pullback behind striker
            this.activeAimAngle = Math.atan2(dz, dx);
            this.activePower = Math.max(0.15, Math.min(1, (pullDist - 0.05) / 0.55));
          } else {
            // Pointing toward target in front
            this.activeAimAngle = Math.atan2(dragDirZ, dragDirX);
            this.activePower = Math.max(0.25, Math.min(1, pullDist / 1.1));
          }

          this.setAimVisual({
            visible: true,
            strikerOffset: this.activeStrikerOffset,
            angle: this.activeAimAngle,
            power: this.activePower,
            pieces: this.currentPieces,
            showPowerRing: true,
          });
          this.callbacks.onAimChange?.({
            offset: this.activeStrikerOffset,
            angle: this.activeAimAngle,
            power: this.activePower,
            isAiming: true,
          });
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.dragMode === 'aim' && this.interactiveEnabled) {
        const hit = this.getBoardHitPoint(e.clientX, e.clientY);
        const pose = getBaselinePose(this.activeSeat, this.activeStrikerOffset);
        if (hit) {
          const forwardVec = this.getSeatForwardVector(this.activeSeat);
          const dragDirX = hit.x - pose.x;
          const dragDirZ = hit.z - pose.z;
          const pullDist = Math.hypot(dragDirX, dragDirZ);
          const dotForward = dragDirX * forwardVec.x + dragDirZ * forwardVec.z;
          // Fire on slingshot release if pulled back meaningfully (> 0.11 units)
          if (dotForward < -0.05 && pullDist > 0.11) {
            this.callbacks.onStrikePullRelease?.(this.activeStrikerOffset, this.activeAimAngle, this.activePower);
          } else {
            this.callbacks.onAimChange?.({
              offset: this.activeStrikerOffset,
              angle: this.activeAimAngle,
              power: this.activePower,
              isAiming: false,
            });
          }
        }
      }
      this.dragMode = 'none';
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
  }

  private getSeatForwardVector(seat: SeatIndex): { x: number; z: number } {
    switch (seat) {
      case 0: return { x: 0, z: -1 };
      case 1: return { x: -1, z: 0 };
      case 2: return { x: 0, z: 1 };
      case 3: return { x: 1, z: 0 };
    }
  }

  private updateBaselineFromHit(hit: THREE.Vector3): void {
    let raw = 0;
    if (this.activeSeat === 0) raw = hit.x / BASELINE_HALF_SPAN;
    else if (this.activeSeat === 2) raw = -hit.x / BASELINE_HALF_SPAN;
    else if (this.activeSeat === 1) raw = -hit.z / BASELINE_HALF_SPAN;
    else raw = hit.z / BASELINE_HALF_SPAN;

    const clamped = Math.max(-1, Math.min(1, raw));
    this.activeStrikerOffset = clamped;
    this.callbacks.onStrikerDrag?.(clamped);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private getTargetCameraPose(elapsed: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const aspect = this.camera.aspect || 1;
    // Scale distance smoothly so board fits inside portrait mobile viewports (aspect < 1) as well as landscape
    const portraitScale = aspect < 1 ? Math.min(2.15, 1.08 / aspect) : 1.0;

    if (this.showcaseMode) {
      const a = elapsed * 0.28;
      _v3A.set(Math.sin(a) * 2.15 * portraitScale, 1.85 * portraitScale, Math.cos(a) * 2.15 * portraitScale);
      _v3B.set(0, 0, 0);
      return { pos: _v3A, look: _v3B };
    }

    if (this.cameraPreset === 'topdown') {
      const dist = 3.55 * portraitScale;
      if (this.activeSeat === 2) _v3A.set(0, dist, -0.02);
      else if (this.activeSeat === 1) _v3A.set(0.02, dist, 0);
      else if (this.activeSeat === 3) _v3A.set(-0.02, dist, 0);
      else _v3A.set(0, dist, 0.02);
      _v3B.set(0, 0, 0);
      return { pos: _v3A, look: _v3B };
    }

    // Angled 3D camera framed so all 4 pockets & active baseline sit clear of HUD docks
    const distY = 3.1 * portraitScale;
    const distOut = 2.05 * portraitScale;
    const lookBias = 0.14;
    switch (this.activeSeat) {
      case 0:
        _v3A.set(0, distY, distOut);
        _v3B.set(0, -0.02, lookBias);
        break;
      case 1:
        _v3A.set(distOut, distY, 0);
        _v3B.set(lookBias, -0.02, 0);
        break;
      case 2:
        _v3A.set(0, distY, -distOut);
        _v3B.set(0, -0.02, -lookBias);
        break;
      case 3:
        _v3A.set(-distOut, distY, 0);
        _v3B.set(-lookBias, -0.02, 0);
        break;
    }
    return { pos: _v3A, look: _v3B };
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(() => {
        if (!this.disposed) this.frameId = requestAnimationFrame(cb);
      }, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(() => {
          if (!this.disposed) this.frameId = requestAnimationFrame(cb);
        }, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastTickMs) / 1000);
    this.lastTickMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    const elapsed = (nowMs - this.startTimeMs) / 1000;

    if (this.onFrameHook) {
      this.onFrameHook(dt);
    }

    // Update particles
    let particlesDirty = false;
    for (let i = 0; i < 48; i++) {
      const p = this.particleData[i];
      if (p.life > 0) {
        particlesDirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.life = 0;
          _dummy.position.set(0, -10, 0);
          _dummy.scale.setScalar(0.001);
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vy -= 2.4 * dt;
          const t = 1 - p.life / p.maxLife;
          _dummy.position.set(p.x, Math.max(0.005, p.y), p.z);
          _dummy.scale.setScalar(t);
        }
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
      }
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    // Smoothly damp camera toward target pose
    const target = this.getTargetCameraPose(elapsed);
    const lambda = 6.5;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, target.pos.x, lambda, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, target.pos.y, lambda, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, target.pos.z, lambda, dt);
    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, target.look.x, lambda, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, target.look.y, lambda, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, target.look.z, lambda, dt);

    this.camera.position.copy(this.camPos);
    if (this.shakeTrauma > 0.001) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.035;
      this.camera.position.x += (Math.random() - 0.5) * mag;
      this.camera.position.y += (Math.random() - 0.5) * mag;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 3.2);
    }
    this.camera.lookAt(this.camTarget);
    void _color;

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    this.deckMaterial.map?.dispose();
    this.deckMaterial.dispose();
    this.frameMaterial.dispose();
    this.accentMaterial.dispose();
    this.pocketWellMaterial.dispose();
    this.tableMaterial.dispose();
    this.whiteCoinMat.dispose();
    this.blackCoinMat.dispose();
    this.queenCoinMat.dispose();
    this.coinRingMat.dispose();
    this.strikerBodyMat.dispose();
    this.strikerRimMat.dispose();
    this.strikerTopMat.map?.dispose();
    this.strikerTopMat.dispose();
    this.coinGeometry.dispose();
    this.strikerGeometry.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
