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
    if (v !== "todayLong" && Object.hasOwn(vars, v)) return vars[v];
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
  const view = new DataView(headBytes.buffer);
  const u24 = i => view.getUint16(i, true) + view.getUint8(i + 2) * 65536;
  if (mime === "image/png" && head.length >= 24) dimensions(view.getUint32(16), view.getUint32(20));
  if (mime === "image/gif" && head.length >= 10) dimensions(view.getUint16(6,true), view.getUint16(8,true));
  if (mime === "image/webp" && head.slice(12,16) === "VP8X" && head.length >= 30)
    dimensions(u24(24)+1, u24(27)+1);
  return { ok: true };
}

function dimensions(width, height) {
  if (width <= 0 || height <= 0 || width * height > LIMITS.MAX_PIXELS)
    throw Error("媒体尺寸 " + width + "×" + height + " 无效，单帧应为 1 至 100,000,000 像素");
}
const decoded = new WeakMap();
export async function probeMediaDimensions(blob) {
  if (decoded.has(blob)) return decoded.get(blob);
  const mime = blob.type;
  const sig = await checkMediaSignature(blob, mime);
  if (!sig.ok) throw new Error(sig.reason);

  const isVideo = mime.startsWith("video/");
  const el = document.createElement(isVideo ? "video" : "img");
  const url = URL.createObjectURL(blob);
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("解码媒体超时 (45s)")), 45000);
      if (isVideo) el.onloadedmetadata = () => {
        try { dimensions(el.videoWidth, el.videoHeight); }
        catch (err) { clearTimeout(timer); reject(err); }
      };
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
    const meta = Object.freeze({ width, height, pixels, isVideo, duration, mime, bytes: blob.size });
    decoded.set(blob, meta);
    return meta;
  } finally {
    el.onload = el.onloadedmetadata = el.onloadeddata = el.onerror = null;
    el.removeAttribute("src");
    if (isVideo) el.load();
    URL.revokeObjectURL(url);
  }
}

// Validate wire values before projecting them into editable state. Never coerce a file.
const fields = (path, obj, required, optional = []) => {
  expect(path, obj, obj && typeof obj === "object" && !Array.isArray(obj), "对象");
  for (const key of Object.keys(obj)) {
    if (!required.includes(key) && !optional.includes(key))
      throw Error((path ? path + "." : "") + key + " 是未知字段，请保留源稿后移除该字段");
  }
  for (const key of required) if (!Object.hasOwn(obj, key))
    throw Error((path ? path + "." : "") + key + " 缺失，请补齐必填字段");
};
function expect(path, value, ok, rule) {
  if (!ok) throw Error((path || "清单") + " = " + String(JSON.stringify(value)).slice(0, 68) + "，应为" + rule);
}
function pick(path, value, options) {
  expect(path, value, options.includes(value), options.map(x => JSON.stringify(x)).join(" / "));
}
function range(path, value, min, max, integer = true) {
  expect(path, value, (integer ? Number.isInteger(value) : Number.isFinite(value)) && value >= min && value <= max,
    min + " 至 " + max + (integer ? " 的整数" : " 的数值"));
}
function color(path, value) {
  expect(path, value, typeof value === "string" && HEX_RE.test(value), "#RRGGBB");
}
function label(path, value, max, skin = false, empty = false) {
  expect(path, value, typeof value === "string" && value.length <= max && (empty || value.trim()) &&
    !(skin ? SKIN_CTRL_RE : CTRL_RE).test(value), (empty ? "" : "非空") + "文本，最多 " + max +
    " 个 UTF-16 码元，禁用控制符" + (skin ? "与尖括号" : ""));
}
export const BUILT_INS = ["0","1","2","3", ...Object.keys(THEME_KITS).map(k => "art-" + k)];

function checkWall(w) {
  const paint = w?.source === "paint";
  fields("wall", w, ["source","fit","bright","blur","speed", ...(paint ? ["a","b","angle","pattern"] : [])]);
  pick("wall.source", w.source, ["file","paint",...BUILT_INS]);
  for (const key of ["fit","speed"]) pick("wall." + key, w[key], PREFS[key]);
  for (const key of ["bright","blur"]) range("wall." + key, w[key], ...PREFS[key]);
  if (paint) {
    for (const key of ["a","b"]) color("wall." + key, w[key]);
    range("wall.angle", w.angle, 0, 360, false);
    pick("wall.pattern", w.pattern, ["plain","glow","hills"]);
  }
}

function checkLook(l) {
  fields("look", l, [...APPEARANCE_KEYS,"preset"], ["skin","parts","decor"]);
  for (const key of APPEARANCE_KEYS) {
    const options = PREFS[key] || PREFS.flags;
    if (typeof options[0] === "number") range("look." + key, l[key], ...options);
    else pick("look." + key, l[key], options);
  }
  pick("look.preset", l.preset, PREFS.themePreset);
  if (l.preset) pick("look.desktop", l.desktop, [THEME_KITS[l.preset].mode]);
  if (l.parts !== undefined) {
    if (l.preset || l.desktop === "classic") throw Error("look.parts 与 look.preset=" + JSON.stringify(l.preset) + " 或 classic 冲突，请清空预设并选用非经典布局，或删除 parts");
    expect("look.parts", l.parts, Array.isArray(l.parts) && l.parts.length === 3, "time、today、search 各一项");
    const ids = new Set(LAYOUT_PARTS);
    l.parts.forEach((p, i) => {
      const path = "look.parts[" + i + "]";
      fields(path, p, ["id","x","y","size","visible"]);
      pick(path + ".id", p.id, [...ids]);
      ids.delete(p.id);
      for (const key of ["x","y"]) range(path + "." + key, p[key], 0, 1, false);
      range(path + ".size", p.size, 30, 300, false);
      pick(path + ".visible", p.visible, [true,false]);
    });
  }
  if (l.surface === "custom") {
    if (l.decor !== undefined) throw Error("look.decor 不能与 custom 共用，请使用 look.skin");
    const s = l.skin;
    const {labels, colors, choices, ranges} = SKIN_SPECS;
    fields("look.skin", s, ["version", ...Object.keys({...labels,...colors,...choices,...ranges})]);
    pick("look.skin.version", s.version, [1]);
    for (const k in labels) label("look.skin." + k, s[k], 24, true);
    for (const k in colors) color("look.skin." + k, s[k]);
    for (const k in choices) pick("look.skin." + k, s[k], Object.keys(choices[k]));
    for (const k in ranges) range("look.skin." + k, s[k], ...ranges[k].slice(1));
  } else {
    if (l.skin !== undefined) throw Error("look.skin 仅供 look.surface = custom 使用");
    const d = l.decor;
    if (d !== undefined) {
      fields("look.decor", d, ["title","border","font","radius","tracking"]);
      color("look.decor.title", d.title);
      color("look.decor.border", d.border);
      pick("look.decor.font", d.font, ["sans","serif","mono"]);
      range("look.decor.radius", d.radius, 0, 48);
      range("look.decor.tracking", d.tracking, -3, 14);
    }
  }
}

function checkItems(items, single) {
  expect("items", items, Array.isArray(items) && (single ? items.length === 1 : items.length <= 6),
    single ? "恰好一张工坊卡" : "最多六张工坊卡");
  items.forEach((w, i) => {
    const path = "items[" + i + "]";
    fields(path, w, ["type","text","date","ink","paper","alpha","scale","x","y","style"],
      ["font","align","tilt","period","dynamic"]);
    for (const [k, opts] of Object.entries({
      type:["note","clock","days","date","progress"],style:["soft","tile","pill"],
      font:["sans","serif","mono"],align:["left","center","right"],period:["day","year"],dynamic:[true,false]
    })) if (w[k] !== undefined) pick(path + "." + k, w[k], opts);
    label(path + ".text", w.text, 180, false, true);
    expect(path + ".date", w.date, typeof w.date === "string" && /^\d{4}-\d\d-\d\d$/.test(w.date) &&
      Number.isFinite(Date.parse(w.date)) && new Date(w.date).toISOString().slice(0,10) === w.date, "真实日期 YYYY-MM-DD");
    for (const k of ["ink","paper"]) color(path + "." + k, w[k]);
    for (const k of ["x","y","alpha"]) range(path + "." + k, w[k], 0, 100, false);
    range(path + ".scale", w.scale, 60, 180, false);
    if (w.tilt !== undefined) range(path + ".tilt", w.tilt, -30, 30);
    if (w.dynamic) {
      try { expandExpression(w.text); } catch (e) { throw Error(path + ".text " + e.message); }
    }
  });
}

export function checkManifest(data, signature, allowMissing = false) {
  const kind = data?.kind;
  pick("kind", kind, ["theme","wall","widget"]);
  fields("", data, ["kind","name","mime","bytes", ...(kind === "theme" ? ["wall","look","items"] : kind === "wall" ? ["wall"] : ["items"])]);
  label("name", data.name, 40);
  if (kind !== "widget") checkWall(data.wall);
  if (kind === "theme") checkLook(data.look);
  if (kind !== "wall") checkItems(data.items, kind === "widget");
  if (signature && (signature === MAGIC_STYLED) !== Boolean(data.look?.skin))
    throw Error("版本与 look.skin 不符，仅独立风格使用 TABR03");
  if (data.wall?.source === "file" && !(allowMissing && data.bytes === 0 && data.mime === "")) {
    pick("mime", data.mime, ALLOWED_MIMES);
    range("bytes", data.bytes, 1, LIMITS.MAX_MEDIA_BYTES);
  } else {
    pick("mime", data.mime, [""]);
    pick("bytes", data.bytes, [0]);
  }
}

export function readDesign(data) {
  const {mime,bytes,...design} = structuredClone(data);
  for (const item of design.items || [])
    item.dynamic ??= !(item.text.includes("{{") || item.text.includes("}}"));
  return design;
}

export function buildCleanDesign(draft, mediaBlob) {
  const {kind, name, wall, items, look} = draft;
  const design = {kind, name};
  if (kind !== "widget") design.wall = structuredClone(wall);
  if (kind !== "wall") {
    design.items = structuredClone(items);
    for (const w of design.items || []) {
      if (w.dynamic === undefined && typeof w.text === "string")
        w.dynamic = !(w.text.includes("{{") || w.text.includes("}}"));
    }
  }
  if (kind === "theme") design.look = structuredClone(look);
  const media = design.wall?.source === "file" && mediaBlob;
  return {design, manifest:{...design, mime:media?.type || "", bytes:media?.size || 0}};
}

export function validateWorkDetailed(draft, mediaBlob, mediaMeta) {
  const {manifest,design} = buildCleanDesign(draft, mediaBlob);
  const checks = [];
  const check = (title, ok, detail) => checks.push({title, ok, detail});
  const magic = manifest.look?.skin ? MAGIC_STYLED : MAGIC_V2;
  const file = manifest.wall?.source === "file";
  try {
    fields("", draft, Object.keys(design));
    checkManifest(manifest, magic, file && !mediaBlob);
    manifest.name = manifest.name.trim();
    check("设计与字段", true, magic.trim() + " · " + manifest.kind);
  } catch (err) {
    check("设计与字段", false, err.message);
  }
  const headerBytes = new TextEncoder().encode(JSON.stringify(manifest)).length;
  check("UTF-8 清单", headerBytes <= LIMITS.MAX_HEADER, headerBytes + " / 32768 B");
  if (file) check("原始媒体", Boolean(mediaMeta && mediaMeta.bytes === manifest.bytes &&
    mediaMeta.mime === manifest.mime && mediaMeta.pixels > 0 && mediaMeta.pixels <= LIMITS.MAX_PIXELS),
    mediaMeta ? manifest.mime + " · " + mediaMeta.width + "×" + mediaMeta.height : "wall.source = file，请在壁纸中选择图片或视频");
  if (manifest.items && checks[0].ok) check("工坊卡", true, manifest.items.length + (manifest.kind === "theme" ? " / 6 张" : " / 1 张"));
  return {ok:checks.every(c => c.ok), checks, magic, headerBytes, payloadBytes:manifest.bytes,
    totalBytes:12 + headerBytes + manifest.bytes, manifest};
}

/* ---------- Binary Pack & Unpack (1:1 with studioPack.pack / unpack) ---------- */
export async function packTabrarium(draft, mediaBlob, mediaMeta) {
  const report = validateWorkDetailed(draft, mediaBlob, mediaMeta);
  if (!report.ok) {
    const firstErr = report.checks.find((c) => !c.ok);
    throw new Error(`校验未通过：${firstErr.title}（${firstErr.detail}）`);
  }
  if (report.manifest.wall?.source === "file" && mediaBlob) {
    await probeMediaDimensions(mediaBlob);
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
    throw new Error(`文件头不足 12 字节或总长超过媒体与清单上限，媒体最多 ${Math.round(LIMITS.MAX_MEDIA_BYTES / (1024 * 1024))} MB 上限`);
  }
  const head = await file.slice(0, 12).arrayBuffer();
  const signature = new TextDecoder().decode(head.slice(0, 8));
  if (![MAGIC_V2, MAGIC_LEGACY, MAGIC_STYLED].includes(signature)) {
    throw new Error("未知版本或签名损坏，仅支持 TABR01 / 02 / 03");
  }
  const jsonLen = new DataView(head).getUint32(8, false);
  if (jsonLen <= 0 || jsonLen > LIMITS.MAX_HEADER || file.size < 12 + jsonLen) {
    throw new Error("清单长度 " + jsonLen + " B，应为 1 至 32768 B，且文件不得截断");
  }

  let data;
  try {
    data = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(await file.slice(12, 12 + jsonLen).arrayBuffer()));
  } catch {
    throw new Error("JSON 作品清单解析失败");
  }

  checkManifest(data, signature);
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

