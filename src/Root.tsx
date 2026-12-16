import React from 'react';
import {Composition} from 'remotion';
import {SolarInstall} from './Solar';
import {SolarInstallLong} from './SolarLong';
import {SolarInstallVertical} from './SolarVertical';
import {SolarInverterVertical} from './SolarInverter';
import {TangerMedVertical} from './TangerMed';
import {TangerMedVerticalV2} from './TangerMedV2';
import {NoorVertical} from './Noor';
import {TangerSample2D, TangerSamplePhotos} from './TangerSamples';
import {TangerSampleGenerated} from './TangerSampleGenerated';
import {TangerSampleAnimation} from './TangerSampleAnimation';
import {TangerSampleLowpoly} from './TangerSampleLowpoly';
import {TangerMedLowpolyFull} from './TangerMedLowpolyFull';

// 960x540 (أقل من 720p احترامًا للذاكرة)، 30fps
export const FPS = 30;
export const DURATION_FRAMES = 180; // النسخة القصيرة: 6 ثوانٍ
export const LONG_DURATION_FRAMES = 900; // النسخة الطويلة: 30 ثانية (6 مشاهد × 5 ثوانٍ)
export const INVERTER_DURATION_FRAMES = 870; // فيديو العاكس: 29 ثانية (مزامن مع التعليق)
export const TANGER_MED_DURATION_FRAMES = 2235; // ميناء طنجة المتوسط: 74.5 ثانية (مزامن مع التعليق)
export const NOOR_DURATION_FRAMES = 2142; // محطة نور ورزازات: 71.4 ثانية (مزامن مع التعليق، بلا مؤشر تقدم)
export const TANGER_SAMPLE_DURATION_FRAMES = 450; // عينتا أسلوب طنجة المتوسط: 15 ثانية

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SolarInstall"
        component={SolarInstall}
        durationInFrames={DURATION_FRAMES}
        fps={FPS}
        width={960}
        height={540}
      />
      <Composition
        id="SolarInstallLong"
        component={SolarInstallLong}
        durationInFrames={LONG_DURATION_FRAMES}
        fps={FPS}
        width={960}
        height={540}
      />
      <Composition
        id="SolarInstallVertical"
        component={SolarInstallVertical}
        durationInFrames={LONG_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="SolarInverterVertical"
        component={SolarInverterVertical}
        durationInFrames={INVERTER_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerMedVertical"
        component={TangerMedVertical}
        durationInFrames={TANGER_MED_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerMedVerticalV2"
        component={TangerMedVerticalV2}
        durationInFrames={TANGER_MED_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="NoorVertical"
        component={NoorVertical}
        durationInFrames={NOOR_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerSamplePhotos"
        component={TangerSamplePhotos}
        durationInFrames={TANGER_SAMPLE_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerSample2D"
        component={TangerSample2D}
        durationInFrames={TANGER_SAMPLE_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerSampleGenerated"
        component={TangerSampleGenerated}
        durationInFrames={TANGER_SAMPLE_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerSampleAnimation"
        component={TangerSampleAnimation}
        durationInFrames={TANGER_SAMPLE_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerMedLowpolyFull"
        component={TangerMedLowpolyFull}
        durationInFrames={TANGER_MED_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
      <Composition
        id="TangerSampleLowpoly"
        component={TangerSampleLowpoly}
        durationInFrames={TANGER_SAMPLE_DURATION_FRAMES}
        fps={FPS}
        width={720}
        height={1280}
      />
    </>
  );
};
