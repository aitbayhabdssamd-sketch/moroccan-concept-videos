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
 * عينتان قصيرتان (15 ثانية، 720×1280) لبداية «كيفاش تبنى ميناء طنجة
 * المتوسط؟» للمقارنة بين أسلوبين، بعدما لم تعجب المستخدم نسختا 3D:
 *  1) TangerSamplePhotos — صور حقيقية من Wikimedia Commons (CC BY-SA 4.0)
 *     بحركة Ken Burns هادئة وكتابة كبيرة.
 *  2) TangerSample2D — إنفوغرافيك مسطح بسيط: ساحل، سفينة، خط مضيق،
 *     وكاسر أمواج يترسم خطوة بخطوة.
 * نفس مقطع الصوت الأرقّ من v2 (أول 15 ثانية مع تلاشٍ في النهاية)،
 * بلا مؤشر تقدم، فكرة واحدة في كل لقطة، نص دارجة RTL كبير بلا تقسيم
 * حروف، والمحتوى المهم داخل مناطق الأمان (y بين ~170 و~1040).
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";
const FPS = 30;
const sec = (s: number) => s * FPS;

const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

// ظهور ناعم: شفافية + انزلاق خفيف للأعلى
const fadeUp = (frame: number, start: number, dur = 0.45) => ({
  opacity: interpolate(frame, [sec(start), sec(start + dur)], [0, 1], clamp),
  transform: `translateY(${interpolate(
    frame,
    [sec(start), sec(start + dur)],
    [26, 0],
    clamp,
  )}px)`,
});

// تلاشي عند نهاية مقطع نصي
const fadeOut = (frame: number, end: number, dur = 0.35) =>
  interpolate(frame, [sec(end - dur), sec(end)], [1, 0], clamp);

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

const BigText: React.FC<{dark?: boolean}> = ({dark}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const block = TEXTS.find((b) => t >= b.from && t < b.to) ?? TEXTS[2];
  const opacity =
    fadeUp(frame, block.from).opacity *
    (block.to < 15 ? fadeOut(frame, block.to) : 1);
  const color = dark ? '#12303f' : '#ffffff';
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
        opacity,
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
            color,
            fontSize: 74,
            fontWeight: 900,
            lineHeight: 1.35,
            textShadow: dark ? 'none' : '0 4px 24px rgba(0,20,40,0.65)',
          }}
        >
          {line}
        </div>
      ))}
      {block.sub && (
        <div
          style={{
            color: dark ? '#2c5566' : '#ffe9a8',
            fontSize: 38,
            display: 'inline-block',
            backgroundColor: dark ? 'transparent' : 'rgba(4,24,42,0.55)',
            borderRadius: 999,
            padding: dark ? 0 : '4px 28px 10px',
            fontWeight: 700,
            marginTop: 22,
            textShadow: dark ? 'none' : '0 3px 16px rgba(0,20,40,0.7)',
          }}
        >
          {block.sub}
        </div>
      )}
    </div>
  );
};

// بطاقة الرقم الكبيرة في اللقطة الأخيرة
const NumberCard: React.FC<{dark?: boolean; side?: boolean}> = ({dark, side}) => {
  const frame = useCurrentFrame();
  const appear = fadeUp(frame, 12.6, 0.5);
  if (frame < sec(12.6)) return null;
  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        bottom: side ? 330 : 300,
        left: side ? undefined : 0,
        right: side ? 36 : 0,
        display: 'flex',
        justifyContent: 'center',
        fontFamily: FONT,
        opacity: appear.opacity,
        transform: appear.transform,
      }}
    >
      <div
        style={{
          backgroundColor: dark ? '#12303f' : 'rgba(10,35,55,0.82)',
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

/* ---------------- العينة 1: صور حقيقية ---------------- */

const PhotoShot: React.FC<{
  src: string;
  from: number;
  to: number;
  zoomFrom: number;
  zoomTo: number;
  panFrom: number;
  panTo: number;
}> = ({src, from, to, zoomFrom, zoomTo, panFrom, panTo}) => {
  const frame = useCurrentFrame();
  const local = frame - sec(from);
  const dur = sec(to - from);
  const scale = interpolate(local, [0, dur], [zoomFrom, zoomTo], clamp);
  const panX = interpolate(local, [0, dur], [panFrom, panTo], clamp);
  const opacity =
    interpolate(local, [0, sec(0.6)], [0, 1], clamp) *
    (to < 15
      ? interpolate(local, [dur - sec(0.6), dur], [1, 0], clamp)
      : 1);
  if (local < -sec(0.6) || local > dur) return null;
  return (
    <AbsoluteFill style={{opacity, overflow: 'hidden'}}>
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale}) translateX(${panX}px)`,
        }}
      />
    </AbsoluteFill>
  );
};

export const TangerSamplePhotos: React.FC = () => {
  return (
    <AbsoluteFill style={{backgroundColor: '#0a2337'}}>
      <Audio src={staticFile('tanger-sample-soundtrack.wav')} />
      {/* لقطة جوية للميناء كاملًا، ثم سفينة الحاويات والرافعات */}
      <PhotoShot
        src="tanger-photo-aerial.jpg"
        from={0}
        to={7.4}
        zoomFrom={1.02}
        zoomTo={1.14}
        panFrom={30}
        panTo={-30}
      />
      <PhotoShot
        src="tanger-photo-ship.jpg"
        from={6.8}
        to={15}
        zoomFrom={1.14}
        zoomTo={1.03}
        panFrom={-26}
        panTo={26}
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
      {/* نسبة الصور كما يطلب ترخيص CC BY-SA */}
      <div
        style={{
          position: 'absolute',
          bottom: 236,
          left: 96,
          right: 96,
          backgroundColor: 'rgba(4,24,42,0.45)',
          borderRadius: 999,
          padding: '5px 0 7px',
          textAlign: 'center',
          fontFamily: 'sans-serif',
          fontSize: 20,
          color: 'rgba(255,255,255,0.85)',
          textShadow: '0 2px 8px rgba(0,0,0,0.8)',
        }}
      >
        Adam Cli · B. Soubeyrand — CC BY-SA 4.0 / Wikimedia Commons
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- العينة 2: رسوم 2D مسطحة ---------------- */

const Ship2D: React.FC<{x: number; y: number; bob: number}> = ({
  x,
  y,
  bob,
}) => (
  <g transform={`translate(${x} ${y + bob})`}>
    {/* هيكل */}
    <path d="M-150 0 L150 0 L118 52 L-112 52 Z" fill="#1d6f8e" />
    <rect x="-150" y="-14" width="300" height="14" fill="#155a73" />
    {/* حاويات */}
    <rect x="-132" y="-58" width="62" height="44" rx="4" fill="#e07a4f" />
    <rect x="-64" y="-58" width="62" height="44" rx="4" fill="#3f9db8" />
    <rect x="4" y="-58" width="62" height="44" rx="4" fill="#e8b64c" />
    <rect x="-98" y="-100" width="62" height="42" rx="4" fill="#5aa469" />
    <rect x="-30" y="-100" width="62" height="42" rx="4" fill="#c9574f" />
    {/* برج القيادة */}
    <rect x="86" y="-104" width="46" height="90" rx="5" fill="#f4f1e8" />
    <rect x="94" y="-96" width="30" height="18" rx="3" fill="#7fb6c9" />
  </g>
);

export const TangerSample2D: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;

  // السفينة تعبر المضيق من اليمين لليسار ثم تثبت قرب الساحل
  const shipX = interpolate(
    frame,
    [sec(0.4), sec(11.4), sec(15)],
    [620, 285, 252],
    clamp,
  );
  const bob = Math.sin(t * 1.6) * 5;

  // خط المضيق المتقطع بين المغرب وأوروبا يظهر في لقطة المشكل
  const routeOpacity = interpolate(
    frame,
    [sec(7.2), sec(8.2)],
    [0, 1],
    clamp,
  );

  // كاسر الأمواج يترسم خطوة بخطوة في لقطة الفكرة
  const bwProgress = interpolate(
    frame,
    [sec(11.8), sec(14.2)],
    [0, 1],
    clamp,
  );
  const bwLength = 460;

  // رافعة بسيطة تظهر مع الكاسر
  const craneOpacity = interpolate(
    frame,
    [sec(13.2), sec(14)],
    [0, 1],
    clamp,
  );

  return (
    <AbsoluteFill style={{backgroundColor: '#dff0f5'}}>
      <Audio src={staticFile('tanger-sample-soundtrack.wav')} />
      <svg
        width={720}
        height={1280}
        viewBox="0 0 720 1280"
        style={{position: 'absolute', inset: 0}}
      >
        {/* البحر */}
        <rect x="0" y="575" width="720" height="705" fill="#a8d8e8" />
        {/* أوروبا في الأعلى يمينًا */}
        <path
          d="M480 575 L720 575 L720 492 Q645 528 592 510 Q528 492 480 575 Z"
          fill="#cfe3c0"
        />
        {/* ساحل المغرب في الأسفل */}
        <path
          d="M0 1280 L0 1062 Q140 1008 300 1038 Q470 1070 720 1018 L720 1280 Z"
          fill="#e8d9ae"
        />
        <path
          d="M0 1062 Q140 1008 300 1038 Q470 1070 720 1018"
          fill="none"
          stroke="#c9b078"
          strokeWidth="6"
        />
        {/* تسميات */}
        <text
          x="662"
          y="538"
          textAnchor="middle"
          fontFamily={FONT}
          fontSize="34"
          fontWeight="800"
          fill="#4a6b3a"
        >
          أوروبا
        </text>
        <text
          x="130"
          y="1135"
          textAnchor="middle"
          fontFamily={FONT}
          fontSize="34"
          fontWeight="800"
          fill="#8a6d2f"
        >
          المغرب
        </text>

        {/* خط المضيق */}
        <g opacity={routeOpacity}>
          <line
            x1="575"
            y1="592"
            x2="330"
            y2="1000"
            stroke="#ffffff"
            strokeWidth="7"
            strokeDasharray="16 14"
            strokeLinecap="round"
          />
          <circle cx="575" cy="592" r="12" fill="#d64545" />
          <circle cx="330" cy="1000" r="12" fill="#d64545" />
        </g>

        {/* كاسر الأمواج يترسم */}
        <path
          d="M140 1032 Q290 958 460 982 Q550 995 605 958"
          fill="none"
          stroke="#7d8a92"
          strokeWidth="26"
          strokeLinecap="round"
          strokeDasharray={bwLength}
          strokeDashoffset={bwLength * (1 - bwProgress)}
        />
        <path
          d="M140 1032 Q290 958 460 982 Q550 995 605 958"
          fill="none"
          stroke="#5d6a72"
          strokeWidth="26"
          strokeLinecap="round"
          strokeDasharray="2 44"
          strokeDashoffset={bwLength * (1 - bwProgress)}
          opacity={bwProgress > 0 ? 1 : 0}
        />

        {/* رافعة بسيطة على الرصيف */}
        <g opacity={craneOpacity} stroke="#2f6f8f" strokeWidth="13" strokeLinecap="round">
          <line x1="205" y1="1040" x2="205" y2="852" />
          <line x1="132" y1="852" x2="322" y2="852" />
          <line x1="205" y1="852" x2="292" y2="912" strokeWidth="7" />
          <line x1="292" y1="852" x2="292" y2="908" strokeWidth="6" />
        </g>
        <rect
          x="264"
          y="908"
          width="56"
          height="34"
          rx="4"
          fill="#e07a4f"
          opacity={craneOpacity}
        />

        {/* السفينة */}
        <Ship2D x={shipX} y={762} bob={bob} />
        {/* موجات خفيفة */}
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d={`M${50 + i * 225} ${892 + (i % 2) * 24} q30 -14 60 0 q30 14 60 0`}
            fill="none"
            stroke="#ffffff"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.65"
          />
        ))}
      </svg>
      <BigText dark />
      <NumberCard dark side />
    </AbsoluteFill>
  );
};
