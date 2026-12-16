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
 * «كيفاش تبنات محطة نور ورزازات؟» — عمودي 720×1280، ~71.4 ثانية، 6 مراحل
 * بأسلوب «المشكل» (شارة حمراء) ثم «الفكرة» (شارة خضراء)، مشهد Three.js
 * إجرائي يتطور (صحرا، مرايا مقعرة، خزانات ملح منصهر، برج شمسي بمرايا
 * متتبعة، ألواح كهروضوئية، غروب وليل مضيء)، بطاقات أرقام، وترجمة دارجة
 * تُلوَّن فيها الكلمة الحالية بالأصفر.
 * بطلب صريح من المستخدم: لا مؤشر تقدم ولا شريط مقاطع في هذا الفيديو.
 * التعليق noor-narration-ar.mp3 ممزوج في noor-soundtrack.wav (موسيقى
 * مخفّضة بـsidechain + whoosh عند تبديل المراحل + loudnorm)؛ حدود المراحل
 * من silencedetect على حدود الجمل + تأخير 0.4 ثانية.
 * قواعد العربية: dir=rtl، خط Noto عربي أولًا، تحريك بالكلمات لا الحروف،
 * لا letter-spacing/uppercase على العربية، unicodeBidi plaintext للأرقام.
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";

type Scene = {
  start: number;
  end: number;
  kind: 'hook' | 'problem-idea' | 'result';
  title: string;
  problem?: string;
  idea?: string;
  ideaAt?: number;
  number?: {value: string; label: string};
  captions: string[];
};

const SCENES: Scene[] = [
  {
    start: 0,
    end: 5.4,
    kind: 'hook',
    title: 'كيفاش تبنات محطة نور ورزازات؟',
    captions: [
      'في قلب الصحرا حدا ورزازات',
      'كيفاش ولات الشمس كتخدم حتى في الليل؟',
      'هادي حكاية محطة نور',
    ],
  },
  {
    start: 5.4,
    end: 11.6,
    kind: 'problem-idea',
    title: 'أكبر محطة في الصحرا',
    problem: 'المغرب كيستورد الطاقة، والشمس عندو بالزاف',
    idea: 'نبنيو وحدة من أكبر المحطات الشمسية المركزة في العالم',
    ideaAt: 0.35,
    number: {value: '3,000+', label: 'هكتار من الصحرا'},
    captions: [
      'المشكل: المغرب كيستورد الطاقة',
      'والشمس عندو بالزاف',
      'الفكرة: نبنيو أكبر محطة شمسية مركزة',
      'على أكثر من 3,000 هكتار',
    ],
  },
  {
    start: 11.6,
    end: 31.5,
    kind: 'problem-idea',
    title: 'نور 1: مرايا مقعرة',
    problem: 'الألواح العادية كتوقف مع الغروب',
    idea: 'مرايا مقعرة كتجمع حرارة الشمس في أنبوب',
    ideaAt: 0.24,
    number: {value: '500,000', label: 'مرآة في نور 1'},
    captions: [
      'المشكل: الألواح العادية كتوقف مع الغروب',
      'الفكرة: مرايا مقعرة كتجمع الحرارة في أنبوب',
      'هادي نور 1: نصف مليون مرآة',
      '160 ميغاواط',
      'ودخلت الخدمة في 2016',
    ],
  },
  {
    start: 31.5,
    end: 45.0,
    kind: 'problem-idea',
    title: 'نور 2: التخزين بالملح',
    problem: 'خاص قدرة أكبر وتخزين أطول',
    idea: 'الحرارة كتتخزن في ملح منصهر ساخن داخل خزانات',
    ideaAt: 0.42,
    number: {value: '7h', label: 'تخزين بعد الغروب'},
    captions: [
      'المشكل: خاص قدرة أكبر وتخزين أطول',
      'الفكرة: نور 2، 200 ميغاواط',
      'والحرارة كتتخزن 7 ساعات',
      'في ملح منصهر ساخن',
    ],
  },
  {
    start: 45.0,
    end: 55.9,
    kind: 'problem-idea',
    title: 'نور 3: برج الشمس',
    problem: 'بغينا حرارة أقوى',
    idea: '7,400 مرآة كتصيّب ضوء الشمس في نقطة وحدة في قمة البرج',
    ideaAt: 0.18,
    number: {value: '250 m', label: 'ارتفاع البرج الشمسي'},
    captions: [
      'المشكل: بغينا حرارة أقوى',
      'الفكرة: برج عالي 250 متر',
      '7,400 مرآة كتصيّب الضوء في نقطة وحدة',
      'هادي نور 3',
    ],
  },
  {
    start: 55.9,
    end: 71.4,
    kind: 'result',
    title: 'الشمس غابت… ونور خدام',
    idea: 'الكهرباء كتبقى خدامة حتى بعد الغروب بفضل التخزين الحراري',
    number: {value: '582 MW', label: 'القدرة الإجمالية'},
    captions: [
      'وزيد نور 4: ألواح عادية 72 ميغاواط',
      'النتيجة: نحو 582 ميغاواط',
      'والكهرباء كتبقى خدامة حتى بعد الغروب',
      'الشمس غابت... ونور بقى خدام',
    ],
  },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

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
        backgroundColor: 'rgba(20,10,3,0.72)',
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
      <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 10, rowGap: 2}}>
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

type NoorState = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sunLight: THREE.DirectionalLight;
  ambient: THREE.AmbientLight;
  sun: THREE.Mesh;
  sunGlow: THREE.Mesh;
  troughs1: THREE.Object3D[];
  troughs2: THREE.Object3D[];
  tubes: THREE.Mesh[];
  tanks: THREE.Group;
  turbine: THREE.Group;
  steam: THREE.Mesh[];
  tower: THREE.Group;
  receiver: THREE.Mesh;
  heliostats: THREE.Object3D[];
  beams: THREE.Line[];
  pvPanels: THREE.Object3D[];
  cityLights: THREE.Mesh[];
  stars: THREE.Points;
};

const MAT = {
  sand: new THREE.MeshStandardMaterial({color: 0xe3b877, roughness: 1}),
  sandDark: new THREE.MeshStandardMaterial({color: 0xc98f4e, roughness: 1}),
  mountain: new THREE.MeshStandardMaterial({color: 0x9a6a4a, roughness: 1}),
  mountain2: new THREE.MeshStandardMaterial({color: 0xb07f55, roughness: 1}),
  mirror: new THREE.MeshStandardMaterial({
    color: 0xd8f2fc, roughness: 0.15, metalness: 0.6, side: THREE.DoubleSide,
    emissive: 0x4a7d99, emissiveIntensity: 0.55,
  }),
  mirrorFlat: new THREE.MeshStandardMaterial({
    color: 0xd6eef8, roughness: 0.12, metalness: 0.85, side: THREE.DoubleSide,
  }),
  steel: new THREE.MeshStandardMaterial({color: 0x8a939c, roughness: 0.5, metalness: 0.6}),
  concrete: new THREE.MeshStandardMaterial({color: 0xcbb9a0, roughness: 0.95}),
  tank: new THREE.MeshStandardMaterial({color: 0xe8e2d6, roughness: 0.6, metalness: 0.2}),
  pv: new THREE.MeshStandardMaterial({color: 0x14406e, roughness: 0.3, metalness: 0.5}),
  building: new THREE.MeshStandardMaterial({color: 0xd8cfc0, roughness: 0.9}),
};

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}

/** صف مرايا مقعرة: أجزاء أسطوانية مفتوحة + أنبوب متوهج في المحور */
function makeTroughRow(x: number, z: number, length: number): {group: THREE.Group; tube: THREE.Mesh} {
  const g = new THREE.Group();
  const segCount = 4;
  const segLen = length / segCount;
  for (let i = 0; i < segCount; i++) {
    const geo = new THREE.CylinderGeometry(1.0, 1.0, segLen - 0.12, 14, 1, true, Math.PI * 1.12, Math.PI * 0.76);
    const mirror = new THREE.Mesh(geo, MAT.mirror);
    mirror.rotation.z = Math.PI / 2;
    mirror.position.set(-length / 2 + segLen * (i + 0.5), 1.0, 0);
    g.add(mirror);
    const leg = box(0.1, 0.9, 0.1, MAT.steel, -length / 2 + segLen * (i + 0.5), 0.45, 0);
    g.add(leg);
  }
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.4, roughness: 0.4,
  });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, length, 10), tubeMat);
  tube.rotation.z = Math.PI / 2;
  tube.position.set(0, 1.45, 0);
  g.add(tube);
  g.position.set(x, 0, z);
  return {group: g, tube};
}

function createNoor(canvas: HTMLCanvasElement, width: number, height: number): NoorState {
  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: true, antialias: true, preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf2c98a, 36, 78);
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);

  const ambient = new THREE.AmbientLight(0xffffff, 1.15);
  scene.add(ambient);
  const sunLight = new THREE.DirectionalLight(0xffe2b0, 2.4);
  sunLight.position.set(-16, 20, 12);
  scene.add(sunLight);

  // أرض الصحرا
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 80), MAT.sand);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, 2);
  scene.add(ground);
  // كثبان وجبال خلفية
  const duneGeo = new THREE.ConeGeometry(6, 2.2, 8);
  for (const [x, z, s] of [[-22, -16, 1.1], [24, -14, 1.0]] as const) {
    const d = new THREE.Mesh(duneGeo, MAT.sandDark);
    d.position.set(x, 0.7 * s, z);
    d.scale.set(s * 1.6, s, s);
    scene.add(d);
  }
  const mtnGeo = new THREE.ConeGeometry(7, 6.5, 6);
  for (const [x, z, s, alt] of [[-16, -28, 1.0, 0], [2, -30, 1.2, 1], [18, -27, 1.05, 0]] as const) {
    const m = new THREE.Mesh(mtnGeo, alt ? MAT.mountain2 : MAT.mountain);
    m.position.set(x, 3 * s, z);
    m.scale.set(s, s, s);
    scene.add(m);
  }

  // الشمس وهالتها
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 24, 24),
    new THREE.MeshBasicMaterial({color: 0xffb400}),
  );
  scene.add(sun);
  const sunGlow = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 24, 24),
    new THREE.MeshBasicMaterial({color: 0xffd76a, transparent: true, opacity: 0.35}),
  );
  scene.add(sunGlow);

  // نجوم الليل
  const starGeo = new THREE.BufferGeometry();
  const starPos: number[] = [];
  for (let i = 0; i < 220; i++) {
    starPos.push((Math.sin(i * 127.1) * 0.5 + 0.5) * 90 - 45, 12 + ((Math.sin(i * 311.7) * 0.5 + 0.5) * 22), -30 - (i % 7));
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({color: 0xffffff, size: 0.22, transparent: true, opacity: 0}),
  );
  scene.add(stars);

  // حقول المرايا المقعرة: نور 1 يسارًا، نور 2 يمينًا/خلفًا
  const troughs1: THREE.Object3D[] = [];
  const troughs2: THREE.Object3D[] = [];
  const tubes: THREE.Mesh[] = [];
  for (let row = 0; row < 3; row++) {
    const {group, tube} = makeTroughRow(-7.5, -4.2 + row * 3.0, 12);
    group.rotation.y = 0.12;
    group.rotation.x = -0.38;
    scene.add(group);
    troughs1.push(group);
    tubes.push(tube);
  }
  for (let row = 0; row < 3; row++) {
    const {group, tube} = makeTroughRow(6.5, -6.2 + row * 3.0, 12);
    group.rotation.y = 0.12;
    group.rotation.x = -0.38;
    scene.add(group);
    troughs2.push(group);
    tubes.push(tube);
  }

  // خزانات الملح المنصهر + مبنى التوربين
  const tanks = new THREE.Group();
  for (const dx of [-1.5, 1.5]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.1, 20), MAT.tank);
    tank.position.set(dx, 1.05, 0);
    tanks.add(tank);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.18, 20), MAT.steel);
    lid.position.set(dx, 2.18, 0);
    tanks.add(lid);
  }
  tanks.position.set(0.5, 0, 3.4);
  scene.add(tanks);

  const turbine = new THREE.Group();
  turbine.add(box(4.4, 1.7, 2.4, MAT.building, 0, 0.85, 0));
  turbine.add(box(4.6, 0.25, 2.6, MAT.steel, 0, 1.82, 0));
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 3.2, 14), MAT.concrete);
  stack.position.set(1.7, 2.6, 0);
  turbine.add(stack);
  turbine.position.set(-4.6, 0, 3.6);
  scene.add(turbine);

  const steam: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshStandardMaterial({color: 0xffffff, transparent: true, opacity: 0.55, roughness: 1});
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), steamMat);
    scene.add(puff);
    steam.push(puff);
  }

  // البرج الشمسي نور 3 + حقل المرايا المتتبعة + أشعة نحو المستقبِل
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 11.5, 14), MAT.concrete);
  shaft.position.y = 5.75;
  tower.add(shaft);
  const receiverMat = new THREE.MeshStandardMaterial({
    color: 0xffc266, emissive: 0xff8c1a, emissiveIntensity: 0.6, roughness: 0.4,
  });
  const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.5, 14), receiverMat);
  receiver.position.y = 12.1;
  tower.add(receiver);
  tower.position.set(9.5, 0, -11);
  scene.add(tower);

  const heliostats: THREE.Object3D[] = [];
  const beams: THREE.Line[] = [];
  const beamMat = new THREE.LineBasicMaterial({color: 0xffe9a8, transparent: true, opacity: 0});
  let hi = 0;
  for (let ring = 0; ring < 4; ring++) {
    const radius = 3.4 + ring * 2.0;
    const count = 8 + ring * 5;
    for (let i = 0; i < count; i++) {
      const a = Math.PI * (0.12 + (0.76 * i) / Math.max(1, count - 1));
      const x = 9.5 + Math.cos(a) * radius * 1.25;
      const z = -11 + Math.sin(a) * radius;
      const mirror = box(0.95, 0.72, 0.06, MAT.mirrorFlat, x, 0.62, z);
      mirror.lookAt(9.5, 12.1, -11);
      scene.add(mirror);
      heliostats.push(mirror);
      if (hi % 5 === 0) {
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(x, 0.7, z),
          new THREE.Vector3(9.5, 12.1, -11),
        ]);
        const beam = new THREE.Line(geo, beamMat);
        scene.add(beam);
        beams.push(beam);
      }
      hi++;
    }
  }

  // ألواح نور 4 الكهروضوئية في المقدمة
  const pvPanels: THREE.Object3D[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 6; col++) {
      const panel = new THREE.Group();
      const plate = box(1.7, 0.08, 1.15, MAT.pv, 0, 0.62, 0);
      plate.rotation.x = -0.5;
      panel.add(plate);
      panel.add(box(0.09, 0.55, 0.09, MAT.steel, 0, 0.27, 0.18));
      panel.position.set(-11 + col * 2.05, 0, 6.0 + row * 2.0);
      panel.rotation.y = 0.1;
      scene.add(panel);
      pvPanels.push(panel);
    }
  }

  // أضواء مدينة/محطة تظهر في الليل
  const cityLights: THREE.Mesh[] = [];
  const lightMat = new THREE.MeshBasicMaterial({color: 0xffd76a, transparent: true, opacity: 0});
  for (let i = 0; i < 14; i++) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lightMat);
    lamp.position.set(-12 + (i % 7) * 3.4, 0.7 + (i % 3) * 0.35, 5.6 + Math.floor(i / 7) * 3.0);
    scene.add(lamp);
    cityLights.push(lamp);
  }

  return {
    renderer, scene, camera, sunLight, ambient, sun, sunGlow,
    troughs1, troughs2, tubes, tanks, turbine, steam,
    tower, receiver, heliostats, beams, pvPanels, cityLights, stars,
  };
}

const CAMERAS: Array<[number, number, number, number, number, number]> = [
  [16, 8.5, 20, 0, 1.5, -4], // هوك: صحرا واسعة
  [18, 12, 19, 0, 1, -3], // الموقع والمساحة
  [12, 7, 16.5, -4, 1, -1], // نور 1
  [13.5, 8, 17.5, 1, 1.2, 0], // نور 2 والخزانات
  [15, 9.5, 18, 5, 3.2, -6], // البرج
  [17, 11, 21, 0, 2.2, -3], // النتيجة والغروب
];

function updateNoor(s: NoorState, t: number, sceneIndex: number, sceneProgress: number) {
  const seg = (from: number, to: number) => smooth((t - from) / (to - from));

  // حقول المرايا تظهر صفًا صفًا
  const appear = (objs: THREE.Object3D[], from: number, to: number) => {
    const p = seg(from, to);
    objs.forEach((o, i) => {
      const local = clamp01(p * objs.length - i);
      o.visible = local > 0;
      o.scale.setScalar(Math.max(0.01, smooth(local)));
    });
    return p;
  };
  appear(s.troughs1, 16.5, 24);
  appear(s.troughs2, 37.5, 43.5);
  appear(s.heliostats, 47, 53.5);
  appear(s.pvPanels, 56.5, 61.5);

  // الأنابيب تتوهج مع الحرارة
  const heat = seg(18, 26);
  s.tubes.forEach((tube, i) => {
    const mat = tube.material as THREE.MeshStandardMaterial;
    const on = i < 3 ? heat : seg(38, 44);
    mat.emissiveIntensity = on * (1.5 + Math.sin(t * 3 + i) * 0.35);
  });

  // الخزانات والتوربين
  const tankP = seg(38.5, 43);
  s.tanks.visible = tankP > 0;
  s.tanks.scale.setScalar(Math.max(0.01, tankP));
  const turbP = seg(40, 44.5);
  s.turbine.visible = turbP > 0;
  s.turbine.scale.setScalar(Math.max(0.01, turbP));
  s.steam.forEach((puff, i) => {
    const cycle = ((t * 0.32 + i / s.steam.length) % 1);
    puff.visible = turbP > 0.6;
    puff.position.set(-2.9 + cycle * 0.9, 4.3 + cycle * 2.6, 3.6);
    puff.scale.setScalar(0.6 + cycle * 1.5);
    (puff.material as THREE.MeshStandardMaterial).opacity = 0.5 * (1 - cycle);
  });

  // البرج ينمو والمستقبِل يتوهج والأشعة تظهر
  const towerP = seg(46.8, 52.5);
  s.tower.visible = towerP > 0;
  s.tower.scale.set(1, Math.max(0.01, towerP), 1);
  const beamP = seg(50, 54);
  s.beams.forEach((b) => {
    b.visible = beamP > 0;
    (b.material as THREE.LineBasicMaterial).opacity = beamP * (0.55 + Math.sin(t * 4) * 0.15);
  });
  (s.receiver.material as THREE.MeshStandardMaterial).emissiveIntensity =
    0.6 + beamP * (2.2 + Math.sin(t * 3.2) * 0.5);

  // الشمس: عالية نهارًا، تغرب في المرحلة الأخيرة ويحل الليل
  const dusk = seg(61, 69.5);
  const sunAngle = 0.9 - dusk * 1.05;
  const sunX = Math.cos(sunAngle) * -20;
  const sunY = 3 + Math.sin(Math.max(0.02, sunAngle)) * 13;
  s.sun.position.set(sunX, sunY, -18);
  s.sunGlow.position.copy(s.sun.position);
  (s.sun.material as THREE.MeshBasicMaterial).color.setHSL(0.11 - dusk * 0.055, 1, 0.55 - dusk * 0.08);
  (s.sunGlow.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - dusk * 0.75);
  s.sunLight.intensity = 2.4 * (1 - dusk * 0.82);
  s.sunLight.position.set(sunX, Math.max(4, sunY), 12);
  s.ambient.intensity = 1.15 - dusk * 0.55;
  (s.stars.material as THREE.PointsMaterial).opacity = dusk * 0.95;
  s.cityLights.forEach((lamp) => {
    (lamp.material as THREE.MeshBasicMaterial).opacity = dusk;
  });
  if (s.scene.fog) {
    s.scene.fog.color.setHSL(0.09, 0.65 - dusk * 0.35, 0.72 - dusk * 0.5);
  }

  // الكاميرا بين لقطات المراحل + دوران خفيف
  const cur = CAMERAS[sceneIndex];
  const prev = CAMERAS[Math.max(0, sceneIndex - 1)];
  const mix = sceneIndex === 0 ? 1 : smooth(sceneProgress / 0.22);
  const orbit = Math.sin(t * 0.15) * 1.7;
  s.camera.position.set(
    prev[0] + (cur[0] - prev[0]) * mix + orbit,
    prev[1] + (cur[1] - prev[1]) * mix,
    prev[2] + (cur[2] - prev[2]) * mix,
  );
  s.camera.lookAt(
    prev[3] + (cur[3] - prev[3]) * mix,
    prev[4] + (cur[4] - prev[4]) * mix,
    prev[5] + (cur[5] - prev[5]) * mix,
  );
}

const NoorCanvas: React.FC<{width: number; height: number; t: number; sceneIndex: number; sceneProgress: number}> = ({
  width, height, t, sceneIndex, sceneProgress,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<NoorState | null>(null);
  const failedRef = useRef(false);
  const [handle] = useState(() => delayRender('Three.js: مشهد محطة نور ورزازات'));
  const continuedRef = useRef(false);

  useLayoutEffect(() => {
    try {
      if (!failedRef.current && canvasRef.current) {
        if (!stateRef.current) {
          stateRef.current = createNoor(canvasRef.current, width, height);
        }
        const s = stateRef.current;
        updateNoor(s, t, sceneIndex, sceneProgress);
        s.renderer.render(s.scene, s.camera);
      }
    } catch (err) {
      failedRef.current = true;
      console.error('Three.js Noor scene failed:', err);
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

export const NoorVertical: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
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
  const badgeText = scene.kind === 'hook' ? 'الحكاية' : ideaPhase ? '💡 الفكرة' : '⚠️ المشكل';
  const badgeColor = scene.kind === 'hook' ? '#ffb400' : ideaPhase ? '#1faa59' : '#d93b3b';
  const subText =
    scene.kind === 'hook'
      ? 'من قلب الصحرا… إلى كهرباء تبقى خدامة بعد الغروب'
      : ideaPhase
        ? scene.idea ?? ''
        : scene.problem ?? '';

  const {proxy, tl} = useMemo(() => {
    const proxy: AnimState = {badgeOpacity: 0, badgeScale: 0.5, titleWords: 0, subOpacity: 0, subY: 34};
    const tl = gsap.timeline({paused: true});
    tl.to(proxy, {badgeOpacity: 1, badgeScale: 1, duration: 0.45, ease: 'back.out(1.8)'}, 0.1)
      .to(proxy, {titleWords: 1, duration: 0.9, ease: 'power2.out'}, 0.3)
      .to(proxy, {subOpacity: 1, subY: 0, duration: 0.65, ease: 'power3.out'}, 0.95);
    return {proxy, tl};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneIndex]);
  tl.seek(local / fps);
  const a = proxy;

  const switchLocal = scene.ideaAt ? sceneProgress - scene.ideaAt : 1;
  const badgePulse =
    scene.kind === 'problem-idea' && switchLocal >= 0 && switchLocal < 0.06
      ? 1 + Math.sin((switchLocal / 0.06) * Math.PI) * 0.22
      : 1;
  const numberIn = scene.number ? clamp01((sceneProgress - (scene.ideaAt ?? 0.3)) / 0.08) : 0;
  const sceneOpacity = interpolate(local, [0, 10, sceneFrames - 9, sceneFrames - 1], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // خلفية السماء تنتقل من النهار إلى الغروب ثم الليل في المرحلة الأخيرة
  const dusk = smooth((t - 61) / 8.5);
  const skyTop = `rgb(${Math.round(125 - dusk * 105)}, ${Math.round(184 - dusk * 140)}, ${Math.round(221 - dusk * 150)})`;
  const skyMid = `rgb(${Math.round(250 - dusk * 150)}, ${Math.round(205 - dusk * 120)}, ${Math.round(150 - dusk * 60)})`;
  const skyBot = `rgb(${Math.round(201 - dusk * 150)}, ${Math.round(143 - dusk * 95)}, ${Math.round(78 - dusk * 30)})`;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(to bottom, ${skyTop} 0%, ${skyMid} 45%, ${skyBot} 100%)`,
        fontFamily: FONT,
      }}
    >
      <Audio src={staticFile('noor-soundtrack.wav')} volume={1} />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to bottom, rgba(30,16,4,0.55) 0%, rgba(30,16,4,0) 26%, rgba(30,16,4,0) 68%, rgba(20,10,2,0.72) 100%)',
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
            background: `linear-gradient(to bottom, ${skyTop} 0%, ${skyMid} 55%, ${skyBot} 100%)`,
            boxShadow: '0 14px 40px rgba(40,20,0,0.45)',
          }}
        >
          <NoorCanvas width={632} height={470} t={t} sceneIndex={sceneIndex} sceneProgress={sceneProgress} />
          {scene.number && numberIn > 0 && (
            <div
              style={{
                position: 'absolute',
                left: 18,
                bottom: 16,
                opacity: numberIn,
                transform: `scale(${0.7 + 0.3 * smooth(numberIn)})`,
                backgroundColor: 'rgba(36,20,4,0.88)',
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
    </AbsoluteFill>
  );
};
