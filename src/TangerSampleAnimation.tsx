import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';

/**
 * عينة رسوم متحركة 2D حقيقية الحركة (15 ثانية، 720×1280) لبداية
 * «كيفاش تبنى ميناء طنجة المتوسط؟»، بعدما طلب المستخدم تجربة أسلوب
 * الرسوم المتحركة بدل الصور الثابتة/الإنفوغرافيك شبه الثابت.
 *
 * العناصر نفسها تتحرك: أمواج تنساب، سحب تنجرف، سفينة حاويات تعبر
 * المضيق متمايلة وتخلف أثرًا رغويًا ودخانًا، خط مضيق متدفق، ثم
 * كاسر أمواج يُبنى حجرًا فوق حجر مع رشاش ماء، ورافعة ترفع حاوية
 * من السفينة وتنزلها على شاحنة تنطلق بعجلات دوّارة.
 * نفس مقطع الصوت الأرقّ من العينات السابقة، بلا مؤشر تقدم، كتابة
 * دارجة كبيرة RTL بلا تقسيم حروف، والمحتوى المهم داخل مناطق الأمان.
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";
const FPS = 30;
const sec = (s: number) => s * FPS;

const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

const seg = (
  frame: number,
  from: number,
  to: number,
  a: number,
  b: number,
  easing?: (x: number) => number,
) =>
  interpolate(frame, [sec(from), sec(to)], [a, b], {
    ...clamp,
    easing,
  });

const fadeUp = (frame: number, start: number, dur = 0.45) => ({
  opacity: seg(frame, start, start + dur, 0, 1),
  transform: `translateY(${seg(frame, start, start + dur, 26, 0)}px)`,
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
    block.to < 15 ? seg(frame, block.to - 0.35, block.to, 1, 0) : 1;
  const appear = fadeUp(frame, block.from);
  // بطاقة الرقم تظهر تحت عنوان الفكرة، بلا ما تغطي المشهد
  const card = fadeUp(frame, 12.5, 0.5);
  return (
    <div
      dir="rtl"
      style={{
        position: 'absolute',
        top: 160,
        left: 48,
        right: 48,
        textAlign: 'center',
        fontFamily: FONT,
        opacity: appear.opacity * fadeOut,
        transform: appear.transform,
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
            marginBottom: 22,
          }}
        >
          {block.badge.label}
        </div>
      )}
      {block.lines.map((line) => (
        <div
          key={line}
          style={{
            color: '#12303f',
            fontSize: 62,
            fontWeight: 900,
            lineHeight: 1.32,
          }}
        >
          {line}
        </div>
      ))}
      {block.sub && (
        <div
          style={{
            color: '#2c5566',
            fontSize: 38,
            fontWeight: 700,
            marginTop: 18,
          }}
        >
          {block.sub}
        </div>
      )}
      {block.from >= 11.4 && frame >= sec(12.5) && (
        <div style={{opacity: card.opacity, transform: card.transform}}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'baseline',
              gap: 16,
              backgroundColor: '#12303f',
              border: '3px solid #ffd34d',
              borderRadius: 999,
              padding: '8px 40px 16px',
              marginTop: 24,
            }}
          >
            <span
              style={{
                color: '#ffd34d',
                fontSize: 58,
                fontWeight: 900,
                unicodeBidi: 'plaintext',
              }}
            >
              14 كم
            </span>
            <span style={{color: '#fff', fontSize: 36, fontWeight: 700}}>
              غير على أوروبا
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

/* موجة جيبية منسابة عبر عرض الإطار */
const wavePath = (y: number, amp: number, phase: number, len = 180) => {
  const pts: string[] = [];
  for (let x = -40; x <= 760; x += 20) {
    const yy = y + Math.sin((x / len) * Math.PI * 2 + phase) * amp;
    pts.push(`${x === -40 ? 'M' : 'L'}${x} ${yy.toFixed(1)}`);
  }
  return pts.join(' ');
};

/* حاويات السفينة الثابتة (واحدة منها تُرفع بالرافعة لاحقًا) */
const ShipContainers: React.FC = () => (
  <g>
    <rect x="-138" y="-60" width="64" height="46" rx="5" fill="#e07a4f" />
    <rect x="-68" y="-60" width="64" height="46" rx="5" fill="#3f9db8" />
    <rect x="-104" y="-104" width="64" height="44" rx="5" fill="#5aa469" />
    <rect x="-34" y="-104" width="64" height="44" rx="5" fill="#c9574f" />
    {[-138, -68, -104, -34].map((x, i) => (
      <g key={i} stroke="rgba(0,0,0,0.18)" strokeWidth="3">
        <line x1={x + 16} y1={i < 2 ? -56 : -100} x2={x + 16} y2={i < 2 ? -18 : -64} />
        <line x1={x + 32} y1={i < 2 ? -56 : -100} x2={x + 32} y2={i < 2 ? -18 : -64} />
        <line x1={x + 48} y1={i < 2 ? -56 : -100} x2={x + 48} y2={i < 2 ? -18 : -64} />
      </g>
    ))}
  </g>
);

/* أحجار كاسر الأمواج على قوس أمام السفينة */
const STONES: {x: number; y: number; r: number; rot: number}[] = [
  {x: 62, y: 958, r: 30, rot: -14},
  {x: 112, y: 940, r: 34, rot: 10},
  {x: 166, y: 928, r: 32, rot: -8},
  {x: 222, y: 922, r: 36, rot: 16},
  {x: 280, y: 922, r: 33, rot: -18},
  {x: 336, y: 928, r: 35, rot: 8},
  {x: 392, y: 940, r: 32, rot: -10},
  {x: 446, y: 956, r: 30, rot: 14},
  {x: 140, y: 906, r: 26, rot: 20},
  {x: 252, y: 892, r: 28, rot: -12},
  {x: 364, y: 906, r: 26, rot: 12},
];

export const TangerSampleAnimation: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;

  /* --- السفينة: تعبر من اليمين، تتمايل، ثم ترسو --- */
  const shipX = interpolate(
    frame,
    [sec(0.3), sec(6.6), sec(11.2), sec(15)],
    [680, 478, 300, 292],
    {...clamp, easing: Easing.inOut(Easing.quad)},
  );
  const docked = seg(frame, 10.8, 12, 0, 1);
  const bob = Math.sin(t * 1.7) * 6 * (1 - docked * 0.75);
  const tilt = Math.sin(t * 1.7 + 0.7) * 1.6 * (1 - docked * 0.8);
  const shipY = 812 + bob;
  const moving = 1 - docked;

  /* --- خط المضيق المتدفق --- */
  const routeOpacity =
    seg(frame, 7.0, 7.9, 0, 1) * seg(frame, 11.2, 11.9, 1, 0);

  /* --- الرافعة والحاوية والشاحنة (لقطة الفكرة) --- */
  const craneIn = seg(frame, 11.3, 11.9, 0, 1, Easing.out(Easing.cubic));
  const craneY = 60 * (1 - craneIn); // الرافعة تنزلق داخلة من الأسفل
  // موضع الحاوية المرفوعة: على ظهر السفينة ثم في الهواء ثم على الشاحنة
  const contStart = {x: shipX + 2, y: shipY - 60}; // أعلى يمين الحاويات
  const contLiftY = seg(frame, 12.35, 12.95, contStart.y, 648, Easing.inOut(Easing.quad));
  const contX = seg(frame, 12.95, 13.7, contStart.x, 502, Easing.inOut(Easing.quad));
  const contY =
    t < 12.95
      ? contLiftY
      : seg(frame, 13.7, 14.3, 648, 938, Easing.inOut(Easing.quad));
  const contSway =
    Math.sin(t * 2.4) * 2.2 * seg(frame, 12.35, 12.7, 0, 1) * seg(frame, 14.0, 14.3, 1, 0);
  const lifted = t >= 12.35;
  // خطاف الرافعة يتبع الحاوية، وينزل إليها قبل الرفع
  const hookY = lifted
    ? contY - 8
    : seg(frame, 11.85, 12.35, 660, contStart.y - 8, Easing.inOut(Easing.quad));
  const trolleyX = lifted ? contX + 32 : seg(frame, 11.5, 11.9, 566, contStart.x + 32);
  // الشاحنة تنتظر ثم تنطلق بالحاوية
  const truckX = seg(frame, 14.35, 15, 566, 702, Easing.in(Easing.quad));
  const wheelAngle = (truckX - 566) * 2.4;
  const contFinalX = t >= 14.35 ? truckX - 64 : contX;

  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(to bottom, #dff2f7 0%, #cfeaf3 46%, #a8d8e8 47%, #8fc9de 100%)',
      }}
    >
      <Audio src={staticFile('tanger-sample-animation-soundtrack.wav')} />
      <svg
        width={720}
        height={1280}
        viewBox="0 0 720 1280"
        style={{position: 'absolute', inset: 0}}
      >
        {/* الشمس بأشعة دوّارة ببطء */}
        <g transform={`translate(88 548) scale(0.82)`}>
          <g transform={`rotate(${(t * 6) % 360})`} stroke="#f2c94c" strokeWidth="7" strokeLinecap="round" opacity="0.8">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line
                key={a}
                x1={Math.cos((a * Math.PI) / 180) * 52}
                y1={Math.sin((a * Math.PI) / 180) * 52}
                x2={Math.cos((a * Math.PI) / 180) * 70}
                y2={Math.sin((a * Math.PI) / 180) * 70}
              />
            ))}
          </g>
          <circle r="42" fill="#ffd34d" />
          <circle r="42" fill="none" stroke="#f2c94c" strokeWidth="5" />
        </g>

        {/* سحب تنجرف */}
        {[
          {y: 578, s: 0.8, speed: 12, off: 240},
          {y: 592, s: 0.55, speed: 18, off: 520},
        ].map((c, i) => {
          const cx = ((c.off + t * c.speed) % 900) - 120;
          return (
            <g key={i} transform={`translate(${cx} ${c.y}) scale(${c.s})`} fill="#ffffff" opacity="0.9">
              <ellipse cx="0" cy="0" rx="58" ry="24" />
              <ellipse cx="-38" cy="8" rx="40" ry="18" />
              <ellipse cx="40" cy="8" rx="44" ry="19" />
            </g>
          );
        })}

        {/* طيور ترفرف */}
        {[0, 1].map((i) => {
          const bx = 180 + i * 90 + Math.sin(t * 0.7 + i) * 26;
          const by = 520 + i * 34 + Math.cos(t * 0.9 + i * 2) * 10;
          const flap = Math.sin(t * 7 + i * 2.2) * 9;
          return (
            <path
              key={i}
              d={`M${bx - 20} ${by + flap} Q${bx} ${by - 8} ${bx} ${by} Q${bx} ${by - 8} ${bx + 20} ${by + flap}`}
              fill="none"
              stroke="#3d6b7d"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          );
        })}

        {/* البحر */}
        <rect x="0" y="600" width="720" height="392" fill="#9fd3e6" />
        <rect x="0" y="600" width="720" height="10" fill="#cdeef7" />

        {/* أوروبا في الأعلى يمينًا مع منارة وامضة */}
        <path
          d="M492 600 L720 600 L720 528 Q652 562 600 544 Q536 526 492 600 Z"
          fill="#cfe3c0"
        />
        <g transform="translate(668 540)">
          <path d="M-11 34 L-7 -26 L7 -26 L11 34 Z" fill="#f4f1e8" />
          <rect x="-9" y="-6" width="18" height="11" fill="#d64545" />
          <rect x="-8" y="-34" width="16" height="10" rx="3" fill="#12303f" />
          <circle
            cy="-29"
            r="5"
            fill="#ffd34d"
            opacity={0.35 + 0.65 * Math.abs(Math.sin(t * 2.2))}
          />
        </g>
        <text
          x="556"
          y="590"
          textAnchor="middle"
          fontFamily={FONT}
          fontSize="28"
          fontWeight="800"
          fill="#4a6b3a"
        >
          أوروبا
        </text>

        {/* خط المضيق المتدفق */}
        <g opacity={routeOpacity}>
          <line
            x1="588"
            y1="614"
            x2="356"
            y2="952"
            stroke="#ffffff"
            strokeWidth="7"
            strokeDasharray="16 14"
            strokeDashoffset={-t * 46}
            strokeLinecap="round"
          />
          <circle cx="588" cy="614" r="11" fill="#d64545" />
          <circle cx="356" cy="952" r="11" fill="#d64545" />
        </g>

        {/* أمواج منسابة بثلاث طبقات */}
        {[
          {y: 648, amp: 5, speed: 1.5, op: 0.5, w: 5},
          {y: 716, amp: 6, speed: -1.1, op: 0.4, w: 6},
          {y: 892, amp: 7, speed: 1.9, op: 0.55, w: 6},
          {y: 956, amp: 5, speed: -1.4, op: 0.45, w: 5},
        ].map((wv, i) => (
          <path
            key={i}
            d={wavePath(wv.y, wv.amp, t * wv.speed + i * 1.7)}
            fill="none"
            stroke="#ffffff"
            strokeWidth={wv.w}
            strokeLinecap="round"
            opacity={wv.op}
          />
        ))}

        {/* أثر رغوي خلف السفينة أثناء العبور */}
        {moving > 0.05 &&
          [0, 1, 2, 3].map((i) => {
            const phase = (t * 1.4 + i * 0.25) % 1;
            return (
              <ellipse
                key={i}
                cx={shipX + 168 + phase * 130}
                cy={shipY + 44 + Math.sin(phase * 9) * 6}
                rx={26 + phase * 58}
                ry={7 + phase * 9}
                fill="#ffffff"
                opacity={(1 - phase) * 0.8 * moving}
              />
            );
          })}

        {/* دخان المدخنة أثناء الإبحار */}
        {moving > 0.05 &&
          [0, 1, 2].map((i) => {
            const phase = (t * 0.55 + i / 3) % 1;
            return (
              <circle
                key={i}
                cx={shipX + 118 + phase * 56}
                cy={shipY - 128 - phase * 64}
                r={9 + phase * 17}
                fill="#ffffff"
                opacity={(1 - phase) * 0.85 * moving}
              />
            );
          })}

        {/* السفينة */}
        <g transform={`translate(${shipX} ${shipY}) rotate(${tilt})`}>
          <path d="M-158 0 L158 0 L124 54 L-118 54 Z" fill="#1d6f8e" />
          <rect x="-158" y="-15" width="316" height="15" rx="4" fill="#155a73" />
          <ShipContainers />
          {/* برج القيادة والمدخنة */}
          <rect x="96" y="-108" width="48" height="94" rx="6" fill="#f4f1e8" />
          <rect x="105" y="-99" width="30" height="19" rx="3" fill="#7fb6c9" />
          <rect x="105" y="-72" width="30" height="13" rx="3" fill="#a9cdd9" />
          <rect x="112" y="-128" width="20" height="22" rx="4" fill="#c9574f" />
        </g>

        {/* الحاوية التي ترفعها الرافعة (تبدأ على ظهر السفينة) */}
        <g transform={`translate(${contFinalX} ${contY}) rotate(${contSway})`}>
          <rect width="64" height="46" rx="5" fill="#e8b64c" />
          <g stroke="rgba(0,0,0,0.18)" strokeWidth="3">
            <line x1="16" y1="4" x2="16" y2="42" />
            <line x1="32" y1="4" x2="32" y2="42" />
            <line x1="48" y1="4" x2="48" y2="42" />
          </g>
        </g>

        {/* كاسر الأمواج: حجر فوق حجر مع رشاش */}
        {STONES.map((s, i) => {
          const start = 11.5 + i * 0.13;
          const drop = seg(frame, start, start + 0.34, -150, 0, Easing.in(Easing.quad));
          const bounce =
            t > start + 0.34
              ? Math.abs(Math.sin((t - start - 0.34) * 14)) *
                10 *
                Math.exp(-(t - start - 0.34) * 7)
              : 0;
          const splash = seg(frame, start + 0.3, start + 0.85, 0, 1);
          if (t < start) return null;
          return (
            <g key={i}>
              {splash > 0 && splash < 1 && (
                <ellipse
                  cx={s.x}
                  cy={s.y + s.r * 0.55}
                  rx={s.r + splash * 34}
                  ry={7 + splash * 8}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="4"
                  opacity={(1 - splash) * 0.8}
                />
              )}
              <g transform={`translate(${s.x} ${s.y + drop - bounce}) rotate(${s.rot})`}>
                <rect
                  x={-s.r}
                  y={-s.r * 0.62}
                  width={s.r * 2}
                  height={s.r * 1.24}
                  rx={s.r * 0.5}
                  fill={i % 2 ? '#7d8a92' : '#93a3ab'}
                />
                <rect
                  x={-s.r}
                  y={-s.r * 0.62}
                  width={s.r * 2}
                  height={s.r * 0.4}
                  rx={s.r * 0.2}
                  fill="rgba(255,255,255,0.35)"
                />
              </g>
            </g>
          );
        })}

        {/* الرصيف والأرض */}
        <rect x="0" y="992" width="720" height="66" fill="#b9c6cc" />
        <rect x="0" y="992" width="720" height="9" fill="#93a3ab" />
        <path
          d="M0 1280 L0 1058 Q220 1032 440 1052 Q600 1066 720 1046 L720 1280 Z"
          fill="#e8d9ae"
        />
        <text
          x="118"
          y="1138"
          textAnchor="middle"
          fontFamily={FONT}
          fontSize="34"
          fontWeight="800"
          fill="#8a6d2f"
        >
          المغرب
        </text>

        {/* الشاحنة */}
        <g transform={`translate(${truckX} 0)`} opacity={craneIn}>
          <rect x="-72" y="984" width="118" height="13" rx="4" fill="#5d6a72" />
          <path d="M46 997 L46 956 Q46 946 58 946 L86 946 Q98 946 104 958 L112 997 Z" fill="#2e9e62" />
          <path d="M56 956 L84 956 Q92 956 96 964 L100 976 L56 976 Z" fill="#bfe6f2" />
          {[-46, 66].map((wx, i) => (
            <g key={i} transform={`translate(${wx} 1006)`}>
              <circle r="17" fill="#2b3438" />
              <g transform={`rotate(${wheelAngle})`} stroke="#dfe8ec" strokeWidth="4" strokeLinecap="round">
                <line x1="-11" y1="0" x2="11" y2="0" />
                <line x1="0" y1="-11" x2="0" y2="11" />
              </g>
              <circle r="5" fill="#93a3ab" />
            </g>
          ))}
        </g>

        {/* الرافعة */}
        <g opacity={craneIn} transform={`translate(0 ${craneY})`}>
          <g stroke="#2f6f8f" strokeLinecap="round">
            <line x1="690" y1="992" x2="690" y2="632" strokeWidth="17" />
            <line x1="300" y1="632" x2="706" y2="632" strokeWidth="15" />
            <line x1="690" y1="632" x2="470" y2="742" strokeWidth="7" opacity="0.75" />
            <line x1="664" y1="992" x2="716" y2="992" strokeWidth="15" />
          </g>
          <rect x="668" y="588" width="42" height="46" rx="7" fill="#e07a4f" />
          {/* العربة والكابل والخطاف */}
          <rect x={trolleyX - 17} y="618" width="34" height="24" rx="5" fill="#12303f" />
          <line
            x1={trolleyX}
            y1="642"
            x2={trolleyX}
            y2={hookY}
            stroke="#12303f"
            strokeWidth="5"
          />
          <rect x={trolleyX - 30} y={hookY} width="60" height="11" rx="4" fill="#12303f" />
        </g>
      </svg>
      <BigText />
    </AbsoluteFill>
  );
};
