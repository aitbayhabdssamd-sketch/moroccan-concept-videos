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
 * فيديو low-poly 3D كامل (74.5 ثانية، 720×1280) «كيفاش تبنى ميناء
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


type Scene = {
  start: number;
  end: number;
  title: string;
  problem?: string;
  idea?: string;
  ideaAt?: number;
  card?: string;
  captions: string[];
};

const SCENES: Scene[] = [
  {start: 0, end: 6.6, title: 'كيفاش تبنى ميناء طنجة المتوسط؟',
   captions: ['هنا كان غير ساحل خاوي', 'كيفاش ولى أكبر ميناء في إفريقيا؟', 'هادي حكاية ميناء طنجة المتوسط']},
  {start: 6.6, end: 17.3, title: 'الموقع: قلب المضيق',
   problem: 'المشكل: ما كاينش ميناء عميق تما', idea: 'الفكرة: نبنيوه في قلب المضيق', ideaAt: 0.55,
   card: '14 كم على أوروبا',
   captions: ['المشكل: آلاف السفن كتدوز من المضيق', 'والمغرب ما عندوش ميناء عميق تما', 'الفكرة: نبنيوه في قلب المضيق', 'غير 14 كيلومتر على أوروبا']},
  {start: 17.3, end: 27.7, title: 'كاسر أمواج عملاق',
   problem: 'المشكل: أمواج قوية', idea: 'الفكرة: كاسر أمواج عملاق', ideaAt: 0.42,
   card: '2,640 متر',
   captions: ['المشكل: أمواج قوية من الأطلسي والمتوسط', 'الفكرة: كاسر أمواج عملاق', 'طولو 2,640 متر', 'بكتل كتمتص قوة الموج']},
  {start: 27.7, end: 36.7, title: 'الماء العميق',
   problem: 'المشكل: السفن خاصها ماء عميق', idea: 'الفكرة: أرصفة عميقة', ideaAt: 0.45,
   card: 'عمق 18 متر',
   captions: ['المشكل: السفن العملاقة خاصها ماء عميق', 'الفكرة: أرصفة بعمق 18 متر', 'كتستقبل أكبر سفن الحاويات في العالم']},
  {start: 36.7, end: 47.4, title: 'أرض جديدة من البحر',
   problem: 'المشكل: خاص الأرض للرافعات', idea: 'الفكرة: نستصلحو أرض من البحر', ideaAt: 0.4,
   card: 'أول محطة في 2007',
   captions: ['المشكل: خاص الأرض للرافعات والحاويات', 'الفكرة: نستصلحو أرض جديدة من البحر', 'ونبنيو المحطات فوقها', 'وفي 2007 تحلات أول محطة حاويات']},
  {start: 47.4, end: 58.8, title: 'طنجة المتوسط 2',
   problem: 'المشكل: الميناء عمر بسرعة', idea: 'الفكرة: حوض ثانٍ أكبر', ideaAt: 0.35,
   card: 'بدا الخدمة في 2019',
   captions: ['المشكل: الميناء عمر بسرعة', 'الفكرة: طنجة المتوسط 2', 'كاسر آخر طولو 3,665 متر', 'و96 كتلة خرسانية عملاقة', 'وبدا الخدمة في 2019']},
  {start: 58.8, end: 74.5, title: 'باب المغرب على العالم',
   idea: 'من ساحل خاوي… لباب المغرب على العالم', ideaAt: 0,
   card: 'أكثر من 11 مليون حاوية في 2025',
   captions: ['اليوم الطاقة 9 ملايين حاوية', 'وفي 2025 ناول أكثر من 11 مليون', 'عبّارات وشاحنات وسيارات ومصانع حداه', 'من ساحل خاوي... لباب المغرب على العالم']},
];

const Overlay: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const scene = SCENES.find((b) => t >= b.start && t < b.end) ?? SCENES[SCENES.length - 1];
  const local = (t - scene.start) / (scene.end - scene.start);
  const fadeIn = seg(t, scene.start, scene.start + 0.4, 0, 1);
  const fadeOut = scene.end < 74.5 ? seg(t, scene.end - 0.35, scene.end, 1, 0) : 1;
  const isIdea = scene.idea !== undefined && local >= (scene.ideaAt ?? 0);
  const badge = isIdea ? scene.idea : scene.problem;
  const cardIn = seg(local, (scene.ideaAt ?? 0) + 0.01, (scene.ideaAt ?? 0) + 0.05, 0, 1);
  const weights = scene.captions.map((c) => c.split(' ').length);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  let chunk = scene.captions[scene.captions.length - 1];
  for (let i = 0; i < scene.captions.length; i++) {
    const w = weights[i] / total;
    if (local < acc + w || i === scene.captions.length - 1) { chunk = scene.captions[i]; break; }
    acc += w;
  }
  return (
    <>
      <div dir="rtl" style={{position: 'absolute', top: 158, left: 36, right: 36, textAlign: 'center', fontFamily: FONT, opacity: fadeIn * fadeOut}}>
        <div style={{color: '#ffd21f', fontSize: 42, fontWeight: 800, lineHeight: 1.35, textShadow: '0 3px 0 rgba(60,20,0,0.55), 0 6px 18px rgba(0,0,0,0.5)', unicodeBidi: 'plaintext'}}>{scene.title}</div>
        {badge && (
          <div style={{display: 'inline-block', marginTop: 14, backgroundColor: isIdea ? 'rgba(22,101,52,0.88)' : 'rgba(153,27,27,0.88)', color: '#fff', fontSize: 29, fontWeight: 700, borderRadius: 999, padding: '6px 28px 12px', unicodeBidi: 'plaintext'}}>{badge}</div>
        )}
        {scene.card && isIdea && (
          <div style={{display: 'block', marginTop: 16}}>
            <span style={{display: 'inline-block', backgroundColor: 'rgba(20,26,48,0.85)', color: '#ffd21f', fontSize: 35, fontWeight: 800, borderRadius: 18, padding: '8px 34px 14px', opacity: cardIn, transform: `translateY(${(1 - cardIn) * 20}px)`, unicodeBidi: 'plaintext'}}>{scene.card}</span>
          </div>
        )}
      </div>
      <div dir="rtl" style={{position: 'absolute', bottom: 252, left: 44, right: 44, textAlign: 'center', fontFamily: FONT, opacity: fadeIn * fadeOut}}>
        <span style={{display: 'inline-block', backgroundColor: 'rgba(15,18,38,0.72)', color: '#ffffff', fontSize: 34, fontWeight: 700, lineHeight: 1.45, borderRadius: 16, padding: '8px 26px 14px', unicodeBidi: 'plaintext'}}>{chunk}</span>
      </div>
    </>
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
  const lamps = new THREE.Group();
  [-11, 0, 11].forEach((x) => {
    cyl(lamps, 0.09, 0.12, 5.4, 6, 0x3c465e, x, 3.9, 9.6);
    const head = box(lamps, 0.9, 0.22, 0.4, 0x3c465e, x, 6.65, 9.6);
    lampHeads.push(head);
    const bulb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.17, 0),
      new THREE.MeshBasicMaterial({color: 0xffe6a3}),
    );
    bulb.position.set(x, 6.45, 9.6);
    lamps.add(bulb);
  });
  scene.add(lamps);

  // أكوام حاويات على الرصيف
  const contCols = [0xd64545, 0x2e7fc2, 0x2e9e62, 0xf28c28, 0x7d5ba6, 0x27a3a3];
  const stack = (x: number, z: number, levels: number, seed: number) => {
    const g = new THREE.Group();
    for (let l = 0; l < levels; l++) {
      box(g, 3.4, 1.05, 1.5, contCols[(seed + l) % contCols.length], 0, 1.75 + l * 1.08, 0);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  };
  const stacks = [
    stack(-8.6, 5.4, 3, 0),
    stack(-8.6, 7.3, 2, 2),
    stack(9.4, 6.2, 2, 1),
    stack(9.4, 8.1, 3, 4),
    stack(-13.5, 7.8, 2, 3),
  ];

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
  const fgProps = new THREE.Group();
  box(fgProps, 2.4, 1.5, 1.6, 0x9a6a42, -7.6, 1.95, 13.8);
  box(fgProps, 1.8, 1.1, 1.3, 0xb07f4e, -7.4, 3.25, 13.8);
  cyl(fgProps, 0.55, 0.55, 1.25, 9, 0x2e7fc2, 8.2, 1.83, 13.2);
  cyl(fgProps, 0.55, 0.55, 1.25, 9, 0xd64545, 9.4, 1.83, 13.6);
  scene.add(fgProps);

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

  /* ساحل أخضر خاوٍ في البداية */
  const coast = new THREE.Group();
  const hillCols = [0x4e7d4a, 0x5d8f52, 0x446e42];
  [[-14, 7, 5.5, 2.2], [-8, 9, 6, 2.6], [9, 9, 6, 2.4], [15, 7, 5.5, 2]].forEach(([x, z, r, h], i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat(hillCols[i % 3]));
    m.position.set(x, h / 2 + 0.4, z);
    m.scale.z = 0.55;
    m.castShadow = true;
    coast.add(m);
  });
  box(coast, 44, 0.9, 24, 0x7d9a5e, 0, 0.45, 16);
  scene.add(coast);

  /* كاسر الأمواج الأول: كتل تظهر وحدة وحدة على قوس */
  const breakwater: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const a = -0.5 + (i / 15) * 1.55;
    const b = box(scene, 2.3, 1.7, 1.8, i % 2 ? 0x9a8f8a : 0x8a7f7a,
      -2 + Math.sin(a) * 15.5, 0.65, -1.5 - Math.cos(a) * 5.5);
    b.rotation.y = a;
    breakwater.push(b);
  }
  /* كاسر الحوض الثاني */
  const breakwater2: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const a = 0.25 + (i / 11) * 1.2;
    const b = box(scene, 2.0, 1.4, 1.6, i % 2 ? 0xa89a92 : 0x94867e,
      9 + Math.sin(a) * 13, 0.5, -3.5 - Math.cos(a) * 7.5);
    b.rotation.y = a + 0.4;
    breakwater2.push(b);
  }
  /* عوامات العمق */
  const buoys: THREE.Mesh[] = [];
  [[-7, -2.2], [0, -1.6], [7, -2.2]].forEach(([x, z]) => {
    const b = cyl(scene, 0.12, 0.42, 1.1, 7, 0xf28c28, x, 0.55, z);
    buoys.push(b);
  });
  /* عبّارة */
  const ferry = new THREE.Group();
  box(ferry, 5.2, 1.0, 1.9, 0x2e5f8e, 0, 0.7, 0);
  box(ferry, 4.2, 1.1, 1.6, 0xf2ede2, -0.2, 1.75, 0);
  box(ferry, 4.3, 0.4, 1.65, 0x22304d, -0.2, 2.05, 0);
  cyl(ferry, 0.18, 0.24, 1.1, 7, 0xd64545, -1.7, 2.7, 0);
  ferry.position.set(-16, 0, -11);
  scene.add(ferry);

  return {
    scene,
    quay,
    stacks,
    crane,
    crane2,
    coast,
    breakwater,
    breakwater2,
    buoys,
    ferry,
    fgProps,
    lampHeads,
    lamps,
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

    /* ===== تطور المراحل =====
       0-6.6 ساحل خاوٍ | 6.6-17.3 الموقع | 17.3-27.7 كاسر الأمواج
       27.7-36.7 العمق | 36.7-47.4 أرض مستصلحة | 47.4-58.8 الحوض الثاني
       58.8-74.5 النتيجة */
    const quayIn = smooth(t, 38, 44, 0, 1); // الرصيف يطلع من البحر
    parts.quay.visible = t >= 37.5;
    parts.quay.position.y = 0.6 - (1 - quayIn) * 1.7;
    parts.coast.position.y = -smooth(t, 36.7, 42, 0, 2.6);
    parts.coast.visible = t < 43;
    const portBuilt = t >= 41;
    parts.stacks.forEach((g, i) => {
      const k = smooth(t, 42 + i * 0.8, 44 + i * 0.8, 0, 1);
      g.visible = k > 0;
      g.scale.y = Math.max(0.01, k);
    });
    parts.crane.visible = t >= 41;
    parts.crane.scale.y = Math.max(0.01, smooth(t, 41, 45, 0, 1));
    parts.crane2.visible = t >= 50;
    parts.crane2.scale.y = Math.max(0.01, smooth(t, 50, 54, 0, 1));
    parts.fgProps.visible = portBuilt;
    parts.palms.forEach((pl) => { pl.visible = portBuilt; });
    parts.lamps.visible = portBuilt;
    parts.truck.visible = t >= 43;
    parts.workers.forEach((w) => { w.g.visible = t >= 43; });
    parts.lifted.visible = t >= 43;
    parts.trolley.visible = t >= 43;
    parts.cable.visible = t >= 43;

    /* كاسرا الأمواج يتبنيان كتلة كتلة */
    parts.breakwater.forEach((b, i) => {
      const k = smooth(t, 19.5 + i * 0.42, 20.3 + i * 0.42, 0, 1);
      b.visible = k > 0;
      b.position.y = 0.65 - (1 - k) * 1.7;
    });
    parts.breakwater2.forEach((b, i) => {
      const k = smooth(t, 50 + i * 0.5, 50.9 + i * 0.5, 0, 1);
      b.visible = k > 0;
      b.position.y = 0.5 - (1 - k) * 1.5;
    });
    parts.buoys.forEach((b, i) => {
      b.visible = t >= 27.7;
      b.position.y = 0.55 + Math.sin(t * 1.8 + i * 2) * 0.12;
      b.rotation.z = Math.sin(t * 1.5 + i) * 0.14;
    });

    /* السفينة: بعيدة، تعبر المضيق، تنتظر، ثم ترسى وتثبت */
    const shipKey = (pts: [number, number][]) => {
      for (let i = 0; i < pts.length - 1; i++) {
        if (t <= pts[i + 1][0]) return smooth(t, pts[i][0], pts[i + 1][0], pts[i][1], pts[i + 1][1]);
      }
      return pts[pts.length - 1][1];
    };
    const shipX = shipKey([[0, 15], [6.6, 9], [17.3, -7], [27.7, -10], [36.7, -0.5], [74.5, -0.5]]);
    const shipZ = shipKey([[0, -12], [17.3, -10], [27.7, -7], [36.7, -5.2], [74.5, -5.2]]);
    const shipScale = shipKey([[0, 0.5], [17.3, 0.68], [27.7, 0.85], [36.7, 1], [74.5, 1]]);
    parts.ship.position.set(shipX, Math.sin(t * 1.1) * 0.09, shipZ);
    parts.ship.scale.setScalar(shipScale);
    parts.ship.rotation.z = Math.sin(t * 0.9) * 0.012;
    parts.ship.rotation.y = t < 34.5 ? Math.PI : seg(t, 34.5, 36.7, Math.PI, 0);
    parts.foam.position.set(shipX, 0.08, shipZ);
    parts.foam.scale.set(shipScale * (1 + Math.sin(t * 2.2) * 0.02), 1, shipScale);

    /* العبّارة تعبر في الحوض الثاني والخاتمة */
    const ferryCycle = t < 47.4 ? -1 : ((t - 47.4) % 13.5) / 13.5;
    parts.ferry.visible = ferryCycle >= 0;
    if (ferryCycle >= 0) {
      parts.ferry.position.x = -17 + ferryCycle * 34;
      parts.ferry.position.y = Math.sin(t * 1.4) * 0.07;
      parts.ferry.rotation.z = Math.sin(t * 1.2) * 0.015;
    }

    /* الرافعة والشاحنة: دورة رفع متكررة بعد بناء المحطة */
    if (t >= 43) {
      const cyc = ((t - 43) % 10.5) / 10.5; // دورة 10.5 ثوانٍ
      const ct = cyc * 10.5;
      const liftY = smooth(ct, 1, 2.6, 3.6, 7.6);
      const trolleyZ = smooth(ct, 2.6, 4.6, -4.3, 6.7);
      const lowerY = smooth(ct, 4.6, 5.6, 7.6, 2.85);
      const truckX = ct < 5.7 ? 3.4 : smooth(ct, 5.7, 8.2, 3.4, 13.5);
      const truckBack = ct >= 9 ? smooth(ct, 9, 10.5, 13.5, 3.4) : truckX;
      const tx = ct >= 9 ? truckBack : truckX;
      let contX = 3;
      let contY = ct < 4.6 ? liftY : lowerY;
      let contZ = ct < 2.6 ? -5.2 + (trolleyZ + 4.3) * 0.08 : trolleyZ;
      if (ct < 1) { contX = 3; contY = 3.6; contZ = -5.2; }
      if (ct >= 5.7 && ct < 9) { contX = tx - 0.4; contY = 2.85; contZ = 6.7; }
      if (ct >= 9) { contX = 3; contY = 3.6; contZ = -5.2; }
      parts.lifted.position.set(contX, contY, contZ);
      parts.lifted.rotation.z = ct >= 1 && ct < 5.7 ? Math.sin(t * 2.4) * 0.03 : 0;
      parts.truck.position.x = tx;
      parts.wheels.forEach((w) => { w.rotation.y = tx * 1.6; });
      const tz = ct < 2.6 ? -4.3 : trolleyZ;
      parts.trolley.position.z = ct >= 9 ? -4.3 : tz;
      const cableTop = 9.5;
      const cableBot = contY + 0.55;
      const cableLen = Math.max(0.2, cableTop - cableBot);
      parts.cable.scale.y = cableLen;
      parts.cable.position.set(3, cableTop - cableLen / 2, ct >= 9 ? -4.3 : contZ);
    }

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
      gl.g.position.set(Math.cos(a) * gl.r, gl.h + Math.sin(t * 0.9 + gl.phase) * 0.5, -6 + Math.sin(a) * 5);
      gl.g.rotation.y = -a;
      const flap = Math.sin(t * 7 + gl.phase * 3) * 0.55;
      gl.wingL.rotation.z = flap;
      gl.wingR.rotation.z = -flap;
    });

    /* الأمواج: قوية قبل كاسر الأمواج، هادئة بعده */
    const waveAmp = t < 19.5 ? 1.6 : t < 27.7 ? 1.6 - seg(t, 19.5, 27.7, 0, 1) : 0.6;
    parts.waves.forEach((w, i) => {
      w.position.y = 0.06 + Math.sin(t * 1.6 + i * 2.3) * 0.035 * waveAmp;
      w.scale.y = waveAmp;
    });
    parts.glints.forEach((g, i) => { g.scale.x = 1 + Math.sin(t * 2.6 + i * 1.9) * 0.35; });
    parts.palms.forEach((pl, i) => { pl.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.025; });
    parts.clouds.forEach((c, i) => { c.position.x += Math.sin(t * 0.05 + i) * 0.003; });

    /* كاميرا هادئة تنتقل بين لقطات المراحل */
    const camX = shipKey([[0, -6], [6.6, -5], [17.3, -3], [27.7, -4.5], [36.7, -3], [47.4, -2.2], [58.8, 1.5], [74.5, -1]]);
    const camY = shipKey([[0, 9.6], [17.3, 8.8], [27.7, 7.6], [36.7, 6.6], [47.4, 7], [58.8, 8.6], [74.5, 9.2]]);
    const camZ = shipKey([[0, 38], [17.3, 36], [27.7, 34], [36.7, 33], [47.4, 34], [58.8, 39], [74.5, 41]]);
    const lookX = shipKey([[0, 0], [17.3, 0], [27.7, -2], [36.7, 0.4], [47.4, 0.4], [58.8, 2], [74.5, 0.5]]);
    camera.position.set(camX + Math.sin(t * 0.11) * 0.35, camY, camZ);
    camera.lookAt(lookX, 2.7, 0);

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

export const TangerMedLowpolyFull: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const dusk = seg(t, 58.8, 74.5, 0, 1);
  return (
    <AbsoluteFill
      style={{
        background: dusk > 0.5
          ? 'linear-gradient(180deg, #1d1b4b 0%, #5b2a63 28%, #b84a5e 50%, #e87a4e 64%, #f2a65e 74%, #175d78 100%)'
          : 'linear-gradient(180deg, #2e2a63 0%, #7a3d6e 26%, #d96a4e 48%, #f6a45c 62%, #f8c57e 72%, #1e6f8e 100%)',
      }}
    >
      {/* قرص الشمس الغاربة */}
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 398 + dusk * 130,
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
      <Overlay />
      <Audio src={staticFile('tanger-med-lowpoly-soundtrack.wav')} />
    </AbsoluteFill>
  );
};
