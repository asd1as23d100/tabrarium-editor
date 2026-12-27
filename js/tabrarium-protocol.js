/**
 * tabrarium-protocol.js
 * Exact source-level implementation of Tabrarium's TABR01 / TABR02 / TABR03
 * binary format, validation constraints, expression engine, SVG line clock,
 * and procedural gradient renderer (ported 1:1 from extension source).
 */

export const MAGIC_STYLED = "TABR03\r\n";
export const MAGIC_V2 = "TABR02\r\n";
export const MAGIC_LEGACY = "TABR01\r\n";

export const LIMITS = {
  MAX_HEADER: 32768,
  MAX_MEDIA_BYTES: 512 * 1024 * 1024,
  MAX_PIXELS: 100_000_000,
  MAX_NAME_LEN: 40,
  MAX_SKIN_LABEL_LEN: 24,
  MAX_WIDGETS: 6,
  MAX_WIDGET_TEXT: 180,
};

export const ALLOWED_MIMES = [
  "image/jpeg",
  "image/webp",
  "image/png",
  "image/gif",
  "image/avif",
  "video/mp4",
  "video/webm",
];

// CRITICAL: Outer look.accent is strictly restricted to these 5 enum presets in preferences.js!
export const OUTER_ACCENTS = [
  { value: "#bbecff", label: "晴空冰蓝" },
  { value: "#a2f5d6", label: "薄荷青绿" },
  { value: "#fac8d1", label: "樱花粉" },
  { value: "#fadd9c", label: "王冠暖金" },
  { value: "#cdc2ff", label: "薰衣草紫" },
];

export const THEME_KITS = {
  glass: { name: "毛玻璃 (Glass)", mode: "bottom", parts: [[0.5, 0.18, 95], [0.5, 0.32, 100], [0.5, 0.48, 93]] },
  minimal: { name: "简约 (Minimal)", mode: "minimal", align: "left", parts: [[0.21, 0.19, 76], [0.21, 0.3, 95], [0.21, 0.42, 60]] },
  pixel: { name: "像素 (Pixel)", mode: "bottom", parts: [[0.5, 0.19, 88], [0.5, 0.34, 100], [0.5, 0.49, 78]] },
  pencil: { name: "彩铅素描 (Pencil)", mode: "side", side: "right", parts: [[0.26, 0.19, 90], [0.26, 0.32, 100], [0.26, 0.45, 72]] },
  oil: { name: "星空油画 (Starry)", mode: "side", side: "left", parts: [[0.7, 0.29, 93], [0.7, 0.43, 105], [0.7, 0.56, 73]] },
  kanagawa: { name: "神奈川 (Kanagawa)", mode: "bottom", parts: [[0.775, 0.235, 93], [0.775, 0.39, 100], [0.775, 0.52, 61]] },
};

export const PREFS = {
  surface: [...Object.keys(THEME_KITS), "custom"],
  themePreset: ["", ...Object.keys(THEME_KITS)],
  palette: ["original", "mint", "sky", "apricot", "pink", "lilac"],
  desktop: ["bottom", "side", "minimal", "classic"],
  side: ["left", "right"],
  fit: ["cover", "bottom", "contain", "top"],
  tone: ["classic", "mist", "night", "system"],
  accent: OUTER_ACCENTS.map((a) => a.value),
  opacity: [15, 90],
  glass: [0, 40],
  bright: [35, 120],
  blur: [0, 16],
  speed: ["0.5", "0.75", "1", "1.25", "1.5", "2"],
  size: [75, 110],
  space: [0, 12],
  flags: ["0", "1"],
};

export const SKIN_SPECS = {
  choices: {
    font: { line: "细线数字 (line)", sans: "无衬线 (sans)", serif: "衬线 (serif)", mono: "等宽 (mono)" },
    search: { halo: "光环 (halo)", split: "分段 (split)", line: "下划线 (line)" },
    button: { ring: "金属圆环 (ring)", tile: "方块 (tile)", soft: "圆角 (soft)" },
    dock: { float: "悬浮底座 (float)", rail: "细边轨道 (rail)", bare: "透明无框 (bare)" },
    material: { frost: "磨砂毛玻璃 (frost)", solid: "纯实色 (solid)", grain: "细纹肌理 (grain)" },
    motion: { tide: "流光呼吸 (tide)", lift: "轻盈上浮 (lift)", none: "静止 (none)" },
  },
  colors: {
    accent: "强调色 (accent)",
    text: "正文文字 (text)",
    panel: "面板底色 (panel)",
    field: "搜索底色 (field)",
    clock: "时间与日期 (clock)",
    rim: "高光描边 (rim)",
  },
  labels: {
    name: "风格短名",
    palette: "配色意象名",
    tone: "明暗基调名",
  },
  ranges: {
    glow: ["辉光强度", 0, 36],
    tracking: ["数字字距", -2, 10],
    radius: ["面板圆角", 0, 36],
    density: ["菜单浓度", 70, 100],
  },
};

export const LAYOUT_MODES = ["bottom", "side", "minimal"];
export const LAYOUT_PARTS = ["time", "today", "search"];
export const APPEARANCE_KEYS = [
  "surface", "desktop", "side", "palette", "tone", "accent",
  "glass", "opacity", "size", "space",
  "showClock", "showDate", "showQuery", "hideDock", "showGuide", "showGlass", "showNames",
];

const HEX_RE = /^#[a-f0-9]{6}$/i;
const CTRL_RE = /[\x00-\x1f\u202a-\u202e\u2066-\u2069]/;
const SKIN_CTRL_RE = /[\x00-\x1f\u202a-\u202e\u2066-\u2069<>]/;

export function hexToRgb(hex) {
  if (!HEX_RE.test(hex || "")) return [0, 0, 0];
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function nearestOuterAccent(hex) {
  const [r, g, b] = hexToRgb(hex);
  let best = OUTER_ACCENTS[0].value;
  let bestDist = Infinity;
  for (const item of OUTER_ACCENTS) {
    const [ar, ag, ab] = hexToRgb(item.value);
    const d = (r - ar) ** 2 * 0.3 + (g - ag) ** 2 * 0.59 + (b - ab) ** 2 * 0.11;
    if (d < bestDist) {
      bestDist = d;
      best = item.value;
    }
  }
  return best;
}

export function isLightColor(hex) {
  const [r, g, b] = hexToRgb(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 156;
}

/* ---------- Widget Expression Engine (1:1 with studioCode) ---------- */
export function calendarValues(now = new Date()) {
  const hour = now.getHours();
  const minute = now.getMinutes();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const year = now.getFullYear();
  const elapsed = Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1);
  return {
    hour,
    minute,
    month,
    day,
    year,
    weekday: now.getDay() || 7,
    time: now.toTimeString().slice(0, 5),
    today: now.toLocaleDateString("zh-CN", { weekday: "short", month: "short", day: "numeric" }),
    todayLong: now.toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "long" }),
    dayPercent: Math.floor(((hour * 60 + minute) * 100) / 1440),
    yearPercent: Math.floor((elapsed * 100) / (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1))),
  };
}

export function expandExpression(source, now = new Date()) {
  if (typeof source !== "string") return "";
  if (!source.includes("{{") && !source.includes("}}")) return source;
  const vars = calendarValues(now);
  function term(v) {
    v = v.trim();
    if (Object.hasOwn(vars, v)) return vars[v];
    if (/^-?\d{1,5}$/.test(v)) return +v;
    if (/^'[^'{}]*'$/.test(v)) return v.slice(1, -1);
    throw new Error(`不认识变量「${v}」，请使用内置变量或单引号文字`);
  }
  const output = source.replace(/\{\{([^{}]*)\}\}/g, (_, s) => {
    const m = /^\s*(\w+)\s*(==|!=|>=|<=|>|<)\s*(-?\d{1,5})\s*\?\s*('[^']*'|\w+)\s*:\s*('[^']*'|\w+)\s*$/.exec(s);
    if (!m) return term(s);
    const v = term(m[1]);
    const n = Number(m[3]);
    if (typeof v !== "number") throw new Error("条件左侧需要数字变量");
    const a = term(m[4]);
    const b = term(m[5]);
    const pass = { "==": v === n, "!=": v !== n, ">=": v >= n, "<=": v <= n, "<": v < n, ">": v > n }[m[2]];
    return pass ? a : b;
  });
  if (output.includes("{{") || output.includes("}}")) {
    throw new Error("请配对使用 {{ 和 }}");
  }
  return output;
}

/* ---------- Single-Stroke SVG Line Clock (1:1 with skinEngine.clock) ---------- */
const LINE_GLYPHS = [
  "M12 1H18Q29 1 29 13V37Q29 49 18 49H12Q1 49 1 37V13Q1 1 12 1Z",
  "M5 10 16 1V49M5 49H27",
  "M1 12Q1 1 13 1H18Q29 1 29 12Q29 18 21 25L6 38Q1 42 1 49H29",
  "M1 1H28L11 23H17Q29 23 29 35V37Q29 49 17 49H11Q1 49 1 40",
  "M23 49V1L1 34H30",
  "M29 1H3L1 23H17Q29 23 29 35V37Q29 49 17 49H11Q1 49 1 40",
  "M27 1H18Q1 1 1 23V37Q1 49 13 49H17Q29 49 29 37V34Q29 22 17 22H13Q1 22 1 34",
  "M1 1H29L8 49",
  "M13 1H17Q28 1 28 12Q28 24 17 24H13Q1 24 1 36Q1 49 13 49H17Q29 49 29 36Q29 24 17 24H13Q2 24 2 12Q2 1 13 1Z",
  "M3 49H12Q29 49 29 27V13Q29 1 17 1H13Q1 1 1 13V16Q1 28 13 28H17Q29 28 29 16",
];

export function renderLineClockSVG(timeStr, tracking = 3) {
  if (!/^\d\d:\d\d$/.test(timeStr)) return "";
  const step = 36 + Number(tracking || 0);
  const w = 4 * step + 10;
  const digit = (c, x) => `<path d="${LINE_GLYPHS[Number(c)]}" transform="translate(${x} 1)"/>`;
  return `<svg class="skin-digits" aria-hidden="true" viewBox="0 0 ${w} 52" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">${digit(timeStr[0], 1)}${digit(timeStr[1], 1 + step)}${digit(timeStr[3], 12 + step * 2)}${digit(timeStr[4], 12 + step * 3)}<path stroke-width="3" d="M${w / 2} 18v.1m0 15v.1"/></svg>`;
}

/* ---------- Procedural Gradient Wallpaper Renderer (1:1 with studioDesktop.paint) ---------- */
export function paintProceduralWall(canvas, wall, width = 1280, height = 720) {
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  c.save();
  c.scale(width / 960, height / 540);
  const a = HEX_RE.test(wall.a) ? wall.a : "#223b5e";
  const b = HEX_RE.test(wall.b) ? wall.b : "#e5a97c";
  const angle = Number.isFinite(wall.angle) ? wall.angle : 168;
  const rad = (angle * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const radius = Math.abs(dx) * 480 + Math.abs(dy) * 270;
  const gradient = c.createLinearGradient(480 - radius * dx, 270 - radius * dy, 480 + radius * dx, 270 + radius * dy);
  gradient.addColorStop(0, a);
  gradient.addColorStop(1, b);
  c.fillStyle = gradient;
  c.fillRect(0, 0, 960, 540);

  if (wall.pattern === "plain") {
    c.restore();
    return;
  }

  function light(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "#ffecdb00");
    c.fillStyle = g;
    c.fillRect(0, 0, 960, 540);
  }

  if (wall.pattern === "glow") {
    light(240, 402, 420, a + "f2");
    light(730, 95, 420, b + "f5");
    light(580, 310, 320, "#fff2e4ae");
    for (let i = 0; i < 17; i++) {
      c.strokeStyle = "#ffffff24";
      c.beginPath();
      c.moveTo(-2, 200 + i * 13);
      c.bezierCurveTo(320, 555 - i * 12, 650, -20 + i * 4, 970, 135 + i * 10);
      c.stroke();
    }
    c.restore();
    return;
  }

  // Default: 'hills'
  light(718, 202, 265, "#fff0cdaa");
  c.beginPath();
  c.arc(718, 202, 45, 0, Math.PI * 2);
  c.fillStyle = "#fff7dce0";
  c.fill();
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(0, 540);
    for (let x = 0; x <= 960; x += 2) {
      let y = 255 + i * 41 + 41 * Math.sin(x * 0.006 + 1.5 * i) + 25 * Math.sin(x * 0.011 - i * 0.47) + 8 * Math.cos(x * 0.033 + i);
      for (let n = 1; n < 5; n++) y += (Math.sin(x * 0.07 * n * n + i * n) * 3) / n;
      c.lineTo(x, y);
    }
    c.lineTo(960, 540);
    c.closePath();
    const g = c.createLinearGradient(0, 190 + i * 41, 0, 370 + i * 41);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.globalAlpha = 0.48 + i * 0.09;
    c.fillStyle = g;
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = `rgba(5,27,42,${0.055 + i * 0.08})`;
    c.fill();
  }
  c.restore();
}

/* ---------- Binary Signature & Media Inspection (1:1 with studioPack.media) ---------- */
export async function checkMediaSignature(blob, mime = blob?.type) {
  if (!(blob instanceof Blob) || !ALLOWED_MIMES.includes(mime)) {
    return { ok: false, reason: `不支持的媒体 MIME 类型 (${mime || "未知"})` };
  }
  if (blob.size <= 0 || blob.size > LIMITS.MAX_MEDIA_BYTES) {
    return { ok: false, reason: `媒体大小超出 ${Math.round(LIMITS.MAX_MEDIA_BYTES / (1024 * 1024))} MB 上限或为空` };
  }
  const headBytes = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
  const head = String.fromCharCode(...headBytes);
  const signatures = {
    "image/jpeg": /^\xff\xd8\xff/,
    "image/png": /^\x89PNG\r\n\x1a\n/,
    "image/webp": /^RIFF[\s\S]{4}WEBP/,
    "image/gif": /^GIF8[79]a/,
    "image/avif": /^.{4}ftyp.*avi[fs]/s,
    "video/mp4": /^.{4}ftyp/s,
    "video/webm": /^\x1a\x45\xdf\xa3/,
  };
  if (!signatures[mime].test(head)) {
    return { ok: false, reason: `文件二进制头部魔数与 ${mime} 不符` };
  }
  return { ok: true };
}

export async function probeMediaDimensions(blob) {
  const mime = blob.type;
  const sig = await checkMediaSignature(blob, mime);
  if (!sig.ok) throw new Error(sig.reason);

  const isVideo = mime.startsWith("video/");
  const el = document.createElement(isVideo ? "video" : "img");
  const url = URL.createObjectURL(blob);
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("解码媒体超时 (15s)")), 15000);
      el[isVideo ? "onloadeddata" : "onload"] = () => {
        clearTimeout(timer);
        resolve();
      };
      el.onerror = () => {
        clearTimeout(timer);
        reject(new Error("浏览器无法解码该图片或视频流"));
      };
      if (isVideo) el.muted = true;
      el.src = url;
    });
    const width = isVideo ? el.videoWidth : el.naturalWidth;
    const height = isVideo ? el.videoHeight : el.naturalHeight;
    const duration = isVideo && Number.isFinite(el.duration) ? el.duration : 0;
    const pixels = width * height;
    if (pixels <= 0 || pixels > LIMITS.MAX_PIXELS) {
      throw new Error(`素材像素总量 (${pixels.toLocaleString()}) 超过 ${Math.round(LIMITS.MAX_PIXELS / 10_000)} 万像素上限`);
    }
    return { width, height, pixels, isVideo, duration, mime, bytes: blob.size };
  } finally {
    el.onload = el.onloadeddata = el.onerror = null;
    el.removeAttribute("src");
    if (isVideo) el.load();
    URL.revokeObjectURL(url);
  }
}

/* ---------- Sanitization & Source-Level 9-Point Validation ---------- */
export function buildCleanDesign(draft, mediaBlob) {
  const kind = draft.kind || "theme";
  const name = String(draft.name || "").trim();
  const design = { kind, name };

  if (kind !== "widget") {
    const w = draft.wall || {};
    const wall = {
      source: w.source || "file",
      fit: w.fit || "cover",
      bright: Math.round(Number(w.bright ?? 100)),
      blur: Math.round(Number(w.blur ?? 0)),
      speed: String(w.speed ?? "1"),
    };
    if (wall.source === "paint") {
      wall.a = w.a || "#223b5e";
      wall.b = w.b || "#e5a97c";
      wall.angle = Number(w.angle ?? 168);
      wall.pattern = w.pattern || "hills";
    }
    design.wall = wall;
  }

  if (kind !== "wall") {
    design.items = (draft.items || []).map((it) => {
      const item = {
        type: it.type || "note",
        text: String(it.text ?? ""),
        dynamic: Boolean(it.dynamic ?? true),
        date: String(it.date || "2026-12-31"),
        ink: it.ink || "#f2f7ff",
        paper: it.paper || "#0d1836",
        alpha: Number(it.alpha ?? 65),
        scale: Number(it.scale ?? 100),
        x: Number(it.x ?? 15),
        y: Number(it.y ?? 72),
        style: it.style || "soft",
      };
      if (it.font) item.font = it.font;
      if (it.align) item.align = it.align;
      if (it.tilt !== undefined && it.tilt !== 0) item.tilt = Math.round(Number(it.tilt));
      if (it.period) item.period = it.period;
      return item;
    });
  }

  if (kind === "theme") {
    const l = draft.look || {};
    const look = {
      surface: l.surface || "custom",
      desktop: l.desktop || "minimal",
      side: l.side || "left",
      palette: l.palette || "original",
      tone: l.tone || "night",
      accent: PREFS.accent.includes(l.accent) ? l.accent : nearestOuterAccent(l.skin?.accent || l.accent || "#fadd9c"),
      glass: Math.round(Number(l.glass ?? 24)),
      opacity: Math.round(Number(l.opacity ?? 74)),
      size: Math.round(Number(l.size ?? 100)),
      space: Math.round(Number(l.space ?? 4)),
      showClock: l.showClock === "0" ? "0" : "1",
      showDate: l.showDate === "0" ? "0" : "1",
      showQuery: l.showQuery === "0" ? "0" : "1",
      hideDock: l.hideDock === "1" ? "1" : "0",
      showGuide: l.showGuide === "0" ? "0" : "1",
      showGlass: l.showGlass === "0" ? "0" : "1",
      showNames: l.showNames === "0" ? "0" : "1",
    };

    if (look.surface === "custom") {
      const s = l.skin || {};
      look.skin = {
        version: 1,
        name: String(s.name || "奇迹王冠").replace(/[<>]/g, "").trim().slice(0, 24),
        palette: String(s.palette || "帝皇钴蓝 · 王冠金").replace(/[<>]/g, "").trim().slice(0, 24),
        tone: String(s.tone || "暮光赛场蓝").replace(/[<>]/g, "").trim().slice(0, 24),
        accent: s.accent || "#ffcb57",
        text: s.text || "#f2f7ff",
        panel: s.panel || "#0d1836",
        field: s.field || "#091229",
        clock: s.clock || "#ffe7a3",
        rim: s.rim || "#5b9dff",
        font: s.font || "line",
        search: s.search || "halo",
        button: s.button || "ring",
        dock: s.dock || "float",
        material: s.material || "frost",
        motion: s.motion || "tide",
        glow: Math.round(Number(s.glow ?? 16)),
        tracking: Math.round(Number(s.tracking ?? 3)),
        radius: Math.round(Number(s.radius ?? 18)),
        density: Math.round(Number(s.density ?? 92)),
      };
    }

    look.preset = l.preset || "";
    if (!look.preset && look.desktop !== "classic" && LAYOUT_MODES.includes(look.desktop) && Array.isArray(l.parts)) {
      look.parts = LAYOUT_PARTS.map((id, idx) => {
        const found = l.parts.find((p) => p?.id === id) || l.parts[idx] || {};
        return {
          id,
          x: Number(Number(found.x ?? 0.172).toFixed(4)),
          y: Number(Number(found.y ?? (0.086 + idx * 0.1)).toFixed(4)),
          size: Math.round(Number(found.size ?? (id === "today" ? 98 : id === "time" ? 80 : 54))),
          visible: Boolean(found.visible ?? true),
        };
      });
    }
    design.look = look;
  }

  const needsBlob = design.wall?.source === "file";
  const mime = needsBlob && mediaBlob ? mediaBlob.type : "";
  const bytes = needsBlob && mediaBlob ? mediaBlob.size : 0;

  return { design, manifest: { ...design, mime, bytes } };
}

export function validateWorkDetailed(draft, mediaBlob, mediaMeta) {
  const checks = [];
  const addCheck = (title, ok, detail) => checks.push({ title, ok: Boolean(ok), detail });

  const { design, manifest } = buildCleanDesign(draft, mediaBlob);
  const jsonBytes = new TextEncoder().encode(JSON.stringify(manifest));
  const magic = design.look?.skin ? MAGIC_STYLED : MAGIC_V2;

  // 1. Magic & skin version pairing
  const magicPairingOk = (magic === MAGIC_STYLED) === Boolean(design.look?.skin);
  addCheck(
    "容器版本签名匹配",
    magicPairingOk,
    `${magic.trim()} (${design.look?.skin ? "含自定义 skin" : "标准外观"})`
  );

  // 2. Name & Header byte size
  const nameOk =
    design.name.length >= 1 &&
    design.name.length <= LIMITS.MAX_NAME_LEN &&
    !CTRL_RE.test(design.name);
  const headerOk = jsonBytes.length > 0 && jsonBytes.length <= LIMITS.MAX_HEADER;
  addCheck(
    "清单头部与作品名",
    nameOk && headerOk,
    nameOk
      ? `${jsonBytes.length} / ${LIMITS.MAX_HEADER} B`
      : "作品名称需在 1..40 字符之间"
  );

  // 3. Outer look.accent 5-enum lock (the exact bug caught earlier!)
  if (design.kind === "theme") {
    const outerAccentOk = PREFS.accent.includes(design.look.accent);
    addCheck(
      "外层 look.accent 5色枚举锁",
      outerAccentOk,
      outerAccentOk ? `${design.look.accent} (合法枚举)` : `${design.look.accent} 不在 5 个允许预设内`
    );
  }

  // 4. Inner skin fields & hex colors
  if (design.look?.skin) {
    const s = design.look.skin;
    const labelsOk = ["name", "palette", "tone"].every(
      (k) => typeof s[k] === "string" && s[k].length >= 1 && s[k].length <= 24 && !SKIN_CTRL_RE.test(s[k])
    );
    const colorsOk = Object.keys(SKIN_SPECS.colors).every((k) => HEX_RE.test(s[k]));
    const rangesOk = Object.entries(SKIN_SPECS.ranges).every(
      ([k, [, min, max]]) => Number.isInteger(s[k]) && s[k] >= min && s[k] <= max
    );
    const choicesOk = Object.entries(SKIN_SPECS.choices).every(([k, map]) => Object.hasOwn(map, s[k]));
    addCheck(
      "独立皮肤 skin 全字段范围",
      labelsOk && colorsOk && rangesOk && choicesOk,
      labelsOk && colorsOk && rangesOk && choicesOk ? "6色 + 6枚举 + 4整数滑块通过" : "存在超界颜色或文本字段"
    );
  }

  // 5. Outer appearance ranges & string flags
  if (design.kind === "theme") {
    const l = design.look;
    const flagsOk = ["showClock", "showDate", "showQuery", "hideDock", "showGuide", "showGlass", "showNames"].every(
      (k) => l[k] === "0" || l[k] === "1"
    );
    const numsOk =
      l.glass >= 0 && l.glass <= 40 &&
      l.opacity >= 15 && l.opacity <= 90 &&
      l.size >= 75 && l.size <= 110 &&
      l.space >= 0 && l.space <= 12;
    const presetOk = !l.preset || THEME_KITS[l.preset]?.mode === l.desktop;
    addCheck(
      "桌面参数与字符串开关",
      flagsOk && numsOk && presetOk,
      presetOk ? `glass=${l.glass}, opacity=${l.opacity}%` : `预设 ${l.preset} 与桌面模式 ${l.desktop} 不匹配`
    );
  }

  // 6. Parts coordinates
  if (design.look?.parts) {
    const partsOk =
      design.look.parts.length === 3 &&
      design.look.parts.every(
        (p) =>
          LAYOUT_PARTS.includes(p.id) &&
          p.x >= 0 && p.x <= 1 &&
          p.y >= 0 && p.y <= 1 &&
          p.size >= 30 && p.size <= 300 &&
          typeof p.visible === "boolean"
      );
    addCheck("三大核心部件归一化坐标", partsOk, partsOk ? "time / today / search 合法" : "坐标或尺寸超界");
  }

  // 7. Media payload & pixel cap
  if (design.wall?.source === "file") {
    const hasMedia = mediaBlob instanceof Blob && mediaBlob.size > 0;
    const sizeOk = hasMedia && mediaBlob.size <= LIMITS.MAX_MEDIA_BYTES;
    const mimeOk = hasMedia && ALLOWED_MIMES.includes(mediaBlob.type);
    const pixOk = !mediaMeta || (mediaMeta.pixels > 0 && mediaMeta.pixels <= LIMITS.MAX_PIXELS);
    addCheck(
      "媒体载荷与像素上限",
      hasMedia && sizeOk && mimeOk && pixOk,
      hasMedia
        ? `${mediaBlob.type} · ${(mediaBlob.size / 1e6).toFixed(2)} MB${mediaMeta ? ` · ${mediaMeta.width}×${mediaMeta.height}` : ""}`
        : "尚未选择本地图片或视频文件"
    );
  } else if (design.kind !== "widget") {
    addCheck("程序化渐变壁纸参数", HEX_RE.test(design.wall.a) && HEX_RE.test(design.wall.b), `模式: ${design.wall.pattern}`);
  }

  // 8. Widgets items validation
  if (design.kind !== "wall") {
    let widgetsOk = Array.isArray(design.items) && design.items.length <= LIMITS.MAX_WIDGETS;
    if (design.kind === "widget") widgetsOk = widgetsOk && design.items.length === 1;
    let exprDetail = `${design.items.length} / 6 个组件`;
    for (const w of design.items) {
      const dateValid = /^\d{4}-\d\d-\d\d$/.test(w.date) && Number.isFinite(Date.parse(w.date));
      if (!dateValid || !HEX_RE.test(w.ink) || !HEX_RE.test(w.paper)) widgetsOk = false;
      if (w.dynamic) {
        try {
          expandExpression(w.text);
        } catch (err) {
          widgetsOk = false;
          exprDetail = err.message;
        }
      }
    }
    addCheck("工坊组件与动态表达式", widgetsOk, exprDetail);
  }

  const allOk = checks.every((c) => c.ok);
  return {
    ok: allOk,
    checks,
    magic,
    headerBytes: jsonBytes.length,
    payloadBytes: manifest.bytes,
    totalBytes: 12 + jsonBytes.length + manifest.bytes,
    manifest,
  };
}

/* ---------- Binary Pack & Unpack (1:1 with studioPack.pack / unpack) ---------- */
export async function packTabrarium(draft, mediaBlob, mediaMeta) {
  const report = validateWorkDetailed(draft, mediaBlob, mediaMeta);
  if (!report.ok) {
    const firstErr = report.checks.find((c) => !c.ok);
    throw new Error(`校验未通过：${firstErr.title}（${firstErr.detail}）`);
  }
  if (report.manifest.wall?.source === "file" && mediaBlob) {
    const sig = await checkMediaSignature(mediaBlob, mediaBlob.type);
    if (!sig.ok) throw new Error(sig.reason);
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(report.manifest));
  const lenBuf = new ArrayBuffer(4);
  new DataView(lenBuf).setUint32(0, jsonBytes.length, false); // big-endian uint32

  const parts = [report.magic, lenBuf, jsonBytes];
  if (report.manifest.wall?.source === "file" && mediaBlob) {
    parts.push(mediaBlob);
  }
  return new Blob(parts, { type: "application/octet-stream" });
}

export async function unpackTabrarium(file) {
  if (!file || file.size < 12 || file.size > LIMITS.MAX_MEDIA_BYTES + LIMITS.MAX_HEADER + 12) {
    throw new Error(`文件为空或超过 ${Math.round(LIMITS.MAX_MEDIA_BYTES / (1024 * 1024))} MB 上限`);
  }
  const head = await file.slice(0, 12).arrayBuffer();
  const signature = new TextDecoder().decode(head.slice(0, 8));
  if (![MAGIC_V2, MAGIC_LEGACY, MAGIC_STYLED].includes(signature)) {
    throw new Error("无法识别作品包魔数签名，请使用有效的 .tabrarium 文件");
  }
  const jsonLen = new DataView(head).getUint32(8, false);
  if (jsonLen <= 0 || jsonLen > LIMITS.MAX_HEADER || file.size < 12 + jsonLen) {
    throw new Error("作品包头部长度异常或已损坏");
  }

  let data;
  try {
    data = JSON.parse(await file.slice(12, 12 + jsonLen).text());
  } catch {
    throw new Error("JSON 作品清单解析失败");
  }

  const expectedPayload = file.size - 12 - jsonLen;
  if (data.bytes !== expectedPayload) {
    throw new Error(`媒体字节数不匹配：清单声明 ${data.bytes} B，实际载荷 ${expectedPayload} B`);
  }

  let blob = null;
  let mediaMeta = null;
  if (data.wall?.source === "file") {
    if (!ALLOWED_MIMES.includes(data.mime) || data.bytes <= 0) {
      throw new Error(`不支持的内嵌媒体类型 (${data.mime})`);
    }
    blob = file.slice(12 + jsonLen, file.size, data.mime);
    mediaMeta = await probeMediaDimensions(blob);
  }

  return {
    signature: signature.trim(),
    jsonLen,
    data,
    blob,
    mediaMeta,
  };
}

/* ---------- Verbatim Tabrarium Built-in Icons & Classic Calendar Renderer ---------- */
const svgT = (name, c = "white", s = 39) =>
  `<text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="Arial,'Microsoft YaHei',sans-serif" font-size="${s}" font-weight="bold" fill="${c}">${name}</text>`;
const svgFill = (d, c = "white") => `<path fill="${c}" d="${d}"/>`;
const svgLine = (d, c = "white", w = 3) =>
  `<path fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${w}" d="${d}"/>`;
const svgCirc = (x, y, r, c = "white") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;

export const OFFICIAL_SITES = [
  {
    name: "哔哩哔哩",
    bg: "#fb7299",
    svg: svgLine("M23 13l7 7m11-7-7 7M18 20h28q6 0 6 6v18q0 6-6 6H18q-6 0-6-6V26q0-6 6-6M23 31v6m18-6v6", "white", 4),
  },
  {
    name: "抖音",
    bg: "#111116",
    svg: ["#25f4ee", "#fe2c55", "white"]
      .map(
        (c, i) =>
          `<g transform="translate(${[-2, 2, 0][i]} ${[-2, 2, 0][i]})">${svgFill(
            "M33 11h7q1 10 12 11v8q-8 0-12-5v15a13.5 13.5 0 1 1-12-14v8a6 6 0 1 0 5 6Z",
            c
          )}</g>`
      )
      .join(""),
  },
  {
    name: "YouTube",
    bg: "#ffffff",
    svg: `<rect x="8" y="15" rx="9" width="48" height="34" fill="#ff0026"/>${svgFill("M28 24l14 8-14 8Z")}`,
  },
  {
    name: "爱奇艺",
    bg: "#08c25c",
    svg: `<rect x="9" y="17" width="46" height="30" rx="8" stroke="white" fill="none" stroke-width="2.5"/>${svgT("iQIYI", "white", 17)}`,
  },
  {
    name: "腾讯视频",
    bg: "#ffffff",
    svg:
      svgFill("M14 12Q18 6 26 10L55 27Q61 32 55 38L25 55Q13 61 12 49Q8 31 14 12", "#18a8fe") +
      svgFill("M20 14Q23 10 31 15L53 28Q57 32 52 36L29 50Q18 55 18 46Z", "#24d98f") +
      svgFill("M25 21Q26 17 31 21L47 30Q50 32 46 35L29 45Q25 47 25 43Z", "#ffb22b") +
      svgFill("M28 25l12 7-12 8Z"),
  },
  {
    name: "Netflix",
    bg: "#0a0a0a",
    svg: svgFill("M19 11h9v41l-9 1zm17 0h9v42l-9-1z", "#af0715") + svgFill("M19 11h9l17 42-9-1Z", "#f61220"),
  },
  {
    name: "GitHub",
    bg: "#191c24",
    svg: `<g transform="translate(9 9) scale(1.92)">${svgFill(
      "M12 .7a11.5 11.5 0 00-3.64 22.42c.58.1.79-.25.79-.55v-2.15c-3.22.7-3.9-1.37-3.9-1.37-.52-1.34-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.74-1.55-2.57-.29-5.27-1.29-5.27-5.72 0-1.26.45-2.3 1.19-3.11-.12-.29-.52-1.47.11-3.06 0 0 .98-.31 3.17 1.19a10.9 10.9 0 015.78 0c2.2-1.5 3.18-1.19 3.18-1.19.63 1.59.23 2.77.11 3.06.74.81 1.19 1.85 1.19 3.11 0 4.45-2.71 5.42-5.28 5.71.41.36.78 1.06.78 2.14v3.18c0 .31.21.66.8.55A11.5 11.5 0 0012 .7Z"
    )}</g>`,
  },
  {
    name: "DeepL",
    bg: "#102b48",
    svg:
      svgLine("M40 20L22 30l18 11M32 9l21 12v23L32 56 10 44V21Z", "white", 2.2) +
      svgCirc(40, 20, 4) +
      svgCirc(22, 30, 4) +
      svgCirc(40, 41, 4),
  },
  { name: "淘宝", bg: "#ff5811", svg: svgT("淘") },
  { name: "京东", bg: "#ed202d", svg: svgT("JD", "white", 30) },
  {
    name: "新浪微博",
    bg: "#ffffff",
    svg:
      svgFill("M9 39Q8 28 24 18Q34 13 32 24Q49 18 44 31Q59 35 48 46Q37 57 19 51Q9 48 9 39", "#ef3337") +
      `<ellipse cx="29" cy="39" rx="15" ry="10" transform="rotate(-12 29 39)" fill="white"/>` +
      svgCirc(29, 39, 7, "#222") +
      svgCirc(27, 40, 2.7) +
      svgLine("M40 12q14 0 14 14m-13-7q6 0 6 6", "#ff9c18", 4),
  },
  {
    name: "Z-Library",
    bg: "#2782bc",
    svg: svgLine("M12 16q10-2 20 4 9-6 20-4v32q-10-2-20 4-10-6-20-4Z", "white", 2.5) + svgT("Z", "white", 26),
  },
  {
    name: "Notion",
    bg: "#ffffff",
    svg:
      svgLine("M10 12l34-3 10 7v36L20 55 10 45ZM10 12l10 8 34-4M20 20v35", "#161619", 3) +
      `<text x="25" y="45" font-family="Georgia,serif" font-size="29" font-weight="bold" fill="#161619">N</text>`,
  },
  {
    name: "Gmail",
    bg: "#ffffff",
    svg:
      svgLine("M13 46V19l19 14 19-14v27", "#db4437", 8) +
      svgLine("M13 46V27", "#4285f4", 8) +
      svgLine("M51 46V27", "#34a853", 8) +
      svgLine("M51 26v-7", "#fbbc04", 8),
  },
  {
    name: "Google Drive",
    bg: "#ffffff",
    svg:
      svgFill("M7 43L25 11h14L21 43Z", "#06ac62") +
      svgFill("M25 11h14l18 32H43Z", "#ffbd00") +
      svgFill("M7 43h50l-7 11H14Z", "#4285f4") +
      svgFill("M25 11h14l-7 12Z", "#0a8051") +
      svgFill("M7 43h14l-7 11Z", "#1967d2") +
      svgFill("M43 43h14l-7 11Z", "#e94335"),
  },
  {
    name: "Google 地图",
    bg: "#ffffff",
    svg:
      svgFill("M32 57Q29 49 19 37a18 18 0 1 1 26 0Q35 49 32 57", "#34a853") +
      svgFill("M15 30A18 18 0 0 1 36 8L15 30", "#4285f4") +
      svgFill("M15 30L36 8Q42 9 45 13L20 39Z", "#fbbc04") +
      svgFill("M25 20L36 8Q42 9 45 13L34 25Z", "#ea4335") +
      svgCirc(32, 25, 7),
  },
  {
    name: "ChatGPT",
    bg: "#109e82",
    svg: Array.from(
      { length: 6 },
      (_, i) => `<g transform="rotate(${60 * i} 32 32)">${svgLine("M26 36V21a11 11 0 0 1 20-4l2 4", "white", 3.3)}</g>`
    ).join(""),
  },
];

export const TILES_9DOT_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${[5, 12, 19]
  .flatMap((x) => [5, 12, 19].map((y) => `<circle cx="${x}" cy="${y}" r="2.05"/>`))
  .join("")}</svg>`;

export const HEADER_TOOL_SVGS = {
  layout: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M3.5 9.8h17M9.8 9.8v9.7"/></svg>`,
  zen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/></svg>`,
  workshop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5L3.5 8.2 12 12.9l8.5-4.7L12 3.5ZM3.5 12.5L12 17.2l8.5-4.7M3.5 16.6L12 21.3l8.5-4.7"/></svg>`,
  pet: `<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="6.2" cy="10.2" rx="1.9" ry="2.4" transform="rotate(-18 6.2 10.2)"/><ellipse cx="9.8" cy="6.8" rx="1.9" ry="2.5" transform="rotate(-7 9.8 6.8)"/><ellipse cx="14.2" cy="6.8" rx="1.9" ry="2.5" transform="rotate(7 14.2 6.8)"/><ellipse cx="17.8" cy="10.2" rx="1.9" ry="2.4" transform="rotate(18 17.8 10.2)"/><path d="M12 11.2c-2.6 0-5.1 2.2-5.1 4.6 0 1.7 1.3 2.8 3 2.8.8 0 1.5-.3 2.1-.3s1.3.3 2.1.3c1.7 0 3-1.1 3-2.8 0-2.4-2.5-4.6-5.1-4.6Z"/></svg>`,
  wall: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.8" cy="9" r="1.5"/><path d="M4 17l5-4 3 2 4-5 5 6"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M9.4 4.2l.8-1.9h3.6l.8 1.9 1.9.9 1.9-.3 1.8 3.1-1.1 1.8v3.6l1.1 1.8-1.8 3.1-1.9-.3-1.9.9-.8 1.9h-3.6l-.8-1.9-1.9-.9-1.9.3-1.8-3.1 1.1-1.8V9.7L3.4 7.9l1.8-3.1 1.9.3Z"/></svg>`,
};

/**
 * Exact normalized usable layout bounds matching templates.js layoutBounds() on a 1920x1080 reference viewport!
 */
export function computeExtensionBounds(desktop = "bottom", side = "left") {
  const top = 80 / 1080; // ~0.0741
  const bottom =
    desktop === "classic"
      ? 325 / 1080
      : desktop === "bottom"
      ? 128 / 1080
      : 22 / 1080;
  let left = 20 / 1920;
  let right = 20 / 1920;
  if (desktop === "side") {
    const rail = 108 / 1920;
    if (side === "right") right = rail;
    else left = rail;
  } else if (desktop === "minimal") {
    left = 70 / 1920;
  }
  return {
    left,
    top,
    width: Math.max(0.1, 1 - left - right),
    span: Math.max(0.1, 1 - top - bottom),
  };
}

function isoWeekNumber(dateObj) {
  const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

/**
 * Build the exact Tabrarium Classic Monthly Calendar HTML (matching image_6.png)
 */
export function buildClassicCalendarHTML(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();

  const firstOfMonth = new Date(year, month, 1);
  // Monday-based offset (0 = Mon ... 6 = Sun)
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const startCellDate = new Date(year, month, 1 - startOffset);

  const headCells = ["KW", "一", "二", "三", "四", "五", "六", "日"]
    .map((h, i) => `<span class="${i === 0 ? "cal-kw" : "cal-head"}">${h}</span>`)
    .join("");

  let bodyCells = "";
  for (let row = 0; row < 6; row++) {
    const rowMonday = new Date(startCellDate.getFullYear(), startCellDate.getMonth(), startCellDate.getDate() + row * 7);
    const kw = String(isoWeekNumber(rowMonday)).padStart(2, "0");
    bodyCells += `<span class="cal-kw">${kw}</span>`;

    for (let col = 0; col < 7; col++) {
      const cellDate = new Date(rowMonday.getFullYear(), rowMonday.getMonth(), rowMonday.getDate() + col);
      const inMonth = cellDate.getMonth() === month;
      const isToday = inMonth && cellDate.getDate() === todayDate;
      const isWeekend = col >= 5;
      const cls = isToday
        ? "cal-now"
        : !inMonth
        ? "cal-muted"
        : isWeekend
        ? "cal-weekend"
        : "cal-day";
      bodyCells += `<span class="${cls}">${cellDate.getDate()}</span>`;
    }
  }

  return `
    <div class="tb-cal-top">
      <strong class="tb-cal-title">${year}年${month + 1}月</strong>
      <div class="tb-cal-nav"><span>‹</span><span>今天</span><span>›</span></div>
    </div>
    <div class="tb-cal-grid">${headCells}${bodyCells}</div>
    <div class="tb-cal-dots"><span>‹</span><i class="on"></i><i></i><i></i><span>›</span></div>
  `;
}

