import React, {useMemo} from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import gsap from 'gsap';
import {ThreePanel} from './ThreePanel';

/**
 * النسخة الطويلة (30 ثانية): 6 مشاهد × 5 ثوانٍ.
 * نفس نمط GSAP الحتمي في Solar.tsx: timeline متوقفة تحرّك proxy،
 * وفي كل إطار tl.seek(زمن المشهد المحلي). تُبنى timeline جديدة
 * لكل مشهد حتى تبقى القيم الابتدائية نظيفة عند تبدّل المشهد.
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";
const SCENE_FRAMES = 150; // 5 ثوانٍ عند 30fps

type Visual =
  | {kind: 'three'; caption: string}
  | {kind: 'storyboard'; panel: number; caption: string}
  | {kind: 'diagram'; caption: string};

type Scene = {
  badge: string;
  title: string;
  sub: string;
  bullets: string[];
  visual: Visual;
};

const SCENES: Scene[] = [
  {
    badge: 'طاقة شمسية للدار والضيعة',
    title: 'تركيب الطاقة الشمسية',
    sub: 'من الشمس… ضوّ نظيف لدارك، خطوة بخطوة',
    bullets: ['دراسة السطح', 'تركيب آمن', 'تشغيل وتوفير'],
    visual: {kind: 'three', caption: 'لوح شمسي — مشهد ثلاثي الأبعاد'},
  },
  {
    badge: 'الخطوة ١ من ٣',
    title: 'القياس والتحضير',
    sub: 'كنعاينو السطح وكنحسبو الحاجة قبل ما نبداو',
    bullets: [
      'قياس المساحة والاتجاه نحو الشمس',
      'حساب الاستهلاك وعدد الألواح',
      'اختيار بلاصة بلا ظل',
    ],
    visual: {kind: 'storyboard', panel: 0, caption: 'المعاينة والقياس على السطح'},
  },
  {
    badge: 'الخطوة ٢ من ٣',
    title: 'الهيكل والألواح',
    sub: 'كنثبّتو الهيكل وكنركّبو الألواح بإحكام',
    bullets: [
      'هيكل معدني مقاوم للريح',
      'ميلان مناسب لأحسن إنتاج',
      'تثبيت وفحص كل لوح',
    ],
    visual: {kind: 'storyboard', panel: 2, caption: 'تركيب الألواح على الهيكل'},
  },
  {
    badge: 'الخطوة ٣ من ٣',
    title: 'التوصيل والعاكس',
    sub: 'كنوصّلو الألواح بالعاكس وكنجرّبو النظام',
    bullets: [
      'توصيلات آمنة ومحمية',
      'العاكس كيحوّل التيار لضوّ الدار',
      'فحص الجهد والتشغيل',
    ],
    visual: {kind: 'diagram', caption: 'من اللوح… حتى ضوّ الدار'},
  },
  {
    badge: 'النتيجة',
    title: 'ضوّ نظيف وتوفير',
    sub: 'الشمس كتخدم ليك كل نهار',
    bullets: ['فاتورة أخف كل شهر', 'طاقة نظيفة بلا دخان', 'راحة واستقلالية أكثر'],
    visual: {kind: 'storyboard', panel: 3, caption: 'النظام جاهز وخدام'},
  },
  {
    badge: 'الخلاصة',
    title: 'استغلّ شمس بلادك',
    sub: 'تركيب مدروس اليوم… توفير وراحة لسنين',
    bullets: ['ابدأ بمعاينة السطح', 'اختر تجهيزات مضمونة', 'ركّب مع مختصّين'],
    visual: {kind: 'three', caption: 'الشمس فوق دارك كل نهار'},
  },
];

type AnimState = {
  badgeOpacity: number;
  badgeScale: number;
  titleOpacity: number;
  titleY: number;
  subOpacity: number;
  subY: number;
  bullet1: number;
  bullet2: number;
  bullet3: number;
};

const Diagram: React.FC = () => {
  const box: React.CSSProperties = {
    backgroundColor: 'rgba(255,255,255,0.14)',
    border: '1px solid rgba(255,255,255,0.5)',
    borderRadius: 14,
    padding: '10px 0',
    textAlign: 'center',
    fontSize: 24,
    fontWeight: 800,
    color: '#ffffff',
    textShadow: '0 1px 8px rgba(0,0,0,0.8)',
  };
  const arrow: React.CSSProperties = {
    textAlign: 'center',
    color: '#ffb400',
    fontSize: 26,
    fontWeight: 900,
    lineHeight: 1.15,
  };
  return (
    <div dir="rtl" style={{padding: '18px 34px 6px'}}>
      <div style={box}>الألواح الشمسية</div>
      <div style={arrow}>↓</div>
      <div style={{...box, backgroundColor: 'rgba(255,180,0,0.85)', color: '#231600'}}>
        العاكس (Inverter)
      </div>
      <div style={arrow}>↓</div>
      <div style={box}>ضوّ الدار</div>
    </div>
  );
};

export const SolarInstallLong: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();

  const sceneIndex = Math.min(SCENES.length - 1, Math.floor(frame / SCENE_FRAMES));
  const local = frame - sceneIndex * SCENE_FRAMES;
  const scene = SCENES[sceneIndex];

  const {proxy, tl} = useMemo(() => {
    const proxy: AnimState = {
      badgeOpacity: 0,
      badgeScale: 0.5,
      titleOpacity: 0,
      titleY: 56,
      subOpacity: 0,
      subY: 40,
      bullet1: 0,
      bullet2: 0,
      bullet3: 0,
    };
    const tl = gsap.timeline({paused: true});
    tl.to(proxy, {badgeOpacity: 1, badgeScale: 1, duration: 0.55, ease: 'back.out(1.8)'}, 0.2)
      .to(proxy, {titleOpacity: 1, titleY: 0, duration: 0.85, ease: 'power3.out'}, 0.45)
      .to(proxy, {subOpacity: 1, subY: 0, duration: 0.75, ease: 'power3.out'}, 1.0)
      .to(proxy, {bullet1: 1, duration: 0.5, ease: 'power2.out'}, 1.7)
      .to(proxy, {bullet2: 1, duration: 0.5, ease: 'power2.out'}, 2.15)
      .to(proxy, {bullet3: 1, duration: 0.5, ease: 'power2.out'}, 2.6);
    return {proxy, tl};
    // timeline جديدة لكل مشهد
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneIndex]);

  tl.seek(local / fps);
  const a = proxy;
  const bulletValues = [a.bullet1, a.bullet2, a.bullet3];

  // انتقال المشهد: تلاشٍ + انزلاق خفيف عند الدخول والخروج
  const sceneOpacity = interpolate(local, [0, 14, SCENE_FRAMES - 13, SCENE_FRAMES - 1], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cardIn = interpolate(local, [0, 22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const bgScale = interpolate(frame, [0, durationInFrames], [1.08, 1.22]);
  const bgX = interpolate(frame, [0, durationInFrames], [14, -30]);
  const progress = frame / (durationInFrames - 1);

  return (
    <AbsoluteFill style={{backgroundColor: '#0a1626', fontFamily: FONT}}>
      {/* موسيقى محلية خفيفة مولّدة محليًا (public/ambient.wav) */}
      <Audio src={staticFile('ambient.wav')} volume={0.55} />

      <Img
        src={staticFile('solar-bg.webp')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${bgScale}) translateX(${bgX}px)`,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to left, rgba(4,14,28,0.82) 0%, rgba(4,14,28,0.45) 55%, rgba(4,14,28,0.25) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to top, rgba(4,14,28,0.75) 0%, rgba(4,14,28,0) 38%)',
        }}
      />

      {/* مؤشر المشاهد أعلى الإطار */}
      <div
        dir="rtl"
        style={{
          position: 'absolute',
          top: 20,
          right: 44,
          left: 44,
          display: 'flex',
          gap: 8,
        }}
      >
        {SCENES.map((_, i) => {
          const fill =
            i < sceneIndex ? 1 : i > sceneIndex ? 0 : local / SCENE_FRAMES;
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.28)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${fill * 100}%`,
                  height: '100%',
                  backgroundColor: '#ffb400',
                }}
              />
            </div>
          );
        })}
      </div>

      <AbsoluteFill style={{opacity: sceneOpacity}}>
        {/* بطاقة بصرية يسار الإطار */}
        <div
          style={{
            position: 'absolute',
            left: 36,
            top: 86,
            width: 320,
            height: 384,
            borderRadius: 18,
            backgroundColor: 'rgba(6,18,36,0.55)',
            border: '1px solid rgba(255,255,255,0.35)',
            overflow: 'hidden',
            opacity: cardIn,
            transform: `translateY(${(1 - cardIn) * 34}px)`,
          }}
        >
          {scene.visual.kind === 'three' && (
            <div style={{paddingTop: 30, transform: 'scale(0.9)', transformOrigin: 'center top'}}>
              <ThreePanel width={320} height={272} frame={frame} fps={fps} />
            </div>
          )}
          {scene.visual.kind === 'storyboard' && (
            <div style={{width: 320, height: 330, overflow: 'hidden'}}>
              <Img
                src={staticFile('storyboard.webp')}
                style={{
                  width: 1280,
                  height: 427,
                  maxWidth: 'none',
                  transform: `translateX(${-scene.visual.panel * 320}px) translateY(-48px)`,
                }}
              />
            </div>
          )}
          {scene.visual.kind === 'diagram' && (
            <div style={{height: 330}}>
              <Diagram />
            </div>
          )}
          <div
            dir="rtl"
            style={{
              textAlign: 'center',
              color: '#ffe9b0',
              fontSize: 18,
              fontWeight: 700,
              paddingTop: 10,
              textShadow: '0 1px 6px rgba(0,0,0,0.8)',
            }}
          >
            {scene.visual.caption}
          </div>
        </div>

        {/* نص المشهد يمين الإطار (RTL) */}
        <div
          dir="rtl"
          style={{
            position: 'absolute',
            right: 44,
            top: 62,
            width: 516,
            textAlign: 'right',
            color: '#ffffff',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              opacity: a.badgeOpacity,
              transform: `scale(${a.badgeScale})`,
              transformOrigin: 'right center',
              backgroundColor: '#ffb400',
              color: '#231600',
              fontSize: 19,
              fontWeight: 800,
              padding: '5px 18px',
              borderRadius: 999,
              marginBottom: 10,
            }}
          >
            {scene.badge}
          </div>

          <div
            style={{
              opacity: a.titleOpacity,
              transform: `translateY(${a.titleY}px)`,
              fontSize: 41,
              fontWeight: 900,
              lineHeight: 1.35,
              textShadow: '0 3px 18px rgba(0,0,0,0.75)',
            }}
          >
            {scene.title}
          </div>

          <div
            style={{
              opacity: a.subOpacity,
              transform: `translateY(${a.subY}px)`,
              fontSize: 23,
              fontWeight: 600,
              lineHeight: 1.5,
              color: '#ffe9b0',
              marginTop: 6,
              textShadow: '0 2px 12px rgba(0,0,0,0.8)',
            }}
          >
            {scene.sub}
          </div>

          <div style={{marginTop: 16, display: 'flex', flexDirection: 'column', gap: 9}}>
            {scene.bullets.map((b, i) => (
              <div
                key={b}
                style={{
                  opacity: bulletValues[i],
                  transform: `translateX(${(1 - bulletValues[i]) * -34}px)`,
                  backgroundColor: 'rgba(255,255,255,0.13)',
                  border: '1px solid rgba(255,255,255,0.42)',
                  borderRadius: 12,
                  padding: '6px 16px',
                  fontSize: 20,
                  fontWeight: 700,
                  textShadow: '0 1px 8px rgba(0,0,0,0.8)',
                }}
              >
                {b}
              </div>
            ))}
          </div>
        </div>
      </AbsoluteFill>

      {/* شريط تقدم عام */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 6,
          width: `${progress * 100}%`,
          backgroundColor: '#ffb400',
        }}
      />
    </AbsoluteFill>
  );
};
