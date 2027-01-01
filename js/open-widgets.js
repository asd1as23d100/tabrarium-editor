/**
 * open-widgets.js
 * Tabrarium Theme Studio — Open Composable Widget Authoring & Safe Sandbox Runtime
 *
 * Principles:
 * 1) Universal declarative primitives (box, text, badge, icon, shape, image, date, list, button)
 *    powering arbitrary creator widgets (e.g.《青山入诗》366-poem slip &《学林课表》course calendar)
 *    without hardcoding per-widget logic or executing arbitrary HTML/JS.
 * 2) 100% offline-ready structured datasets (MM-DD 366-day lookup, weekday/date filtering, rotation, fallback).
 * 3) Strict security & capacity guardrails: zero eval, zero third-party auto-requests, zero browser private data,
 *    allowlisted https:// external links only upon interactive sandbox confirmation.
 * 4) Explicit protocol honesty: clearly distinguishes Studio Prototype capabilities vs Tabrarium v0.17.4 (TABR02/03),
 *    supports external Handoff Contract JSON alignment, lossless .tabrariumproj persistence, and v0.17.4 downgrade compilation.
 */

import { buildPoems366Rows, buildTimetableRows } from "./sample-datasets.js?v=studio11";
import { isLightColor, computeExtensionBounds } from "./tabrarium-protocol.js?v=studio11";

export const DEFAULT_OPEN_CONTRACT = Object.freeze({
  specId: "tabrarium.open-widget.prototype.v1",
  handoffRef: "Start_Home_Page\\Tabrarium-CustomWidget-Handoff-20270101",
  status: "prototype",
  statusLabel: "独立原型规范（待主扩展能力合同定稿对齐）",
  hostBaseline: "Tabrarium v0.17.4 (TABR02 / TABR03)",
  slots: ["free", "today", "time", "classic_calendar"],
  elements: ["box", "text", "badge", "icon", "shape", "image", "date", "list", "button"],
  actions: ["none", "openUrl", "switchView", "toggleExpand", "selectDate", "selectItem"],
  quotas: {
    MAX_OPEN_WIDGETS: 6,
    MAX_ELEMENTS_PER_WIDGET: 28,
    MAX_TREE_DEPTH: 3,
    MAX_DATASETS_PER_WIDGET: 2,
    MAX_ROWS_PER_DATASET: 400,
    MAX_COLS_PER_DATASET: 12,
    MAX_CELL_CHARS: 240,
    MAX_INLINE_IMAGE_BYTES: 196608,
    MAX_TOTAL_PAYLOAD_BYTES: 524288,
    MAX_URL_CHARS: 512,
  },
});

let activeContract = structuredClone(DEFAULT_OPEN_CONTRACT);

export function getActiveOpenContract() {
  return activeContract;
}

export function applyHandoffContractJson(rawJson) {
  const parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("能力合同必须为 JSON 对象");
  }
  const next = structuredClone(DEFAULT_OPEN_CONTRACT);
  if (typeof parsed.specId === "string" && parsed.specId.trim()) next.specId = parsed.specId.trim().slice(0, 64);
  if (typeof parsed.version === "string" && parsed.version.trim()) next.specId = `${next.specId}@${parsed.version.trim().slice(0, 24)}`;
  next.status = parsed.status === "final" ? "final" : "handoff-aligned";
  next.statusLabel =
    parsed.status === "final"
      ? `已对齐主扩展定稿合同 (${next.specId})`
      : `已载入外部交接合同 (${next.specId})`;
  if (Array.isArray(parsed.slots) && parsed.slots.length) {
    next.slots = ["free", ...parsed.slots.filter((s) => typeof s === "string" && /^[a-z0-9_-]{1,32}$/i.test(s))];
  }
  if (Array.isArray(parsed.elements) && parsed.elements.length) {
    next.elements = parsed.elements.filter((s) => DEFAULT_OPEN_CONTRACT.elements.includes(s));
  }
  if (Array.isArray(parsed.actions) && parsed.actions.length) {
    next.actions = ["none", ...parsed.actions.filter((s) => DEFAULT_OPEN_CONTRACT.actions.includes(s))];
  }
  if (parsed.quotas && typeof parsed.quotas === "object") {
    for (const k of Object.keys(next.quotas)) {
      const v = Number(parsed.quotas[k]);
      if (Number.isInteger(v) && v > 0 && v <= next.quotas[k] * 4) next.quotas[k] = v;
    }
  }
  activeContract = next;
  return activeContract;
}

export const SLOT_SPECS = {
  free: { label: "自由放置（独立坐标与尺寸）", replacesPart: null, hostSupport: "prototype" },
  today: { label: "替换桌面「原生日期」槽位 (today)", replacesPart: "today", hostSupport: "prototype-slot" },
  time: { label: "替换桌面「原生时钟」槽位 (time)", replacesPart: "time", hostSupport: "prototype-slot" },
  classic_calendar: { label: "替换「经典常显月历」槽位", replacesPart: "classic_calendar", hostSupport: "prototype-slot" },
};

export const ELEMENT_LABELS = {
  box: "容器分组 (Box)",
  text: "动态文字 (Text)",
  badge: "标签/印章 (Badge)",
  icon: "安全图标 (Icon)",
  shape: "形状/分割线 (Shape)",
  image: "本地小图/纹样 (Image)",
  date: "日期/周月历 (Date)",
  list: "数据重复列表 (List)",
  button: "交互按钮 (Button)",
};

export const ACTION_LABELS = {
  none: "无动作",
  openUrl: "打开安全外链 (https://)",
  switchView: "切换组件视图",
  toggleExpand: "展开 / 收起详情区",
  selectDate: "跳转选定日期",
  selectItem: "选中列表项查看详情",
};

export const VISIBILITY_RULES = {
  always: "始终显示",
  viewIs: "当前视图等于指定值",
  expanded: "详情状态为「已展开」",
  collapsed: "详情状态为「已收起」",
  hasSelectedItem: "已选中列表记录",
  hasRecords: "主数据集存在匹配记录",
  emptyRecords: "主数据集为空或无匹配",
};

/* ---------- Curated Safe Vector Icon Paths (Zero External Requests) ---------- */
const SAFE_ICONS = {
  poem: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h6M9 11h4"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2.5"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  link: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/></svg>`,
  chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`,
  bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>`,
};

export const SAFE_ICON_KEYS = Object.keys(SAFE_ICONS);

const BUILTIN_MOTIF_SVGS = {
  "builtin:mountains": `<svg viewBox="0 0 320 72" preserveAspectRatio="none" aria-hidden="true" style="width:100%;height:100%;display:block;"><defs><linearGradient id="owMtn" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity="0.28"/><stop offset="100%" stop-color="currentColor" stop-opacity="0.05"/></linearGradient></defs><path fill="url(#owMtn)" d="M0 72V44l42-18 36 15 54-27 46 24 52-21 44 20 46-13v48z"/><path fill="currentColor" fill-opacity="0.14" d="M0 72V54l60-16 48 14 58-22 62 20 92-18v40z"/></svg>`,
  "builtin:grid": `<svg viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden="true" style="width:100%;height:100%;display:block;"><path stroke="currentColor" stroke-opacity="0.18" stroke-width="1" d="M0 15h240M0 30h240M0 45h240M40 0v60M80 0v60M120 0v60M160 0v60M200 0v60"/></svg>`,
};

const HEX_RE = /^#[a-f0-9]{6}$/i;
const CTRL_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]/;
const WEEKDAY_CN = ["", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"];
const WEEKDAY_SHORT = ["", "周一", "周二", "周三", "周四", "周五", "周六", "周日"];

let uidCounter = 1;
export function makeUid(prefix = "el") {
  return `${prefix}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}`;
}

/* ---------- Date & Leap-Year Deterministic Helpers ---------- */
export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function describeDate(dateObj) {
  const d = dateObj instanceof Date && Number.isFinite(dateObj.getTime()) ? dateObj : new Date();
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hour = d.getHours();
  const minute = d.getMinutes();
  const weekday = d.getDay() || 7; // 1 = Mon .. 7 = Sun
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  const mmdd = `${mm}-${dd}`;
  const iso = `${year}-${mm}-${dd}`;
  const leap = isLeapYear(year);
  const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000) + 1;
  const totalDays = leap ? 366 : 365;
  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday,
    weekdayCn: WEEKDAY_CN[weekday],
    weekdayShort: WEEKDAY_SHORT[weekday],
    mm,
    dd,
    mmdd,
    iso,
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    cnDate: `${month}月${day}日`,
    cnFull: `${month}月${day}日 ${WEEKDAY_CN[weekday]}`,
    isLeapYear: leap,
    isLeapDay: mmdd === "02-29",
    dayOfYear,
    totalDays,
    dayPercent: Math.floor(((hour * 60 + minute) * 100) / 1440),
    yearPercent: Math.floor(((dayOfYear - 1) * 100) / totalDays),
  };
}

/* ---------- Safe URL Verification (Allowlist https:// Only) ---------- */
export function validateSafeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== "string") return { ok: false, reason: "链接不是文本" };
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: false, reason: "链接为空" };
  if (trimmed.length > activeContract.quotas.MAX_URL_CHARS) {
    return { ok: false, reason: `链接超过 ${activeContract.quotas.MAX_URL_CHARS} 字符上限` };
  }
  if (CTRL_RE.test(trimmed) || /[<>]/.test(trimmed)) {
    return { ok: false, reason: "链接包含非法控制符或尖括号" };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "URL 格式无效，必须为完整 https:// 网址" };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: `仅允许 https:// 安全外链（当前为 ${parsed.protocol}）` };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "安全外链禁止包含账号口令信息" };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "[::1]"
  ) {
    return { ok: false, reason: "禁止指向本机或内网地址" };
  }
  return { ok: true, url: parsed.href, hostname: parsed.hostname };
}

/* ---------- Safe Bounded Template & Condition Evaluator (Zero eval/Function) ---------- */
function resolvePath(ctx, rawPath) {
  const path = rawPath.trim();
  if (!path) return "";
  if (/^'([^']*)'$/.test(path)) return path.slice(1, -1);
  if (/^"([^"]*)"$/.test(path)) return path.slice(1, -1);
  if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
  if (path === "true") return true;
  if (path === "false") return false;

  const parts = path.split(".");
  if (parts.length > 4) return "";
  let cur = ctx;
  for (const seg of parts) {
    if (!seg || seg === "__proto__" || seg === "constructor" || seg === "prototype") return "";
    if (cur == null || typeof cur !== "object" || !Object.hasOwn(cur, seg)) return "";
    cur = cur[seg];
  }
  return cur ?? "";
}

function stressValueIfNeeded(val, path, sim) {
  if (!sim?.longestText) return val;
  if (typeof val !== "string" || !val) return val;
  if (path.startsWith("now.") || path.startsWith("selectedDate.") || path.includes("url")) return val;
  const targetLen = path.includes("tag") || path.includes("slot") ? 12 : path.includes("line") ? 56 : 36;
  if (val.length >= targetLen) return val;
  const padUnit = " · 青山云雨长风万里极限排版压力测试";
  let out = val;
  while (out.length < targetLen) out += padUnit;
  return out.slice(0, targetLen);
}

/**
 * Evaluates declarative `{{ ... }}` templates safely:
 * - `{{record.line || '默认回退诗句'}}`
 * - `{{now.hour < 12 ? '早安' : '日安'}}`
 * - `{{state.activeView == 'week' ? '周视图' : '月历'}}`
 */
export function evaluateTemplate(template, ctx) {
  if (typeof template !== "string") return "";
  if (!template.includes("{{") && !template.includes("}}")) return template;

  const output = template.replace(/\{\{([^{}]{1,220})\}\}/g, (_, exprRaw) => {
    const expr = exprRaw.trim();

    // 1. Ternary condition: left op right ? branchA : branchB
    const tern = /^([a-zA-Z0-9_.]+)\s*(==|!=|>=|<=|>|<)\s*('[^']*'|"[^"]*"|-?\d+(?:\.\d+)?|true|false|[a-zA-Z0-9_.]+)\s*\?\s*('[^']*'|"[^"]*"|[a-zA-Z0-9_.]+)\s*:\s*('[^']*'|"[^"]*"|[a-zA-Z0-9_.]+)$/.exec(
      expr
    );
    if (tern) {
      const left = resolvePath(ctx, tern[1]);
      const right = resolvePath(ctx, tern[3]);
      const op = tern[2];
      let pass = false;
      if (op === "==") pass = String(left) === String(right);
      else if (op === "!=") pass = String(left) !== String(right);
      else {
        const ln = Number(left);
        const rn = Number(right);
        if (!Number.isFinite(ln) || !Number.isFinite(rn)) {
          throw new Error(`条件比较「${tern[1]} ${op} ${tern[3]}」两侧需为数字`);
        }
        if (op === ">=") pass = ln >= rn;
        else if (op === "<=") pass = ln <= rn;
        else if (op === ">") pass = ln > rn;
        else if (op === "<") pass = ln < rn;
      }
      const chosen = resolvePath(ctx, pass ? tern[4] : tern[5]);
      return String(stressValueIfNeeded(chosen, pass ? tern[4] : tern[5], ctx.sim) ?? "");
    }

    // 2. Fallback pipeline: pathA || pathB || 'fallback'
    if (expr.includes("||")) {
      const branches = expr.split("||").map((s) => s.trim());
      if (branches.length > 4) throw new Error("回退链最多支持 4 级 ||");
      for (const b of branches) {
        if (!/^('[^']*'|"[^"]*"|-?\d+|[a-zA-Z0-9_.]+)$/.test(b)) {
          throw new Error(`表达式片段「${b}」语法不受支持`);
        }
        const v = resolvePath(ctx, b);
        if (v !== "" && v !== null && v !== undefined && v !== false) {
          return String(stressValueIfNeeded(v, b, ctx.sim));
        }
      }
      return "";
    }

    // 3. Simple variable lookup
    if (!/^('[^']*'|"[^"]*"|-?\d+|[a-zA-Z0-9_.]+)$/.test(expr)) {
      throw new Error(`不支持的表达式语法「${expr}」`);
    }
    const val = resolvePath(ctx, expr);
    return String(stressValueIfNeeded(val, expr, ctx.sim) ?? "");
  });

  if (output.includes("{{") || output.includes("}}")) {
    throw new Error("请配对闭合双花括号 {{ 与 }}");
  }
  return output;
}

export function checkVisibilityRule(rule, ctx) {
  if (!rule || !rule.kind || rule.kind === "always") return true;
  if (rule.kind === "viewIs") return String(ctx.state?.activeView || "") === String(rule.value || "");
  if (rule.kind === "expanded") return Boolean(ctx.state?.expanded);
  if (rule.kind === "collapsed") return !ctx.state?.expanded;
  if (rule.kind === "hasSelectedItem") return Boolean(ctx.selectedItem && Object.keys(ctx.selectedItem).length > 0);
  if (rule.kind === "hasRecords") return Number(ctx.recordCount || 0) > 0;
  if (rule.kind === "emptyRecords") return Number(ctx.recordCount || 0) === 0;
  return true;
}

/* ---------- Dataset Query Engine (Offline Deterministic) ---------- */
export function queryWidgetDataset(dataset, filterMode, evalDates, sim = {}) {
  if (!dataset || !Array.isArray(dataset.rows) || sim?.emptyData) {
    return { rows: [], primary: dataset?.fallback && !sim?.emptyData ? dataset.fallback : {} };
  }
  const allRows = dataset.rows;
  const target = evalDates.selectedDate || evalDates.now;
  let matched = [];

  const mode = filterMode || dataset.queryMode || "all";
  if (mode === "mmdd" || mode === "selectedMmdd") {
    const keyField = dataset.keyField || "mmdd";
    matched = allRows.filter((r) => String(r?.[keyField] || "").trim() === target.mmdd);
    // Common-year safety fallback if dataset lacks exact MM-DD
    if (!matched.length && target.mmdd === "02-29") {
      matched = allRows.filter((r) => String(r?.[keyField] || "").trim() === "02-28");
    }
  } else if (mode === "weekday" || mode === "selectedWeekday") {
    const wf = dataset.keyField || "weekday";
    matched = allRows.filter((r) => {
      const v = String(r?.[wf] ?? "").trim();
      return (
        v === String(target.weekday) ||
        v === target.weekdayShort ||
        v === target.weekdayCn
      );
    });
  } else if (mode === "isoDate" || mode === "selectedIso") {
    const df = dataset.keyField || "date";
    matched = allRows.filter((r) => String(r?.[df] || "").trim() === target.iso);
  } else if (mode === "rotation") {
    if (allRows.length) {
      matched = [allRows[(target.dayOfYear - 1) % allRows.length]];
    }
  } else {
    matched = allRows;
  }

  const primary = matched[0] || dataset.fallback || {};
  return { rows: matched, primary };
}

/* ---------- Style Resolution: Global Theme vs Independent Widget Style ---------- */
export function resolveWidgetTokens(widget, themeSkin) {
  const indep = widget.style || {};
  if (widget.styleMode === "inherit" && themeSkin) {
    return {
      paper: themeSkin.panel || "#0f172a",
      ink: themeSkin.text || "#f8fafc",
      accent: themeSkin.accent || "#7dd3fc",
      rim: themeSkin.rim || "#60a5fa",
      alpha: indep.alpha ?? 76,
      blur: indep.blur ?? 18,
      radius: indep.radius ?? themeSkin.radius ?? 18,
      padding: indep.padding ?? 14,
      font: indep.font === "inherit" || !indep.font ? (themeSkin.font === "serif" ? "serif" : themeSkin.font === "mono" ? "mono" : "sans") : indep.font,
      shadow: indep.shadow !== false,
    };
  }
  return {
    paper: HEX_RE.test(indep.paper) ? indep.paper : "#101b2d",
    ink: HEX_RE.test(indep.ink) ? indep.ink : "#f8fafc",
    accent: HEX_RE.test(indep.accent) ? indep.accent : "#f59e0b",
    rim: HEX_RE.test(indep.rim) ? indep.rim : "#64748b",
    alpha: Number.isFinite(indep.alpha) ? indep.alpha : 78,
    blur: Number.isFinite(indep.blur) ? indep.blur : 16,
    radius: Number.isFinite(indep.radius) ? indep.radius : 18,
    padding: Number.isFinite(indep.padding) ? indep.padding : 14,
    font: indep.font && indep.font !== "inherit" ? indep.font : "sans",
    shadow: indep.shadow !== false,
  };
}

function resolveColorToken(token, resolvedTokens) {
  if (!token || token === "@widget.ink") return resolvedTokens.ink;
  if (token === "@widget.muted") return `color-mix(in srgb, ${resolvedTokens.ink} 68%, transparent)`;
  if (token === "@widget.accent") return resolvedTokens.accent;
  if (token === "@widget.rim") return `color-mix(in srgb, ${resolvedTokens.rim} 38%, transparent)`;
  if (token === "@widget.surfaceSoft") {
    return isLightColor(resolvedTokens.paper) ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.08)";
  }
  if (HEX_RE.test(token)) return token;
  return resolvedTokens.ink;
}

/* ---------- Element Traversal Helpers ---------- */
export function flattenElements(elements = [], depth = 1, acc = []) {
  for (const el of elements) {
    if (!el || typeof el !== "object") continue;
    acc.push({ el, depth });
    if (el.type === "box" && Array.isArray(el.children)) {
      flattenElements(el.children, depth + 1, acc);
    }
  }
  return acc;
}

export function findElementById(elements = [], id) {
  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (el.id === id) return { el, parentList: elements, index: i };
    if (el.type === "box" && Array.isArray(el.children)) {
      const found = findElementById(el.children, id);
      if (found) return found;
    }
  }
  return null;
}

/* ---------- DOM Renderer (Safe DOM Construction Only, Edit vs Interactive Mode) ---------- */
export function renderOpenWidgetDOM({
  widget,
  widgetIdx,
  isSelectedWidget,
  selectedElementId,
  themeSkin,
  runtimeState,
  sim,
  canvasMode, // "edit" | "interact"
  onSelectElement,
  onTriggerAction,
}) {
  const nowDate = sim?.now instanceof Date ? sim.now : new Date();
  const nowInfo = describeDate(nowDate);
  const selIso = runtimeState?.selectedDateIso;
  const selDateObj = selIso ? new Date(`${selIso}T12:00:00`) : nowDate;
  const selectedDateInfo = describeDate(Number.isFinite(selDateObj.getTime()) ? selDateObj : nowDate);

  const primaryDs = widget.datasets?.[0] || null;
  const primaryQuery = queryWidgetDataset(primaryDs, primaryDs?.queryMode, { now: nowInfo, selectedDate: selectedDateInfo }, sim);
  const activeView = runtimeState?.activeView || widget.defaultView || "default";
  const expanded = Boolean(runtimeState?.expanded);

  let selectedItem = null;
  if (runtimeState?.selectedItemId && primaryQuery.rows.length) {
    selectedItem =
      primaryQuery.rows.find((r, i) => (r.id || String(i)) === runtimeState.selectedItemId) || null;
  }

  const baseCtx = {
    now: nowInfo,
    selectedDate: selectedDateInfo,
    state: { activeView, expanded },
    record: primaryQuery.primary || {},
    selectedItem: selectedItem || {},
    recordCount: primaryQuery.rows.length,
    sim: sim || {},
  };

  const tokens = resolveWidgetTokens(widget, themeSkin);
  const root = document.createElement("article");
  root.className = `ow-card${isSelectedWidget ? " is-selected" : ""}${canvasMode === "interact" ? " is-interactive" : " is-editing"}`;
  root.dataset.owId = widget.id;
  root.dataset.slot = widget.slot || "free";

  const fontStack = {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
    serif: '"Songti SC", "Noto Serif SC", "STSong", Georgia, serif',
    mono: 'ui-monospace, "SF Mono", Consolas, monospace',
  };

  const alphaPct = Math.max(0, Math.min(100, tokens.alpha));
  root.style.setProperty("--ow-paper", tokens.paper);
  root.style.setProperty("--ow-ink", tokens.ink);
  root.style.setProperty("--ow-accent", tokens.accent);
  root.style.setProperty("--ow-rim", tokens.rim);
  root.style.setProperty("--ow-bg", `color-mix(in srgb, ${tokens.paper} ${alphaPct}%, transparent)`);
  root.style.setProperty("--ow-blur", `${tokens.blur}px`);
  root.style.setProperty("--ow-radius", `${tokens.radius}px`);
  root.style.setProperty("--ow-pad", `${tokens.padding}px`);
  root.style.fontFamily = fontStack[tokens.font] || fontStack.sans;
  root.style.color = tokens.ink;
  root.style.zIndex = String(12 + (Number(widget.zIndex) || widgetIdx));
  if (!tokens.shadow) root.style.boxShadow = "none";

  // Width & scale
  const widthCqw = Math.max(14, Math.min(72, Number(widget.width) || 28));
  root.style.width = `${widthCqw}cqw`;
  if (widget.minHeight > 0) {
    root.style.minHeight = `${Math.min(70, Number(widget.minHeight))}cqh`;
  }

  // Prototype host badge (visible on hover in edit mode so creators always know host status)
  const metaBadge = document.createElement("div");
  metaBadge.className = "ow-proto-pill";
  metaBadge.textContent =
    widget.slot && widget.slot !== "free"
      ? `开放组件 · 槽位:${widget.slot}`
      : `开放组件 · 自由布局`;
  root.appendChild(metaBadge);

  function bindNodeBehavior(dom, el, itemCtx = null) {
    dom.dataset.elId = el.id;
    if (isSelectedWidget && selectedElementId === el.id && canvasMode === "edit") {
      dom.classList.add("is-el-selected");
    }

    const hasAction = el.action && el.action.type && el.action.type !== "none";
    if (hasAction && canvasMode === "interact") {
      dom.classList.add("ow-clickable");
      dom.tabIndex = 0;
    }

    dom.addEventListener("click", (ev) => {
      if (canvasMode === "edit") {
        ev.stopPropagation();
        onSelectElement?.(widgetIdx, el.id);
        return;
      }
      if (hasAction) {
        ev.stopPropagation();
        onTriggerAction?.(widget, el.action, itemCtx || baseCtx);
      }
    });
  }

  function buildElementNode(el, ctx) {
    if (!checkVisibilityRule(el.visibleWhen, ctx)) return null;

    if (el.type === "box") {
      const box = document.createElement("div");
      box.className = `ow-el ow-box ow-dir-${el.direction || "column"}`;
      if (el.direction === "grid") {
        box.style.gridTemplateColumns = `repeat(${Math.max(2, Math.min(4, Number(el.gridCols) || 2))}, minmax(0, 1fr))`;
      }
      box.style.gap = `${Math.max(0, Math.min(24, Number(el.gap ?? 8)))}px`;
      if (el.align === "center") box.style.alignItems = "center";
      else if (el.align === "start") box.style.alignItems = "flex-start";
      else if (el.align === "end") box.style.alignItems = "flex-end";
      else if (el.align === "between") {
        box.style.alignItems = "center";
        box.style.justifyContent = "space-between";
      }
      if (el.padding) box.style.padding = `${Math.min(24, Number(el.padding))}px`;
      if (el.bg) {
        box.style.background = resolveColorToken(el.bg, tokens);
        box.style.borderRadius = `${Number(el.radius ?? 10)}px`;
      }
      if (el.border) {
        box.style.border = `1px solid ${resolveColorToken("@widget.rim", tokens)}`;
        box.style.borderRadius = `${Number(el.radius ?? 10)}px`;
      }
      for (const child of el.children || []) {
        const childDom = buildElementNode(child, ctx);
        if (childDom) box.appendChild(childDom);
      }
      bindNodeBehavior(box, el, ctx);
      return box;
    }

    if (el.type === "text") {
      const p = document.createElement("div");
      p.className = `ow-el ow-text${el.writingMode === "vertical" ? " is-vertical" : ""}`;
      let rendered = "";
      try {
        rendered = evaluateTemplate(el.tpl || "", ctx);
      } catch (err) {
        rendered = `[表达式错误: ${err.message}]`;
        p.classList.add("is-expr-err");
      }
      p.textContent = rendered;
      const sz = Math.max(10, Math.min(44, Number(el.size) || 14));
      p.style.fontSize = `calc(${(sz / 13.5).toFixed(3)} * 1.05cqw)`;
      p.style.fontWeight = el.weight === "bold" ? "700" : el.weight === "medium" ? "600" : "400";
      p.style.color = resolveColorToken(el.color, tokens);
      p.style.textAlign = el.align || "left";
      if (el.font && el.font !== "inherit" && fontStack[el.font]) {
        p.style.fontFamily = fontStack[el.font];
      }
      if (el.letterSpacing) p.style.letterSpacing = `${Number(el.letterSpacing)}px`;
      if (el.maxLines && el.writingMode !== "vertical") {
        p.style.display = "-webkit-box";
        p.style.webkitBoxOrient = "vertical";
        p.style.webkitLineClamp = String(Math.max(1, Math.min(6, Number(el.maxLines))));
        p.style.overflow = "hidden";
      }
      bindNodeBehavior(p, el, ctx);
      return p;
    }

    if (el.type === "badge") {
      const sp = document.createElement("span");
      const variant = el.variant || "pill";
      sp.className = `ow-el ow-badge is-${variant}`;
      let txt = "";
      try {
        txt = evaluateTemplate(el.tpl || "标签", ctx);
      } catch {
        txt = el.tpl || "";
      }
      sp.textContent = txt;
      const col = resolveColorToken(el.color || "@widget.accent", tokens);
      sp.style.setProperty("--badge-col", col);
      bindNodeBehavior(sp, el, ctx);
      return sp;
    }

    if (el.type === "icon") {
      const ic = document.createElement("span");
      ic.className = "ow-el ow-icon";
      const key = SAFE_ICONS[el.icon] ? el.icon : "sparkle";
      ic.innerHTML = SAFE_ICONS[key];
      const sz = Math.max(12, Math.min(30, Number(el.size) || 16));
      ic.style.width = `${sz}px`;
      ic.style.height = `${sz}px`;
      ic.style.color = resolveColorToken(el.color || "@widget.accent", tokens);
      bindNodeBehavior(ic, el, ctx);
      return ic;
    }

    if (el.type === "shape") {
      const sh = document.createElement("div");
      const kind = el.kind || "divider";
      sh.className = `ow-el ow-shape is-${kind}`;
      const col = resolveColorToken(el.color || "@widget.rim", tokens);
      if (kind === "divider" || kind === "bar") {
        sh.style.height = `${Math.max(1, Math.min(8, Number(el.thickness) || 1))}px`;
        sh.style.width = `${Math.max(15, Math.min(100, Number(el.lengthPct) || 100))}%`;
        sh.style.background = col;
      } else {
        const d = Math.max(6, Math.min(28, Number(el.thickness) || 10));
        sh.style.width = `${d}px`;
        sh.style.height = `${d}px`;
        if (kind === "ring") sh.style.border = `2px solid ${col}`;
        else sh.style.background = col;
      }
      bindNodeBehavior(sh, el, ctx);
      return sh;
    }

    if (el.type === "image") {
      const wrap = document.createElement("div");
      wrap.className = "ow-el ow-image";
      wrap.style.height = `${Math.max(24, Math.min(180, Number(el.height) || 54))}px`;
      wrap.style.borderRadius = `${Math.max(0, Math.min(24, Number(el.radius) || 10))}px`;
      const src = String(el.src || "builtin:mountains");
      if (BUILTIN_MOTIF_SVGS[src]) {
        wrap.innerHTML = BUILTIN_MOTIF_SVGS[src];
        wrap.style.color = resolveColorToken(el.color || "@widget.accent", tokens);
      } else if (/^data:image\/(png|jpeg|webp|gif);base64,/i.test(src)) {
        const img = document.createElement("img");
        img.src = src;
        img.alt = el.alt || "组件装饰图";
        img.style.objectFit = el.fit === "contain" ? "contain" : "cover";
        wrap.appendChild(img);
      } else {
        wrap.textContent = "仅支持本地内嵌图片或内置纹样";
      }
      bindNodeBehavior(wrap, el, ctx);
      return wrap;
    }

    if (el.type === "button") {
      const btn = document.createElement("button");
      btn.type = "button";
      const isTabActive = el.activeViewMatch && ctx.state?.activeView === el.activeViewMatch;
      btn.className = `ow-el ow-btn is-${el.variant || "soft"}${isTabActive ? " is-active" : ""}`;
      if (el.icon && SAFE_ICONS[el.icon]) {
        const ic = document.createElement("span");
        ic.className = "ow-btn-ic";
        ic.innerHTML = SAFE_ICONS[el.icon];
        btn.appendChild(ic);
      }
      const lbl = document.createElement("span");
      try {
        lbl.textContent = evaluateTemplate(el.tpl || "按钮", ctx);
      } catch {
        lbl.textContent = el.tpl || "按钮";
      }
      btn.appendChild(lbl);
      bindNodeBehavior(btn, el, ctx);
      return btn;
    }

    if (el.type === "date") {
      const wrap = document.createElement("div");
      const mode = el.mode || "inline";
      wrap.className = `ow-el ow-date is-${mode}`;
      const markerDs = widget.datasets?.find((d) => d.id === el.markerDatasetId) || primaryDs;

      if (mode === "inline") {
        const fmt = el.format || "cnFull";
        const dInfo = ctx.selectedDate;
        wrap.textContent =
          fmt === "iso"
            ? `${dInfo.iso} · ${dInfo.weekdayShort}`
            : fmt === "mmddWeek"
            ? `${dInfo.mm}月${dInfo.dd}日 · ${dInfo.weekdayShort}${dInfo.isLeapDay ? " · 闰日" : ""}`
            : `${dInfo.cnFull}${dInfo.isLeapDay ? " · 闰二月廿九" : ""}`;
      } else if (mode === "weekStrip") {
        const sel = new Date(`${ctx.selectedDate.iso}T12:00:00`);
        const wd = sel.getDay() || 7;
        const monday = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() - (wd - 1));
        for (let i = 0; i < 7; i++) {
          const cellDate = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
          const info = describeDate(cellDate);
          const cell = document.createElement("button");
          cell.type = "button";
          const isSelected = info.iso === ctx.selectedDate.iso;
          const isToday = info.iso === ctx.now.iso;
          cell.className = `ow-week-cell${isSelected ? " is-sel" : ""}${isToday ? " is-today" : ""}`;

          const hasData =
            !sim?.emptyData &&
            markerDs &&
            queryWidgetDataset(markerDs, markerDs.queryMode || "weekday", { now: ctx.now, selectedDate: info }, sim).rows.length > 0;

          const wSpan = document.createElement("small");
          wSpan.textContent = ["一", "二", "三", "四", "五", "六", "日"][i];
          const dSpan = document.createElement("strong");
          dSpan.textContent = String(info.day);
          const dot = document.createElement("i");
          dot.className = `ow-day-dot${hasData ? " is-on" : ""}`;
          cell.append(wSpan, dSpan, dot);

          cell.addEventListener("click", (ev) => {
            if (canvasMode === "edit") {
              ev.stopPropagation();
              onSelectElement?.(widgetIdx, el.id);
              return;
            }
            ev.stopPropagation();
            onTriggerAction?.(widget, { type: "selectDate", iso: info.iso }, ctx);
          });
          wrap.appendChild(cell);
        }
      } else if (mode === "monthGrid") {
        const sel = new Date(`${ctx.selectedDate.iso}T12:00:00`);
        const year = sel.getFullYear();
        const month = sel.getMonth();
        const first = new Date(year, month, 1);
        const offset = (first.getDay() + 6) % 7;
        const start = new Date(year, month, 1 - offset);

        for (const h of ["一", "二", "三", "四", "五", "六", "日"]) {
          const hd = document.createElement("span");
          hd.className = "ow-mcal-head";
          hd.textContent = h;
          wrap.appendChild(hd);
        }

        for (let i = 0; i < 35; i++) {
          const cellDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
          const info = describeDate(cellDate);
          const inMonth = cellDate.getMonth() === month;
          const isSelected = info.iso === ctx.selectedDate.iso;
          const isToday = info.iso === ctx.now.iso;
          const hasData =
            inMonth &&
            !sim?.emptyData &&
            markerDs &&
            queryWidgetDataset(markerDs, markerDs.queryMode || "weekday", { now: ctx.now, selectedDate: info }, sim).rows.length > 0;

          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `ow-mcal-cell${!inMonth ? " is-muted" : ""}${isSelected ? " is-sel" : ""}${isToday ? " is-today" : ""}${hasData ? " has-dot" : ""}`;
          btn.textContent = String(info.day);
          btn.addEventListener("click", (ev) => {
            if (canvasMode === "edit") {
              ev.stopPropagation();
              onSelectElement?.(widgetIdx, el.id);
              return;
            }
            ev.stopPropagation();
            onTriggerAction?.(widget, { type: "selectDate", iso: info.iso }, ctx);
          });
          wrap.appendChild(btn);
        }
      }

      bindNodeBehavior(wrap, el, ctx);
      return wrap;
    }

    if (el.type === "list") {
      const listWrap = document.createElement("div");
      listWrap.className = "ow-el ow-list";
      const ds = widget.datasets?.find((d) => d.id === el.datasetId) || primaryDs;
      const q = queryWidgetDataset(ds, el.filterMode || ds?.queryMode, { now: ctx.now, selectedDate: ctx.selectedDate }, sim);
      const limit = Math.max(1, Math.min(12, Number(el.limit) || 5));
      const rows = q.rows.slice(0, limit);

      if (!rows.length) {
        const empty = document.createElement("div");
        empty.className = "ow-list-empty";
        empty.textContent = el.emptyText || "暂无记录";
        listWrap.appendChild(empty);
      } else {
        rows.forEach((row, rIdx) => {
          const itemId = row.id || String(rIdx);
          const itemEl = document.createElement("div");
          const isItemSelected = runtimeState?.selectedItemId === itemId;
          itemEl.className = `ow-list-row${el.selectable ? " is-selectable" : ""}${isItemSelected ? " is-active" : ""}`;
          const rowCtx = { ...ctx, item: row };

          const bar = document.createElement("span");
          bar.className = "ow-list-bar";

          const main = document.createElement("div");
          main.className = "ow-list-main";
          const title = document.createElement("strong");
          try {
            title.textContent = evaluateTemplate(el.primaryTpl || "{{item.title}}", rowCtx);
          } catch {
            title.textContent = el.primaryTpl || "";
          }
          main.appendChild(title);

          if (el.secondaryTpl) {
            const sub = document.createElement("small");
            try {
              sub.textContent = evaluateTemplate(el.secondaryTpl, rowCtx);
            } catch {
              sub.textContent = el.secondaryTpl;
            }
            main.appendChild(sub);
          }

          itemEl.append(bar, main);

          if (el.tagTpl) {
            const tagTxt = (() => {
              try {
                return evaluateTemplate(el.tagTpl, rowCtx);
              } catch {
                return "";
              }
            })();
            if (tagTxt) {
              const badge = document.createElement("span");
              badge.className = "ow-list-tag";
              badge.textContent = tagTxt;
              itemEl.appendChild(badge);
            }
          }

          if (el.selectable && canvasMode === "interact") {
            itemEl.tabIndex = 0;
            itemEl.addEventListener("click", (ev) => {
              ev.stopPropagation();
              onTriggerAction?.(widget, { type: "selectItem", itemId }, rowCtx);
            });
          }
          listWrap.appendChild(itemEl);
        });
      }

      bindNodeBehavior(listWrap, el, ctx);
      return listWrap;
    }

    return null;
  }

  const body = document.createElement("div");
  body.className = `ow-body ow-dir-${widget.layout?.direction || "column"}`;
  body.style.gap = `${Math.max(0, Math.min(24, Number(widget.layout?.gap ?? 8)))}px`;

  for (const el of widget.elements || []) {
    const dom = buildElementNode(el, baseCtx);
    if (dom) body.appendChild(dom);
  }
  root.appendChild(body);
  return root;
}

/* ---------- Comprehensive Open Widget Security & Quota Validation ---------- */
export function validateOpenWidgets(openWidgets = []) {
  const issues = [];
  const quotas = activeContract.quotas;
  if (!Array.isArray(openWidgets)) {
    return { ok: false, payloadBytes: 0, issues: ["openWidgets 必须为数组"] };
  }
  if (openWidgets.length > quotas.MAX_OPEN_WIDGETS) {
    issues.push(`开放组件数量超过上限（${openWidgets.length} / ${quotas.MAX_OPEN_WIDGETS}）`);
  }

  const payloadBytes = new TextEncoder().encode(JSON.stringify(openWidgets)).length;
  if (payloadBytes > quotas.MAX_TOTAL_PAYLOAD_BYTES) {
    issues.push(
      `开放组件与本地数据总体积 ${(payloadBytes / 1024).toFixed(1)} KB 超过 ${(quotas.MAX_TOTAL_PAYLOAD_BYTES / 1024).toFixed(0)} KB 上限`
    );
  }

  const usedSlots = new Set();
  const sampleCtx = {
    now: describeDate(new Date("2028-02-29T09:30:00")),
    selectedDate: describeDate(new Date("2028-02-29T09:30:00")),
    state: { activeView: "week", expanded: true },
    record: { line: "测试", meta: "测试", tag: "测试", note: "测试", url: "https://so.gushiwen.cn/" },
    selectedItem: { course: "测试", teacher: "测试", room: "测试", note: "测试" },
    item: { course: "测试", slot: "1-2节", time: "08:00", room: "101", tag: "必修", title: "测试" },
    recordCount: 1,
    sim: {},
  };

  openWidgets.forEach((w, idx) => {
    const prefix = `开放组件[${idx + 1}「${w?.name || "未命名"}」]`;
    if (!w || typeof w !== "object") {
      issues.push(`${prefix} 结构无效`);
      return;
    }
    if (!w.name || typeof w.name !== "string" || w.name.length > 40 || CTRL_RE.test(w.name)) {
      issues.push(`${prefix} 名称需为 1..40 字符且不含控制符`);
    }
    const slot = w.slot || "free";
    if (!activeContract.slots.includes(slot)) {
      issues.push(`${prefix} 槽位「${slot}」不在宿主允许列表内`);
    }
    if (slot !== "free") {
      if (usedSlots.has(slot)) issues.push(`${prefix} 重复占用了唯一宿主槽位「${slot}」`);
      usedSlots.add(slot);
    }

    // Datasets check
    const datasets = w.datasets || [];
    if (datasets.length > quotas.MAX_DATASETS_PER_WIDGET) {
      issues.push(`${prefix} 数据集数量超过 ${quotas.MAX_DATASETS_PER_WIDGET} 个上限`);
    }
    datasets.forEach((ds, dIdx) => {
      const rows = ds?.rows || [];
      if (rows.length > quotas.MAX_ROWS_PER_DATASET) {
        issues.push(`${prefix} 数据集「${ds.name || dIdx + 1}」记录数 ${rows.length} 超过 ${quotas.MAX_ROWS_PER_DATASET} 条上限`);
      }
      rows.forEach((r, rIdx) => {
        const keys = Object.keys(r || {});
        if (keys.length > quotas.MAX_COLS_PER_DATASET) {
          issues.push(`${prefix} 数据集第 ${rIdx + 1} 行字段超过 ${quotas.MAX_COLS_PER_DATASET} 列`);
        }
        for (const k of keys) {
          const val = String(r[k] ?? "");
          if (val.length > quotas.MAX_CELL_CHARS) {
            issues.push(`${prefix} 数据集第 ${rIdx + 1} 行「${k}」超过 ${quotas.MAX_CELL_CHARS} 字符`);
          }
          if (k === "url" && val.trim()) {
            const urlCheck = validateSafeHttpsUrl(val);
            if (!urlCheck.ok) {
              issues.push(`${prefix} 数据集第 ${rIdx + 1} 行外链不安全：${urlCheck.reason}`);
            }
          }
        }
      });
    });

    // Element tree check
    const flat = flattenElements(w.elements || []);
    if (flat.length === 0) issues.push(`${prefix} 至少需要包含 1 个视觉元素`);
    if (flat.length > quotas.MAX_ELEMENTS_PER_WIDGET) {
      issues.push(`${prefix} 元素总数 ${flat.length} 超过 ${quotas.MAX_ELEMENTS_PER_WIDGET} 个上限`);
    }
    for (const { el, depth } of flat) {
      if (depth > quotas.MAX_TREE_DEPTH) {
        issues.push(`${prefix} 元素「${el.label || el.type}」嵌套层级 ${depth} 超过 ${quotas.MAX_TREE_DEPTH} 层上限`);
      }
      if (!activeContract.elements.includes(el.type)) {
        issues.push(`${prefix} 使用了未受支持的元素类型「${el.type}」`);
      }
      for (const tplField of ["tpl", "primaryTpl", "secondaryTpl", "tagTpl"]) {
        if (typeof el[tplField] === "string" && el[tplField]) {
          try {
            evaluateTemplate(el[tplField], sampleCtx);
          } catch (err) {
            issues.push(`${prefix} 元素「${el.label || el.type}」模板错误：${err.message}`);
          }
        }
      }
      if (el.type === "image" && el.src && !BUILTIN_MOTIF_SVGS[el.src]) {
        if (!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(el.src)) {
          issues.push(`${prefix} 图片元素禁止引用外部网络地址，仅支持本地内嵌图片或内置纹样`);
        } else if (el.src.length > quotas.MAX_INLINE_IMAGE_BYTES * 1.38) {
          issues.push(`${prefix} 内嵌图片体积超过 ${Math.round(quotas.MAX_INLINE_IMAGE_BYTES / 1024)} KB 上限`);
        }
      }
      if (el.action && el.action.type && el.action.type !== "none") {
        if (!activeContract.actions.includes(el.action.type)) {
          issues.push(`${prefix} 动作类型「${el.action.type}」不受宿主支持`);
        }
        if (el.action.type === "openUrl") {
          const rawUrl = String(el.action.urlTpl || "").trim();
          const resolved = rawUrl.includes("{{") ? evaluateTemplate(rawUrl, sampleCtx) : rawUrl;
          const check = validateSafeHttpsUrl(resolved);
          if (!check.ok) {
            issues.push(`${prefix} 元素「${el.label || el.type}」外链动作校验失败：${check.reason}`);
          }
        }
      }
    }
  });

  return {
    ok: issues.length === 0,
    payloadBytes,
    issues,
  };
}

/* ---------- Capability Matrix & v0.17.4 (TABR02/03) Downgrade Compiler ---------- */
export function buildCapabilityDiffReport(draft, openWidgets = []) {
  if (!openWidgets?.length) {
    return {
      hasOpenWidgets: false,
      targetBaseline: activeContract.hostBaseline,
      contractLabel: activeContract.statusLabel,
      rows: [],
      summary: "当前作品仅使用 Tabrarium v0.17.4 (TABR02/03) 已定稿标准能力，可直接无损导出 .tabrarium。",
    };
  }

  const rows = [];
  for (const w of openWidgets) {
    const flat = flattenElements(w.elements || []);
    const hasSlot = w.slot && w.slot !== "free";
    const totalRecords = (w.datasets || []).reduce((n, d) => n + (d.rows?.length || 0), 0);
    const actions = flat
      .map(({ el }) => el.action?.type)
      .filter((t) => t && t !== "none");
    const hasRepeaterOrCal = flat.some(({ el }) => el.type === "list" || (el.type === "date" && el.mode !== "inline"));

    if (hasSlot) {
      rows.push({
        widgetName: w.name,
        feature: `宿主槽位接管 (${w.slot})`,
        studioStatus: "Studio 原型已模拟",
        v0174Status: "v0.17.4 不支持槽位组件接管",
        downgradePlan:
          w.slot === "today"
            ? "兼容导出时自动关闭原生日期显示 (showDate='0')，并在原位放置降级兼容工坊卡"
            : w.slot === "time"
            ? "兼容导出时自动关闭原生时钟显示 (showClock='0')，并在原位放置降级兼容工坊卡"
            : "兼容导出时转为对应位置的桌面静态/基础表达式工坊卡",
      });
    }
    if (totalRecords > 0) {
      rows.push({
        widgetName: w.name,
        feature: `本地离线结构化数据集 (${totalRecords} 条记录)`,
        studioStatus: "完整离线保存 (.tabrariumproj)",
        v0174Status: "TABR02/03 清单上限 32KB 且禁止未知数据表字段",
        downgradePlan: "完整数据仅保存在 .tabrariumproj 工程与本机草稿；兼容 .tabrarium 导出仅保留当前采样快照文案（≤180字）",
      });
    }
    if (hasRepeaterOrCal || flat.length > 2) {
      rows.push({
        widgetName: w.name,
        feature: `自由组合视觉树 (${flat.length} 个元素${hasRepeaterOrCal ? " · 含周月历/列表" : ""})`,
        studioStatus: "完整多层级排版与主题样式分离",
        v0174Status: "v0.17.4 仅支持单层预定义工坊卡 (note/clock/days/date/progress)",
        downgradePlan: "兼容导出时折叠为 1 张合法的 note/date 兼容工坊卡（保留字色、底色、不透明度、字体与坐标）",
      });
    }
    if (actions.length > 0) {
      const uniq = [...new Set(actions)].map((a) => ACTION_LABELS[a] || a).join("、");
      rows.push({
        widgetName: w.name,
        feature: `受控交互行为 (${uniq})`,
        studioStatus: "交互预览沙盒可运行",
        v0174Status: "v0.17.4 工坊卡为纯展示卡片，无点击动作状态机",
        downgradePlan: "兼容导出时移除交互动作与外链，避免生成主扩展拒绝的未知字段",
      });
    }
  }

  return {
    hasOpenWidgets: true,
    targetBaseline: activeContract.hostBaseline,
    contractLabel: activeContract.statusLabel,
    rows,
    summary: `当前包含 ${openWidgets.length} 个开放式组件（属 Studio 原型规范，主扩展通用宿主定稿前 v0.17.4 无法运行动态数据表与交互）。请务必先「下载工程 (.tabrariumproj)」无损保存全部结构与数据；导出 .tabrarium 时将按下方规则安全降级为 v0.17.4 兼容格式。`,
  };
}

/**
 * Compiles a draft + openWidgets into a 100% strict TABR02/03-valid draft for v0.17.4 compatible export.
 * mode:
 * - "downgrade_cards": Compiles openWidgets into legal items[] cards (up to remaining 6-card quota) and hides replaced native slots.
 * - "appearance_only": Exports theme wallpaper/skin/layout + existing standard items[] without writing open widgets.
 */
export function compileCompatibleDraftForV0174(draft, openWidgets = [], mode = "downgrade_cards", simNow = new Date()) {
  const clean = structuredClone(draft);
  if (!openWidgets?.length || mode === "appearance_only") {
    return clean;
  }

  const skin = clean.look?.skin;
  const nowInfo = describeDate(simNow);
  clean.items = Array.isArray(clean.items) ? clean.items : [];

  for (const w of openWidgets) {
    const maxItems = clean.kind === "widget" ? 1 : 6;
    if (clean.items.length >= maxItems && !(clean.kind === "widget" && clean.items.length === 1)) break;

    const tokens = resolveWidgetTokens(w, skin);
    const ds = w.datasets?.[0];
    const q = queryWidgetDataset(ds, ds?.queryMode, { now: nowInfo, selectedDate: nowInfo }, {});
    const ctx = {
      now: nowInfo,
      selectedDate: nowInfo,
      state: { activeView: w.defaultView || "default", expanded: false },
      record: q.primary || {},
      selectedItem: {},
      recordCount: q.rows.length,
      sim: {},
    };

    // Build concise <= 180 char summary text from visible text elements or dataset primary record
    const snippets = [];
    for (const { el } of flattenElements(w.elements || [])) {
      if (el.type === "text" && el.tpl) {
        try {
          const val = evaluateTemplate(el.tpl, ctx).trim();
          if (val && !snippets.includes(val)) snippets.push(val);
        } catch {
          // ignore invalid expr during fallback snapshot
        }
      }
      if (snippets.length >= 2) break;
    }
    if (!snippets.length && q.rows.length) {
      const firstRow = q.rows[0];
      snippets.push(Object.values(firstRow).slice(0, 3).join(" · "));
    }

    let cardText = snippets.join(" · ").replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, " ").trim();
    if (!cardText) cardText = w.name || "{{today}}";
    // Prefix with live {{today}} when replacing the date slot so v0.17.4 still updates the date daily!
    if (w.slot === "today" && !cardText.includes("{{today}}")) {
      const prefix = "{{today}} · ";
      cardText = prefix + cardText.slice(0, 180 - prefix.length);
    } else {
      cardText = cardText.slice(0, 180);
    }

    let cardX = Number.isFinite(w.x) ? Math.max(0, Math.min(100, Number(w.x))) : 50;
    let cardY = Number.isFinite(w.y) ? Math.max(0, Math.min(100, Number(w.y))) : 50;

    if (clean.kind === "theme" && clean.look) {
      const bounds = computeExtensionBounds(clean.look.desktop || "bottom", clean.look.side || "left");
      if (w.slot === "today") {
        clean.look.showDate = "0";
        const todayPart = clean.look.parts?.find((p) => p.id === "today");
        if (todayPart) {
          cardX = Number(((bounds.left + todayPart.x * bounds.width) * 100).toFixed(1));
          cardY = Number(((bounds.top + todayPart.y * bounds.span) * 100).toFixed(1));
          todayPart.visible = false;
        } else {
          cardX = 50;
          cardY = 23.2;
        }
      } else if (w.slot === "time") {
        clean.look.showClock = "0";
        const timePart = clean.look.parts?.find((p) => p.id === "time");
        if (timePart) {
          cardX = Number(((bounds.left + timePart.x * bounds.width) * 100).toFixed(1));
          cardY = Number(((bounds.top + timePart.y * bounds.span) * 100).toFixed(1));
          timePart.visible = false;
        } else {
          cardX = 50;
          cardY = 14.5;
        }
      } else if (w.slot === "classic_calendar") {
        cardX = 29;
        cardY = 66;
      }
    }

    const usesLiveBrace = cardText.includes("{{today}}") || cardText.includes("{{time}}");
    const legacyCard = {
      type: "note",
      text: cardText,
      dynamic: usesLiveBrace,
      date: nowInfo.iso,
      ink: HEX_RE.test(tokens.ink) ? tokens.ink.toLowerCase() : "#f8fafc",
      paper: HEX_RE.test(tokens.paper) ? tokens.paper.toLowerCase() : "#0f172a",
      alpha: Math.max(0, Math.min(100, Math.round(tokens.alpha))),
      scale: Math.max(60, Math.min(180, Math.round(Number(w.scale) || 100))),
      x: cardX,
      y: cardY,
      style: tokens.radius >= 24 ? "pill" : tokens.radius <= 6 ? "tile" : "soft",
      font: ["sans", "serif", "mono"].includes(tokens.font) ? tokens.font : "sans",
      align: "left",
    };

    if (clean.kind === "widget") {
      clean.items = [legacyCard];
    } else {
      clean.items.push(legacyCard);
    }
  }

  return clean;
}

/* ---------- Built-in Archetype Builders (Same Composable Engine!) ---------- */

/**
 * Case 1:《青山入诗 · 366日古诗词诗签》
 * Replaces native desktop date slot ("today"), carries full 366-record offline poetry library (incl. 02-29 leap day),
 * displays date + weekday + seasonal seal + verse + dynasty/author/title, supports horizontal/vertical view & note toggle,
 * and safely opens gushiwen.cn upon click in interactive mode!
 */
export function createPoetrySlipOpenWidget() {
  const poems366 = buildPoems366Rows();
  return {
    id: makeUid("ow_poem"),
    archetype: "poetry_slip",
    name: "青山入诗 · 366日诗签",
    slot: "today",
    x: 50,
    y: 31,
    width: 34,
    minHeight: 0,
    scale: 100,
    zIndex: 2,
    styleMode: "independent",
    style: {
      paper: "#10202b",
      ink: "#f6f3eb",
      accent: "#e2b878",
      rim: "#88a9a6",
      alpha: 78,
      blur: 18,
      radius: 16,
      padding: 14,
      font: "serif",
      shadow: true,
    },
    defaultView: "card",
    layout: { direction: "column", gap: 8 },
    datasets: [
      {
        id: "ds_poems_366",
        name: "366日古诗词库（含闰日02-29）",
        queryMode: "mmdd",
        keyField: "mmdd",
        columns: ["mmdd", "line", "author", "dynasty", "title", "meta", "tag", "note", "url"],
        rows: poems366,
        fallback: {
          mmdd: "01-01",
          line: "青山一道同云雨，明月何曾是两乡。",
          author: "王昌龄",
          dynasty: "唐",
          title: "送柴侍御",
          meta: "唐 · 王昌龄《送柴侍御》",
          tag: "青山",
          note: "诗库空数据回退默认佳句",
          url: "https://so.gushiwen.cn/search.aspx?value=%E9%80%81%E6%9F%B4%E4%BE%8D%E5%BE%A1",
        },
      },
    ],
    elements: [
      {
        id: makeUid("box"),
        type: "box",
        label: "顶部日期与印章栏",
        direction: "row",
        align: "between",
        gap: 8,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
        children: [
          {
            id: makeUid("box"),
            type: "box",
            label: "公历日期组",
            direction: "row",
            align: "center",
            gap: 6,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
            children: [
              {
                id: makeUid("badge"),
                type: "badge",
                label: "时令朱砂章",
                tpl: "{{record.tag || '诗签'}}",
                variant: "seal",
                color: "#d9534f",
                visibleWhen: { kind: "always" },
                action: { type: "none" },
              },
              {
                id: makeUid("date"),
                type: "date",
                label: "当前日期与星期",
                mode: "inline",
                format: "cnFull",
                visibleWhen: { kind: "always" },
                action: { type: "none" },
              },
            ],
          },
          {
            id: makeUid("box"),
            type: "box",
            label: "诗笺操作组",
            direction: "row",
            align: "center",
            gap: 4,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
            children: [
              {
                id: makeUid("btn"),
                type: "button",
                label: "横笺切换",
                tpl: "横笺",
                variant: "tab",
                activeViewMatch: "card",
                visibleWhen: { kind: "always" },
                action: { type: "switchView", targetView: "card" },
              },
              {
                id: makeUid("btn"),
                type: "button",
                label: "古风竖笺切换",
                tpl: "竖笺",
                variant: "tab",
                activeViewMatch: "vertical",
                visibleWhen: { kind: "always" },
                action: { type: "switchView", targetView: "vertical" },
              },
              {
                id: makeUid("btn"),
                type: "button",
                label: "展开笺注",
                tpl: "{{state.expanded == true ? '收起' : '笺注'}}",
                variant: "ghost",
                visibleWhen: { kind: "always" },
                action: { type: "toggleExpand" },
              },
            ],
          },
        ],
      },
      {
        id: makeUid("shape"),
        type: "shape",
        label: "水墨细分割线",
        kind: "divider",
        thickness: 1,
        lengthPct: 100,
        color: "@widget.rim",
        visibleWhen: { kind: "always" },
        action: { type: "none" },
      },
      {
        id: makeUid("txt"),
        type: "text",
        label: "每日古诗词主句（横排）",
        tpl: "{{record.line || '青山一道同云雨，明月何曾是两乡。'}}",
        size: 17,
        weight: "bold",
        color: "@widget.ink",
        font: "serif",
        align: "center",
        maxLines: 3,
        letterSpacing: 1,
        writingMode: "horizontal",
        visibleWhen: { kind: "viewIs", value: "card" },
        action: {
          type: "openUrl",
          urlTpl: "{{record.url || 'https://so.gushiwen.cn/'}}",
        },
      },
      {
        id: makeUid("txt"),
        type: "text",
        label: "每日古诗词主句（竖排雅笺）",
        tpl: "{{record.line || '青山一道同云雨，明月何曾是两乡。'}}",
        size: 16,
        weight: "bold",
        color: "@widget.ink",
        font: "serif",
        align: "center",
        maxLines: 4,
        letterSpacing: 2,
        writingMode: "vertical",
        visibleWhen: { kind: "viewIs", value: "vertical" },
        action: {
          type: "openUrl",
          urlTpl: "{{record.url || 'https://so.gushiwen.cn/'}}",
        },
      },
      {
        id: makeUid("box"),
        type: "box",
        label: "作者篇名与外链栏",
        direction: "row",
        align: "between",
        gap: 8,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
        children: [
          {
            id: makeUid("txt"),
            type: "text",
            label: "朝代作者与篇名",
            tpl: "— {{record.meta || '唐 · 王昌龄《送柴侍御》'}}",
            size: 12,
            weight: "normal",
            color: "@widget.muted",
            font: "serif",
            align: "left",
            maxLines: 1,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
          },
          {
            id: makeUid("btn"),
            type: "button",
            label: "跳转古诗文网",
            tpl: "古诗文网",
            icon: "link",
            variant: "soft",
            visibleWhen: { kind: "always" },
            action: {
              type: "openUrl",
              urlTpl: "{{record.url || 'https://so.gushiwen.cn/'}}",
            },
          },
        ],
      },
      {
        id: makeUid("box"),
        type: "box",
        label: "可展开时令笺注区",
        direction: "column",
        gap: 4,
        padding: 9,
        bg: "@widget.surfaceSoft",
        radius: 10,
        border: true,
        visibleWhen: { kind: "expanded" },
        action: { type: "none" },
        children: [
          {
            id: makeUid("txt"),
            type: "text",
            label: "诗笺详情说明",
            tpl: "{{record.note || '今日诗签'}} · 全年366签第 {{now.dayOfYear}} 日{{selectedDate.isLeapYear == true ? '（闰年）' : ''}}",
            size: 11.5,
            weight: "normal",
            color: "@widget.ink",
            font: "sans",
            align: "left",
            maxLines: 3,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
          },
        ],
      },
    ],
  };
}

/**
 * Case 2:《学林课表 · 交互式课程表日历》
 * Built on the EXACT SAME declarative engine & element primitives:
 * Week strip + Month grid view toggle, date selection, filtered repeating course list,
 * empty-day fallback, and expandable course detail drawer!
 */
export function createCourseCalendarOpenWidget() {
  const courses = buildTimetableRows();
  return {
    id: makeUid("ow_course"),
    archetype: "course_calendar",
    name: "学林课表 · 课程表日历",
    slot: "free",
    x: 74,
    y: 52,
    width: 34,
    minHeight: 0,
    scale: 100,
    zIndex: 3,
    styleMode: "inherit",
    style: {
      paper: "#0f172a",
      ink: "#f8fafc",
      accent: "#38bdf8",
      rim: "#475569",
      alpha: 82,
      blur: 20,
      radius: 18,
      padding: 14,
      font: "sans",
      shadow: true,
    },
    defaultView: "week",
    layout: { direction: "column", gap: 9 },
    datasets: [
      {
        id: "ds_courses",
        name: "本地课程表数据",
        queryMode: "weekday",
        keyField: "weekday",
        columns: ["id", "weekday", "weekdayLabel", "slot", "time", "course", "room", "teacher", "tag", "note"],
        rows: courses,
        fallback: {},
      },
    ],
    elements: [
      {
        id: makeUid("box"),
        type: "box",
        label: "日历标题与视图切换栏",
        direction: "row",
        align: "between",
        gap: 6,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
        children: [
          {
            id: makeUid("box"),
            type: "box",
            label: "选定日期标题组",
            direction: "row",
            align: "center",
            gap: 6,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
            children: [
              {
                id: makeUid("ic"),
                type: "icon",
                label: "日历图标",
                icon: "calendar",
                size: 16,
                color: "@widget.accent",
                visibleWhen: { kind: "always" },
                action: { type: "none" },
              },
              {
                id: makeUid("txt"),
                type: "text",
                label: "当前选定日期",
                tpl: "{{selectedDate.cnDate}} · {{selectedDate.weekdayShort}}",
                size: 14,
                weight: "bold",
                color: "@widget.ink",
                font: "sans",
                align: "left",
                maxLines: 1,
                visibleWhen: { kind: "always" },
                action: { type: "none" },
              },
            ],
          },
          {
            id: makeUid("box"),
            type: "box",
            label: "周/月视图切换按钮组",
            direction: "row",
            align: "center",
            gap: 4,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
            children: [
              {
                id: makeUid("btn"),
                type: "button",
                label: "周视图按钮",
                tpl: "周历",
                variant: "tab",
                activeViewMatch: "week",
                visibleWhen: { kind: "always" },
                action: { type: "switchView", targetView: "week" },
              },
              {
                id: makeUid("btn"),
                type: "button",
                label: "月视图按钮",
                tpl: "月历",
                variant: "tab",
                activeViewMatch: "month",
                visibleWhen: { kind: "always" },
                action: { type: "switchView", targetView: "month" },
              },
              {
                id: makeUid("btn"),
                type: "button",
                label: "回到今天",
                tpl: "今",
                variant: "ghost",
                visibleWhen: { kind: "always" },
                action: { type: "selectDate", offsetDays: 0 },
              },
            ],
          },
        ],
      },
      {
        id: makeUid("date"),
        type: "date",
        label: "交互式七日周视图条",
        mode: "weekStrip",
        markerDatasetId: "ds_courses",
        visibleWhen: { kind: "viewIs", value: "week" },
        action: { type: "none" },
      },
      {
        id: makeUid("date"),
        type: "date",
        label: "交互式月历网格",
        mode: "monthGrid",
        markerDatasetId: "ds_courses",
        visibleWhen: { kind: "viewIs", value: "month" },
        action: { type: "none" },
      },
      {
        id: makeUid("list"),
        type: "list",
        label: "当日课程重复列表",
        datasetId: "ds_courses",
        filterMode: "selectedWeekday",
        limit: 4,
        primaryTpl: "{{item.course}}",
        secondaryTpl: "{{item.slot}} ({{item.time}}) · {{item.room}}",
        tagTpl: "{{item.tag}}",
        emptyText: "当日无课程安排 · 宜自主研习或放松休整",
        selectable: true,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
      },
      {
        id: makeUid("box"),
        type: "box",
        label: "选中课程详情面板",
        direction: "column",
        gap: 4,
        padding: 10,
        bg: "@widget.surfaceSoft",
        radius: 11,
        border: true,
        visibleWhen: { kind: "hasSelectedItem" },
        action: { type: "none" },
        children: [
          {
            id: makeUid("txt"),
            type: "text",
            label: "课程详情标题与教师",
            tpl: "{{selectedItem.course}} · {{selectedItem.teacher}}（{{selectedItem.room}}）",
            size: 12.5,
            weight: "bold",
            color: "@widget.accent",
            font: "sans",
            align: "left",
            maxLines: 1,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
          },
          {
            id: makeUid("txt"),
            type: "text",
            label: "课堂备注与准备事项",
            tpl: "备注：{{selectedItem.note || '按时出勤'}}",
            size: 11.5,
            weight: "normal",
            color: "@widget.ink",
            font: "sans",
            align: "left",
            maxLines: 2,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
          },
        ],
      },
    ],
  };
}

/**
 * Blank Custom Open Widget for free composition from scratch
 */
export function createBlankOpenWidget() {
  return {
    id: makeUid("ow_blank"),
    archetype: "custom",
    name: "自定义自由组件",
    slot: "free",
    x: 50,
    y: 62,
    width: 28,
    minHeight: 0,
    scale: 100,
    zIndex: 2,
    styleMode: "inherit",
    style: {
      paper: "#0f172a",
      ink: "#f8fafc",
      accent: "#38bdf8",
      rim: "#60a5fa",
      alpha: 76,
      blur: 18,
      radius: 18,
      padding: 14,
      font: "sans",
      shadow: true,
    },
    defaultView: "main",
    layout: { direction: "column", gap: 8 },
    datasets: [
      {
        id: makeUid("ds"),
        name: "本地数据表",
        queryMode: "all",
        keyField: "id",
        columns: ["id", "title", "subtitle", "tag"],
        rows: [
          { id: "1", title: "在右侧添加或编辑视觉元素", subtitle: "支持文字、日期、周月历、列表、图标与安全按钮", tag: "示例" },
          { id: "2", title: "支持导入本地 CSV / JSON 数据", subtitle: "零代码绑定字段与空数据回退", tag: "离线" },
        ],
        fallback: { id: "0", title: "暂无数据", subtitle: "空数据回退文案", tag: "回退" },
      },
    ],
    elements: [
      {
        id: makeUid("box"),
        type: "box",
        label: "标题栏容器",
        direction: "row",
        align: "between",
        gap: 8,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
        children: [
          {
            id: makeUid("txt"),
            type: "text",
            label: "组件主标题",
            tpl: "{{now.cnDate}} · 自由组件",
            size: 15,
            weight: "bold",
            color: "@widget.ink",
            font: "sans",
            align: "left",
            maxLines: 1,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
          },
          {
            id: makeUid("badge"),
            type: "badge",
            label: "状态徽章",
            tpl: "{{now.weekdayShort}}",
            variant: "pill",
            color: "@widget.accent",
            visibleWhen: { kind: "always" },
            action: { type: "none" },
          },
        ],
      },
      {
        id: makeUid("shape"),
        type: "shape",
        label: "分割线",
        kind: "divider",
        thickness: 1,
        lengthPct: 100,
        color: "@widget.rim",
        visibleWhen: { kind: "always" },
        action: { type: "none" },
      },
      {
        id: makeUid("txt"),
        type: "text",
        label: "正文说明",
        tpl: "{{record.title || '点击右侧「＋ 添加元素」自由拼装你的桌面组件'}}",
        size: 13,
        weight: "normal",
        color: "@widget.muted",
        font: "sans",
        align: "left",
        maxLines: 3,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
      },
    ],
  };
}

export function createDefaultElement(type) {
  const id = makeUid(type);
  switch (type) {
    case "box":
      return {
        id,
        type: "box",
        label: "新建分组容器",
        direction: "row",
        align: "between",
        gap: 8,
        padding: 8,
        bg: "@widget.surfaceSoft",
        radius: 10,
        border: false,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
        children: [
          {
            id: makeUid("txt"),
            type: "text",
            label: "容器内文字",
            tpl: "分组内容 · {{now.time}}",
            size: 13,
            weight: "normal",
            color: "@widget.ink",
            font: "inherit",
            align: "left",
            maxLines: 2,
            visibleWhen: { kind: "always" },
            action: { type: "none" },
          },
        ],
      };
    case "badge":
      return { id, type: "badge", label: "徽章标签", tpl: "{{now.weekdayShort}}", variant: "pill", color: "@widget.accent", visibleWhen: { kind: "always" }, action: { type: "none" } };
    case "icon":
      return { id, type: "icon", label: "矢量图标", icon: "sparkle", size: 18, color: "@widget.accent", visibleWhen: { kind: "always" }, action: { type: "none" } };
    case "shape":
      return { id, type: "shape", label: "分割线/形状", kind: "divider", thickness: 1, lengthPct: 100, color: "@widget.rim", visibleWhen: { kind: "always" }, action: { type: "none" } };
    case "image":
      return { id, type: "image", label: "远山装饰纹样", src: "builtin:mountains", height: 48, fit: "cover", radius: 10, color: "@widget.accent", visibleWhen: { kind: "always" }, action: { type: "none" } };
    case "date":
      return { id, type: "date", label: "七日周历条", mode: "weekStrip", format: "cnFull", visibleWhen: { kind: "always" }, action: { type: "none" } };
    case "list":
      return {
        id,
        type: "list",
        label: "数据重复列表",
        datasetId: "",
        filterMode: "all",
        limit: 4,
        primaryTpl: "{{item.title || item.course || item.line}}",
        secondaryTpl: "{{item.subtitle || item.time || item.meta}}",
        tagTpl: "{{item.tag}}",
        emptyText: "暂无匹配记录",
        selectable: true,
        visibleWhen: { kind: "always" },
        action: { type: "none" },
      };
    case "button":
      return {
        id,
        type: "button",
        label: "交互按钮",
        tpl: "展开详情",
        icon: "sparkle",
        variant: "soft",
        visibleWhen: { kind: "always" },
        action: { type: "toggleExpand" },
      };
    case "text":
    default:
      return {
        id,
        type: "text",
        label: "动态文字",
        tpl: "{{now.cnFull}} · {{now.time}}",
        size: 14,
        weight: "normal",
        color: "@widget.ink",
        font: "inherit",
        align: "left",
        maxLines: 2,
        writingMode: "horizontal",
        visibleWhen: { kind: "always" },
        action: { type: "none" },
      };
  }
}
