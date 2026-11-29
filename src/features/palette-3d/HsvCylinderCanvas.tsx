import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { HSV_CYLINDER_CONFIG } from "../../domain/palette3d/hsvCylinder";
import { useLocale } from "../../hooks/useLocale";
import type { CameraPreset, Palette3DPoint, Palette3DQuality } from "./palette3dService";
import styles from "./HsvCylinderCanvas.module.css";

export interface HsvCylinderCanvasProps {
  readonly points: readonly Palette3DPoint[];
  readonly selectedColorId: string | null;
  readonly onSelectColor: (colorId: string) => void;
  readonly quality: Palette3DQuality;
  readonly cameraPreset: CameraPreset;
  readonly theme: "light" | "dark";
  readonly onWebGLUnavailable: () => void;
}

function getCameraCoordinates(preset: CameraPreset): readonly [number, number, number] {
  switch (preset) {
    case "top":
      return [0, 4.4, 0.01];
    case "side":
      return [4.2, 0.15, 0];
    case "default":
    default:
      return [3.3, 2.1, 3.3];
  }
}

function createRingLine(
  radius: number,
  y: number,
  material: THREE.LineBasicMaterial,
): THREE.LineLoop {
  const segments = 72;
  const positions: number[] = [];
  for (let i = 0; i < segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    positions.push(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineLoop(geometry, material);
}

/**
 * Three.js を用いた HSV 円柱 3D パレット表示キャンバス。
 * オンデマンド＋ダンピング収束時停止で描画負荷を抑え、和色マーカーは実色 HEX のまま描画する。
 */
export function HsvCylinderCanvas({
  points,
  selectedColorId,
  onSelectColor,
  quality,
  cameraPreset,
  theme,
  onWebGLUnavailable,
}: HsvCylinderCanvasProps) {
  const { t } = useLocale();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectColor);
  const onUnavailableRef = useRef(onWebGLUnavailable);

  useEffect(() => {
    onSelectRef.current = onSelectColor;
    onUnavailableRef.current = onWebGLUnavailable;
  }, [onSelectColor, onWebGLUnavailable]);

  const sceneStateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    guideMaterial: THREE.LineBasicMaterial;
    highlightMesh: THREE.Mesh;
    highlightMaterial: THREE.MeshBasicMaterial;
    instancedMesh: THREE.InstancedMesh | null;
    renderedPoints: readonly Palette3DPoint[];
    requestRender: () => void;
  } | null>(null);

  // WebGL シーン初期化と破棄（quality 切替時のみ再生成）
  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: quality === "standard",
        alpha: false,
        powerPreference: quality === "low" ? "low-power" : "default",
      });
    } catch {
      onUnavailableRef.current();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(quality === "low" ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const width = Math.max(host.clientWidth, 240);
    const height = Math.max(host.clientHeight, 240);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme === "dark" ? "#141210" : "#faf9f6");

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 50);
    const [cx, cy, cz] = getCameraCoordinates(cameraPreset);
    camera.position.set(cx, cy, cz);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.6;
    controls.maxDistance = 8.5;
    controls.target.set(0, 0, 0);
    controls.update();

    const guideMaterial = new THREE.LineBasicMaterial({
      color: theme === "dark" ? "#3c3630" : "#d4cdc2",
      transparent: true,
      opacity: 0.75,
    });

    const guideGroup = new THREE.Group();
    const halfH = HSV_CYLINDER_CONFIG.height / 2;
    const rad = HSV_CYLINDER_CONFIG.radius;

    guideGroup.add(createRingLine(rad, halfH, guideMaterial));
    guideGroup.add(createRingLine(rad, 0, guideMaterial));
    guideGroup.add(createRingLine(rad, -halfH, guideMaterial));

    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -halfH, 0),
      new THREE.Vector3(0, halfH, 0),
    ]);
    guideGroup.add(new THREE.Line(axisGeo, guideMaterial));

    for (let deg = 0; deg < 360; deg += 60) {
      const theta = (deg * Math.PI) / 180;
      const spokeGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(theta) * rad, 0, Math.sin(theta) * rad),
      ]);
      guideGroup.add(new THREE.Line(spokeGeo, guideMaterial));
    }
    scene.add(guideGroup);

    const highlightGeo = new THREE.TorusGeometry(0.095, 0.015, 10, 28);
    const highlightMaterial = new THREE.MeshBasicMaterial({
      color: theme === "dark" ? "#ffffff" : "#1f1c18",
    });
    const highlightMesh = new THREE.Mesh(highlightGeo, highlightMaterial);
    highlightMesh.visible = false;
    scene.add(highlightMesh);

    let rafId = 0;
    let isDisposed = false;
    let activeIdleFrames = 0;

    const renderFrame = () => {
      if (isDisposed) {
        return;
      }
      rafId = 0;
      const changed = controls.update();
      if (highlightMesh.visible) {
        highlightMesh.lookAt(camera.position);
      }
      renderer.render(scene, camera);

      if (changed || activeIdleFrames > 0) {
        if (!changed) {
          activeIdleFrames = Math.max(0, activeIdleFrames - 1);
        }
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const requestRender = (frames = 2) => {
      if (isDisposed) {
        return;
      }
      activeIdleFrames = Math.max(activeIdleFrames, frames);
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleControlChange = () => requestRender(6);
    controls.addEventListener("change", handleControlChange);

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const handlePointerDown = (event: PointerEvent) => {
      pointerDownPos = { x: event.clientX, y: event.clientY };
      requestRender(8);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!pointerDownPos) {
        return;
      }
      const dx = event.clientX - pointerDownPos.x;
      const dy = event.clientY - pointerDownPos.y;
      pointerDownPos = null;

      if (Math.hypot(dx, dy) >= 6) {
        return;
      }

      const currentState = sceneStateRef.current;
      if (!currentState?.instancedMesh || currentState.renderedPoints.length === 0) {
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return;
      }
      pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(currentState.instancedMesh, false);
      const firstHit = hits[0];
      if (firstHit && firstHit.instanceId !== undefined) {
        const picked = currentState.renderedPoints[firstHit.instanceId];
        if (picked) {
          onSelectRef.current(picked.id);
        }
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      onUnavailableRef.current();
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || isDisposed) {
          return;
        }
        const nextW = Math.max(Math.round(entry.contentRect.width), 200);
        const nextH = Math.max(Math.round(entry.contentRect.height), 200);
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH, false);
        requestRender(2);
      });
      resizeObserver.observe(host);
    }

    sceneStateRef.current = {
      scene,
      camera,
      renderer,
      controls,
      guideMaterial,
      highlightMesh,
      highlightMaterial,
      instancedMesh: null,
      renderedPoints: [],
      requestRender: () => requestRender(4),
    };

    requestRender(4);

    return () => {
      isDisposed = true;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      controls.removeEventListener("change", handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);

      const state = sceneStateRef.current;
      if (state?.instancedMesh) {
        state.instancedMesh.geometry.dispose();
        (state.instancedMesh.material as THREE.Material).dispose();
        scene.remove(state.instancedMesh);
      }

      guideGroup.traverse((child) => {
        if (child instanceof THREE.Line) {
          child.geometry.dispose();
        }
      });
      guideMaterial.dispose();
      highlightGeo.dispose();
      highlightMaterial.dispose();
      renderer.dispose();
      host.innerHTML = "";
      sceneStateRef.current = null;
    };
    // theme / cameraPreset は後続 Effect でインスタンスを再生成せず更新する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality]);

  // 和色マーカー (InstancedMesh) 更新
  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) {
      return;
    }

    if (state.instancedMesh) {
      state.scene.remove(state.instancedMesh);
      state.instancedMesh.geometry.dispose();
      (state.instancedMesh.material as THREE.Material).dispose();
      state.instancedMesh = null;
    }

    if (points.length === 0) {
      state.renderedPoints = [];
      state.requestRender();
      return;
    }

    const segments = quality === "low" ? 8 : 16;
    const rings = quality === "low" ? 6 : 12;
    const geometry = new THREE.SphereGeometry(0.055, segments, rings);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mesh = new THREE.InstancedMesh(geometry, material, points.length);
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < points.length; i += 1) {
      const point = points[i]!;
      dummy.position.set(point.position.x, point.position.y, point.position.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(point.hex);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.computeBoundingSphere();

    state.scene.add(mesh);
    state.instancedMesh = mesh;
    state.renderedPoints = points;
    state.requestRender();
  }, [points, quality]);

  // テーマ変更時は背景とガイド色のみ更新（和色の実色 HEX は変更しない）
  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) {
      return;
    }
    state.scene.background = new THREE.Color(theme === "dark" ? "#141210" : "#faf9f6");
    state.guideMaterial.color.set(theme === "dark" ? "#3c3630" : "#d4cdc2");
    state.highlightMaterial.color.set(theme === "dark" ? "#ffffff" : "#1f1c18");
    state.requestRender();
  }, [theme]);

  // 選択中マーカーの強調リング更新
  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) {
      return;
    }
    const selected = points.find((point) => point.id === selectedColorId);
    if (!selected) {
      state.highlightMesh.visible = false;
    } else {
      state.highlightMesh.visible = true;
      state.highlightMesh.position.set(
        selected.position.x,
        selected.position.y,
        selected.position.z,
      );
      state.highlightMesh.lookAt(state.camera.position);
    }
    state.requestRender();
  }, [selectedColorId, points]);

  // カメラ視点プリセット適用（prefers-reduced-motion 対応）
  useEffect(() => {
    const state = sceneStateRef.current;
    if (!state) {
      return;
    }
    const [x, y, z] = getCameraCoordinates(cameraPreset);
    // prefers-reduced-motion 時は補間を使わず即座に位置を更新
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) {
      const prevDamping = state.controls.enableDamping;
      state.controls.enableDamping = false;
      state.camera.position.set(x, y, z);
      state.controls.target.set(0, 0, 0);
      state.controls.update();
      state.controls.enableDamping = prevDamping;
    } else {
      state.camera.position.set(x, y, z);
      state.controls.target.set(0, 0, 0);
      state.controls.update();
    }
    state.requestRender();
  }, [cameraPreset]);

  return (
    <div className={styles.wrapper} data-testid="hsv-3d-canvas">
      <div
        ref={hostRef}
        className={styles.canvasHost}
        role="region"
        aria-label={t.palette3d.canvasAriaLabel}
      />
      <p className={styles.overlayHint}>{t.palette3d.canvasHint(points.length)}</p>
    </div>
  );
}

export default HsvCylinderCanvas;
