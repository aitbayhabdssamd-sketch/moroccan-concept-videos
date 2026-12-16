import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import gsap from 'gsap';
import * as THREE from 'three';

/**
 * «كيفاش تبنى ميناء طنجة المتوسط؟» — عمودي 720×1280، ~74.5 ثانية، 7 مراحل
 * بأسلوب «المشكل» (شارة حمراء) ثم «الفكرة» (شارة خضراء)، مشهد Three.js
 * إجرائي واحد يتطور (ساحل، كاسر أمواج قطعة قطعة، رصيف، رافعات، حاويات،
 * سفينة ترسو، حوض ثانٍ)، بطاقات أرقام، وترجمة دارجة سفلية تُلوَّن فيها
 * الكلمة الحالية بالأصفر بتوقيت متناسب مع مقاطع التعليق.
 * التعليق tanger-med-narration-ar.mp3 (مسرّع atempo=1.15) ممزوج في
 * tanger-med-soundtrack.wav مع موسيقى مخفّضة ومؤثرات؛ بدايات المراحل
 * مضبوطة على حدود جمل التعليق كما كشفها silencedetect (+0.4s تأخير).
 * قواعد العربية: dir=rtl، خط Noto عربي أولًا، تحريك بالكلمات لا الحروف،
 * لا letter-spacing/uppercase على العربية، unicodeBidi plaintext للأرقام.
 * المحتوى المهم بين y=158 وy=1042 (خارج أعلى 12% وأسفل 18%).
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";

type Scene = {
  start: number;
  end: number;
  kind: 'hook' | 'problem-idea' | 'result';
  title: string;
  problem?: string;
  idea?: string;
  ideaAt?: number; // نسبة من مدة المرحلة عندها تتبدل الشارة إلى «الفكرة»
  number?: {value: string; label: string};
  captions: string[];
};

const SCENES: Scene[] = [
  {
    start: 0,
    end: 6.6,
    kind: 'hook',
    title: 'كيفاش تبنى ميناء طنجة المتوسط؟',
    captions: [
      'هنا كان غير ساحل خاوي',
      'كيفاش ولى أكبر ميناء في إفريقيا؟',
      'هادي حكاية ميناء طنجة المتوسط',
    ],
  },
  {
    start: 6.6,
    end: 17.3,
    kind: 'problem-idea',
    title: 'الموقع: قلب المضيق',
    problem: 'آلاف السفن كتدوز من مضيق جبل طارق، والمغرب ما عندوش ميناء عميق تما',
    idea: 'نبنيو الميناء في قلب المضيق، غير 14 كيلومتر على أوروبا',
    ideaAt: 0.55,
    number: {value: '14 km', label: 'على الساحل الإسباني'},
    captions: [
      'المشكل: آلاف السفن كتدوز من المضيق',
      'والمغرب ما عندوش ميناء عميق تما',
      'الفكرة: نبنيوه في قلب المضيق',
      'غير 14 كيلومتر على أوروبا',
    ],
  },
  {
    start: 17.3,
    end: 27.7,
    kind: 'problem-idea',
    title: 'كاسر أمواج عملاق',
    problem: 'أمواج قوية جاية من الأطلسي والمتوسط',
    idea: 'كاسر أمواج طولو 2,640 متر، بكتل كتمتص قوة الموج',
    ideaAt: 0.42,
    number: {value: '2,640 m', label: 'طول كاسر الأمواج الأول'},
    captions: [
      'المشكل: أمواج قوية من الأطلسي والمتوسط',
      'الفكرة: كاسر أمواج عملاق',
      'طولو 2,640 متر',
      'بكتل كتمتص قوة الموج',
    ],
  },
  {
    start: 27.7,
    end: 36.7,
    kind: 'problem-idea',
    title: 'الماء العميق',
    problem: 'السفن العملاقة خاصها ماء عميق باش ترسى',
    idea: 'أرصفة بعمق 18 متر، كتستقبل أكبر سفن الحاويات',
    ideaAt: 0.45,
    number: {value: '-18 m', label: 'عمق الأرصفة'},
    captions: [
      'المشكل: السفن العملاقة خاصها ماء عميق',
      'الفكرة: أرصفة بعمق 18 متر',
      'كتستقبل أكبر سفن الحاويات في العالم',
    ],
  },
  {
    start: 36.7,
    end: 47.4,
    kind: 'problem-idea',
    title: 'أرض جديدة من البحر',
    problem: 'خاص الأرض للرافعات والحاويات',
    idea: 'نستصلحو أرض من البحر ونبنيو المحطات فوقها',
    ideaAt: 0.4,
    number: {value: '2007', label: 'أول محطة حاويات'},
    captions: [
      'المشكل: خاص الأرض للرافعات والحاويات',
      'الفكرة: نستصلحو أرض جديدة من البحر',
      'ونبنيو المحطات فوقها',
      'وفي 2007 تحلات أول محطة حاويات',
    ],
  },
  {
    start: 47.4,
    end: 58.8,
    kind: 'problem-idea',
    title: 'طنجة المتوسط 2',
    problem: 'الميناء عمر بسرعة، والطلب كبر',
    idea: 'حوض ثانٍ بكاسر أمواج 3,665 متر و96 كتلة خرسانية عملاقة',
    ideaAt: 0.35,
    number: {value: '96', label: 'كتلة خرسانية عملاقة'},
    captions: [
      'المشكل: الميناء عمر بسرعة',
      'الفكرة: طنجة المتوسط 2',
      'كاسر آخر طولو 3,665 متر',
      'و96 كتلة خرسانية عملاقة',
      'وبدا الخدمة في 2019',
    ],
  },
  {
    start: 58.8,
    end: 74.5,
    kind: 'result',
    title: 'باب المغرب على العالم',
    idea: 'عبّارات وشاحنات وسيارات ومصانع حول الميناء',
    number: {value: '11M+', label: 'حاوية ناولها في 2025'},
    captions: [
      'اليوم الطاقة 9 ملايين حاوية',
      'وفي 2025 ناول أكثر من 11 مليون',
      'عبّارات وشاحنات وسيارات ومصانع حداه',
      'من ساحل خاوي... لباب المغرب على العالم',
    ],
  },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

/** عنوان يتحرك بالكلمات (لا بالحروف أبدًا حتى لا تتفكك الحروف العربية) */
const WordTitle: React.FC<{title: string; progress: number}> = ({title, progress}) => {
  const words = title.split(' ');
  return (
    <div
      dir="rtl"
      style={{
        fontSize: 52,
        fontWeight: 900,
        lineHeight: 1.35,
        minHeight: 140,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: 13,
        textShadow: '0 3px 20px rgba(0,0,0,0.85)',
        unicodeBidi: 'plaintext',
      }}
    >
      {words.map((w, i) => {
        const p = clamp01(progress * words.length - i);
        const isNum = /[0-9]/.test(w);
        return (
          <span
            key={`${w}-${i}`}
            dir={isNum ? 'ltr' : 'rtl'}
            style={{
              display: 'inline-block',
              opacity: p,
              transform: `translateY(${(1 - p) * 32}px)`,
              color: isNum ? '#ffd400' : '#ffffff',
              unicodeBidi: 'plaintext',
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** ترجمة سفلية تُلوَّن فيها الكلمة الحالية بالأصفر */
const KaraokeCaption: React.FC<{scene: Scene; progress: number}> = ({scene, progress}) => {
  const weights = scene.captions.map((c) => c.split(' ').length);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  let chunk = scene.captions[scene.captions.length - 1];
  let chunkProgress = 1;
  for (let i = 0; i < scene.captions.length; i++) {
    const w = weights[i] / total;
    if (progress < acc + w || i === scene.captions.length - 1) {
      chunk = scene.captions[i];
      chunkProgress = clamp01((progress - acc) / w);
      break;
    }
    acc += w;
  }
  const words = chunk.split(' ');
  const current = Math.min(words.length - 1, Math.floor(chunkProgress * words.length));
  return (
    <div
      dir="rtl"
      style={{
        alignSelf: 'stretch',
        minHeight: 92,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(3,10,20,0.72)',
        border: '1px solid rgba(255,255,255,0.35)',
        borderRadius: 18,
        padding: '12px 20px',
        fontSize: 34,
        fontWeight: 800,
        lineHeight: 1.4,
        textAlign: 'center',
        unicodeBidi: 'plaintext',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          columnGap: 10,
          rowGap: 2,
        }}
      >
        {words.map((w, i) => {
          const isNum = /[0-9]/.test(w);
          return (
            <span
              key={`${w}-${i}`}
              dir={isNum ? 'ltr' : 'rtl'}
              style={{
                display: 'inline-block',
                color: i === current ? '#ffd400' : i < current ? '#ffffff' : 'rgba(255,255,255,0.62)',
                unicodeBidi: 'plaintext',
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- مشهد Three.js الإجرائي ---------------- */

type PortState = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  breakwater1: THREE.Object3D[];
  breakwater2: THREE.Object3D[];
  platform: THREE.Mesh;
  platform2: THREE.Mesh;
  cranes: THREE.Group[];
  containers: THREE.Object3D[];
  ship: THREE.Group;
  ship2: THREE.Group;
  ferry: THREE.Group;
  trucks: THREE.Group[];
  waves: THREE.Mesh[];
  sun: THREE.Mesh;
};

const MAT = {
  sea: new THREE.MeshStandardMaterial({color: 0x0b6391, roughness: 0.55, metalness: 0.1}),
  sand: new THREE.MeshStandardMaterial({color: 0xd9bd8a, roughness: 1}),
  hill: new THREE.MeshStandardMaterial({color: 0x5d7d4f, roughness: 1}),
  hill2: new THREE.MeshStandardMaterial({color: 0x7a8f5a, roughness: 1}),
  concrete: new THREE.MeshStandardMaterial({color: 0x9aa4ae, roughness: 0.9}),
  concreteDark: new THREE.MeshStandardMaterial({color: 0x6e7883, roughness: 0.95}),
  platform: new THREE.MeshStandardMaterial({color: 0xb8bfc6, roughness: 0.95}),
  crane: new THREE.MeshStandardMaterial({color: 0xe8eef2, roughness: 0.5, metalness: 0.4}),
  craneAccent: new THREE.MeshStandardMaterial({color: 0x1b6ca8, roughness: 0.5, metalness: 0.3}),
  hull: new THREE.MeshStandardMaterial({color: 0x24344d, roughness: 0.6, metalness: 0.3}),
  hullRed: new THREE.MeshStandardMaterial({color: 0x8c2f2f, roughness: 0.6}),
  white: new THREE.MeshStandardMaterial({color: 0xf4f7f9, roughness: 0.6}),
};

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}

const CONTAINER_COLORS = [0xc0392b, 0x2471a3, 0x229954, 0xd68910, 0x7d3c98, 0x148f77, 0xb03a5b];
const containerMats = CONTAINER_COLORS.map(
  (c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.7}),
);

function makeCrane(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  for (const dx of [-0.85, 0.85]) {
    for (const dz of [-0.7, 0.7]) {
      g.add(box(0.16, 3.6, 0.16, MAT.crane, dx, 1.8, dz));
    }
  }
  g.add(box(2.1, 0.28, 1.7, MAT.crane, 0, 3.65, 0));
  // ذراع فوق السفينة (نحو البحر +z)
  g.add(box(0.22, 0.22, 3.4, MAT.craneAccent, 0, 3.95, 1.5));
  g.add(box(0.5, 0.45, 0.5, MAT.craneAccent, 0, 3.55, 2.6));
  g.add(box(0.7, 0.7, 0.9, MAT.white, 0.75, 3.1, 0.9));
  g.position.set(x, 0.8, z);
  return g;
}

function makeShip(scale: number, hullMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const hull = box(9.5, 1.1, 2.0, hullMat, 0, 0.55, 0);
  g.add(hull);
  // مقدمة مدببة
  const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 1.0, 1.1, 4), hullMat);
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.6, 1, 1);
  bow.position.set(5.3, 0.55, 0);
  g.add(bow);
  // حاويات على السطح
  let k = 0;
  for (let cx = -3.6; cx <= 3.4; cx += 1.45) {
    for (let level = 0; level < 3; level++) {
      if ((cx * 10 + level) % 7 === 0) continue;
      g.add(box(1.35, 0.62, 1.7, containerMats[k++ % containerMats.length], cx, 1.42 + level * 0.65, 0));
    }
  }
  // برج القيادة
  g.add(box(1.0, 1.9, 1.7, MAT.white, -4.4, 2.0, 0));
  g.add(box(1.05, 0.35, 1.75, MAT.craneAccent, -4.4, 2.75, 0));
  g.scale.setScalar(scale);
  return g;
}

function makeTruck(color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color, roughness: 0.6});
  g.add(box(1.15, 0.55, 0.5, mat, -0.25, 0.45, 0));
  g.add(box(0.45, 0.5, 0.48, MAT.white, 0.62, 0.42, 0));
  g.add(box(0.4, 0.22, 0.44, MAT.craneAccent, 0.66, 0.62, 0));
  return g;
}

function createPort(canvas: HTMLCanvasElement, width: number, height: number): PortState {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x9fc8e8, 34, 70);
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);

  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  const sunLight = new THREE.DirectionalLight(0xffe9bb, 2.3);
  sunLight.position.set(14, 18, 10);
  scene.add(sunLight);

  // البحر
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), MAT.sea);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, 0, 6);
  scene.add(sea);

  // اليابسة والتلال (الشمال، خلف الميناء)
  scene.add(box(56, 2.2, 15, MAT.sand, 0, 0.4, -13.5));
  scene.add(box(56, 1.4, 4, MAT.hill2, 0, 1.2, -8.6));
  const hillGeo = new THREE.ConeGeometry(5, 4.2, 7);
  const hillPos: Array<[number, number, number, number]> = [
    [-16, -15, 1.2, 0], [-8, -16.5, 1.5, 1], [0, -15.5, 1.1, 0],
    [8, -16.5, 1.45, 1], [16, -15, 1.15, 0], [-22, -13, 0.9, 1], [22, -13, 0.95, 0],
  ];
  for (const [x, z, s, alt] of hillPos) {
    const h = new THREE.Mesh(hillGeo, alt ? MAT.hill2 : MAT.hill);
    h.position.set(x, 2.6 * s, z);
    h.scale.set(s, s, s);
    scene.add(h);
  }
  // ساحل إسبانيا البعيد شرقًا (إيحاء بالمضيق)
  scene.add(box(16, 1.6, 10, MAT.hill2, 27, 0.3, 4, 0.5));

  // الشمس والغيوم
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 24, 24),
    new THREE.MeshBasicMaterial({color: 0xffc233}),
  );
  sun.position.set(-13, 10.5, -12);
  scene.add(sun);
  const cloudMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92});
  for (const [x, y, z, s] of [[-9, 9, -14, 1], [7, 10, -15, 1.3], [15, 8.4, -10, 0.8]] as const) {
    const cloud = new THREE.Group();
    for (const [dx, r] of [[-1.1, 0.75], [0, 1.05], [1.15, 0.8]] as const) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), cloudMat);
      puff.position.set(dx, 0, 0);
      puff.scale.y = 0.55;
      cloud.add(puff);
    }
    cloud.position.set(x, y, z);
    cloud.scale.setScalar(s);
    scene.add(cloud);
  }

  // منصّة الميناء المستصلحة + توسعة الحوض الثاني
  const platform = box(17, 0.85, 6.4, MAT.platform, 0, 0.42, -3.4);
  scene.add(platform);
  const platform2 = box(15, 0.85, 5.6, MAT.platform, -1, 0.42, 3.4);
  scene.add(platform2);

  // كاسرا الأمواج: قوسان من الكتل الخرسانية + أكروبودات
  const makeBreakwater = (radius: number, zc: number, count: number, size: number) => {
    const pieces: THREE.Object3D[] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.PI * (0.08 + (0.84 * i) / (count - 1)); // قوس مفتوح نحو اليابسة
      const x = Math.cos(a) * radius;
      const z = zc + Math.sin(a) * radius * 0.42;
      const piece = new THREE.Group();
      piece.add(box(size * 1.25, size * 0.95, size, i % 2 ? MAT.concrete : MAT.concreteDark, 0, size * 0.42, 0));
      const tet = new THREE.Mesh(new THREE.ConeGeometry(size * 0.42, size * 0.8, 5), MAT.concreteDark);
      tet.position.set(size * 0.35, size * 0.95, size * 0.3);
      tet.rotation.z = 0.5;
      piece.add(tet);
      piece.position.set(x, 0, z);
      piece.rotation.y = -a + Math.PI / 2;
      scene.add(piece);
      pieces.push(piece);
    }
    return pieces;
  };
  const breakwater1 = makeBreakwater(10.5, 0.5, 17, 1.05);
  const breakwater2 = makeBreakwater(14.5, 1.8, 19, 1.3);

  // الرافعات
  const cranes = [-6.4, -3.2, 0, 3.2, 6.4].map((x) => {
    const c = makeCrane(x, -1.4);
    scene.add(c);
    return c;
  });

  // أكوام الحاويات على المنصة
  const containers: THREE.Object3D[] = [];
  let ci = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 9; col++) {
      const levels = 1 + ((col + row * 2) % 3);
      for (let level = 0; level < levels; level++) {
        const c = box(
          1.5, 0.66, 0.78,
          containerMats[ci++ % containerMats.length],
          -7 + col * 1.72, 1.18 + level * 0.68, -4.6 - row * 1.05,
        );
        scene.add(c);
        containers.push(c);
      }
    }
  }

  const ship = makeShip(1, MAT.hull);
  scene.add(ship);
  const ship2 = makeShip(0.82, MAT.hullRed);
  scene.add(ship2);

  // عبّارة بيضاء
  const ferry = new THREE.Group();
  ferry.add(box(4.6, 0.8, 1.5, MAT.white, 0, 0.4, 0));
  ferry.add(box(3.6, 0.75, 1.3, MAT.white, -0.2, 1.15, 0));
  ferry.add(box(3.65, 0.3, 1.34, MAT.craneAccent, -0.2, 1.62, 0));
  ferry.add(box(0.5, 0.9, 0.5, MAT.hullRed, -1.7, 1.9, 0));
  scene.add(ferry);

  const trucks = [0xc0392b, 0x2471a3, 0xd68910, 0x229954].map((c) => {
    const tr = makeTruck(c);
    scene.add(tr);
    return tr;
  });

  // موجات تقترب من كاسر الأمواج
  const waves: THREE.Mesh[] = [];
  const waveMat = new THREE.MeshBasicMaterial({color: 0xdff4ff, transparent: true, opacity: 0.55});
  for (let i = 0; i < 5; i++) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(11 + i * 1.6, 0.09, 8, 48, Math.PI * 0.8), waveMat);
    w.rotation.x = Math.PI / 2;
    w.rotation.z = Math.PI * 0.1;
    w.position.set(0, 0.12, 0.5);
    w.scale.set(1, 0.45, 1);
    scene.add(w);
    waves.push(w);
  }

  return {
    renderer, scene, camera, breakwater1, breakwater2, platform, platform2,
    cranes, containers, ship, ship2, ferry, trucks, waves, sun,
  };
}

const CAMERAS: Array<[number, number, number, number, number, number]> = [
  [15, 9.5, 19, 0, 1, -3], // هوك: ساحل خاوٍ واسع
  [18, 12, 16, 0, 1, -2], // الموقع: رؤية المضيق
  [12.5, 7.5, 18, 0, 0.8, 1], // كاسر الأمواج
  [13, 6.5, 15.5, 1, 1.2, 0], // العمق والسفينة
  [14, 10, 17, 0, 1.2, -2], // الأرض والمحطات
  [17, 12.5, 19, 0, 1, 0], // التوسعة
  [15.5, 10.5, 20, 0, 1.2, -1], // النتيجة
];

function updatePort(s: PortState, t: number, sceneIndex: number, sceneProgress: number) {
  const seg = (from: number, to: number) => smooth((t - from) / (to - from));

  // كاسر الأمواج الأول يظهر قطعة قطعة أثناء مرحلته
  const bw1 = seg(20.2, 27.2);
  s.breakwater1.forEach((p, i) => {
    const local = clamp01(bw1 * s.breakwater1.length - i);
    p.visible = local > 0;
    p.scale.setScalar(0.4 + 0.6 * smooth(local));
    p.position.y = (1 - smooth(local)) * -0.8;
  });
  // كاسر الحوض الثاني أثناء التوسعة
  const bw2 = seg(50.5, 58.2);
  s.breakwater2.forEach((p, i) => {
    const local = clamp01(bw2 * s.breakwater2.length - i);
    p.visible = local > 0;
    p.scale.setScalar(0.4 + 0.6 * smooth(local));
    p.position.y = (1 - smooth(local)) * -0.9;
  });

  // المنصة المستصلحة تنمو من البحر، ومنصة الحوض الثاني بعدها
  const plat = seg(39.5, 46.5);
  s.platform.visible = plat > 0;
  s.platform.scale.set(0.25 + 0.75 * plat, 1, 0.35 + 0.65 * plat);
  const plat2 = seg(51, 57.5);
  s.platform2.visible = plat2 > 0;
  s.platform2.position.z = 2.9;
  s.platform2.scale.set(0.2 + 0.8 * plat2, 1, 0.3 + 0.7 * plat2);

  // الرافعات والحاويات تظهر تباعًا مع المحطات
  const craneP = seg(41.5, 47);
  s.cranes.forEach((c, i) => {
    const local = clamp01(craneP * s.cranes.length - i);
    c.visible = local > 0;
    c.scale.setScalar(Math.max(0.01, smooth(local) * 1.28));
  });
  const contP = seg(42.5, 47.4);
  s.containers.forEach((c, i) => {
    const local = clamp01(contP * s.containers.length - i);
    c.visible = local > 0;
    c.scale.setScalar(Math.max(0.01, smooth(local)));
  });

  // السفينة الكبيرة تقترب في مرحلة العمق وترسو
  const shipIn = seg(28.5, 38);
  s.ship.visible = t > 27.5;
  s.ship.position.set(17 - 16.5 * shipIn, Math.sin(t * 1.6) * 0.07, 1.9);
  s.ship.rotation.z = Math.sin(t * 1.3) * 0.012;
  // سفينة ثانية للحوض الجديد
  const ship2In = seg(54, 63);
  s.ship2.visible = t > 53.5;
  s.ship2.position.set(-16 + 15 * ship2In, Math.sin(t * 1.4 + 2) * 0.07, 6.9);
  s.ship2.rotation.y = Math.PI;

  // عبّارة وشاحنات في مرحلة النتيجة
  s.ferry.visible = t > 58.5;
  const ferryP = clamp01((t - 58.8) / 15);
  s.ferry.position.set(-11 + 20 * ferryP, Math.sin(t * 2) * 0.05, 4.6);
  s.trucks.forEach((tr, i) => {
    tr.visible = t > 58.5;
    const lane = i % 2 === 0 ? -2.15 : -2.75;
    const speed = i % 2 === 0 ? 1.5 : -1.25;
    const x = ((t * speed + i * 4.7) % 17 + 17) % 17 - 8.5;
    tr.position.set(x, 0.85, lane);
    tr.rotation.y = speed > 0 ? 0 : Math.PI;
  });

  // الموجات: قوية قبل اكتمال الكاسر ثم تهدأ
  const waveStrength = sceneIndex === 2 ? 1 : t < 17.3 ? 0.55 : 0.3;
  s.waves.forEach((w, i) => {
    const pulse = ((t * 0.55 + i * 0.2) % 1);
    w.scale.set(0.92 + pulse * 0.16, 0.42 + pulse * 0.07, 1);
    (w.material as THREE.MeshBasicMaterial).opacity = waveStrength * (1 - pulse) * 0.75;
  });
  s.sun.position.y = 10.5 + Math.sin(t * 0.25) * 0.5;

  // الكاميرا: انتقال سلس بين لقطات المراحل + دوران خفيف
  const cur = CAMERAS[sceneIndex];
  const prev = CAMERAS[Math.max(0, sceneIndex - 1)];
  const mix = sceneIndex === 0 ? 1 : smooth(sceneProgress / 0.22);
  const orbit = Math.sin(t * 0.16) * 1.6;
  const cx = prev[0] + (cur[0] - prev[0]) * mix + orbit;
  const cy = prev[1] + (cur[1] - prev[1]) * mix;
  const cz = prev[2] + (cur[2] - prev[2]) * mix;
  s.camera.position.set(cx, cy, cz);
  s.camera.lookAt(
    prev[3] + (cur[3] - prev[3]) * mix,
    prev[4] + (cur[4] - prev[4]) * mix,
    prev[5] + (cur[5] - prev[5]) * mix,
  );
}

const PortCanvas: React.FC<{width: number; height: number; t: number; sceneIndex: number; sceneProgress: number}> = ({
  width,
  height,
  t,
  sceneIndex,
  sceneProgress,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<PortState | null>(null);
  const failedRef = useRef(false);
  const [handle] = useState(() => delayRender('Three.js: مشهد ميناء طنجة المتوسط'));
  const continuedRef = useRef(false);

  useLayoutEffect(() => {
    try {
      if (!failedRef.current && canvasRef.current) {
        if (!stateRef.current) {
          stateRef.current = createPort(canvasRef.current, width, height);
        }
        const s = stateRef.current;
        updatePort(s, t, sceneIndex, sceneProgress);
        s.renderer.render(s.scene, s.camera);
      }
    } catch (err) {
      failedRef.current = true;
      console.error('Three.js port scene failed:', err);
    } finally {
      if (!continuedRef.current) {
        continuedRef.current = true;
        continueRender(handle);
      }
    }
  });

  return <canvas ref={canvasRef} width={width} height={height} style={{width, height, display: 'block'}} />;
};

type AnimState = {
  badgeOpacity: number;
  badgeScale: number;
  titleWords: number;
  subOpacity: number;
  subY: number;
};

export const TangerMedVertical: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;

  const found = SCENES.findIndex((s) => t >= s.start && t < s.end);
  const sceneIndex = found === -1 ? SCENES.length - 1 : found;
  const scene = SCENES[sceneIndex];
  const sceneFrames = Math.round((scene.end - scene.start) * fps);
  const local = frame - Math.round(scene.start * fps);
  const sceneProgress = clamp01(local / sceneFrames);

  const ideaPhase =
    scene.kind === 'result' ||
    (scene.kind === 'problem-idea' && sceneProgress >= (scene.ideaAt ?? 0.45));
  const badgeText =
    scene.kind === 'hook' ? 'الحكاية' : ideaPhase ? '💡 الفكرة' : '⚠️ المشكل';
  const badgeColor =
    scene.kind === 'hook' ? '#ffb400' : ideaPhase ? '#1faa59' : '#d93b3b';
  const subText =
    scene.kind === 'hook'
      ? 'من ساحل خاوي على المضيق… إلى أكبر ميناء في إفريقيا'
      : ideaPhase
        ? scene.idea ?? ''
        : scene.problem ?? '';

  const {proxy, tl} = useMemo(() => {
    const proxy: AnimState = {
      badgeOpacity: 0,
      badgeScale: 0.5,
      titleWords: 0,
      subOpacity: 0,
      subY: 34,
    };
    const tl = gsap.timeline({paused: true});
    tl.to(proxy, {badgeOpacity: 1, badgeScale: 1, duration: 0.45, ease: 'back.out(1.8)'}, 0.1)
      .to(proxy, {titleWords: 1, duration: 0.9, ease: 'power2.out'}, 0.3)
      .to(proxy, {subOpacity: 1, subY: 0, duration: 0.65, ease: 'power3.out'}, 0.95);
    return {proxy, tl};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneIndex]);
  tl.seek(local / fps);
  const a = proxy;

  // نبضة الشارة عند التبديل من المشكل إلى الفكرة
  const switchLocal = scene.ideaAt ? sceneProgress - scene.ideaAt : 1;
  const badgePulse =
    scene.kind === 'problem-idea' && switchLocal >= 0 && switchLocal < 0.06
      ? 1 + Math.sin((switchLocal / 0.06) * Math.PI) * 0.22
      : 1;
  const numberIn = scene.number
    ? clamp01((sceneProgress - (scene.ideaAt ?? 0.3)) / 0.08)
    : 0;
  const sceneOpacity = interpolate(
    local,
    [0, 10, sceneFrames - 9, sceneFrames - 1],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const progress = frame / (durationInFrames - 1);

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(to bottom, #7db8dd 0%, #a8d2ec 34%, #0d5d8c 72%, #083d63 100%)',
        fontFamily: FONT,
      }}
    >
      <Audio src={staticFile('tanger-med-soundtrack.wav')} volume={1} />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to bottom, rgba(4,20,38,0.55) 0%, rgba(4,20,38,0) 26%, rgba(4,20,38,0) 68%, rgba(4,20,38,0.72) 100%)',
        }}
      />
      <div
        dir="rtl"
        style={{
          position: 'absolute',
          top: 158,
          bottom: 230,
          right: 44,
          left: 44,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          color: '#ffffff',
          textAlign: 'center',
        }}
      >
        <div style={{alignSelf: 'stretch', display: 'flex', gap: 8, marginBottom: 16}}>
          {SCENES.map((s, i) => {
            const fill = i < sceneIndex ? 1 : i > sceneIndex ? 0 : sceneProgress;
            return (
              <div
                key={s.start}
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.35)',
                  overflow: 'hidden',
                }}
              >
                <div style={{width: `${fill * 100}%`, height: '100%', backgroundColor: '#ffd400'}} />
              </div>
            );
          })}
        </div>

        <div style={{opacity: sceneOpacity, alignSelf: 'stretch'}}>
          <div
            style={{
              opacity: a.badgeOpacity,
              transform: `scale(${a.badgeScale * badgePulse})`,
              display: 'inline-block',
              backgroundColor: badgeColor,
              color: '#ffffff',
              fontSize: 27,
              fontWeight: 900,
              padding: '7px 30px',
              borderRadius: 999,
              marginBottom: 8,
              boxShadow: '0 4px 18px rgba(0,0,0,0.35)',
              textShadow: '0 1px 4px rgba(0,0,0,0.4)',
            }}
          >
            {badgeText}
          </div>
          <WordTitle title={scene.title} progress={a.titleWords} />
          <div
            dir="rtl"
            style={{
              opacity: a.subOpacity,
              transform: `translateY(${a.subY}px)`,
              fontSize: 28,
              fontWeight: 700,
              lineHeight: 1.45,
              minHeight: 82,
              color: '#fff3c4',
              textShadow: '0 2px 12px rgba(0,0,0,0.8)',
              unicodeBidi: 'plaintext',
            }}
          >
            {subText}
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            alignSelf: 'stretch',
            height: 470,
            marginTop: 8,
            borderRadius: 24,
            overflow: 'hidden',
            border: '2px solid rgba(255,255,255,0.55)',
            background: 'linear-gradient(to bottom, #8ec9e8 0%, #bfe3f5 42%, #0e6ea8 78%)',
            boxShadow: '0 14px 40px rgba(0,20,40,0.45)',
          }}
        >
          <PortCanvas width={632} height={470} t={t} sceneIndex={sceneIndex} sceneProgress={sceneProgress} />
          {scene.number && numberIn > 0 && (
            <div
              style={{
                position: 'absolute',
                left: 18,
                bottom: 16,
                opacity: numberIn,
                transform: `scale(${0.7 + 0.3 * smooth(numberIn)})`,
                backgroundColor: 'rgba(4,24,44,0.88)',
                border: '2px solid #ffd400',
                borderRadius: 18,
                padding: '10px 22px 8px',
                textAlign: 'center',
              }}
            >
              <div dir="ltr" style={{fontSize: 46, fontWeight: 900, color: '#ffd400', lineHeight: 1.1}}>
                {scene.number.value}
              </div>
              <div dir="rtl" style={{fontSize: 21, fontWeight: 700, color: '#ffffff', unicodeBidi: 'plaintext'}}>
                {scene.number.label}
              </div>
            </div>
          )}
        </div>

        <div style={{alignSelf: 'stretch', marginTop: 18}}>
          <KaraokeCaption scene={scene} progress={sceneProgress} />
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 7,
          width: `${progress * 100}%`,
          backgroundColor: '#ffd400',
        }}
      />
    </AbsoluteFill>
  );
};
