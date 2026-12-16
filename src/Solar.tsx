import React, {useMemo} from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import gsap from 'gsap';
import {ThreePanel} from './ThreePanel';

/**
 * GSAP داخل Remotion:
 * Remotion يرندر إطارًا بإطار (وليس بزمن حقيقي)، لذلك لا نترك GSAP
 * يعمل بـ requestAnimationFrame الحر. نبني timeline متوقفة (paused)
 * تحرّك كائن proxy عاديًا، ثم في كل إطار نقفز بها يدويًا إلى زمن
 * الإطار: tl.seek(frame / fps). النتيجة حتمية وقابلة لإعادة الرندر.
 */
type AnimState = {
  badgeOpacity: number;
  badgeScale: number;
  titleOpacity: number;
  titleY: number;
  subOpacity: number;
  subY: number;
  step1: number;
  step2: number;
  step3: number;
};

const FONT = "'Noto Kufi Arabic', 'Noto Sans Arabic', sans-serif";

export const SolarInstall: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, width, height} = useVideoConfig();
  const t = frame / fps;

  const {proxy, tl} = useMemo(() => {
    const proxy: AnimState = {
      badgeOpacity: 0,
      badgeScale: 0.5,
      titleOpacity: 0,
      titleY: 64,
      subOpacity: 0,
      subY: 44,
      step1: 0,
      step2: 0,
      step3: 0,
    };
    const tl = gsap.timeline({paused: true});
    tl.to(proxy, {badgeOpacity: 1, badgeScale: 1, duration: 0.6, ease: 'back.out(1.8)'}, 0.15)
      .to(proxy, {titleOpacity: 1, titleY: 0, duration: 0.9, ease: 'power3.out'}, 0.4)
      .to(proxy, {subOpacity: 1, subY: 0, duration: 0.8, ease: 'power3.out'}, 0.95)
      .to(proxy, {step1: 1, duration: 0.5, ease: 'power2.out'}, 1.6)
      .to(proxy, {step2: 1, duration: 0.5, ease: 'power2.out'}, 1.95)
      .to(proxy, {step3: 1, duration: 0.5, ease: 'power2.out'}, 2.3);
    return {proxy, tl};
  }, []);

  // تقدّم يدوي مرتبط برقم الإطار — قلب استعمال GSAP مع Remotion
  tl.seek(t);
  const a = proxy;

  // حركة Ken Burns بطيئة على صورة الخلفية (أدوات Remotion الأصلية)
  const bgScale = interpolate(frame, [0, durationInFrames], [1.08, 1.2]);
  const bgX = interpolate(frame, [0, durationInFrames], [0, -22]);
  // تلاشٍ خفيف إلى الأسود في آخر نصف ثانية
  const fadeOut = interpolate(frame, [durationInFrames - 15, durationInFrames - 1], [0, 0.55], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const progress = frame / (durationInFrames - 1);

  const steps: Array<{label: string; v: number}> = [
    {label: '١ — معاينة السطح', v: a.step1},
    {label: '٢ — تركيب الألواح', v: a.step2},
    {label: '٣ — التشغيل والضمان', v: a.step3},
  ];

  return (
    <AbsoluteFill style={{backgroundColor: '#0a1626', fontFamily: FONT}}>
      {/* صورة الخلفية: تركيب ألواح شمسية على سطح */}
      <Img
        src={staticFile('solar-bg.webp')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${bgScale}) translateX(${bgX}px)`,
        }}
      />

      {/* تدرّج داكن أسفل الصورة لقراءة النص */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(to top, rgba(4,14,28,0.88) 0%, rgba(4,14,28,0.55) 34%, rgba(4,14,28,0) 62%)',
        }}
      />

      {/* بطاقة المشهد ثلاثي الأبعاد (Three.js) أعلى اليسار */}
      <div
        style={{
          position: 'absolute',
          left: 26,
          top: 22,
          width: 304,
          height: 228,
          borderRadius: 18,
          backgroundColor: 'rgba(6,18,36,0.42)',
          border: '1px solid rgba(255,255,255,0.35)',
          overflow: 'hidden',
        }}
      >
        <ThreePanel width={304} height={196} frame={frame} fps={fps} />
        <div
          dir="rtl"
          style={{
            textAlign: 'center',
            color: '#ffe9b0',
            fontSize: 17,
            fontWeight: 700,
            marginTop: -4,
            textShadow: '0 1px 6px rgba(0,0,0,0.8)',
          }}
        >
          لوح شمسي — مشهد ثلاثي الأبعاد
        </div>
      </div>

      {/* النصوص العربية (RTL) أسفل يمين الإطار */}
      <div
        dir="rtl"
        style={{
          position: 'absolute',
          right: 44,
          left: 44,
          bottom: 52,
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
            marginBottom: 14,
          }}
        >
          طاقة شمسية للدار والضيعة
        </div>

        <div
          style={{
            opacity: a.titleOpacity,
            transform: `translateY(${a.titleY}px)`,
            fontSize: 46,
            fontWeight: 900,
            lineHeight: 1.3,
            whiteSpace: 'nowrap',
            textShadow: '0 3px 18px rgba(0,0,0,0.75)',
          }}
        >
          ركّب الطاقة الشمسية في دارك
        </div>

        <div
          style={{
            opacity: a.subOpacity,
            transform: `translateY(${a.subY}px)`,
            fontSize: 26,
            fontWeight: 600,
            color: '#ffe9b0',
            marginTop: 8,
            textShadow: '0 2px 12px rgba(0,0,0,0.8)',
          }}
        >
          وفّر في فاتورة الضوّ، واستغلّ شمس بلادك
        </div>

        <div style={{display: 'flex', gap: 12, marginTop: 20, flexDirection: 'row'}}>
          {steps.map((s) => (
            <div
              key={s.label}
              style={{
                opacity: s.v,
                transform: `translateY(${(1 - s.v) * 26}px)`,
                backgroundColor: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.45)',
                borderRadius: 12,
                padding: '7px 16px',
                fontSize: 20,
                fontWeight: 700,
                textShadow: '0 1px 8px rgba(0,0,0,0.8)',
              }}
            >
              {s.label}
            </div>
          ))}
        </div>
      </div>

      {/* شريط تقدّم */}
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

      {/* تلاشي النهاية */}
      <AbsoluteFill style={{backgroundColor: '#000000', opacity: fadeOut, pointerEvents: 'none'}} />

      {/* مرجع أبعاد (لمنع تحذيرات عدم الاستعمال) */}
      <div style={{display: 'none'}}>{`${width}x${height}`}</div>
    </AbsoluteFill>
  );
};
