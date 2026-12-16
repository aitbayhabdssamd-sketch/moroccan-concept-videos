import React, {useLayoutEffect, useMemo, useRef} from 'react';
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import * as THREE from 'three';

/**
 * عينة low-poly 3D (15 ثانية، 720×1280) لبداية «كيفاش تبنى ميناء
 * طنجة المتوسط؟» على ستايل فيديو مرجعي رفعه المستخدم (مراكش وقت
 * الغروب، شخصيات بسيطة حية، كتابة صفراء صغيرة من الفوق) — ستايل عام
 * فقط، بلا نسخ مشاهد/نص المرجع.
 *
 * مشهد Three.js واحد كامل الشاشة: ميناء وقت الغروب، سفينة حاويات
 * chunky ترسو ببطء، رافعة ترفع حاوية من ظهرها وتنزلها على شاحنة
 * تنطلق، عمال يمشون بحركة أطراف، نوارس، أمواج مسطحة، جبال في
 * الخلفية، flat shading وإضاءة دافئة. حركة كاميرا بطيئة واحدة.
 * الصوت: نفس شريط عينة الرسوم المتحركة (الصوت الغليض العميق).
 * بلا مؤشر تقدم، كتابة دارجة صفراء RTL بلا تقسيم حروف.
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";
const FPS = 30;

const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

const seg = (t: number, from: number, to: number, a: number, b: number) =>
  interpolate(t, [from, to], [a, b], clamp);

const smooth = (t: number, from: number, to: number, a: number, b: number) => {
  const x = seg(t, from, to, 0, 1);
  return a + (b - a) * (x * x * (3 - 2 * x));
};

type TextBlock = {from: number; to: number; line: string};

const TEXTS: TextBlock[] = [
  {from: 0, to: 6.6, line: 'كيفاش تبنى ميناء طنجة المتوسط؟'},
  {from: 6.6, to: 11.4, line: 'آلاف السفن كتدوز من المضيق'},
  {from: 11.4, to: 15, line: 'نبنيوه في قلب المضيق'},
];

const TopText: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const block = TEXTS.find((b) => t >= b.from && t < b.to) ?? TEXTS[2];
  const fadeIn = seg(t, block.from, block.from + 0.4, 0, 1);
  const fadeOut = block.to < 15 ? seg(t, block.to - 0.35, block.to, 1, 0) : 1;
  const cardIn = seg(t, 12.5, 13, 0, 1);
  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        top: 168,
        left: 40,
        right: 40,
        textAlign: 'center',
        fontFamily: FONT,
        opacity: fadeIn * fadeOut,
      }}
    >
      <div
        style={{
          color: '#ffd21f',
          fontSize: 41,
          fontWeight: 800,
          lineHeight: 1.35,
          textShadow: '0 3px 0 rgba(60,20,0,0.55), 0 6px 18px rgba(0,0,0,0.45)',
          unicodeBidi: 'plaintext',
        }}
      >
        {block.line}
      </div>
      {t >= 12.5 && (
        <div
          style={{
            display: 'inline-block',
            marginTop: 20,
            backgroundColor: 'rgba(20,26,48,0.82)',
            color: '#ffd21f',
            fontSize: 36,
            fontWeight: 800,
            borderRadius: 18,
            padding: '8px 36px 14px',
            opacity: cardIn,
            transform: `translateY(${(1 - cardIn) * 22}px)`,
            unicodeBidi: 'plaintext',
          }}
        >
          14 كم على أوروبا
        </div>
      )}
    </div>
  );
};

/* ---------- بناء المشهد ---------- */

const mat = (color: number, rough = 0.9) =>
  new THREE.MeshStandardMaterial({color, roughness: rough, flatShading: true});

const box = (
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

const cyl = (
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  segN: number,
  color: number,
  x: number,
  y: number,
  z: number,
) => {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBot, h, segN),
    mat(color),
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

type Worker = {
  g: THREE.Group;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  x0: number;
  x1: number;
  z: number;
  phase: number;
  speed: number;
};

const makeWorker = (
  scene: THREE.Scene,
  vest: number,
  skin: number,
  x0: number,
  x1: number,
  z: number,
  phase: number,
  speed: number,
): Worker => {
  const g = new THREE.Group();
  // جذع بسترة عاكسة
  box(g, 0.42, 0.62, 0.26, vest, 0, 1.02, 0);
  box(g, 0.44, 0.1, 0.28, 0xf2f2f2, 0, 1.05, 0);
  // رأس + خوذة
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 0), mat(skin));
  head.position.y = 1.58;
  head.castShadow = true;
  g.add(head);
  cyl(g, 0.24, 0.27, 0.14, 8, 0xffc21f, 0, 1.74, 0);
  // أطراف بمحور عند الكتف/الورك
  const limb = (x: number, y: number, len: number, color: number, thick: number) => {
    const geo = new THREE.BoxGeometry(thick, len, thick);
    geo.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, 0);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const legL = limb(-0.13, 0.72, 0.72, 0x2b3550, 0.17);
  const legR = limb(0.13, 0.72, 0.72, 0x2b3550, 0.17);
  const armL = limb(-0.3, 1.28, 0.58, vest, 0.14);
  const armR = limb(0.3, 1.28, 0.58, vest, 0.14);
  g.position.set(x0, 1.2, z);
  scene.add(g);
  return {g, legL, legR, armL, armR, x0, x1, z, phase, speed};
};

const buildScene = () => {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf2a56b, 34, 78);

  const sun = new THREE.DirectionalLight(0xffb36b, 2.6);
  sun.position.set(-14, 13, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -12;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffd9b0, 0x3a4a7a, 0.95));
  const fill = new THREE.DirectionalLight(0x8fb4ff, 0.35);
  fill.position.set(12, 8, 14);
  scene.add(fill);

  // جبال الخلفية (أوروبا عبر المضيق)
  const mountainCols = [0x6b5a8e, 0x7d639b, 0x5d4f82];
  [
    [-16, -20, 9, 7],
    [-7, -22, 12, 9],
    [3, -21, 10, 8],
    [13, -20, 11, 7],
    [21, -22, 9, 6],
  ].forEach(([x, z, r, h], i) => {
    const m = new THREE.Mesh(
      new THREE.ConeGeometry(r, h, 6),
      mat(mountainCols[i % 3]),
    );
    m.position.set(x, h / 2 - 0.6, z);
    m.rotation.y = i * 0.7;
    scene.add(m);
  });
  // ساحل بعيد
  box(scene, 70, 1.2, 5, 0x8a6a72, 0, 0.1, -17);

  // البحر
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 34),
    mat(0x1e6f8e, 0.65),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, 0, -12.5);
  sea.receiveShadow = true;
  scene.add(sea);

  // أمواج مسطحة
  const waves: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const w = box(
      scene,
      1.1 + (i % 4) * 0.35,
      0.07,
      0.22,
      i % 3 === 0 ? 0xbfeef2 : 0x3d9db8,
      -16 + ((i * 37) % 33),
      0.06,
      -13 + ((i * 23) % 15),
    );
    w.castShadow = false;
    waves.push(w);
  }
  // انعكاس الشمس على الماء
  const glints: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const g = box(
      scene,
      1.6 - i * 0.08,
      0.05,
      0.3,
      0xffc06b,
      -9.5 + ((i * 13) % 5) * 0.5,
      0.07,
      -12 + i * 0.95,
    );
    g.castShadow = false;
    glints.push(g);
  }

  // الرصيف (المقدمة)
  const quay = box(scene, 44, 1.2, 32, 0xc9a17e, 0, 0.6, 20.45);
  quay.castShadow = false;
  box(scene, 44, 0.24, 0.7, 0x8a6f57, 0, 1.28, 4.6); // حافة الرصيف
  // خطوط أرضية
  for (let i = 0; i < 7; i++) {
    const line = box(scene, 2.2, 0.04, 0.28, 0xf2e3c8, -15 + i * 5, 1.23, 8.6);
    line.castShadow = false;
  }
  // أعمدة إنارة الميناء
  const lampHeads: THREE.Mesh[] = [];
  [-11, 0, 11].forEach((x) => {
    cyl(scene, 0.09, 0.12, 5.4, 6, 0x3c465e, x, 3.9, 9.6);
    const head = box(scene, 0.9, 0.22, 0.4, 0x3c465e, x, 6.65, 9.6);
    lampHeads.push(head);
    const bulb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.17, 0),
      new THREE.MeshBasicMaterial({color: 0xffe6a3}),
    );
    bulb.position.set(x, 6.45, 9.6);
    scene.add(bulb);
  });

  // أكوام حاويات على الرصيف
  const contCols = [0xd64545, 0x2e7fc2, 0x2e9e62, 0xf28c28, 0x7d5ba6, 0x27a3a3];
  const stack = (x: number, z: number, levels: number, seed: number) => {
    for (let l = 0; l < levels; l++) {
      box(scene, 3.4, 1.05, 1.5, contCols[(seed + l) % contCols.length], x, 1.75 + l * 1.08, z);
    }
  };
  stack(-8.6, 5.4, 3, 0);
  stack(-8.6, 7.3, 2, 2);
  stack(9.4, 6.2, 2, 1);
  stack(9.4, 8.1, 3, 4);
  stack(-13.5, 7.8, 2, 3);

  // نخلات على حافة الرصيف
  const palms: THREE.Group[] = [];
  [-6.5, 6.8].forEach((x) => {
    const p = new THREE.Group();
    const trunk = cyl(p, 0.13, 0.2, 3.4, 6, 0x8a5a3b, 0, 1.7, 0);
    trunk.rotation.z = x < 0 ? 0.1 : -0.1;
    for (let i = 0; i < 6; i++) {
      const leaf = box(p, 2.3, 0.08, 0.42, 0x2e8e57, 0, 3.5, 0);
      leaf.geometry.translate(1.05, 0, 0);
      leaf.rotation.y = (i / 6) * Math.PI * 2;
      leaf.rotation.z = -0.42;
    }
    p.position.set(x, 1.2, 5.3);
    scene.add(p);
    palms.push(p);
  });

  /* السفينة */
  const ship = new THREE.Group();
  const hull = box(ship, 11.5, 1.7, 2.9, 0x8e2f35, 0, 0.95, 0);
  hull.castShadow = true;
  box(ship, 11.7, 0.35, 3.05, 0x333d55, 0, 1.95, 0); // سطح
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.6, 4), mat(0x8e2f35));
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1, 1, 0.62);
  bow.position.set(6.9, 0.95, 0);
  bow.castShadow = true;
  ship.add(bow);
  // حاويات على الظهر
  for (let cx = 0; cx < 4; cx++) {
    for (let l = 0; l < 2; l++) {
      if (cx === 3 && l === 1) continue; // مكان الحاوية اللي غادي ترفع
      box(
        ship,
        2.15,
        0.95,
        1.35,
        contCols[(cx * 2 + l) % contCols.length],
        -3.9 + cx * 2.3,
        2.6 + l * 0.98,
        cx % 2 === 0 ? -0.68 : 0.68,
      );
    }
  }
  // برج القيادة
  box(ship, 1.7, 2.6, 2.4, 0xf2ede2, -5.2, 3.4, 0);
  box(ship, 1.85, 0.55, 2.55, 0x22304d, -5.2, 4.55, 0);
  cyl(ship, 0.22, 0.28, 1.5, 8, 0x333d55, -5.9, 5.2, 0);
  ship.position.set(-8, 0, -5.2);
  scene.add(ship);
  // رغوة حول الهيكل
  const foam = box(scene, 12.6, 0.06, 3.7, 0xdff6f2, -8, 0.08, -5.2);
  foam.castShadow = false;

  /* الرافعة الرئيسية */
  const crane = new THREE.Group();
  const craneCol = 0xe8e2d4;
  const accent = 0xd64545;
  [-1.7, 1.7].forEach((dx) => {
    [5.2, 8.4].forEach((z) => {
      box(crane, 0.42, 8.6, 0.42, craneCol, 3 + dx, 5.5, z);
    });
    box(crane, 0.4, 0.4, 3.6, craneCol, 3 + dx, 9.6, 6.8);
  });
  box(crane, 4.4, 0.55, 0.55, accent, 3, 9.85, 5.2);
  box(crane, 4.4, 0.55, 0.55, accent, 3, 9.85, 8.4);
  // ذراع فوق السفينة
  const boom = box(crane, 0.5, 0.5, 12.4, craneCol, 3, 10.15, 2.4);
  boom.castShadow = true;
  box(crane, 1.3, 1.1, 1.6, accent, 3, 10.5, 8.6); // غرفة المحرك
  scene.add(crane);
  // العربة + الكابل + الحاوية المرفوعة
  const trolley = box(scene, 0.95, 0.55, 1.1, 0x333d55, 3, 9.75, -4.3);
  const cable = cyl(scene, 0.035, 0.035, 1, 5, 0x222222, 3, 8, -4.3);
  cable.castShadow = false;
  const lifted = box(scene, 2.3, 1.0, 1.45, 0xf2b21f, 3, 3.6, -5.2);

  // رافعة خلفية صغيرة (ظل)
  const crane2 = new THREE.Group();
  [-1.3, 1.3].forEach((dx) => {
    box(crane2, 0.34, 6.4, 0.34, 0x9a7f8e, -10.5 + dx, 4.4, 3.4);
  });
  box(crane2, 0.4, 0.4, 7.4, 0x9a7f8e, -10.5, 7.7, 0.6);
  scene.add(crane2);

  /* الشاحنة */
  const truck = new THREE.Group();
  box(truck, 4.6, 0.35, 1.7, 0x3c465e, -0.6, 0.95, 0); // مقطورة
  box(truck, 1.5, 1.5, 1.65, 0xf2ede2, 2.5, 1.35, 0); // كابينة
  box(truck, 0.5, 0.7, 1.5, 0x22304d, 3.05, 1.75, 0);
  const wheels: THREE.Mesh[] = [];
  [[-2.2, 0.85], [-2.2, -0.85], [0.6, 0.85], [0.6, -0.85], [2.5, 0.85], [2.5, -0.85]].forEach(
    ([x, z]) => {
      const w = cyl(truck, 0.42, 0.42, 0.3, 10, 0x1d2230, x, 0.42, z);
      w.rotation.x = Math.PI / 2;
      wheels.push(w);
    },
  );
  truck.position.set(3.4, 1.2, 6.7);
  scene.add(truck);

  /* العمال */
  const workers = [
    makeWorker(scene, 0xf28c28, 0xc98a5e, -5.5, 1.5, 6.9, 0, 1),
    makeWorker(scene, 0xf2d21f, 0x8a5a3b, 7.5, 0.5, 5.4, 2.1, 0.85),
    makeWorker(scene, 0xf28c28, 0xe0aa7e, -2, -8.5, 8.9, 4.0, 0.7),
  ];
  // عامل كبير في المقدمة (بحال شخصيات المرجع القريبة من الكاميرا)
  const fgWorker = makeWorker(scene, 0x2e7fc2, 0xc98a5e, 6.5, -4.5, 13.5, 1.2, 0.62);
  fgWorker.g.scale.setScalar(1.55);
  workers.push(fgWorker);
  // صناديق وبراميل في المقدمة
  box(scene, 2.4, 1.5, 1.6, 0x9a6a42, -7.6, 1.95, 13.8);
  box(scene, 1.8, 1.1, 1.3, 0xb07f4e, -7.4, 3.25, 13.8);
  cyl(scene, 0.55, 0.55, 1.25, 9, 0x2e7fc2, 8.2, 1.83, 13.2);
  cyl(scene, 0.55, 0.55, 1.25, 9, 0xd64545, 9.4, 1.83, 13.6);

  /* النوارس */
  const gulls: {g: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; phase: number; r: number; h: number}[] = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 5), mat(0xffffff));
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const wingGeo = new THREE.BoxGeometry(0.95, 0.05, 0.3);
    wingGeo.translate(0.48, 0, 0);
    const wingL = new THREE.Mesh(wingGeo, mat(0xf2f2f2));
    const wingR = new THREE.Mesh(wingGeo, mat(0xf2f2f2));
    wingR.rotation.y = Math.PI;
    g.add(wingL);
    g.add(wingR);
    scene.add(g);
    gulls.push({g, wingL, wingR, phase: i * 1.35, r: 9 + i * 1.6, h: 10.5 + (i % 3) * 1.3});
  }

  // سحب مسطحة
  const clouds: THREE.Group[] = [];
  [[-13, 13.5, -18], [2, 15, -20], [14, 12.8, -17]].forEach(([x, y, z]) => {
    const c = new THREE.Group();
    [[0, 0, 0, 3.6], [2.2, -0.25, 0, 2.6], [-2.3, -0.3, 0, 2.4]].forEach(([cx, cy, cz, s]) => {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(s * 0.55, 0),
        mat(0xffd9c2),
      );
      m.position.set(cx, cy, cz);
      m.scale.y = 0.45;
      c.add(m);
    });
    c.position.set(x, y, z);
    scene.add(c);
    clouds.push(c);
  });

  return {
    scene,
    ship,
    foam,
    trolley,
    cable,
    lifted,
    truck,
    wheels,
    workers,
    gulls,
    waves,
    glints,
    palms,
    clouds,
  };
};

const ThreeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    parts: ReturnType<typeof buildScene>;
  } | null>(null);
  const [handle] = React.useState(() => delayRender('lowpoly-three-init'));

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!stateRef.current) {
      try {
        const renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
        });
        renderer.setPixelRatio(1);
        renderer.setSize(720, 1280, false);
        renderer.setClearColor(0x000000, 0);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        const camera = new THREE.PerspectiveCamera(42, 720 / 1280, 0.1, 160);
        stateRef.current = {renderer, camera, parts: buildScene()};
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('WebGL failed', e);
      }
      continueRender(handle);
    }
    const st = stateRef.current;
    if (!st) return;
    const {renderer, camera, parts} = st;
    const t = frame / FPS;

    /* السفينة ترسو */
    const shipX = smooth(t, 0, 9, -8.5, -0.5);
    parts.ship.position.x = shipX;
    parts.ship.position.y = Math.sin(t * 1.1) * 0.09;
    parts.ship.rotation.z = Math.sin(t * 0.9) * 0.012;
    parts.ship.rotation.y = seg(t, 0, 9, 0.05, 0);
    parts.foam.position.x = shipX;
    parts.foam.scale.x = 1 + Math.sin(t * 2.2) * 0.02;

    /* الرافعة: رفع الحاوية من السفينة إلى الشاحنة */
    // الحاوية على ظهر السفينة حتى t=9 (x العالمي = shipX + 3.5)
    const onShipX = shipX + 3.5;
    const liftY = smooth(t, 9, 10.6, 3.6, 7.6);
    const trolleyZ = smooth(t, 10.6, 12.6, -4.3, 6.7);
    const lowerY = smooth(t, 12.6, 13.6, 7.6, 2.85);
    let contX = onShipX;
    let contY = 3.6 + Math.sin(t * 1.1) * 0.09;
    let contZ = -5.2;
    if (t >= 9) {
      contX = 3;
      contY = t < 12.6 ? liftY : lowerY;
      contZ = trolleyZ + (t < 10.6 ? -0.9 * (1 - seg(t, 9, 10.6, 0, 1)) : 0);
      if (t >= 10.6) contZ = trolleyZ;
    }
    // الشاحنة تنطلق بالحاوية
    const truckX = smooth(t, 13.7, 15, 3.4, 8.6);
    if (t >= 13.7) {
      contX = truckX - 0.4;
      contY = 2.85;
      contZ = 6.7;
    }
    parts.lifted.position.set(contX, contY, contZ);
    parts.lifted.rotation.z = t >= 9 && t < 13.7 ? Math.sin(t * 2.4) * 0.03 : 0;
    parts.truck.position.x = truckX;
    const wheelRot = seg(t, 13.7, 15, 0, 9);
    parts.wheels.forEach((w) => {
      w.rotation.y = wheelRot;
    });
    // العربة والكابل
    const trolleyNowZ = t < 10.6 ? -4.3 : trolleyZ;
    parts.trolley.position.z = trolleyNowZ;
    const cableTop = 9.5;
    const cableBot = t < 9 ? 4.15 : contY + 0.55;
    const cableLen = Math.max(0.2, cableTop - cableBot);
    parts.cable.scale.y = cableLen;
    parts.cable.position.set(3, cableTop - cableLen / 2, t < 9 ? -4.3 : contZ);

    /* العمال يمشون */
    parts.workers.forEach((w) => {
      const cycle = ((t * w.speed + w.phase) % 14) / 14;
      const ping = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2;
      const x = w.x0 + (w.x1 - w.x0) * ping;
      const dir = cycle < 0.5 ? Math.sign(w.x1 - w.x0) : -Math.sign(w.x1 - w.x0);
      w.g.position.x = x;
      w.g.position.y = 1.2 + Math.abs(Math.sin(t * 5.2 * w.speed + w.phase)) * 0.05;
      w.g.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      const swing = Math.sin(t * 5.2 * w.speed + w.phase) * 0.55;
      w.legL.rotation.x = swing;
      w.legR.rotation.x = -swing;
      w.armL.rotation.x = -swing * 0.8;
      w.armR.rotation.x = swing * 0.8;
    });

    /* النوارس */
    parts.gulls.forEach((gl) => {
      const a = t * 0.16 + gl.phase;
      gl.g.position.set(
        Math.cos(a) * gl.r,
        gl.h + Math.sin(t * 0.9 + gl.phase) * 0.5,
        -6 + Math.sin(a) * 5,
      );
      gl.g.rotation.y = -a;
      const flap = Math.sin(t * 7 + gl.phase * 3) * 0.55;
      gl.wingL.rotation.z = flap;
      gl.wingR.rotation.z = -flap;
    });

    /* الأمواج واللمعان والنخيل والسحب */
    parts.waves.forEach((w, i) => {
      w.position.x += Math.sin(t * 0.7 + i * 1.7) * 0.004;
      w.position.y = 0.06 + Math.sin(t * 1.6 + i * 2.3) * 0.035;
    });
    parts.glints.forEach((g, i) => {
      g.scale.x = 1 + Math.sin(t * 2.6 + i * 1.9) * 0.35;
    });
    parts.palms.forEach((p, i) => {
      p.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.025;
    });
    parts.clouds.forEach((c, i) => {
      c.position.x += Math.sin(t * 0.05 + i) * 0.003;
    });

    /* كاميرا بطيئة واحدة: دفع خفيف */
    camera.position.set(
      smooth(t, 0, 15, -5.5, -2.2),
      smooth(t, 0, 15, 7.6, 6.6),
      smooth(t, 0, 15, 36.5, 33),
    );
    camera.lookAt(0.4, 2.7, 0);

    renderer.render(parts.scene, camera);
  }, [frame, handle]);

  return (
    <canvas
      ref={canvasRef}
      width={720}
      height={1280}
      style={{position: 'absolute', inset: 0, width: 720, height: 1280}}
    />
  );
};

export const TangerSampleLowpoly: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        background:
          'linear-gradient(180deg, #2e2a63 0%, #7a3d6e 26%, #d96a4e 48%, #f6a45c 62%, #f8c57e 72%, #1e6f8e 100%)',
      }}
    >
      {/* قرص الشمس الغاربة */}
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 398,
          width: 150,
          height: 150,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, #fff3c4 0%, #ffd27a 55%, rgba(255,170,80,0) 78%)',
        }}
      />
      <ThreeScene />
      {/* تظليل سفلي خفيف لقراءة النص */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 300,
          background:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(20,10,30,0.38) 100%)',
        }}
      />
      <TopText />
      <Audio src={staticFile('tanger-sample-animation-soundtrack.wav')} />
    </AbsoluteFill>
  );
};
