import React, {useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import * as THREE from 'three';

/**
 * مشهد Three.js بسيط: لوح شمسي ثلاثي الأبعاد + شمس.
 *
 * Remotion يرندر إطارًا بإطار في Chromium headless، لذلك لا نستعمل
 * requestAnimationFrame الحر: كل مواضع/دورانات المشهد دالة حتمية
 * في رقم الإطار (frame)، ونرسم المشهد تزامنيًا في useLayoutEffect
 * قبل أن يلتقط Remotion صورة الإطار.
 * delayRender/continueRender يضمنان أن أول إطار لا يُلتقط قبل
 * إنشاء سياق WebGL ورسم المشهد أول مرة.
 */

type SceneState = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  panelGroup: THREE.Group;
  sun: THREE.Mesh;
  sunHalo: THREE.Mesh;
  sunLight: THREE.DirectionalLight;
};

function makeCellTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 320);
  grad.addColorStop(0, '#1b4f9c');
  grad.addColorStop(0.55, '#0d2f66');
  grad.addColorStop(1, '#123f82');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);
  // شبكة الخلايا الشمسية
  ctx.strokeStyle = 'rgba(220,235,255,0.85)';
  ctx.lineWidth = 2;
  const cols = 8;
  const rows = 5;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath();
    ctx.moveTo((i * 512) / cols, 0);
    ctx.lineTo((i * 512) / cols, 320);
    ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    ctx.beginPath();
    ctx.moveTo(0, (j * 320) / rows);
    ctx.lineTo(512, (j * 320) / rows);
    ctx.stroke();
  }
  // لمعة قطرية
  const shine = ctx.createLinearGradient(0, 0, 512, 320);
  shine.addColorStop(0.35, 'rgba(255,255,255,0)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  shine.addColorStop(0.65, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, 512, 320);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createScene(canvas: HTMLCanvasElement, width: number, height: number): SceneState {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1); // احترامًا للذاكرة/السرعة بدون GPU
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  camera.position.set(0, 1.4, 6.1);
  camera.lookAt(0, 0.1, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const sunLight = new THREE.DirectionalLight(0xffe3a3, 2.4);
  sunLight.position.set(3, 4, 4);
  scene.add(sunLight);

  // --- اللوح الشمسي ---
  const panelGroup = new THREE.Group();

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 2.2, 0.09),
    new THREE.MeshStandardMaterial({color: 0xc9d2dc, metalness: 0.65, roughness: 0.35}),
  );
  panelGroup.add(frame);

  const cells = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 2.0),
    new THREE.MeshStandardMaterial({map: makeCellTexture(), metalness: 0.25, roughness: 0.3}),
  );
  cells.position.z = 0.055;
  panelGroup.add(cells);

  // أرجل التثبيت
  const legMat = new THREE.MeshStandardMaterial({color: 0x8b97a5, metalness: 0.7, roughness: 0.4});
  for (const x of [-1.25, 1.25]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 12), legMat);
    leg.position.set(x, -1.35, -0.35);
    leg.rotation.x = 0.35;
    panelGroup.add(leg);
  }

  panelGroup.position.y = 0.1;
  panelGroup.rotation.x = -0.55; // ميلان اللوح نحو الشمس
  scene.add(panelGroup);

  // ظل أرضي بسيط
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 32),
    new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 0.28}),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.85;
  shadow.scale.y = 0.45;
  scene.add(shadow);

  // --- الشمس ---
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 32, 32),
    new THREE.MeshBasicMaterial({color: 0xffc233}),
  );
  scene.add(sun);
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 32, 32),
    new THREE.MeshBasicMaterial({color: 0xffd76a, transparent: true, opacity: 0.35}),
  );
  scene.add(sunHalo);

  return {renderer, scene, camera, panelGroup, sun, sunHalo, sunLight};
}

export const ThreePanel: React.FC<{width: number; height: number; frame: number; fps: number}> = ({
  width,
  height,
  frame,
  fps,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<SceneState | null>(null);
  const failedRef = useRef(false);
  const [handle] = useState(() => delayRender('Three.js: إنشاء مشهد اللوح الشمسي'));
  const continuedRef = useRef(false);

  // يُنفَّذ تزامنيًا بعد كل commit (كل إطار) وقبل التقاط الصورة
  useLayoutEffect(() => {
    try {
      if (!failedRef.current && canvasRef.current) {
        if (!stateRef.current) {
          stateRef.current = createScene(canvasRef.current, width, height);
        }
        const s = stateRef.current;
        const t = frame / fps; // الزمن بالثواني — حتمي من رقم الإطار

        // دخول اللوح بحجم متزايد ثم دوران تذبذبي هادئ
        const enter = Math.min(1, frame / 28);
        const eased = 1 - Math.pow(1 - enter, 3);
        const scale = 0.55 + 0.45 * eased;
        s.panelGroup.scale.setScalar(scale);
        s.panelGroup.rotation.y = Math.sin(t * 0.75) * 0.6;
        s.panelGroup.position.y = 0.1 + Math.sin(t * 1.4) * 0.06;

        // الشمس تتحرك في قوس فوق اللوح، والضوء يتبعها
        const sunX = Math.sin(t * 0.55) * 2.3;
        const sunY = 1.62 + Math.cos(t * 0.55) * 0.3;
        s.sun.position.set(sunX, sunY, 0.6);
        s.sunHalo.position.copy(s.sun.position);
        const pulse = 1 + Math.sin(t * 3.2) * 0.08;
        s.sunHalo.scale.setScalar(pulse);
        s.sunLight.position.set(sunX, sunY + 1.5, 4);

        s.renderer.render(s.scene, s.camera);
      }
    } catch (err) {
      // لا نُسقط الرندر كله إن فشل WebGL؛ نوثّق في console ونكمل بدون 3D
      failedRef.current = true;
      console.error('Three.js WebGL failed:', err);
    } finally {
      if (!continuedRef.current) {
        continuedRef.current = true;
        continueRender(handle);
      }
    }
  });

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{width, height, display: 'block'}}
    />
  );
};
