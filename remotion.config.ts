import {Config} from '@remotion/cli/config';

// إعدادات محافظة احترامًا لذاكرة الآلة المحدودة (لا GPU، RAM متاحة قليلة)
Config.setConcurrency(1);
Config.setOverwriteOutput(true);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(85);
// WebGL برمجيًا (بدون GPU) حتى يشتغل مشهد Three.js داخل Chromium headless
// مُختبَر فعليًا على هذه الآلة: swangle يُظهر المشهد، بينما swiftshader/angle/egl
// تعطي Canvas فارغًا في لقطات Remotion (انظر NOTES.md)
Config.setChromiumOpenGlRenderer('swangle');
