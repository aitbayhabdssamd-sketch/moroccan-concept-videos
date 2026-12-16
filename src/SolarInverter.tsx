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

/**
 * «شنو كيدير العاكس؟» — فيديو عمودي 9:16 (720×1280)، 29 ثانية، 5 مشاهد.
 * تعليق صوتي عربي (inverter-narration-ar.mp3) ممزوج مسبقًا مع الموسيقى
 * المحلية ومؤثرات انتقال في inverter-soundtrack.wav؛ بدايات المشاهد
 * مزامنة مع جمل التعليق (يبدأ عند 0.4 ثانية) كما كشفها silencedetect.
 * مخطط تدفق متحرك ثابت عبر المشاهد: ألواح ← DC ← عاكس ← AC ← دار،
 * مع إبراز المرحلة الحالية ونبض/نقاط تدفق، وموجة DC مسطحة مقابل AC جيبية.
 * قواعد العربية: dir=rtl، خط Noto Kufi/Sans Arabic أولًا، تحريك العنوان
 * بالكلمات لا بالحروف، لا letter-spacing ولا uppercase على العربية،
 * وunicodeBidi plaintext عند خلط DC/AC.
 * المحتوى المهم بين y=158 وy=1042 (خارج أعلى ~12% وأسفل ~18%).
 */

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";

type Scene = {
  start: number; // بالثواني
  end: number;
  badge: string;
  title: string;
  sub: string;
  bullets: string[];
  active: number[]; // عقد المخطط المبرزة: 0 ألواح، 1 DC، 2 عاكس، 3 AC، 4 دار
  wave: 'none' | 'dc' | 'ac' | 'both';
  caption: string;
};

const SCENES: Scene[] = [
  {
    start: 0,
    end: 5.8,
    badge: 'شنو كيدير العاكس؟',
    title: 'الألواح بوحدها ما كافياش!',
    sub: 'الألواح بوحدها ما كتخدمش ليك الدار',
    bullets: ['خاص واحد القطعة مهمة', 'هي: العاكس (الإنفرتر)'],
    active: [0, 2],
    wave: 'none',
    caption: 'القطعة الناقصة: العاكس',
  },
  {
    start: 5.8,
    end: 9.9,
    badge: 'الخطوة الأولى',
    title: 'الألواح ← تيار مستمر DC',
    sub: 'الألواح كتنتج تيارًا مستمرًا',
    bullets: ['ماشي نفس التيار ديال أجهزة الدار', 'خاصو يتحوّل قبل الاستعمال'],
    active: [0, 1],
    wave: 'dc',
    caption: 'من الألواح: تيار مستمر DC',
  },
  {
    start: 9.9,
    end: 17.6,
    badge: 'الخطوة الثانية',
    title: 'العاكس ← تيار متناوب AC',
    sub: 'العاكس كيحوّل التيار لتيار متناوب',
    bullets: ['بحال التيار اللي كيجي من الشبكة', 'هكا كتخدم أجهزة الدار'],
    active: [2, 3],
    wave: 'ac',
    caption: 'العاكس كيبدّل DC إلى AC',
  },
  {
    start: 17.6,
    end: 24.5,
    badge: 'وزيد عليها',
    title: 'وكيحمي النظام ويراقبو',
    sub: 'العاكس كيراقب الإنتاج وكيحمي النظام',
    bullets: ['مراقبة الإنتاج لحظة بلحظة', 'حماية إلا وقع مشكل'],
    active: [2, 4],
    wave: 'both',
    caption: 'مراقبة وحماية في نفس الوقت',
  },
  {
    start: 24.5,
    end: 29,
    badge: 'الخلاصة',
    title: 'العاكس هو قلب النظام',
    sub: 'باختصار: العاكس هو قلب النظام الشمسي',
    bullets: ['ألواح + عاكس = نظام خدام', 'من الشمس… حتى ضوّ الدار'],
    active: [0, 1, 2, 3, 4],
    wave: 'both',
    caption: 'من الشمس حتى ضوّ الدار',
  },
];

const NODES = [
  {label: 'الألواح', icon: '☀️'},
  {label: 'DC', sub: 'مستمر', icon: '━'},
  {label: 'العاكس', icon: '⚡'},
  {label: 'AC', sub: 'متناوب', icon: '∿'},
  {label: 'الدار', icon: '🏠'},
];

type AnimState = {
  badgeOpacity: number;
  badgeScale: number;
  titleWords: number;
  subOpacity: number;
  subY: number;
  bullet1: number;
  bullet2: number;
};

/** عنوان يتحرك بالكلمات (لا بالحروف أبدًا حتى لا تتفكك الحروف العربية) */
const WordTitle: React.FC<{title: string; progress: number}> = ({title, progress}) => {
  const words = title.split(' ');
  return (
    <div
      dir="rtl"
      style={{
        fontSize: 56,
        fontWeight: 900,
        lineHeight: 1.35,
        minHeight: 152,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: 14,
        textShadow: '0 3px 20px rgba(0,0,0,0.85)',
        unicodeBidi: 'plaintext',
      }}
    >
      {words.map((w, i) => {
        const p = Math.max(0, Math.min(1, progress * words.length - i));
        const isLatin = /^[A-Za-z]+$/.test(w);
        return (
          <span
            key={`${w}-${i}`}
            dir={isLatin ? 'ltr' : 'rtl'}
            style={{
              display: 'inline-block',
              opacity: p,
              transform: `translateY(${(1 - p) * 34}px)`,
              color: isLatin ? '#ffb400' : '#ffffff',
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

/** موجة DC مسطحة مقابل AC جيبية، تبرز حسب المشهد */
const Wave: React.FC<{kind: Scene['wave']; frame: number}> = ({kind, frame}) => {
  const dcOn = kind === 'dc' || kind === 'both';
  const acOn = kind === 'ac' || kind === 'both';
  const phase = (frame % 60) / 60;
  const points: string[] = [];
  for (let x = 0; x <= 240; x += 6) {
    const y = 30 - Math.sin((x / 240) * Math.PI * 4 + phase * Math.PI * 2) * 20;
    points.push(`${x},${y.toFixed(1)}`);
  }
  const label: React.CSSProperties = {
    fontSize: 22,
    fontWeight: 800,
    width: 52,
    textAlign: 'center',
  };
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: '4px 34px 0',
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 12, opacity: dcOn ? 1 : 0.32}}>
        <div dir="ltr" style={{...label, color: '#7fd4ff'}}>DC</div>
        <svg width="372" height="34" viewBox="0 0 430 34">
          <line x1="0" y1="12" x2="430" y2="12" stroke="#7fd4ff" strokeWidth="5" strokeLinecap="round" />
          <circle cx={((frame * 7) % 430).toFixed(0)} cy="12" r="8" fill="#ffffff" />
        </svg>
        <div style={{fontSize: 20, fontWeight: 700, color: '#cfeeff', whiteSpace: 'nowrap'}}>خط مستقيم</div>
      </div>
      <div style={{display: 'flex', alignItems: 'center', gap: 12, opacity: acOn ? 1 : 0.32}}>
        <div dir="ltr" style={{...label, color: '#ffb400'}}>AC</div>
        <svg width="372" height="60" viewBox="0 0 430 60">
          <polyline
            points={points
              .map((p) => {
                const [x, y] = p.split(',');
                return `${(Number(x) * 430) / 240},${y}`;
              })
              .join(' ')}
            fill="none"
            stroke="#ffb400"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </svg>
        <div style={{fontSize: 20, fontWeight: 700, color: '#ffe9b0', whiteSpace: 'nowrap'}}>موجة كتتبدل</div>
      </div>
    </div>
  );
};

/** مخطط التدفق: ألواح ← DC ← عاكس ← AC ← دار (من اليمين لليسار مع RTL) */
const FlowDiagram: React.FC<{scene: Scene; frame: number}> = ({scene, frame}) => {
  const pulse = 1 + Math.sin(frame / 6) * 0.05;
  return (
    <div dir="rtl" style={{padding: '26px 22px 0'}}>
      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'space-between',
        }}
      >
        {NODES.map((node, i) => {
          const on = scene.active.includes(i);
          const isInverter = i === 2;
          return (
            <React.Fragment key={node.label}>
              <div
                style={{
                  width: 102,
                  borderRadius: 18,
                  padding: '12px 2px 10px',
                  textAlign: 'center',
                  backgroundColor: on
                    ? isInverter
                      ? 'rgba(255,180,0,0.95)'
                      : 'rgba(255,255,255,0.92)'
                    : 'rgba(255,255,255,0.13)',
                  border: `2px solid ${on ? '#ffb400' : 'rgba(255,255,255,0.35)'}`,
                  color: on ? '#16283f' : 'rgba(255,255,255,0.75)',
                  transform: on ? `scale(${pulse})` : 'scale(0.96)',
                  boxShadow: on ? '0 0 26px rgba(255,180,0,0.55)' : 'none',
                }}
              >
                <div style={{fontSize: 34, lineHeight: 1.15}}>{node.icon}</div>
                <div
                  dir={/^[A-Za-z]+$/.test(node.label) ? 'ltr' : 'rtl'}
                  style={{fontSize: 23, fontWeight: 900, lineHeight: 1.25, unicodeBidi: 'plaintext', whiteSpace: 'nowrap'}}
                >
                  {node.label}
                </div>
                {node.sub ? (
                  <div style={{fontSize: 19, fontWeight: 700, lineHeight: 1.2}}>{node.sub}</div>
                ) : null}
              </div>
              {i < NODES.length - 1 && (
                <div
                  style={{
                    alignSelf: 'center',
                    position: 'relative',
                    width: 26,
                    textAlign: 'center',
                    color:
                      scene.active.includes(i) && scene.active.includes(i + 1)
                        ? '#ffb400'
                        : 'rgba(255,255,255,0.45)',
                    fontSize: 26,
                    fontWeight: 900,
                  }}
                >
                  ←
                  <div
                    style={{
                      position: 'absolute',
                      top: -14,
                      right: ((frame * 3 + i * 9) % 26) - 4,
                      width: 9,
                      height: 9,
                      borderRadius: 999,
                      backgroundColor: '#ffd76a',
                      opacity:
                        scene.active.includes(i) && scene.active.includes(i + 1) ? 1 : 0.25,
                    }}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
      <Wave kind={scene.wave} frame={frame} />
    </div>
  );
};

export const SolarInverterVertical: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;

  const sceneIndex = Math.max(
    0,
    SCENES.findIndex((s) => t >= s.start && t < s.end),
  );
  const scene = SCENES[sceneIndex === -1 ? SCENES.length - 1 : sceneIndex];
  const sceneFrames = Math.round((scene.end - scene.start) * fps);
  const local = frame - Math.round(scene.start * fps);

  const {proxy, tl} = useMemo(() => {
    const proxy: AnimState = {
      badgeOpacity: 0,
      badgeScale: 0.5,
      titleWords: 0,
      subOpacity: 0,
      subY: 36,
      bullet1: 0,
      bullet2: 0,
    };
    const tl = gsap.timeline({paused: true});
    tl.to(proxy, {badgeOpacity: 1, badgeScale: 1, duration: 0.5, ease: 'back.out(1.8)'}, 0.15)
      .to(proxy, {titleWords: 1, duration: 0.95, ease: 'power2.out'}, 0.35)
      .to(proxy, {subOpacity: 1, subY: 0, duration: 0.7, ease: 'power3.out'}, 1.05)
      .to(proxy, {bullet1: 1, duration: 0.5, ease: 'power2.out'}, 1.65)
      .to(proxy, {bullet2: 1, duration: 0.5, ease: 'power2.out'}, 2.1);
    return {proxy, tl};
    // timeline جديدة لكل مشهد
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneIndex]);

  tl.seek(local / fps);
  const a = proxy;
  const bulletValues = [a.bullet1, a.bullet2];

  const sceneOpacity = interpolate(
    local,
    [0, 12, sceneFrames - 11, sceneFrames - 1],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  const cardIn = interpolate(local, [0, 20], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const bgScale = interpolate(frame, [0, durationInFrames], [1.18, 1.3]);
  const progress = frame / (durationInFrames - 1);

  return (
    <AbsoluteFill style={{backgroundColor: '#0a1626', fontFamily: FONT}}>
      {/* شريط صوتي ممزوج: تعليق + موسيقى مخفّضة + مؤثرات انتقال */}
      <Audio src={staticFile('inverter-soundtrack.wav')} volume={1} />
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
            'linear-gradient(to bottom, rgba(4,14,28,0.74) 0%, rgba(4,14,28,0.3) 34%, rgba(4,14,28,0.36) 66%, rgba(4,14,28,0.86) 100%)',
        }}
      />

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
        <div style={{alignSelf: 'stretch', display: 'flex', gap: 8, marginBottom: 18}}>
          {SCENES.map((s, i) => {
            const fill =
              i < sceneIndex ? 1 : i > sceneIndex ? 0 : local / sceneFrames;
            return (
              <div
                key={s.start}
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.3)',
                  overflow: 'hidden',
                }}
              >
                <div style={{width: `${fill * 100}%`, height: '100%', backgroundColor: '#ffb400'}} />
              </div>
            );
          })}
        </div>

        <div style={{opacity: sceneOpacity, flex: 1, alignSelf: 'stretch'}}>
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
                marginBottom: 10,
              }}
            >
              {scene.badge}
            </div>

            <WordTitle title={scene.title} progress={a.titleWords} />

            <div
              dir="rtl"
              style={{
                opacity: a.subOpacity,
                transform: `translateY(${a.subY}px)`,
                fontSize: 29,
                fontWeight: 600,
                lineHeight: 1.45,
                minHeight: 84,
                color: '#ffe9b0',
                textShadow: '0 2px 12px rgba(0,0,0,0.85)',
                unicodeBidi: 'plaintext',
              }}
            >
              {scene.sub}
            </div>

            <div
              style={{
                position: 'relative',
                alignSelf: 'stretch',
                height: 356,
                marginTop: 10,
                borderRadius: 22,
                backgroundColor: 'rgba(6,18,36,0.58)',
                border: '1px solid rgba(255,255,255,0.38)',
                overflow: 'hidden',
                opacity: cardIn,
                transform: `translateY(${(1 - cardIn) * 36}px)`,
              }}
            >
              <FlowDiagram scene={scene} frame={frame} />
              <div
                dir="rtl"
                style={{
                  position: 'absolute',
                  right: 0,
                  left: 0,
                  bottom: 0,
                  padding: '22px 16px 11px',
                  background:
                    'linear-gradient(to top, rgba(4,14,28,0.9) 0%, rgba(4,14,28,0) 100%)',
                  color: '#ffe9b0',
                  fontSize: 22,
                  fontWeight: 700,
                  textShadow: '0 1px 6px rgba(0,0,0,0.9)',
                  unicodeBidi: 'plaintext',
                }}
              >
                {scene.caption}
              </div>
            </div>

            <div
              style={{
                alignSelf: 'stretch',
                marginTop: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {scene.bullets.map((b, i) => (
                <div
                  key={b}
                  dir="rtl"
                  style={{
                    opacity: bulletValues[i],
                    transform: `translateY(${(1 - bulletValues[i]) * 28}px)`,
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    border: '1px solid rgba(255,255,255,0.45)',
                    borderRadius: 14,
                    padding: '10px 20px',
                    fontSize: 26,
                    fontWeight: 700,
                    lineHeight: 1.35,
                    textShadow: '0 1px 8px rgba(0,0,0,0.85)',
                    unicodeBidi: 'plaintext',
                  }}
                >
                  {b}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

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
