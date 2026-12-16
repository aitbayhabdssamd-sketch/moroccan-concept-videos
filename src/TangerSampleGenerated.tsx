import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';

/**
 * عينة ثالثة (15 ثانية، 720×1280): صور توليدية سينمائية متحركة محليًا
 * بحركة كاميرا بطيئة (zoom/pan) وانتقالات ناعمة، كأقرب بديل لفيديو
 * توليدي غير المتاح في منطقة الحساب. الصور توضيحية مولّدة، ماشي صور
 * حقيقية للميناء، وكيبان ذلك في وسم صغير أسفل الإطار.
 * نفس مقطع الصوت الأرقّ من v2، بلا مؤشر تقدم، كتابة دارجة كبيرة RTL.
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";
const FPS = 30;
const sec = (s: number) => s * FPS;

const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

const fadeUp = (frame: number, start: number, dur = 0.45) => ({
  opacity: interpolate(frame, [sec(start), sec(start + dur)], [0, 1], clamp),
  transform: `translateY(${interpolate(
    frame,
    [sec(start), sec(start + dur)],
    [26, 0],
    clamp,
  )}px)`,
});

type TextBlock = {
  from: number;
  to: number;
  badge?: {label: string; color: string};
  lines: string[];
  sub?: string;
};

const TEXTS: TextBlock[] = [
  {
    from: 0,
    to: 6.6,
    lines: ['كيفاش تبنى', 'ميناء طنجة المتوسط؟'],
    sub: 'هنا كان غير ساحل خاوي…',
  },
  {
    from: 6.6,
    to: 11.4,
    badge: {label: 'المشكل', color: '#d64545'},
    lines: ['آلاف السفن كتدوز', 'من المضيق'],
    sub: 'والمغرب بلا ميناء عميق',
  },
  {
    from: 11.4,
    to: 15,
    badge: {label: 'الفكرة', color: '#2e9e62'},
    lines: ['نبنيوه في', 'قلب المضيق'],
  },
];

const BigText: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const block = TEXTS.find((b) => t >= b.from && t < b.to) ?? TEXTS[2];
  const fadeOut =
    block.to < 15
      ? interpolate(frame, [sec(block.to - 0.35), sec(block.to)], [1, 0], clamp)
      : 1;
  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        top: 172,
        left: 48,
        right: 48,
        textAlign: 'center',
        fontFamily: FONT,
        opacity: fadeUp(frame, block.from).opacity * fadeOut,
        transform: fadeUp(frame, block.from).transform,
      }}
    >
      {block.badge && (
        <div
          style={{
            display: 'inline-block',
            backgroundColor: block.badge.color,
            color: '#fff',
            fontSize: 34,
            fontWeight: 800,
            borderRadius: 999,
            padding: '6px 34px 12px',
            marginBottom: 26,
          }}
        >
          {block.badge.label}
        </div>
      )}
      {block.lines.map((line) => (
        <div
          key={line}
          style={{
            color: '#ffffff',
            fontSize: 74,
            fontWeight: 900,
            lineHeight: 1.35,
            textShadow: '0 4px 24px rgba(0,20,40,0.65)',
          }}
        >
          {line}
        </div>
      ))}
      {block.sub && (
        <div
          style={{
            color: '#ffe9a8',
            fontSize: 38,
            display: 'inline-block',
            backgroundColor: 'rgba(4,24,42,0.55)',
            borderRadius: 999,
            padding: '4px 28px 10px',
            fontWeight: 700,
            marginTop: 22,
            textShadow: '0 3px 16px rgba(0,20,40,0.7)',
          }}
        >
          {block.sub}
        </div>
      )}
    </div>
  );
};

const NumberCard: React.FC = () => {
  const frame = useCurrentFrame();
  const appear = fadeUp(frame, 12.6, 0.5);
  if (frame < sec(12.6)) return null;
  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        bottom: 300,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        fontFamily: FONT,
        opacity: appear.opacity,
        transform: appear.transform,
      }}
    >
      <div
        style={{
          backgroundColor: 'rgba(10,35,55,0.82)',
          border: '3px solid #ffd34d',
          borderRadius: 28,
          padding: '18px 54px 26px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            color: '#ffd34d',
            fontSize: 84,
            fontWeight: 900,
            lineHeight: 1.15,
            unicodeBidi: 'plaintext',
          }}
        >
          14 كم
        </div>
        <div style={{color: '#fff', fontSize: 38, fontWeight: 700}}>
          غير على أوروبا
        </div>
      </div>
    </div>
  );
};

/* لقطة صورة توليدية بحركة كاميرا بطيئة وبارالاكس خفيف:
   طبقة خلفية مموّهة تتحرك أبطأ من الصورة الرئيسية */
const GenShot: React.FC<{
  src: string;
  from: number;
  to: number;
  zoomFrom: number;
  zoomTo: number;
  panXFrom: number;
  panXTo: number;
  panYFrom: number;
  panYTo: number;
}> = ({src, from, to, zoomFrom, zoomTo, panXFrom, panXTo, panYFrom, panYTo}) => {
  const frame = useCurrentFrame();
  const local = frame - sec(from);
  const dur = sec(to - from);
  if (local < -sec(0.7) || local > dur) return null;
  const p = interpolate(local, [0, dur], [0, 1], clamp);
  const ease = p * p * (3 - 2 * p); // smoothstep: بداية ونهاية ناعمتان
  const scale = zoomFrom + (zoomTo - zoomFrom) * ease;
  const panX = panXFrom + (panXTo - panXFrom) * ease;
  const panY = panYFrom + (panYTo - panYFrom) * ease;
  const opacity =
    interpolate(local, [-sec(0.7), sec(0.2)], [0, 1], clamp) *
    (to < 15
      ? interpolate(local, [dur - sec(0.7), dur], [1, 0], clamp)
      : 1);
  return (
    <AbsoluteFill style={{opacity, overflow: 'hidden'}}>
      {/* خلفية مموّهة تتحرك أبطأ — إحساس عمق بلا تشويه */}
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          width: '112%',
          height: '112%',
          left: '-6%',
          top: '-6%',
          objectFit: 'cover',
          filter: 'blur(18px) brightness(0.85)',
          transform: `scale(${scale * 1.04}) translate(${panX * 0.35}px, ${panY * 0.35}px)`,
        }}
      />
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale}) translate(${panX}px, ${panY}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

export const TangerSampleGenerated: React.FC = () => {
  return (
    <AbsoluteFill style={{backgroundColor: '#0a2337'}}>
      <Audio src={staticFile('tanger-sample-soundtrack.wav')} />
      {/* 1) ساحل خاوٍ */}
      <GenShot
        src="gen-tanger-1-coast.webp"
        from={0}
        to={4.4}
        zoomFrom={1.03}
        zoomTo={1.13}
        panXFrom={22}
        panXTo={-22}
        panYFrom={10}
        panYTo={-14}
      />
      {/* 2) بناء كاسر الأمواج */}
      <GenShot
        src="gen-tanger-2-breakwater.webp"
        from={3.8}
        to={8.4}
        zoomFrom={1.14}
        zoomTo={1.04}
        panXFrom={-20}
        panXTo={20}
        panYFrom={-16}
        panYTo={12}
      />
      {/* 3) الرافعات والحاويات */}
      <GenShot
        src="gen-tanger-3-terminal.webp"
        from={7.8}
        to={12}
        zoomFrom={1.04}
        zoomTo={1.14}
        panXFrom={18}
        panXTo={-18}
        panYFrom={14}
        panYTo={-12}
      />
      {/* 4) سفينة الحاويات ترسو */}
      <GenShot
        src="gen-tanger-4-ship.webp"
        from={11.4}
        to={15}
        zoomFrom={1.13}
        zoomTo={1.05}
        panXFrom={-16}
        panXTo={14}
        panYFrom={-10}
        panYTo={10}
      />
      {/* تدرج للتباين تحت الكتابة */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to bottom, rgba(4,24,42,0.72) 0%, rgba(4,24,42,0.25) 34%, rgba(4,24,42,0) 55%, rgba(4,24,42,0.45) 100%)',
        }}
      />
      <BigText />
      <NumberCard />
      {/* وسم صريح: صور توليدية توضيحية */}
      <div
        dir="rtl"
        style={{
          position: 'absolute',
          bottom: 236,
          left: 170,
          right: 170,
          backgroundColor: 'rgba(4,24,42,0.45)',
          borderRadius: 999,
          padding: '4px 0 9px',
          textAlign: 'center',
          fontFamily: FONT,
          fontSize: 24,
          fontWeight: 700,
          color: 'rgba(255,255,255,0.9)',
          textShadow: '0 2px 8px rgba(0,0,0,0.8)',
        }}
      >
        صور توليدية توضيحية
      </div>
    </AbsoluteFill>
  );
};
