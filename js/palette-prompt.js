/**
 * palette-prompt.js
 * 1) Wallpaper Safe-Zone Readability & Auto-Palette Extractor (6 skin tokens + WCAG contrast + outer look.accent snap)
 * 2) AI Golden Negative-Space Wallpaper Prompt & Universal Agent Workflow Prompt Builder
 */

import { nearestOuterAccent, hexToRgb } from "./tabrarium-protocol.js?v=studio10";

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * Sample any drawable source (HTMLImageElement, HTMLVideoElement, HTMLCanvasElement)
 * to extract an impression skin palette + safe-zone negative-space recommendation.
 */
export function extractPaletteFromSource(sourceEl, currentSide = "left") {
  const sw = 160;
  const sh = 90;
  const off = document.createElement("canvas");
  off.width = sw;
  off.height = sh;
  const ctx = off.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(sourceEl, 0, 0, sw, sh);
  const { data } = ctx.getImageData(0, 0, sw, sh);

  function analyzeZone(x0n, x1n, y0n, y1n) {
    const x0 = Math.floor(x0n * sw);
    const x1 = Math.floor(x1n * sw);
    const y0 = Math.floor(y0n * sh);
    const y1 = Math.floor(y1n * sh);
    let sr = 0, sg = 0, sb = 0, lumSum = 0, lumSq = 0, count = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * sw + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        sr += r;
        sg += g;
        sb += b;
        lumSum += lum;
        lumSq += lum * lum;
        count++;
      }
    }
    const meanLum = lumSum / Math.max(count, 1);
    const stdLum = Math.sqrt(Math.max(0, lumSq / Math.max(count, 1) - meanLum * meanLum));
    return {
      r: sr / count,
      g: sg / count,
      b: sb / count,
      meanLum,
      stdLum,
    };
  }

  const leftSafe = analyzeZone(0.04, 0.39, 0.05, 0.48);
  const rightSafe = analyzeZone(0.61, 0.96, 0.05, 0.48);
  const activeSafe = currentSide === "right" ? rightSafe : leftSafe;
  const recommendedSide = leftSafe.stdLum <= rightSafe.stdLum * 1.08 ? "left" : "right";

  // Find vibrant primary accent & secondary rim accent across entire image
  let bestAccent = [255, 203, 87];
  let bestScore = -1;
  let secondAccent = [91, 157, 255];
  let secondScore = -1;

  for (let i = 0; i < data.length; i += 16) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);
    if (l < 24 || l > 88 || s < 22) continue;
    const score = s * 1.25 + (100 - Math.abs(l - 62)) * 0.7;
    if (score > bestScore) {
      bestScore = score;
      bestAccent = [r, g, b];
    }
  }

  const [ah, as, al] = rgbToHsl(...bestAccent);
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);
    if (l < 22 || l > 86 || s < 18) continue;
    const hueDiff = Math.min(Math.abs(h - ah), 360 - Math.abs(h - ah));
    if (hueDiff < 32) continue;
    const score = s * 1.1 + hueDiff * 0.35;
    if (score > secondScore) {
      secondScore = score;
      secondAccent = [r, g, b];
    }
  }

  const [bh, bs] = rgbToHsl(activeSafe.r, activeSafe.g, activeSafe.b);
  const isLightSafe = activeSafe.meanLum > 165;

  const panel = isLightSafe
    ? hslToHex(bh, Math.min(35, bs * 0.6), 92)
    : hslToHex(bh, Math.min(54, Math.max(18, bs * 0.85)), 12);
  const field = isLightSafe
    ? hslToHex(bh, Math.min(30, bs * 0.5), 96)
    : hslToHex(bh, Math.min(58, Math.max(18, bs * 0.88)), 8.5);
  const text = isLightSafe ? hslToHex(bh, 32, 13) : hslToHex(bh, 35, 96);

  const accent = hslToHex(ah, Math.min(94, Math.max(62, as)), isLightSafe ? 42 : Math.max(60, Math.min(74, al)));
  const [rh, rs] = rgbToHsl(...secondAccent);
  const rim = secondScore > 0
    ? hslToHex(rh, Math.min(88, Math.max(48, rs)), isLightSafe ? 46 : 64)
    : hslToHex((ah + 195) % 360, 66, isLightSafe ? 46 : 64);
  const clock = isLightSafe
    ? hslToHex(ah, Math.min(72, as), 24)
    : hslToHex(ah, Math.min(88, Math.max(45, as * 0.85)), 82);

  const outerAccent = nearestOuterAccent(accent);
  const ratio = contrastRatio(text, panel);

  return {
    skin: { accent, text, panel, field, clock, rim },
    outerAccent,
    tone: isLightSafe ? "mist" : "night",
    contrast: Number(ratio.toFixed(2)),
    safeZoneClutter: Math.round(activeSafe.stdLum),
    recommendedSide,
  };
}

/**
 * Generate tailored 16:9 Golden Negative-Space AI Image Prompt
 */
export function buildWallpaperPrompt({ subject, style, mood, side = "left" }) {
  const cleanSubject = (subject || "Uma Musume Tokai Teio sprinting across a twilight turf stadium with white feathers and golden crown constellation").trim();
  const styleMap = {
    anime_film: "High-budget theatrical Japanese anime key visual, Makoto Shinkai & Cygames background art quality, crisp cel-shaded rim lighting",
    cyber_neon: "Atmospheric sci-fi Neo-Tokyo digital illustration, volumetric rain reflections, clean architectural depth",
    ink_wash: "Modern poetic East Asian sumi-e & mineral watercolor illustration, delicate gold-leaf accents, serene atmosphere",
    cosmic_cinema: "Photorealistic cinematic space telescope & IMAX astrophysics aesthetic, subtle volumetric nebula light",
    oil_impasto: "Expressive impressionist fine-art oil painting, rich visible brushwork and luminous twilight glaze",
  };
  const moodMap = {
    twilight_royal: "deep midnight royal-blue twilight sky (#0a142d) with warm golden crown rim highlights (#ffd166)",
    sakura_dawn: "serene pre-dawn slate indigo sky transitioning to soft sakura rose & champagne horizon light",
    emerald_night: "tranquil deep forest-obsidian night atmosphere with soft emerald-amber bioluminescent glow",
    obsidian_gold: "deep cosmic obsidian void (#090a10) accented with warm amber-gold light trails",
  };

  const sideTextEn =
    side === "right"
      ? "On the LEFT-CENTER side of the frame (x=15%..52%), place the main focal subject and dynamic light details. Keep the ENTIRE RIGHT THIRD and upper-right area (x=60%..100%, y=0%..52%) as calm, uncluttered, smooth low-contrast negative space specifically reserved for desktop clock and search HUD widgets."
      : "On the RIGHT-CENTER side of the frame (x=52%..90%), place the main focal subject and dynamic light details. Keep the ENTIRE LEFT THIRD and upper-left area (x=0%..40%, y=0%..52%) as calm, uncluttered, smooth low-contrast negative space specifically reserved for desktop clock and search HUD widgets.";

  const en = [
    `16:9 widescreen desktop wallpaper composition. ${cleanSubject}.`,
    sideTextEn,
    `Color & lighting: ${moodMap[mood] || moodMap.twilight_royal}.`,
    `Art direction: ${styleMap[style] || styleMap.anime_film}.`,
    "Ultra-clean 2K QHD detail, balanced depth of field, NO text, NO typography, NO watermark, NO UI frames.",
  ].join(" ");

  return en;
}

/**
 * Generate the full Universal AI Agent Prompt (incorporating the verified look.accent 5-enum lock)
 */
export function buildUniversalAgentPrompt(subject = "《赛马娘》角色印象风") {
  return `# Role: Tabrarium (TABR03) 动态主题总设计师 & 打包工程师

请为我制作一套完整打包并经过源码级校验的 \`.tabrarium\` 桌面主题，灵感来源：【${subject}】。

## 1. 构图与 UI 黄金留白铁律
- 采用三段式命名：\`<角色/意象> · <动态动作> · <视觉符号>\`（1..40 字符）。
- 左对齐极简布局（\`desktop: "minimal"\`, \`side: "left"\`）下，壁纸**左上 40% × 48% 必须为纯净低频深色负空间**以承载时钟（\`time\`）、日期（\`today\`）与光晕搜索框（\`search\`）；主体视觉重心放在右侧 \`x ∈ [0.52, 0.92]\`。

## 2. 扩展源码级硬约束（workshop-data.js + preferences.js + skin-engine.js）
- 二进制结构：\`b"TABR03\\r\\n"\` (8B) + 4B 大端 \`uint32\` JSON 字节长 + 紧凑 UTF-8 JSON（\`separators=(",",":")\`）+ 媒体二进制流。
- 清单最多 32768 字节，媒体最多 512 MiB，单帧最多 100,000,000 像素。面向扩展 0.16.6 等旧版时控制在 96 MiB 和 48,000,000 像素内。动态作品建议使用无声 MP4 或 WebM，按实际浏览器测试解码。
- **最关键枚举锁**：外层 \`look.accent\` **严禁填自定义色值**，必须从 \`["#bbecff", "#a2f5d6", "#fac8d1", "#fadd9c", "#cdc2ff"]\` 5 个预设中选 1 个！真正的自定义强调色写在 \`look.skin.accent\`（内层 \`skin\` 的 \`accent/text/panel/field/clock/rim\` 支持任意 6 位 \`#rrggbb\`）。
- 字符串开关：\`wall.speed\` 为 \`"0.5"|"0.75"|"1"|"1.25"|"1.5"|"2"\`；\`showClock/showDate/showQuery/hideDock/showGuide/showGlass/showNames\` 必须是字符串 \`"0"\` 或 \`"1"\`；\`parts[*].visible\` 必须是布尔值 \`true/false\`。
- \`look.skin\` 范围：\`version: 1\`，\`name/palette/tone\` 各 1..24 字符（禁 \`<>\`），\`glow: 0..36\`，\`tracking: -2..10\`，\`radius: 0..36\`，\`density: 70..100\`；外层 \`glass: 0..40\`，\`opacity: 15..90\`，\`size: 75..110\`，\`space: 0..12\`。

## 3. 无缝循环动态壁纸与自检交付
- 所有呼吸辉光、粒子 Bézier 轨迹与飘浮精灵必须基于归一化相位 \`tn = f / total_frames\` 的整数倍频 \`sin(2π·k·tn)\` 合成，保证首尾帧零跳帧，且在左上 UI 留白区抑制前景粒子。
- 打包后必须回读校验魔数、大端长度、\`bytes == len(payload)\`、\`look.accent\` 5色枚举与 MP4 \`ftyp/moov\` 头部后再交付文件。`;
}
