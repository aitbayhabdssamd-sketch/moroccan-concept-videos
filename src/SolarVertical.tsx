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
 * النسخة العمودية 9:16 (720×1280) للريلز والتيك توك: 6 مشاهد × 5 ثوانٍ.
 * تخطيط معاد تصميمه للعمودي، لا قصّ من الأفقي:
 * - المحتوى المهم محصور بين y=158 وy=1042، أي خارج أعلى ~12%
 *   وأسفل ~18% حيث تظهر واجهات Reels/TikTok والوصف.
 * - عنوان كبير ممركز، بطاقة بصرية بارزة، ونقاط مكدّسة عموديًا.
 * - خلفية صورة مموّهة ومظللة تملأ الإطار بدل فراغات سوداء.
 * نفس نمط GSAP الحتمي: timeline متوقفة + tl.seek لكل إطار.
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

// نفس مشاهد ونصوص النسخة الطويلة الأفقية (SolarLong.tsx)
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
    borderRadius: 16,
    padding: '8px 0',
    textAlign: 'center',
    fontSize: 29,
    lineHeight: 1.3,
    fontWeight: 800,
    color: '#ffffff',
    textShadow: '0 1px 8px rgba(0,0,0,0.8)',
  };
  const arrow: React.CSSProperties = {
    textAlign: 'center',
    color: '#ffb400',
    fontSize: 24,
    fontWeight: 900,
    lineHeight: 1.1,
  };
  return (
    <div dir="rtl" style={{padding: '16px 90px 0'}}>
      <div style={box}>الألواح الشمسية</div>
      <div style={arrow}>↓</div>
      <div style={{...box, backgroundColor: 'rgba(255,180,0,0.9)', color: '#231600'}}>
        العاكس (Inverter)
      </div>
      <div style={arrow}>↓</div>
      <div style={box}>ضوّ الدار</div>
    </div>
  );
};

export const SolarInstallVertical: React.FC = () => {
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

  const sceneOpacity = interpolate(local, [0, 14, SCENE_FRAMES - 13, SCENE_FRAMES - 1], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const cardIn = interpolate(local, [0, 22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const bgScale = interpolate(frame, [0, durationInFrames], [1.18, 1.32]);
  const progress = frame / (durationInFrames - 1);

  return (
    <AbsoluteFill style={{backgroundColor: '#0a1626', fontFamily: FONT}}>
      {/* نفس الموسيقى المحلية للنسخة الطويلة */}
      <Audio src={staticFile('ambient.wav')} volume={0.55} />

      {/* خلفية مموّهة ومظللة تملأ الإطار العمودي */}
      <Img
        src={staticFile('solar-bg.webp')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${bgScale})`,
          filter: 'blur(12px) brightness(0.5) saturate(1.15)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to bottom, rgba(4,14,28,0.72) 0%, rgba(4,14,28,0.28) 34%, rgba(4,14,28,0.35) 66%, rgba(4,14,28,0.85) 100%)',
        }}
      />

      {/*
        منطقة المحتوى الآمنة: من y=158 (بعد أعلى ~12%) إلى y=1042
        (قبل أسفل ~18%) حتى لا تغطي واجهة Reels/TikTok النصوص.
      */}
      <div
        dir="rtl"
        style={{
          position: 'absolute',
          top: 158,
          bottom: 238,
          right: 44,
          left: 44,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          color: '#ffffff',
          textAlign: 'center',
        }}
      >
        {/* مؤشر المشاهد */}
        <div style={{alignSelf: 'stretch', display: 'flex', gap: 8, marginBottom: 20}}>
          {SCENES.map((_, i) => {
            const fill = i < sceneIndex ? 1 : i > sceneIndex ? 0 : local / SCENE_FRAMES;
            return (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.3)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{width: `${fill * 100}%`, height: '100%', backgroundColor: '#ffb400'}}
                />
              </div>
            );
          })}
        </div>

        <AbsoluteFill style={{opacity: sceneOpacity, position: 'relative', flex: 1}}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              height: '100%',
            }}
          >
            <div
              style={{
                opacity: a.badgeOpacity,
                transform: `scale(${a.badgeScale})`,
                backgroundColor: '#ffb400',
                color: '#231600',
                fontSize: 24,
                fontWeight: 800,
                padding: '6px 24px',
                borderRadius: 999,
                marginBottom: 14,
              }}
            >
              {scene.badge}
            </div>

            <div
              style={{
                opacity: a.titleOpacity,
                transform: `translateY(${a.titleY}px)`,
                fontSize: 58,
                fontWeight: 900,
                lineHeight: 1.3,
                minHeight: 150,
                display: 'flex',
                alignItems: 'center',
                textShadow: '0 3px 20px rgba(0,0,0,0.8)',
              }}
            >
              {scene.title}
            </div>

            <div
              style={{
                opacity: a.subOpacity,
                transform: `translateY(${a.subY}px)`,
                fontSize: 30,
                fontWeight: 600,
                lineHeight: 1.45,
                minHeight: 88,
                color: '#ffe9b0',
                textShadow: '0 2px 12px rgba(0,0,0,0.85)',
              }}
            >
              {scene.sub}
            </div>

            {/* البطاقة البصرية البارزة */}
            <div
              style={{
                position: 'relative',
                alignSelf: 'stretch',
                height: 340,
                marginTop: 14,
                borderRadius: 22,
                backgroundColor: 'rgba(6,18,36,0.55)',
                border: '1px solid rgba(255,255,255,0.38)',
                overflow: 'hidden',
                opacity: cardIn,
                transform: `translateY(${(1 - cardIn) * 40}px)`,
              }}
            >
              {scene.visual.kind === 'three' && (
                <ThreePanel width={632} height={340} frame={frame} fps={fps} />
              )}
              {scene.visual.kind === 'storyboard' && (
                <div style={{width: 632, height: 340, overflow: 'hidden', direction: 'ltr'}}>
                  <Img
                    src={staticFile('storyboard.webp')}
                    style={{
                      width: 2528,
                      height: 843,
                      maxWidth: 'none',
                      transform: `translateX(${-scene.visual.panel * 632}px) translateY(-230px)`,
                    }}
                  />
                </div>
              )}
              {scene.visual.kind === 'diagram' && <Diagram />}
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  left: 0,
                  bottom: 0,
                  padding: '26px 16px 12px',
                  background:
                    'linear-gradient(to top, rgba(4,14,28,0.88) 0%, rgba(4,14,28,0) 100%)',
                  color: '#ffe9b0',
                  fontSize: 22,
                  fontWeight: 700,
                  textShadow: '0 1px 6px rgba(0,0,0,0.9)',
                }}
              >
                {scene.visual.caption}
              </div>
            </div>

            {/* نقاط مكدّسة عموديًا، ممركزة بعيدًا عن أزرار الواجهة الجانبية */}
            <div
              style={{
                alignSelf: 'stretch',
                marginTop: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {scene.bullets.map((b, i) => (
                <div
                  key={b}
                  style={{
                    opacity: bulletValues[i],
                    transform: `translateY(${(1 - bulletValues[i]) * 30}px)`,
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    border: '1px solid rgba(255,255,255,0.45)',
                    borderRadius: 14,
                    padding: '10px 20px',
                    fontSize: 26,
                    fontWeight: 700,
                    lineHeight: 1.35,
                    textShadow: '0 1px 8px rgba(0,0,0,0.85)',
                  }}
                >
                  {b}
                </div>
              ))}
            </div>
          </div>
        </AbsoluteFill>
      </div>

      {/* شريط تقدم عام أسفل الإطار (زخرفي، لا نص مهم) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          height: 7,
          width: `${progress * 100}%`,
          backgroundColor: '#ffb400',
        }}
      />
    </AbsoluteFill>
  );
};
