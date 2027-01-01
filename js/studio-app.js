/**
 * studio-app.js
 * Tabrarium Theme Studio — Clean Light IDE Controller
 * Features: Welcome Start View, Top IDE Menu Bar, .tabrariumproj Save/Open,
 * Smart Magnetic Auto-Snapping Guides, .tabrarium Round-Trip Unpack/Pack.
 */

import {attachPreview,previewSkin,askName} from "./preview.js?v=studio11";
import {saveLocal,listLocal,loadLocal,prepareProject,parseProject,makeProject} from "./projects.js?v=studio11";
import {
  BUILT_INS, PREFS, checkManifest, readDesign,
  LIMITS,
  OUTER_ACCENTS,
  THEME_KITS,
  SKIN_SPECS,
  LAYOUT_PARTS,
  OFFICIAL_SITES,
  TILES_9DOT_SVG,
  HEADER_TOOL_SVGS,
  computeExtensionBounds,
  buildClassicCalendarHTML,
  nearestOuterAccent,
  isLightColor,
  expandExpression,
  calendarValues,
  renderLineClockSVG,
  paintProceduralWall,
  probeMediaDimensions,
  validateWorkDetailed,
  packTabrarium,
  unpackTabrarium,
} from "./tabrarium-protocol.js?v=studio11";

import {
  contrastRatio,
  extractPaletteFromSource,
  buildWallpaperPrompt,
  buildUniversalAgentPrompt,
} from "./palette-prompt.js?v=studio11";

import { DynamicFxCompositor } from "./fx-compositor.js?v=studio11";

import {
  validateOpenWidgets,
  compileCompatibleDraftForV0174,
  createPoetrySlipOpenWidget,
  createCourseCalendarOpenWidget,
  createBlankOpenWidget,
} from "./open-widgets.js?v=studio11";

import {
  createOpenWidgetsController,
  cloneOpenWidgetFresh,
} from "./open-widgets-ui.js?v=studio11";

const $ = (id) => document.getElementById(id);

const RECENT_STORAGE_KEY = "tabrarium.studio.recent";
const THEME_STORAGE_KEY = "tabrarium.studio.uiTheme";

const MODE_LABELS = {
  bottom: "底部 Dock",
  side: "侧边 Dock",
  minimal: "极简侧栏",
  classic: "经典常显",
};

/* ---------- Default Blank & Demo Templates ---------- */
function createBlankThemeDraft(useGradient = false) {
  return {
    kind: "theme",
    name: useGradient ? "新建渐变主题" : "未命名空白主题",
    wall: useGradient
      ? {
          source: "paint",
          fit: "cover",
          bright: 100,
          blur: 0,
          speed: "1",
          a: "#1e3a5f",
          b: "#e8b48a",
          angle: 162,
          pattern: "hills",
        }
      : { source: "file", fit: "cover", bright: 100, blur: 0, speed: "1" },
    items: [],
    look: {
      surface: "custom",
      desktop: "bottom",
      side: "left",
      palette: "original",
      tone: "night",
      accent: "#bbecff",
      glass: 23,
      opacity: 72,
      size: 100,
      space: 4,
      showClock: "1",
      showDate: "1",
      showQuery: "1",
      hideDock: "0",
      showGuide: "1",
      showGlass: "1",
      showNames: "1",
      skin: {
        version: 1,
        name: "默认风格",
        palette: "星云青蓝",
        tone: "夜色",
        accent: "#7dd3fc",
        text: "#f8fafc",
        panel: "#0f172a",
        field: "#0b1324",
        clock: "#e0f2fe",
        rim: "#60a5fa",
        font: "line",
        search: "halo",
        button: "ring",
        dock: "float",
        material: "frost",
        motion: "tide",
        glow: 14,
        tracking: 3,
        radius: 18,
        density: 92,
      },
      preset: "",
      parts: [
        { id: "time", x: 0.5, y: 0.18, size: 95, visible: true },
        { id: "today", x: 0.5, y: 0.32, size: 100, visible: true },
        { id: "search", x: 0.5, y: 0.48, size: 93, visible: true },
      ],
    },
  };
}

const DEMO_PRESETS = {
  teio: {
    assetUrl: "./assets/teio-demo.webp",
    assetMime: "image/webp",
    fxPreset: "feathers_gold",
    aiSubject:
      "Uma Musume Tokai Teio leaping across a twilight turf racecourse with white feathers and golden crown constellation",
    aiStyle: "anime_film",
    aiMood: "twilight_royal",
    draft: {
      kind: "theme",
      name: "东海帝皇 · 飞跃 · 奇迹王冠",
      wall: { source: "file", fit: "cover", bright: 100, blur: 0, speed: "1" },
      items: [],
      look: {
        surface: "custom",
        desktop: "minimal",
        side: "left",
        palette: "original",
        tone: "night",
        accent: "#fadd9c",
        glass: 24,
        opacity: 74,
        size: 100,
        space: 4,
        showClock: "1",
        showDate: "1",
        showQuery: "1",
        hideDock: "0",
        showGuide: "1",
        showGlass: "1",
        showNames: "1",
        skin: {
          version: 1,
          name: "奇迹王冠",
          palette: "帝皇钴蓝 · 王冠金",
          tone: "暮光赛场蓝",
          accent: "#ffcb57",
          text: "#f2f7ff",
          panel: "#0d1836",
          field: "#091229",
          clock: "#ffe7a3",
          rim: "#5b9dff",
          font: "line",
          search: "halo",
          button: "ring",
          dock: "float",
          material: "frost",
          motion: "tide",
          glow: 16,
          tracking: 3,
          radius: 18,
          density: 92,
        },
        preset: "",
        parts: [
          { id: "time", x: 0.172, y: 0.086, size: 80, visible: true },
          { id: "today", x: 0.172, y: 0.185, size: 98, visible: true },
          { id: "search", x: 0.172, y: 0.302, size: 54, visible: true },
        ],
      },
    },
  },
  blackhole: {
    assetUrl: "./assets/gargantua-demo.webp",
    assetMime: "image/webp",
    fxPreset: "cosmic_accretion",
    aiSubject:
      "Gargantua supermassive black hole glowing golden accretion disk warping starlight in deep cosmos",
    aiStyle: "cosmic_cinema",
    aiMood: "obsidian_gold",
    draft: {
      kind: "theme",
      name: "黑洞 · 潮汐 · 引力场",
      wall: { source: "file", fit: "cover", bright: 100, blur: 0, speed: "1" },
      items: [],
      look: {
        surface: "custom",
        desktop: "minimal",
        side: "left",
        palette: "original",
        tone: "night",
        accent: "#fadd9c",
        glass: 23,
        opacity: 72,
        size: 100,
        space: 4,
        showClock: "1",
        showDate: "1",
        showQuery: "1",
        hideDock: "0",
        showGuide: "1",
        showGlass: "1",
        showNames: "1",
        skin: {
          version: 1,
          name: "引力场",
          palette: "吸积盘金",
          tone: "深空黑",
          accent: "#ffc477",
          text: "#fff1df",
          panel: "#0b0a10",
          field: "#09090d",
          clock: "#ffdfa9",
          rim: "#e6ae6e",
          font: "line",
          search: "halo",
          button: "ring",
          dock: "float",
          material: "frost",
          motion: "tide",
          glow: 13,
          tracking: 3,
          radius: 16,
          density: 91,
        },
        preset: "",
        parts: [
          { id: "time", x: 0.176, y: 0.084, size: 78, visible: true },
          { id: "today", x: 0.176, y: 0.181, size: 98, visible: true },
          { id: "search", x: 0.176, y: 0.298, size: 54, visible: true },
        ],
      },
    },
  },
  mountain: {
    assetUrl: null,
    fxPreset: "firefly_forest",
    aiSubject: "Serene misty mountain ridges at twilight with warm horizon sun",
    aiStyle: "ink_wash",
    aiMood: "emerald_night",
    draft: {
      kind: "theme",
      name: "暮色山岚 · 极简渐变",
      wall: {
        source: "paint",
        fit: "cover",
        bright: 100,
        blur: 0,
        speed: "1",
        a: "#1e3c59",
        b: "#e8b088",
        angle: 168,
        pattern: "hills",
      },
      items: [
        {
          type: "note",
          text: "{{hour < 12 ? '早安' : '今日顺遂'}} · {{today}}",
          dynamic: true,
          date: "2026-12-31",
          ink: "#fff8eb",
          paper: "#142638",
          alpha: 62,
          scale: 96,
          x: 50,
          y: 64,
          style: "pill",
          font: "sans",
          align: "center",
        },
      ],
      look: {
        surface: "custom",
        desktop: "bottom",
        side: "left",
        palette: "original",
        tone: "night",
        accent: "#bbecff",
        glass: 20,
        opacity: 68,
        size: 100,
        space: 4,
        showClock: "1",
        showDate: "1",
        showQuery: "1",
        hideDock: "0",
        showGuide: "1",
        showGlass: "1",
        showNames: "1",
        skin: {
          version: 1,
          name: "山岚雾",
          palette: "远山青与暮霞金",
          tone: "山林夜",
          accent: "#f3bc8c",
          text: "#f4f8fc",
          panel: "#132334",
          field: "#0f1c2b",
          clock: "#ffe9d2",
          rim: "#89b7db",
          font: "line",
          search: "halo",
          button: "soft",
          dock: "float",
          material: "frost",
          motion: "lift",
          glow: 10,
          tracking: 2,
          radius: 18,
          density: 90,
        },
        preset: "",
        parts: [
          { id: "time", x: 0.5, y: 0.18, size: 95, visible: true },
          { id: "today", x: 0.5, y: 0.32, size: 100, visible: true },
          { id: "search", x: 0.5, y: 0.48, size: 93, visible: true },
        ],
      },
    },
  },
  qingshan: {
    assetUrl: null,
    fxPreset: "firefly_forest",
    aiSubject: "Classical Chinese ink-wash green mountain ridges in morning mist with warm rice-paper horizon",
    aiStyle: "ink_wash",
    aiMood: "emerald_night",
    openWidgetsFactory: () => [createPoetrySlipOpenWidget()],
    draft: {
      kind: "theme",
      name: "青山入诗",
      wall: {
        source: "paint",
        fit: "cover",
        bright: 100,
        blur: 0,
        speed: "1",
        a: "#142933",
        b: "#cbb793",
        angle: 164,
        pattern: "hills",
      },
      items: [],
      look: {
        surface: "custom",
        desktop: "minimal",
        side: "left",
        palette: "original",
        tone: "night",
        accent: "#fadd9c",
        glass: 22,
        opacity: 72,
        size: 100,
        space: 4,
        showClock: "1",
        showDate: "1",
        showQuery: "1",
        hideDock: "0",
        showGuide: "1",
        showGlass: "1",
        showNames: "1",
        skin: {
          version: 1,
          name: "青山诗笺",
          palette: "松烟墨 · 宣纸金",
          tone: "山岚青",
          accent: "#e2b878",
          text: "#f6f3eb",
          panel: "#10202b",
          field: "#0b1720",
          clock: "#f6f3eb",
          rim: "#88a9a6",
          font: "serif",
          search: "halo",
          button: "soft",
          dock: "float",
          material: "frost",
          motion: "lift",
          glow: 10,
          tracking: 2,
          radius: 16,
          density: 90,
        },
        preset: "",
        parts: [
          { id: "time", x: 0.25, y: 0.14, size: 84, visible: true },
          { id: "today", x: 0.25, y: 0.34, size: 100, visible: true },
          { id: "search", x: 0.25, y: 0.56, size: 66, visible: true },
        ],
      },
    },
  },
  timetable: {
    assetUrl: null,
    fxPreset: "none",
    aiSubject: "Calm academic study desk overlooking serene night campus lights",
    aiStyle: "anime_film",
    aiMood: "twilight_royal",
    openWidgetsFactory: () => [createCourseCalendarOpenWidget()],
    draft: {
      kind: "theme",
      name: "学林课表 · 课程日历",
      wall: {
        source: "paint",
        fit: "cover",
        bright: 100,
        blur: 0,
        speed: "1",
        a: "#0f2236",
        b: "#2e5c78",
        angle: 152,
        pattern: "glow",
      },
      items: [],
      look: {
        surface: "custom",
        desktop: "bottom",
        side: "left",
        palette: "original",
        tone: "night",
        accent: "#bbecff",
        glass: 22,
        opacity: 74,
        size: 100,
        space: 4,
        showClock: "1",
        showDate: "1",
        showQuery: "1",
        hideDock: "0",
        showGuide: "1",
        showGlass: "1",
        showNames: "1",
        skin: {
          version: 1,
          name: "学林静夜",
          palette: "天青 · 书院蓝",
          tone: "静夜",
          accent: "#38bdf8",
          text: "#f1f5f9",
          panel: "#0f172a",
          field: "#0b1324",
          clock: "#e0f2fe",
          rim: "#60a5fa",
          font: "line",
          search: "halo",
          button: "soft",
          dock: "float",
          material: "frost",
          motion: "lift",
          glow: 12,
          tracking: 3,
          radius: 18,
          density: 92,
        },
        preset: "",
        parts: [
          { id: "time", x: 0.25, y: 0.20, size: 90, visible: true },
          { id: "today", x: 0.25, y: 0.34, size: 100, visible: true },
          { id: "search", x: 0.25, y: 0.49, size: 68, visible: true },
        ],
      },
    },
  },
};

/* ---------- Application State ---------- */
const state = {
  view: "welcome", // "welcome" | "editor"
  hasProject: false,
  draft: createBlankThemeDraft(false),
  openWidgets: [],
  selectedOpenWidgetIdx: -1,
  selectedOpenElementId: null,
  widgetSubtab: "open", // "open" | "legacy"
  canvasMode: "edit", // "edit" | "interact"
  downgradeMode: "downgrade_cards", // "downgrade_cards" | "appearance_only"
  sim: {
    preset: "live",
    customDateIso: null,
    clockBaseMs: null,
    clockStartedAt: null,
    longestText: false,
    emptyData: false,
    narrowScreen: false,
    offline: false,
  },
  mediaBlob: null,
  mediaUrl: null,
  mediaMeta: null,
  selectedWidgetIdx: -1,
  snapEnabled: true,
  showSafeZone: false,
  pureWallView: false,
  inspectorOpen: true,
  uiTheme: (() => { try { return localStorage.getItem(THEME_STORAGE_KEY) || "light"; } catch { return "light"; } })(),
  activeTab: "layout",
  isRecording: false,
  jsonFocused: false,
};

const fx = new DynamicFxCompositor();
fx.setConfig({ preset: "none" });
let toastTimer = null;

function notify(msg) {
  const el = $("toastNotice");
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3400);
}

/* ---------- View & Appearance Management ---------- */
function applyUiTheme() {
  const isDark = state.uiTheme === "dark";
  if (isDark) {
    document.documentElement.setAttribute("data-ui-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-ui-theme");
  }
  $("chkMenuDark").textContent = isDark ? "✓" : "";
  if ($("btnPortalThemeToggle")) {
    $("btnPortalThemeToggle").textContent = isDark ? "浅色外观" : "深色外观";
  }
}

function setViewMode(mode) {
  if (mode === "editor" && !state.hasProject) {
    mode = "welcome";
  }
  state.view = mode;
  const inEditor = mode === "editor";

  document.body.dataset.view = mode;
  document.body.dataset.hasProject = String(state.hasProject);

  $("welcomeView").hidden = inEditor;
  $("editorWorkbench").hidden = !inEditor;

  // Header separation: Portal Header vs Editor IDE Header
  $("topbarCenter").hidden = !inEditor;
  $("topbarRight").hidden = !inEditor;
  $("portalTopbarRight").hidden = inEditor;
  $("brandBackHint").hidden = !inEditor;
  $("brandHomeBtn").title = inEditor ? "返回启动门户（保留当前工程）" : "Tabrarium Theme Studio 启动页";

  // Menu bar separation: canvas View menu & project actions only when relevant
  $("menuGroupView").hidden = !inEditor;
  $("menuProjectActions").hidden = !state.hasProject;
  $("menuGoHomeItem").hidden = !inEditor;
  $("menuResumeProjectItem").hidden = inEditor || !state.hasProject;
  $("menuSaveProject").disabled = !state.hasProject;
  $("menuExportPackage").disabled = !state.hasProject;
  $("menuExtractMedia").disabled = !state.hasProject || !state.mediaBlob;

  // Portal "Resume open project" button (like TIA Portal View <-> Project View switch)
  $("btnResumeProject").hidden = inEditor || !state.hasProject;
  if (state.hasProject) {
    $("resumeProjectName").textContent = state.draft.name || "当前工程";
  } else {
    $("workNameInput").value = "";
  }

  if (inEditor) {
    syncAll();
  } else {
    $("tbWallVideo").pause();
    clearSnapGuides();
    renderRecentList();
  }
}

async function closeCurrentProject() {
  if (!allowReplace()) return;
  openWidgetsCtrl?.stopRolloverTimer();
  timeline = []; saved = localRef = null; cursor = -1; pendingJson = false; importSeq++; $("loading").hidden = true;
  state.hasProject = false;
  state.openWidgets = [];
  state.selectedOpenWidgetIdx = -1;
  state.selectedOpenElementId = null;
  state.selectedWidgetIdx = -1;
  fx.setConfig({ preset: "none" });
  setMedia(null,null);
  state.draft = createBlankThemeDraft(false);
  $("workNameInput").value = "";
  setViewMode("welcome");
  notify("已关闭当前工程");
}

function syncViewMenuChecks() {
  $("chkMenuSnap").textContent = state.snapEnabled ? "✓" : "";
  $("chkMenuSafezone").textContent = state.showSafeZone ? "✓" : "";
  $("chkMenuPure").textContent = state.pureWallView ? "✓" : "";
  $("chkMenuInspector").textContent = state.inspectorOpen ? "✓" : "";
  $("btnToggleSnap").setAttribute("aria-pressed", String(state.snapEnabled));
  $("btnToggleSafezone").setAttribute("aria-pressed", String(state.showSafeZone));
  $("btnTogglePureWall").setAttribute("aria-pressed", String(state.pureWallView));
  $("editorWorkbench").classList.toggle("is-inspector-collapsed", !state.inspectorOpen);
}

/* ---------- Recent Projects Persistence (metadata only) ---------- */
function saveRecentEntry(name, kind) {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const filtered = list.filter((x) => x.name !== name);
    filtered.unshift({ name, kind, ts: Date.now() });
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(filtered.slice(0, 4)));
  } catch {
    // ignore quota errors
  }
}

function renderRecentList() {
  const wrap = $("welcomeRecentList");
  const baseHtml = `
    <button type="button" id="welcomeTutorialBtn" class="welcome-list-btn">
      <strong>五步主题制作入门教程</strong>
      <small>查看说明</small>
    </button>
    <button type="button" id="welcomePromptBtn" class="welcome-list-btn">
      <strong>复制 AI 全流程制作提示词</strong>
      <small>含枚举锁</small>
    </button>
  `;
  let extra = "";
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (list.length) {
      const kindMap = { theme: "主题", wall: "壁纸", widget: "组件" };
      extra = list
        .slice(0, 2)
        .map(
          (item) => `
          <div class="welcome-list-btn" style="cursor:default;opacity:0.78;">
            <strong>${item.name.replace(/</g, "&lt;")}</strong>
            <small>最近 · ${kindMap[item.kind] || "主题"}</small>
          </div>`
        )
        .join("");
    }
  } catch {
    // ignore
  }
  wrap.innerHTML = extra + baseHtml;
  $("welcomeTutorialBtn").addEventListener("click", () => ($("tutorialModal").showModal()));
  $("welcomePromptBtn").addEventListener("click", () => {
    navigator.clipboard?.writeText(buildUniversalAgentPrompt(state.draft.name));
    notify("已复制 AI 全流程制作提示词（含 look.accent 枚举锁）");
  });
}

const initialFx = {...fx.config};
let timeline = [], cursor = -1, saved = null, localRef = null;
let pendingJson = false, importSeq = 0, coalesce = null, dragStart = null;
let preview, openWidgetsCtrl;
let saving = false, jsonBase = null, previewPaused = matchMedia("(prefers-reduced-motion: reduce)").matches;

function capture() {
  const draft = structuredClone(state.draft);
  const openWidgets = structuredClone(state.openWidgets || []);
  const fxConfig = {...fx.config};
  return {
    draft,
    openWidgets,
    fxConfig,
    blob:state.mediaBlob,
    meta:state.mediaMeta,
    index:state.selectedWidgetIdx,
    openIndex:state.selectedOpenWidgetIdx,
    openElId:state.selectedOpenElementId,
    key:JSON.stringify([draft,fxConfig,openWidgets])
  };
}
function dirty() {
  return state.hasProject && (pendingJson || saved !== timeline[cursor]);
}
function refreshHistory() {
  $("undoEdit").disabled = cursor <= 0 || pendingJson;
  $("redoEdit").disabled = cursor >= timeline.length - 1 || pendingJson;
  $("cancelJson").disabled = !pendingJson;
  $("draftStatus").textContent = saving ? "正在保存" : pendingJson ? "JSON 未应用" : dirty() ? "未保存" : localRef ? "本机已保存" : "已打开";
}
function track() {
  if (!state.hasProject || dragStart) return;
  const next = capture(), prev = timeline[cursor];
  if (next.key !== prev?.key || next.blob !== prev?.blob) {
    const target = document.activeElement;
    const field = target?.matches("input[type=text],input[type=range],input[type=color]") ? target : null;
    const merge = field && field === coalesce && cursor > 0 && prev !== saved;
    timeline.splice(merge ? cursor : cursor + 1, Infinity, next);
    if (timeline.length > 50) timeline.shift();
    cursor = timeline.length - 1;
    coalesce = field;
  }
  refreshHistory();
}
function allowReplace() {
  if (state.isRecording || saving || $("naming").open) { notify("正在处理工程，请稍后重试"); return false; }
  return !dirty() || confirm("当前修改尚未保存，放弃并继续？取消可返回保存草稿。");
}
function setMedia(blob, meta) {
  if (blob === state.mediaBlob) return;
  const img = $("tbWallImg"), vid = $("tbWallVideo");
  const url = blob ? URL.createObjectURL(blob) : null;
  vid.pause();
  vid.removeAttribute("src");
  vid.load();
  img.removeAttribute("src");
  if (state.mediaUrl) URL.revokeObjectURL(state.mediaUrl);
  state.mediaBlob = blob;
  state.mediaMeta = meta;
  state.mediaUrl = url;
  $("menuExtractMedia").disabled = !blob;
  if (url) (meta.isVideo ? vid : img).src = url;
}
function resetSession({draft,blob=null,meta=null,fxConfig,openWidgets=[]}, ref=null, opened=false) {
  importSeq++;
  openWidgetsCtrl?.stopRolloverTimer();
  $("loading").hidden = true;
  $("safeUrlConfirmBar").hidden = true;
  pendingJson = false;
  coalesce = dragStart = saved = null;
  localRef = ref;
  timeline = [];
  cursor = -1;
  state.hasProject = true;
  state.draft = draft;
  state.openWidgets = structuredClone(openWidgets || []);
  state.selectedOpenWidgetIdx = state.openWidgets.length ? 0 : -1;
  state.selectedOpenElementId = state.openWidgets[0]?.elements?.[0]?.id || null;
  state.widgetSubtab = state.openWidgets.length || !draft.items?.length ? "open" : "legacy";
  state.canvasMode = "edit";
  state.sim = {
    preset: "live",
    customDateIso: null,
    clockBaseMs: null,
    clockStartedAt: null,
    longestText: false,
    emptyData: false,
    narrowScreen: false,
    offline: false,
  };
  state.pureWallView = false;
  preview.reset();
  state.selectedWidgetIdx = draft.items?.length ? 0 : -1;
  fx.setConfig(initialFx);
  if (fxConfig) fx.setConfig(fxConfig);
  setMedia(blob,meta);
  setViewMode("editor");
  switchTab(state.openWidgets.length || draft.kind === "widget" ? "widgets" : draft.kind === "wall" || !blob && draft.wall.source === "file" ? "media" : "layout");
  if (opened) saved = timeline[cursor];
  refreshHistory();
}
function restore(entry) {
  state.draft = structuredClone(entry.draft);
  state.openWidgets = structuredClone(entry.openWidgets || []);
  state.selectedWidgetIdx = entry.index;
  state.selectedOpenWidgetIdx = entry.openIndex ?? (state.openWidgets.length ? 0 : -1);
  state.selectedOpenElementId = entry.openElId ?? (state.openWidgets[0]?.elements?.[0]?.id || null);
  fx.setConfig(entry.fxConfig);
  setMedia(entry.blob, entry.meta);
  coalesce = null;
  syncAll();
}
function step(delta) {
  if (!timeline[cursor+delta] || pendingJson || dragStart) return;
  document.activeElement?.blur();
  restore(timeline[cursor += delta]);
}
function reportFailure(message) {
  $("problemText").textContent = message;
  if (!$("problem").open) $("problem").showModal();
}
async function nameOutput(action) {
  if (!state.hasProject || saving || $("naming").open) return;
  if (pendingJson) {
    setViewMode("editor"); switchTab("protocol");
    notify("请先应用或取消 JSON 修改"); return;
  }
  if (state.isRecording || !$("loading").hidden) return notify("请等当前素材处理完成");
  if (state.view !== "editor") setViewMode("editor");
  track();
  const entry=timeline[cursor];
  const result=await askName(action,entry,{review:preview.review,hasFx:fx.isActive(),downgradeMode:state.downgradeMode});
  if (!result) return;
  if (entry !== timeline[cursor]) return notify("作品已变更，请重新确认名称");
  if (action !== "media" && state.draft.name!==result.name) {
    state.draft.name=result.name;
    $("workNameInput").value=result.name;
    $("resumeProjectName").textContent=result.name;
    syncAll();
  }
  return result;
}

async function persist(copy = false) {
  if (!await nameOutput(copy?"copy":"draft")) return;
  const entry = timeline[cursor];
  saving = true;
  $("saveDraft").disabled = true;
  $("draftStatus").textContent = "正在保存";
  try {
    const {draft,blob,fxConfig,openWidgets} = entry;
    await prepareProject(entry);
    localRef = await saveLocal({draft,blob,fxConfig,openWidgets},copy ? null : localRef);
    saved = entry;
    notify(entry === timeline[cursor] ? "草稿已保存在此浏览器，可在首页重新打开" : "先前版本已保存，最新编辑仍待保存");
    renderDrafts();
  } catch (e) {
    reportFailure((e.name === "QuotaExceededError" ? "本机空间不足" : e.message) +
      "。原草稿未覆盖，可重试、另存副本或下载工程。");
  } finally {
    saving = false;
    $("saveDraft").disabled = false;
    refreshHistory();
  }
}
async function renderDrafts() {
  const list = $("localDrafts");
  try {
    const rows = await listLocal();
    list.replaceChildren();
    for (const row of rows) {
      const btn = document.createElement("button");
      btn.className = "welcome-list-btn";
      const owTag = row.openCount ? ` · 含${row.openCount}个开放组件` : "";
      btn.textContent = (row.name || "未命名") + owTag + " · " + new Date(row.updated).toLocaleString();
      btn.onclick = () => receive(async () => {
        const data = await loadLocal(row.id);
        const snapshot = await prepareProject(data);
        return () => {
          if (allowReplace()) resetSession(snapshot, {id:data.id,revision:data.revision}, true);
        };
      });
      list.append(btn);
    }
    if (!rows.length) list.textContent = "暂无本机草稿";
  } catch { list.textContent = "本机存储不可用，仍可下载工程"; }
}

async function saveProjectFile() {
  const output=await nameOutput("project");
  if (!output) return;
  try {
    const entry = capture();
    await prepareProject(entry);
    const file = await makeProject(entry);
    const a = document.createElement("a");
    const url = URL.createObjectURL(file);
    a.href = url;
    a.download = output.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    notify(entry.blob?.size > 64*1024*1024 ? "已请求下载含原片的大工程，请用候选版打开" : "已请求下载完整工程 (.tabrariumproj)，请检查下载结果");
  } catch (err) { reportFailure("工程下载失败，修改仍保留。" + err.message); }
}

async function receive(prepare) {
  const id = ++importSeq;
  const before = timeline[cursor];
  $("loading").hidden = false;
  try {
    const commit = await prepare();
    if (id !== importSeq) return;
    if ($("naming").open) return;
    if (before !== timeline[cursor] || pendingJson || saving || state.isRecording || dragStart)
      throw Error("当前工程正在编辑或已被修改，请完成后重新选择文件");
    commit();
  } catch (e) {
    if (id === importSeq) reportFailure("无法打开，请保留源稿。" + e.message);
  } finally {
    if (id === importSeq) $("loading").hidden = true;
  }
}

function fileWall(wall) {
  const {fit,bright,blur,speed} = wall || createBlankThemeDraft().wall;
  return {source:"file",fit,bright,blur,speed};
}
function openNewProject(useGradient = false, widget = false) {
  if (!allowReplace()) return;
  const draft = widget ? {name:"新建桌面组件",kind:"widget",items:[newCard()]} : createBlankThemeDraft(useGradient);
  resetSession({draft});
  if (widget) state.widgetSubtab = "legacy";
  syncAll();
  switchTab(widget ? "widgets" : useGradient ? "skin" : "media");
}
function openNewOpenWidgetProject() {
  if (!allowReplace()) return;
  const draft = createBlankThemeDraft(true);
  draft.name = "新建开放式组件";
  const ow = createBlankOpenWidget();
  resetSession({draft, openWidgets:[ow]});
  switchTab("widgets");
  notify("已创建开放式自由组件工作台，可在右侧增删元素、导入本地数据表或切换交互预览");
}
function newCard() {
  return {type:"note", text:"{{hour < 12 ? '早安' : '你好'}} · {{time}}", dynamic:true,
    date:"2026-12-31", ink:"#f8fafc", paper:"#0f172a", alpha:72, scale:110,
    x:50, y:50, style:"soft", font:"sans", align:"center"};
}
function loadDemoPreset(key) {
  const preset = DEMO_PRESETS[key];
  if (!preset) return;
  receive(async () => {
    let blob = null;
    if (preset.assetUrl) {
      const resp = await fetch(preset.assetUrl);
      if (!resp.ok) throw Error("示范素材未加载");
      const raw = await resp.blob();
      blob = raw.slice(0,raw.size,preset.assetMime);
    }
    const meta = blob && await probeMediaDimensions(blob);
    const openWidgets = preset.openWidgetsFactory ? preset.openWidgetsFactory() : [];
    return () => {
      if (!allowReplace()) return;
      $("aiSubjectInput").value = preset.aiSubject;
      $("aiStyleSelect").value = preset.aiStyle;
      $("aiMoodSelect").value = preset.aiMood;
      resetSession({draft:structuredClone(preset.draft),blob,meta,fxConfig:{preset:preset.fxPreset},openWidgets});
      if (openWidgets.length) {
        notify(`已载入「${preset.draft.name}」· 可点击画布上方「交互预览」直接体验组件交互`);
      }
    };
  });
}
function handleIncomingFile(file) {
  if (!file) return;
  receive(async () => {
    if (/\.tabwidget\.json$/i.test(file.name)) {
      const parsed = JSON.parse(await file.text());
      const w = parsed.widget || parsed;
      const check = validateOpenWidgets([w]);
      if (!check.ok) throw Error(check.issues[0]);
      return () => {
        const fresh = cloneOpenWidgetFresh(w);
        if (!state.hasProject || state.view !== "editor") {
          const draft = createBlankThemeDraft(true);
          draft.name = fresh.name.slice(0, 40);
          resetSession({draft, openWidgets:[fresh]});
        } else {
          openWidgetsCtrl.addOpenWidgetInstance(fresh);
          switchTab("widgets");
        }
        notify(`已导入开放式组件模板「${fresh.name}」`);
      };
    }
    if (/\.(tabrariumproj|json)$/i.test(file.name)) {
      const textPeek = await file.slice(0, 256).text();
      if (textPeek.includes('"tabrarium-open-widget-template-v1"')) {
        const parsed = JSON.parse(await file.text());
        const w = parsed.widget;
        const check = validateOpenWidgets([w]);
        if (!check.ok) throw Error(check.issues[0]);
        return () => {
          const fresh = cloneOpenWidgetFresh(w);
          if (!state.hasProject || state.view !== "editor") {
            const draft = createBlankThemeDraft(true);
            draft.name = fresh.name.slice(0, 40);
            resetSession({draft, openWidgets:[fresh]});
          } else {
            openWidgetsCtrl.addOpenWidgetInstance(fresh);
            switchTab("widgets");
          }
          notify(`已导入开放式组件模板「${fresh.name}」`);
        };
      }
      const project = await parseProject(file);
      return () => { if (allowReplace()) resetSession(project,null,true); };
    }
    if (/\.tabrarium$/i.test(file.name)) {
      const {data,blob,mediaMeta,signature} = await unpackTabrarium(file);
      const draft = readDesign(data);
      return () => {
        if (!allowReplace()) return;
        resetSession({draft,blob,meta:mediaMeta},null,true);
        notify("已打开 " + signature + " · " + draft.name);
      };
    }
    const meta = await probeMediaDimensions(file);
    return () => {
      if (state.view !== "editor") {
        if (allowReplace()) resetSession({draft:createBlankThemeDraft(),blob:file,meta});
      } else {
        if (state.draft.kind === "widget") return notify("独立工坊组件不带媒体，请先切换到主题");
        state.draft.wall = fileWall(state.draft.wall);
        fx.setConfig({preset:"none"});
        setMedia(file,meta);
        syncAll();
        notify("已载入原片，保留当前配色");
      }
    };
  });
}
function bindEditing() {
  renderDrafts();
  $("previewMotion").onclick = () => { previewPaused = !previewPaused; syncPlayback(); };
  $("undoEdit").onclick = () => step(-1);
  $("redoEdit").onclick = () => step(1);
  $("saveDraft").onclick = () => persist();
  $("duplicateDraft").onclick = () => persist(true);
  $("cancelImport").onclick = () => { importSeq++; $("loading").hidden = true; };
  window.addEventListener("beforeunload", e => {
    if (dirty() || saving || state.isRecording) { e.preventDefault(); e.returnValue = true; }
  });
  window.addEventListener("pagehide", e => {
    if (!e.persisted && state.mediaUrl) URL.revokeObjectURL(state.mediaUrl);
  });
  document.addEventListener("focusout", () => { coalesce = null; });
  window.addEventListener("keydown", e => {
    if (e.key === "Escape" && !$("loading").hidden) $("cancelImport").click();
    if (state.view !== "editor" || e.isComposing || !(e.ctrlKey || e.metaKey) ||
      e.target.matches("input,textarea,select") || document.querySelector("dialog[open]")) return;
    if (["z","y"].includes(e.key.toLowerCase())) {
      e.preventDefault();
      step(e.shiftKey || e.key.toLowerCase() === "y" ? 1 : -1);
    }
  });
  for (const k of BUILT_INS) $("wallSourceSelect").add(new Option("内置 · " + k,k));
  for (const [k,v] of Object.entries(THEME_KITS)) $("surface").add(new Option(v.name,k));
  $("problem").onclose = () => {
    if ($("problemText").textContent.startsWith("JSON 未应用")) $("manifestJsonEditor").focus();
  };
  $("surface").onchange = e => {
    const l = state.draft.look;
    if ((l.skin || l.decor) && !confirm("切换风格会移除原风格的专属参数，可撤销。继续？")) {
      e.target.value = l.surface;
      return;
    }
    l.surface = e.target.value;
    delete l.skin;
    delete l.decor;
    if (l.surface === "custom") l.skin = createBlankThemeDraft().look.skin;
    syncAll();
  };
  for (const k of ["palette","tone"]) {
    for (const v of PREFS[k]) $(k).add(new Option(v,v));
    const names={original:"原始",mint:"薄荷绿",sky:"晴空蓝",apricot:"杏橙",pink:"樱花粉",lilac:"薰衣草",classic:"经典",mist:"雾白",night:"夜色",system:"跟随系统"};
    for (const option of $(k).options) option.textContent=names[option.value];
    $(k).onchange = e => { state.draft.look[k] = e.target.value; syncAll(); };
  }
  $("wgDynamic").onchange = e => {
    state.draft.items[state.selectedWidgetIdx].dynamic = e.target.checked;
    syncAll();
  };
  $("wgAlign").onchange = e => {
    state.draft.items[state.selectedWidgetIdx].align = e.target.value;
    syncAll();
  };
  for (const [id,delta] of [["moveUp",-1],["moveDown",1]]) $(id).onclick = () => {
    const i = state.selectedWidgetIdx, items = state.draft.items;
    if (!items[i+delta]) return;
    [items[i],items[i+delta]] = [items[i+delta],items[i]];
    state.selectedWidgetIdx += delta;
    syncAll();
  };
  for (const id of ["fxProtectSafeZone","fxDurationSelect","fxPresetSelect","fxCountRange","fxBloomRange","fxTwinkleRange","fxCameraRange"]) {
    $(id).addEventListener("change", track);
  }
  $("manifestJsonEditor").oninput = () => {
    if (!pendingJson) jsonBase = timeline[cursor];
    pendingJson = true;
    refreshHistory();
  };
  $("cancelJson").onclick = () => {
    pendingJson = false;
    state.jsonFocused = false;
    syncAll();
    $("manifestJsonEditor").focus();
  };
  for (const b of document.querySelectorAll(".insp-tab")) b.onkeydown = e => {
    if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const tabs = [...document.querySelectorAll(".insp-tab:enabled")];
    const next = tabs[(tabs.indexOf(b) + (e.key === "ArrowRight" ? 1 : tabs.length-1)) % tabs.length];
    next.click();
    next.focus();
  };
}
function syncKind() {
  const {kind,look,wall} = state.draft;
  const owCount = state.openWidgets?.length || 0;
  const allowed = {layout:kind === "theme",skin:kind === "theme",media:!!wall,widgets:kind !== "wall",protocol:true};
  for (const b of document.querySelectorAll(".insp-tab")) b.disabled = !allowed[b.dataset.tab];
  if (!allowed[state.activeTab]) switchTab(kind === "widget" ? "widgets" : "media");
  $("simBar").hidden = kind === "wall";
  $("surface").value = look?.surface || "custom";
  $("palette").value = look?.palette || "original";
  $("tone").value = look?.tone || "classic";
  $("paneSkin").classList.toggle("builtin", !look?.skin);
  $("btnAutoExtractStage").disabled = $("btnAutoPaletteInspector").disabled =
    !look?.skin || BUILT_INS.includes(wall?.source);
  $("cardHeading").textContent = kind === "widget" ? "独立工坊卡 · 1 张" : "工坊卡片 · " + (state.draft.items?.length || 0) + " / 6";
  $("btnAddWidget").disabled = kind !== "theme" || state.draft.items?.length >= 6;
  $("btnExtractRawMedia").disabled = !state.mediaBlob;
  $("modeNote").textContent =
    owCount > 0
      ? `含 ${owCount} 个开放式组件（原型 · 完整工程保存 / v0.17.4 降级导出）`
      : kind === "widget"
      ? "独立工坊卡 · 不包含本机应用数据"
      : BUILT_INS.includes(wall?.source)
      ? "内置引用 · 请在扩展核对原图是否可用"
      : kind === "wall"
      ? "独立壁纸 · 不包含布局与组件"
      : look.skin
      ? "独立风格 · TABR03"
      : "内置风格 · TABR02 · 近似预览";
  $("partsEditorSection").inert = !!look?.preset || look?.desktop === "classic";
}
function changeKind(kind) {
  const d = state.draft;
  if (kind === d.kind) return;
  if (kind !== "theme" && !confirm("仅保留" + (kind === "wall" ? "壁纸（清空组件）" : "组件（清空壁纸）") + "。其他内容可用撤销恢复，建议先保存草稿。继续？")) return;
  d.kind = kind;
  if (kind === "widget") {
    d.items = [d.items?.[state.selectedWidgetIdx] || d.items?.[0] || newCard()];
    state.selectedWidgetIdx = 0;
    if (state.openWidgets?.length > 1) {
      state.openWidgets = [state.openWidgets[Math.max(0, state.selectedOpenWidgetIdx)]];
      state.selectedOpenWidgetIdx = 0;
    }
    for (const ow of state.openWidgets || []) ow.slot = "free";
    delete d.wall;
    setMedia(null,null);
    fx.setConfig(initialFx);
  } else d.wall ??= createBlankThemeDraft(true).wall;
  if (kind === "wall") {
    delete d.items;
    state.selectedWidgetIdx = -1;
    state.openWidgets = [];
    state.selectedOpenWidgetIdx = -1;
  } else d.items ??= [];
  if (kind !== "theme") delete d.look;
  else d.look ??= createBlankThemeDraft().look;
  syncAll();
  switchTab(kind === "theme" ? "layout" : kind === "widget" ? "widgets" : "media");
}
function syncPlayback() {
  const vid = $("tbWallVideo");
  $("previewMotion").hidden = !state.mediaMeta?.isVideo && !fx.isActive();
  $("previewMotion").textContent = previewPaused ? "播放预览" : "暂停预览";
  if (state.view !== "editor" || vid.hidden || document.hidden || previewPaused) vid.pause();
  else if (vid.paused && state.mediaMeta?.isVideo) vid.play().catch(() => {});
}

/* ---------- Smart Magnetic Auto-Snapping Engine ---------- */
const SNAP_THRESHOLD = 0.015; // 1.5% of stage width/height

function clearSnapGuides() {
  $("tbSnapGuides").innerHTML = "";
}

function renderSnapGuides(vGuides, hGuides) {
  const wrap = $("tbSnapGuides");
  wrap.innerHTML = "";

  for (const g of vGuides) {
    const line = document.createElement("div");
    line.className = `snap-line-v${g.isCenter ? " is-center" : ""}`;
    line.style.left = `${g.pos * 100}%`;
    wrap.appendChild(line);

    if (g.label) {
      const badge = document.createElement("div");
      badge.className = "snap-badge";
      badge.style.left = `${g.pos * 100}%`;
      badge.style.top = "7%";
      badge.textContent = g.label;
      wrap.appendChild(badge);
    }
  }

  for (const g of hGuides) {
    const line = document.createElement("div");
    line.className = `snap-line-h${g.isCenter ? " is-center" : ""}`;
    line.style.top = `${g.pos * 100}%`;
    wrap.appendChild(line);

    if (g.label) {
      const badge = document.createElement("div");
      badge.className = "snap-badge";
      badge.style.left = "8%";
      badge.style.top = `${g.pos * 100}%`;
      badge.style.transform = "translate(0, -120%)";
      badge.textContent = g.label;
      wrap.appendChild(badge);
    }
  }
}

function computeMagneticSnap(rawStageX, rawStageY, excludeKey, altBypass = false) {
  if (!state.snapEnabled || altBypass) {
    clearSnapGuides();
    return { x: rawStageX, y: rawStageY };
  }

  const l = state.draft.look || {};
  const bounds = computeExtensionBounds(l.desktop || "bottom", l.side || "left");
  const bx = (nx) => bounds.left + nx * bounds.width;
  const by = (ny) => bounds.top + ny * bounds.span;

  const xTargets = [
    { pos: 0.5, label: "画面中线 50%", isCenter: true },
    { pos: bx(0.5), label: "可用区居中", isCenter: true },
    { pos: bx(0.172), label: "左留白轴" },
    { pos: bx(0.21), label: "简约轴" },
    { pos: 0.333, label: "三分线" },
    { pos: 0.667, label: "三分线" },
    { pos: bx(0.815), label: "右留白轴" },
  ];

  const yTargets = [
    { pos: 0.5, label: "垂直中线 50%", isCenter: true },
    { pos: by(0.16), label: "时间锚点" },
    { pos: by(0.275), label: "日期锚点" },
    { pos: by(0.385), label: "搜索锚点" },
    { pos: 0.333, label: "三分线" },
    { pos: 0.667, label: "三分线" },
  ];

  const parts = l.parts || [];
  for (const p of parts) {
    if (!p.visible || `part:${p.id}` === excludeKey) continue;
    xTargets.push({ pos: bx(p.x), label: `对齐 ${p.id}` });
    yTargets.push({ pos: by(p.y), label: `对齐 ${p.id}` });
  }

  const items = state.draft.items || [];
  items.forEach((it, idx) => {
    if (`widget:${idx}` === excludeKey) return;
    xTargets.push({ pos: it.x / 100, label: `对齐卡片${idx + 1}` });
    yTargets.push({ pos: it.y / 100, label: `对齐卡片${idx + 1}` });
  });

  (state.openWidgets || []).forEach((ow, idx) => {
    if (`openwidget:${idx}` === excludeKey || (ow.slot && ow.slot !== "free")) return;
    xTargets.push({ pos: (ow.x ?? 50) / 100, label: `对齐 ${ow.name || "开放组件"}` });
    yTargets.push({ pos: (ow.y ?? 50) / 100, label: `对齐 ${ow.name || "开放组件"}` });
  });

  let snappedX = rawStageX;
  let snappedY = rawStageY;
  const vGuides = [];
  const hGuides = [];

  let bestDx = SNAP_THRESHOLD;
  let bestXt = null;
  for (const t of xTargets) {
    const d = Math.abs(rawStageX - t.pos);
    if (d < bestDx) {
      bestDx = d;
      bestXt = t;
    }
  }
  if (bestXt) {
    snappedX = bestXt.pos;
    vGuides.push(bestXt);
  }

  let bestDy = SNAP_THRESHOLD;
  let bestYt = null;
  for (const t of yTargets) {
    const d = Math.abs(rawStageY - t.pos);
    if (d < bestDy) {
      bestDy = d;
      bestYt = t;
    }
  }
  if (bestYt) {
    snappedY = bestYt.pos;
    hGuides.push(bestYt);
  }

  renderSnapGuides(vGuides, hGuides);
  return { x: snappedX, y: snappedY };
}

function buildAuthenticDesktopChrome() {
  // 1. Header buttons & Minimal Shelf 9-dot icon
  $("tbHeaderLayout").innerHTML = HEADER_TOOL_SVGS.layout;
  $("tbToolZen").innerHTML = HEADER_TOOL_SVGS.zen;
  $("tbToolWorkshop").innerHTML = HEADER_TOOL_SVGS.workshop;
  $("tbToolPet").innerHTML = HEADER_TOOL_SVGS.pet;
  $("tbToolWall").innerHTML = HEADER_TOOL_SVGS.wall;
  $("tbToolSettings").innerHTML = HEADER_TOOL_SVGS.settings;
  $("tbShelf").innerHTML = TILES_9DOT_SVG;

  // 2. Bottom / Side Dock: 10 official colorful app icons + 11th 9-dot launcher button
  const dock = $("tbDock");
  const pinnedSites = OFFICIAL_SITES.slice(0, 10);
  dock.innerHTML =
    pinnedSites
      .map(
        (site) => `
      <div class="tb-dock-link">
        <span class="tb-app-icon" style="background:${site.bg}"><svg viewBox="0 0 64 64">${site.svg}</svg></span>
        <span class="tb-dock-tip">${site.name}</span>
      </div>`
      )
      .join("") +
    `<div class="tb-dock-link">
      <span class="tb-app-icon is-all-btn">${TILES_9DOT_SVG}</span>
      <span class="tb-dock-tip">全部应用</span>
    </div>`;

  // 3. Classic 常显 Mode: Monthly Calendar + 6x3 (17 apps + "+ 添加") Grid
  $("tbClassicCalendar").innerHTML = buildClassicCalendarHTML(new Date());
  $("tbClassicApps").innerHTML =
    OFFICIAL_SITES.map(
      (site) => `
      <div class="tb-classic-app">
        <span class="tb-app-icon" style="background:${site.bg}"><svg viewBox="0 0 64 64">${site.svg}</svg></span>
        <span class="tb-classic-app-name">${site.name}</span>
      </div>`
    ).join("") +
    `<div class="tb-classic-add">＋ 添加</div>`;
}

/* ---------- Dynamic Form Builders ---------- */
function initDynamicForms() {
  buildAuthenticDesktopChrome();

  const swatchWrap = $("outerAccentSwatches");
  swatchWrap.innerHTML = "";
  for (const item of OUTER_ACCENTS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "accent-enum-swatch";
    btn.style.background = item.value;
    btn.dataset.val = item.value;
    btn.title = `${item.label} (${item.value})`;
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", "false");
    btn.addEventListener("click", () => {
      state.draft.look.accent = item.value;
      syncAll();
    });
    swatchWrap.appendChild(btn);
  }

  const colorGrid = $("skinColorsGrid");
  colorGrid.innerHTML = "";
  for (const [key, labelText] of Object.entries(SKIN_SPECS.colors)) {
    const row = document.createElement("div");
    row.className = "field-row";
    row.innerHTML = `
      <span class="field-label">${labelText}</span>
      <div class="color-field">
        <input type="color" id="skinColorPicker_${key}" />
        <input type="text" id="skinColorText_${key}" maxlength="7" />
      </div>
    `;
    colorGrid.appendChild(row);
    const picker = row.querySelector(`#skinColorPicker_${key}`);
    const text = row.querySelector(`#skinColorText_${key}`);
    picker.addEventListener("input", () => {
      state.draft.look.skin[key] = picker.value.toLowerCase();
      text.value = picker.value.toLowerCase();
      if (key === "accent") state.draft.look.accent = nearestOuterAccent(picker.value);
      syncAll();
    });
    text.addEventListener("change", () => {
      let v = text.value.trim().toLowerCase();
      if (!v.startsWith("#")) v = "#" + v;
      if (/^#[a-f0-9]{6}$/.test(v)) {
        state.draft.look.skin[key] = v;
        picker.value = v;
        if (key === "accent") state.draft.look.accent = nearestOuterAccent(v);
        syncAll();
      } else {
        text.value = state.draft.look.skin[key];
      }
    });
  }

  const choiceLabels = {
    font: "时钟与日期字体",
    search: "搜索框",
    button: "按钮形态",
    dock: "Dock 底座",
    material: "材质",
    motion: "动效",
  };
  const choicesGrid = $("skinChoicesGrid");
  choicesGrid.innerHTML = "";
  for (const [key, map] of Object.entries(SKIN_SPECS.choices)) {
    const row = document.createElement("div");
    row.className = "field-row";
    const opts = Object.entries(map)
      .map(([val, name]) => `<option value="${val}">${name}</option>`)
      .join("");
    row.innerHTML = `
      <label class="field-label" for="skinChoice_${key}">${choiceLabels[key]}</label>
      <select id="skinChoice_${key}" class="select-control">${opts}</select>
    `;
    choicesGrid.appendChild(row);
    row.querySelector("select").addEventListener("change", (e) => {
      state.draft.look.skin[key] = e.target.value;
      syncAll();
    });
  }

  const partTitles = { time: "时间 (time)", today: "日期 (today)", search: "搜索框 (search)" };
  const partsWrap = $("partsControlsContainer");
  partsWrap.innerHTML = "";
  for (const id of LAYOUT_PARTS) {
    const card = document.createElement("div");
    card.className = "part-card";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;">
        <strong>${partTitles[id]}</strong>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
          <span style="color:var(--ink-secondary);font-size:11.5px;">显示</span>
          <input type="checkbox" id="partVis_${id}" checked style="accent-color:var(--accent);" />
        </label>
      </div>
      <div class="field-grid-3">
        <div class="field-row">
          <label class="field-label" for="partX_${id}"><span>X</span><span id="partXVal_${id}" class="field-val">0.17</span></label>
          <input type="range" id="partX_${id}" min="0" max="1" step="0.001" value="0.172" />
        </div>
        <div class="field-row">
          <label class="field-label" for="partY_${id}"><span>Y</span><span id="partYVal_${id}" class="field-val">0.09</span></label>
          <input type="range" id="partY_${id}" min="0" max="1" step="0.001" value="0.086" />
        </div>
        <div class="field-row">
          <label class="field-label" for="partSize_${id}"><span>字号%</span><span id="partSizeVal_${id}" class="field-val">80</span></label>
          <input type="range" id="partSize_${id}" min="30" max="300" step="1" value="80" />
        </div>
      </div>
    `;
    partsWrap.appendChild(card);

    const getPart = () => {
      const l = state.draft.look;
      if (!l || l.preset || l.desktop === "classic") return;
      l.parts ??= createBlankThemeDraft().look.parts;
      return l.parts.find(p => p.id === id);
    };
    card.querySelector(`#partVis_${id}`).addEventListener("change", (e) => {
      const p = getPart();
      if (p) p.visible = e.target.checked;
      syncAll();
    });
    for (const axis of ["X", "Y", "Size"]) {
      card.querySelector(`#part${axis}_${id}`).addEventListener("input", (e) => {
        const p = getPart();
        if (!p) return;
        const val = Number(e.target.value);
        if (axis === "X") p.x = Number(val.toFixed(3));
        if (axis === "Y") p.y = Number(val.toFixed(3));
        if (axis === "Size") p.size = Math.round(val);
        syncAll();
      });
    }
  }
}


function getActiveDrawableSource() {
  if (state.draft.wall?.source === "paint") return $("tbPaintCanvas");
  if (state.mediaMeta?.isVideo) return $("tbWallVideo").readyState >= 2 ? $("tbWallVideo") : null;
  const img = $("tbWallImg");
  if (!img.hidden && img.naturalWidth > 0) return img;
  return null;
}

/* ---------- Stage & Inspector Synchronization ---------- */
function syncStageVisuals() {
  const d = state.draft;
  const w = d.wall || { source: "paint", a: "#1e3a5f", b: "#e8b48a", angle: 162, pattern: "hills", fit: "cover", bright: 100, blur: 0, speed: "1" };
  const l = d.look;

  const paintCanvas = $("tbPaintCanvas");
  const img = $("tbWallImg");
  const vid = $("tbWallVideo");
  const mediaLayer = $("tbMediaLayer");
  const blankPrompt = $("tbBlankPrompt");

  if (d.kind === "widget") {
    blankPrompt.hidden = true;
    paintCanvas.hidden = false;
    img.hidden = true;
    vid.hidden = true;
    paintProceduralWall(paintCanvas, { a: "#1e293b", b: "#334155", angle: 145, pattern: "plain" }, 1280, 720);
    mediaLayer.style.filter = "none";
  } else if (w.source === "paint") {
    blankPrompt.hidden = true;
    paintCanvas.hidden = false;
    img.hidden = true;
    vid.hidden = true;
    paintProceduralWall(paintCanvas, w, 1280, 720);
    mediaLayer.style.filter = `brightness(${w.bright}%) blur(${w.blur}px)`;
  } else if (BUILT_INS.includes(w.source)) {
    blankPrompt.hidden = img.hidden = vid.hidden = true;
    paintCanvas.hidden = false;
    paintProceduralWall(paintCanvas,{a:"#1e293b",b:"#334155",angle:145,pattern:"plain"});
    mediaLayer.style.filter = "none";
  } else {
    paintCanvas.hidden = true;
    if (state.mediaMeta?.isVideo) {
      blankPrompt.hidden = true;
      vid.hidden = false;
      img.hidden = true;
      vid.style.objectFit = w.fit === "contain" ? "contain" : "cover";
      vid.style.objectPosition = w.fit === "top" ? "center top" : w.fit === "bottom" ? "center bottom" : "center";
      vid.playbackRate = Number(w.speed || 1);
    } else if (state.mediaUrl) {
      blankPrompt.hidden = true;
      img.hidden = false;
      vid.hidden = true;
      img.style.objectFit = w.fit === "contain" ? "contain" : "cover";
      img.style.objectPosition = w.fit === "top" ? "center top" : w.fit === "bottom" ? "center bottom" : "center";
    } else {
      img.hidden = true;
      vid.hidden = true;
      blankPrompt.hidden = false;
    }
    mediaLayer.style.filter = `brightness(${w.bright}%) blur(${w.blur}px)`;
  }

  const side = l?.side || "left";
  $("tbSafezoneOverlay").classList.toggle("is-visible", state.showSafeZone);
  $("safezoneHudBox").dataset.side = side;
  $("safezoneFocalBox").dataset.side = side;
  fx.setConfig({ safeSide: side });

  const hud = $("tbHudLayer");
  const hasMediaOrPaint = d.kind === "widget" || w.source !== "file" || Boolean(state.mediaUrl);
  hud.inert = state.pureWallView || d.kind === "wall" || !hasMediaOrPaint;
  hud.classList.toggle("is-hidden",hud.inert);

  if (l && d.kind === "theme") {
    const s = previewSkin(l,createBlankThemeDraft().look.skin);
    hud.dataset.motion = s.motion;
    hud.dataset.surface = l.surface;
    hud.dataset.search = s.search;
    hud.dataset.button = s.button;
    hud.dataset.dock = s.dock;
    hud.dataset.material = s.material;
    hud.dataset.desktop = l.desktop;
    hud.dataset.side = l.side;

    const faceMap = {
      line: '"Segoe UI Light",system-ui,sans-serif',
      sans: '"Segoe UI",system-ui,sans-serif',
      serif: 'Georgia,serif',
      mono: 'Consolas,monospace',
    };

    hud.style.setProperty("--skin-panel", s.panel);
    hud.style.setProperty("--skin-field", s.field);
    hud.style.setProperty("--skin-accent", s.accent);
    hud.style.setProperty("--skin-text", s.text);
    hud.style.setProperty("--skin-clock", s.clock);
    hud.style.setProperty("--skin-rim", s.rim);
    hud.style.setProperty("--skin-contrast", isLightColor(s.accent) ? "#10131b" : "#ffffff");
    hud.style.setProperty("--skin-face", faceMap[s.font] || faceMap.sans);
    hud.style.setProperty("--skin-radius", `${s.radius}px`);
    hud.style.setProperty("--skin-track", `${s.tracking}px`);
    hud.style.setProperty("--skin-glow", `${s.glow}px`);
    hud.style.setProperty("--skin-density", `${s.density}%`);
    hud.style.setProperty("--skin-opacity", `${l.opacity}%`);
    hud.style.setProperty("--skin-blur", `${l.glass}px`);
    hud.style.setProperty("--dock-scale", (l.size / 100).toFixed(3));
    hud.style.setProperty("--dock-space", `${l.space}px`);

    hud.classList.toggle("no-show-glass", l.showGlass === "0");
    hud.classList.toggle("no-show-names", l.showNames === "0");
    hud.classList.toggle("is-dock-hidden", l.hideDock === "1");

    const simNow = openWidgetsCtrl ? openWidgetsCtrl.currentSimDate() : new Date();
    const cal = calendarValues(simNow);
    const timeNode = $("partTimeContent");
    if (s.font === "line") timeNode.innerHTML = renderLineClockSVG(cal.time, s.tracking);
    else timeNode.textContent = cal.time;
    $("partTodayContent").textContent = cal.todayLong;
    if (l.desktop === "classic") {
      $("tbClassicCalendar").innerHTML = buildClassicCalendarHTML(simNow);
    }

    $("tbHeaderBar").hidden = false;
    const hasDock = l.desktop === "bottom" || l.desktop === "side";
    $("tbDockZone").hidden = !hasDock;
    $("tbDockGuide").hidden = !(hasDock && l.hideDock === "1" && l.showGuide !== "0");
    $("tbShelf").hidden = l.desktop !== "minimal";
    $("tbClassicSection").hidden = l.desktop !== "classic";

    const flagMap = { time: l.showClock !== "0", today: l.showDate !== "0", search: l.showQuery !== "0" };

    if (l.desktop === "classic") {
      const tEl = $("partTime");
      tEl.hidden = !flagMap.time;
      tEl.style.left = "50%";
      tEl.style.top = "14.5%";
      tEl.style.fontSize = "5.4cqw";

      const dEl = $("partToday");
      dEl.hidden = !flagMap.today;
      dEl.style.left = "50%";
      dEl.style.top = "23.2%";
      dEl.style.fontSize = "1.25cqw";

      const sEl = $("partSearch");
      sEl.hidden = !flagMap.search;
      sEl.style.left = "50%";
      sEl.style.top = "31.2%";
      sEl.querySelector(".tb-search-box").style.width = "41.5cqw";
    } else {
      const bounds = computeExtensionBounds(l.desktop, l.side);
      const activeParts =
        l.preset && THEME_KITS[l.preset]
          ? THEME_KITS[l.preset].parts.map(([x, y, size], idx) => ({ id: LAYOUT_PARTS[idx], x, y, size, visible: true }))
          : l.parts || createBlankThemeDraft().look.parts;

      const baseCqw = { time: 6.2, today: 1.3 };

      for (const p of activeParts) {
        const el = $(p.id === "time" ? "partTime" : p.id === "today" ? "partToday" : "partSearch");
        el.hidden = !(p.visible && flagMap[p.id]);
        el.style.left = `${(bounds.left + p.x * bounds.width) * 100}%`;
        el.style.top = `${(bounds.top + p.y * bounds.span) * 100}%`;
        if (p.id === "search") {
          el.querySelector(".tb-search-box").style.width = `${Math.max(17, 40 * (p.size / 100)).toFixed(2)}cqw`;
        } else {
          el.style.fontSize = `calc(${baseCqw[p.id]}cqw * ${p.size / 100})`;
        }
      }
    }
  } else if (d.kind === "widget") {
    $("partTime").hidden = true;
    $("partToday").hidden = true;
    $("partSearch").hidden = true;
    $("tbHeaderBar").hidden = true;
    $("tbDockZone").hidden = $("tbDockGuide").hidden = true;
    $("tbShelf").hidden = true;
    $("tbClassicSection").hidden = true;
  }

  syncPlayback();
  renderStageWidgets();
  openWidgetsCtrl?.renderStageOpenWidgets();
}

function renderStageWidgets() {
  const wrap = $("tbWidgetsContainer");
  wrap.innerHTML = "";
  if (state.draft.kind === "wall") return;

  const items = state.draft.items || [];
  const now = openWidgetsCtrl ? openWidgetsCtrl.currentSimDate() : new Date();
  const cal = calendarValues(now);
  const fontStack = {
    sans: '-apple-system,"PingFang SC",sans-serif',
    serif: 'Georgia,"Songti SC",serif',
    mono: 'ui-monospace,Consolas,monospace',
  };

  items.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = `tb-widget-card tw-${item.style || "soft"}${idx === state.selectedWidgetIdx ? " is-selected" : ""}`;
    card.style.left = `${item.x}%`;
    card.style.top = `${item.y}%`;
    card.style.color = item.ink;
    const alphaHex = Math.round((Number(item.alpha ?? 65) / 100) * 255)
      .toString(16)
      .padStart(2, "0");
    card.style.backgroundColor = `${item.paper}${alphaHex}`;
    card.style.fontFamily = fontStack[item.font || "sans"];
    card.style.textAlign = item.align || "center";
    card.style.transform = `translate(-50%, -50%) scale(${Number(item.scale || 100) / 100}) rotate(${Number(item.tilt || 0)}deg)`;

    if (item.type === "progress") {
      const pct = item.period === "year" ? cal.yearPercent : cal.dayPercent;
      card.innerHTML = `<b>${pct}%</b><div class="tb-widget-progress"><div style="width:${pct}%"></div></div>`;
    } else if (item.type === "clock") {
      card.innerHTML = `<b>${cal.time}</b>`;
    } else if (item.type === "date") {
      card.innerHTML = `<b>${cal.today}</b>`;
    } else if (item.type === "days") {
      const todayIso = [cal.year, String(cal.month).padStart(2, "0"), String(cal.day).padStart(2, "0")].join("-");
      const diff = Math.round((Date.parse(item.date) - Date.parse(todayIso)) / 86400000);
      card.innerHTML = `<b>${!Number.isFinite(diff) ? "—" : diff === 0 ? "今天" : `${diff} 天`}</b>`;
    }

    const span = document.createElement("span");
    try {
      span.textContent = item.dynamic === false ? item.text : expandExpression(item.text, now);
    } catch {
      span.textContent = item.text;
    }
    card.appendChild(span);

    card.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      state.selectedWidgetIdx = idx;
      switchTab("widgets");
      startStageDrag(ev, `widget:${idx}`, (nx, ny) => {
        item.x = Number((nx * 100).toFixed(1));
        item.y = Number((ny * 100).toFixed(1));
        syncAll();
      });
      syncAll();
    });

    wrap.appendChild(card);
  });
  // Keep the centre coordinates intact in the file. Only correct overflow in the preview.
  fitCards();
}

function fitCards() {
  const box = $("tbWidgetsContainer");
  const bounds = $("tbStage").getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const cards = [...box.children];
  for (const card of cards) card.style.translate = "";
  const rects = cards.map(card => card.getBoundingClientRect());
  rects.forEach((rect,i) => {
    const dx = Math.max(bounds.left + 6 - rect.left, Math.min(0,bounds.right - rect.right - 6));
    const dy = Math.max(bounds.top + 6 - rect.top, Math.min(0,bounds.bottom - rect.bottom - 6));
    cards[i].style.translate = dx + "px " + dy + "px";
  });
}

function syncInspectorControls() {
  syncKind();
  const d = state.draft;
  const w = d.wall || {};
  const l = d.look || createBlankThemeDraft().look;
  const s = l.skin || createBlankThemeDraft().look.skin;

  if (document.activeElement !== $("workNameInput")) $("workNameInput").value = d.name;
  for (const k of ["theme", "wall", "widget"]) {
    $(k === "theme" ? "kindBtnTheme" : k === "wall" ? "kindBtnWall" : "kindBtnWidget").setAttribute(
      "aria-pressed",
      String(d.kind === k)
    );
  }

  $("lookDesktopSelect").value = l.desktop;
  $("lookSideSelect").value = l.side;
  $("lookPresetSelect").value = l.preset || "";
  $("currentModeBadge").textContent =
    l.desktop === "side"
      ? `侧边 Dock · ${l.side === "right" ? "右侧" : "左侧"}`
      : MODE_LABELS[l.desktop] || "底部 Dock";
  document.querySelectorAll(".mode-sketch-card").forEach((card) => {
    card.setAttribute("aria-checked", String(card.dataset.mode === l.desktop));
    card.dataset.side = l.side;
  });
  $("lookSideLabel").textContent = l.desktop === "side" ? "侧边 Dock 显示位置" : "侧边 / 留白参考位置";
  $("partsModeHint").textContent =
    l.desktop === "classic" ? "经典常显固定居中" : l.preset ? "由预设接管" : "可拖拽磁吸";
  $("partsEditorSection").style.opacity = l.preset || l.desktop === "classic" ? "0.45" : "1";

  if (d.look) {
    const parts = l.preset ? THEME_KITS[l.preset].parts.map(([x,y,size],i) => ({id:LAYOUT_PARTS[i],x,y,size,visible:true})) :
      l.parts || createBlankThemeDraft().look.parts;
    for (const p of parts) {
      if ($(`partX_${p.id}`)) {
        $(`partX_${p.id}`).value = p.x;
        $(`partXVal_${p.id}`).textContent = p.x.toFixed(3);
        $(`partY_${p.id}`).value = p.y;
        $(`partYVal_${p.id}`).textContent = p.y.toFixed(3);
        $(`partSize_${p.id}`).value = p.size;
        $(`partSizeVal_${p.id}`).textContent = p.size;
        $(`partVis_${p.id}`).checked = p.visible;
      }
    }
  }

  $("flagShowClock").checked = l.showClock !== "0";
  $("flagShowDate").checked = l.showDate !== "0";
  $("flagShowQuery").checked = l.showQuery !== "0";
  $("flagHideDock").checked = l.hideDock === "1";
  $("flagShowGlass").checked = l.showGlass !== "0";
  $("flagShowNames").checked = l.showNames !== "0";
  $("flagShowGuide").checked = l.showGuide !== "0";

  if (d.wall) {
    $("wallSourceSelect").value = w.source;
    $("wallFitSelect").value = w.fit;
    $("wallBrightRange").value = w.bright;
    $("wallBrightVal").textContent = `${w.bright}%`;
    $("wallBlurRange").value = w.blur;
    $("wallBlurVal").textContent = `${w.blur} px`;
    $("wallSpeedSelect").value = String(w.speed || "1");

    const isPaint = w.source === "paint";
    $("paintWallControls").hidden = !isPaint;
    $("paintWallControls").style.display = isPaint ? "flex" : "none";
    if (isPaint) {
      $("paintColorAPicker").value = w.a || "#1e3a5f";
      $("paintColorAText").value = w.a || "#1e3a5f";
      $("paintColorBPicker").value = w.b || "#e8b48a";
      $("paintColorBText").value = w.b || "#e8b48a";
      $("paintPatternSelect").value = w.pattern || "hills";
      $("paintAngleRange").value = w.angle ?? 162;
      $("paintAngleVal").textContent = `${w.angle ?? 162}°`;
    }
  }

  $("fxPresetSelect").value = fx.config.preset;
  $("fxCountRange").value = fx.config.count;
  $("fxCountVal").textContent = fx.config.count;
  $("fxBloomRange").value = fx.config.bloom;
  $("fxBloomVal").textContent = `${fx.config.bloom}%`;
  $("fxTwinkleRange").value = fx.config.twinkle;
  $("fxTwinkleVal").textContent = `${fx.config.twinkle}%`;
  $("fxCameraRange").value = fx.config.camera;
  $("fxCameraVal").textContent = `${fx.config.camera}%`;
  $("fxProtectSafeZone").checked = fx.config.protectSafeZone;

  $("outerAccentHexVal").textContent = l.accent;
  document.querySelectorAll(".accent-enum-swatch").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.val === l.accent));
  });

  if (document.activeElement !== $("skinNameInput")) $("skinNameInput").value = s.name;
  if (document.activeElement !== $("skinPaletteInput")) $("skinPaletteInput").value = s.palette;
  if (document.activeElement !== $("skinToneInput")) $("skinToneInput").value = s.tone;

  for (const key of Object.keys(SKIN_SPECS.colors)) {
    $(`skinColorPicker_${key}`).value = s[key];
    if (document.activeElement !== $(`skinColorText_${key}`)) $(`skinColorText_${key}`).value = s[key];
  }
  for (const key of Object.keys(SKIN_SPECS.choices)) {
    $(`skinChoice_${key}`).value = s[key];
  }

  $("lookGlassRange").value = l.glass;
  $("lookGlassVal").textContent = `${l.glass} px`;
  $("lookOpacityRange").value = l.opacity;
  $("lookOpacityVal").textContent = `${l.opacity}%`;
  $("skinGlowRange").value = s.glow;
  $("skinGlowVal").textContent = `${s.glow} px`;
  $("skinRadiusRange").value = s.radius;
  $("skinRadiusVal").textContent = `${s.radius} px`;
  $("skinTrackingRange").value = s.tracking;
  $("skinTrackingVal").textContent = `${s.tracking} px`;
  $("skinDensityRange").value = s.density;
  $("skinDensityVal").textContent = `${s.density}%`;
  $("lookSizeRange").value = l.size;
  $("lookSizeVal").textContent = `${l.size}%`;
  $("lookSpaceRange").value = l.space;
  $("lookSpaceVal").textContent = l.space;

  syncWidgetsInspector();
  openWidgetsCtrl?.syncInspector();
  updateAiPromptPreview();
  syncViewMenuChecks();
}

function syncWidgetsInspector() {
  const list = state.draft.items || [];
  const tabs = $("widgetsListTabs");
  tabs.innerHTML = "";
  list.forEach((w, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `wf-step-chip${idx === state.selectedWidgetIdx ? " is-active" : ""}`;
    btn.textContent = `组件 ${idx + 1}`;
    btn.addEventListener("click", () => {
      state.selectedWidgetIdx = idx;
      syncAll();
    });
    tabs.appendChild(btn);
  });

  if (state.selectedWidgetIdx >= list.length) state.selectedWidgetIdx = list.length - 1;
  const active = list[state.selectedWidgetIdx];
  $("noWidgetPlaceholder").hidden = Boolean(active);
  $("widgetFormFields").hidden = !active;
  $("widgetFormFields").style.display = active ? "flex" : "none";
  if (!active) return;

  $("btnDeleteWidget").disabled = state.draft.kind === "widget";
  $("wgDynamic").checked = active.dynamic !== false;
  $("wgAlign").value = active.align || "center";
  $("moveUp").disabled = state.selectedWidgetIdx <= 0;
  $("moveDown").disabled = state.selectedWidgetIdx >= list.length - 1;
  $("wgTypeSelect").value = active.type;
  $("wgStyleSelect").value = active.style || "soft";
  if (document.activeElement !== $("wgTextInput")) $("wgTextInput").value = active.text;
  $("wgDateInput").value = active.date;
  $("wgFontSelect").value = active.font || "sans";
  $("wgPeriodSelect").value = active.period || "day";
  $("wgInkPicker").value = active.ink;
  $("wgInkText").value = active.ink;
  $("wgPaperPicker").value = active.paper;
  $("wgPaperText").value = active.paper;
  $("wgAlphaRange").value = active.alpha ?? 68;
  $("wgAlphaVal").textContent = `${active.alpha ?? 68}%`;
  $("wgScaleRange").value = active.scale ?? 100;
  $("wgScaleVal").textContent = `${active.scale ?? 100}%`;
  $("wgTiltRange").value = active.tilt ?? 0;
  $("wgTiltVal").textContent = `${active.tilt ?? 0}°`;
}

function getCompiledWireDraft() {
  const simNow = openWidgetsCtrl ? openWidgetsCtrl.currentSimDate() : new Date();
  return compileCompatibleDraftForV0174(state.draft, state.openWidgets, state.downgradeMode, simNow);
}

function syncValidationAndTelemetry() {
  track();
  const wireDraft = getCompiledWireDraft();
  const report = validateWorkDetailed(wireDraft, state.mediaBlob, state.mediaMeta);
  const owReport = validateOpenWidgets(state.openWidgets || []);

  const allChecks = [...report.checks];
  if (state.openWidgets?.length) {
    allChecks.push({
      title: "开放式组件与离线数据沙盒",
      ok: owReport.ok,
      detail: owReport.ok
        ? `${state.openWidgets.length} 个开放组件 · 本地载荷 ${(owReport.payloadBytes / 1024).toFixed(1)} / 512 KB（工程无损 / v0.17.4 自动降级）`
        : owReport.issues[0],
      isOpenWidgetCheck: true,
    });
  }
  const overallOk = report.ok && owReport.ok;

  const failedChecks = allChecks.filter((c) => !c.ok);
  const onlyMissingMedia =
    !overallOk &&
    failedChecks.length === 1 &&
    !state.mediaBlob &&
    state.draft.kind !== "widget" &&
    state.draft.wall?.source === "file" &&
    owReport.ok;

  const pill = $("validationStatusPill");
  pill.classList.toggle("is-warn", onlyMissingMedia);
  pill.classList.toggle("is-err", !overallOk && !onlyMissingMedia);
  $("validationStatusText").textContent = overallOk ? "校验通过" : onlyMissingMedia ? "待选壁纸" : "待完善";
  $("btnExportPackage").classList.toggle("is-dimmed", !overallOk);

  $("pktMagic").textContent = `${report.magic.trim()}\\r\\n`;
  $("pktLen").textContent = `${report.headerBytes} B`;
  $("pktJson").textContent = `${report.headerBytes} B UTF-8`;
  $("pktBlob").textContent =
    report.payloadBytes > 0 ? `${report.manifest.mime} · ${(report.payloadBytes / 1e6).toFixed(2)} MB` : "0 B";
  $("packetTotalReadout").textContent = `${(report.totalBytes / 1e6).toFixed(2)} MB`;

  const ul = $("validationChecklist");
  ul.innerHTML = "";
  for (const c of allChecks) {
    const li = document.createElement("li");
    li.className = `check-item ${c.ok ? "ok" : "err"}`;
    const box = document.createElement("div"), title = document.createElement("strong");
    title.textContent = c.title;
    const detail = document.createElement("div");
    detail.textContent = c.detail;
    box.append(title, detail);
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = c.ok ? "通过" : "修复";
    li.append(box, tag);
    if (!c.ok) {
      const go = document.createElement("button");
      go.className = "btn btn-sm";
      go.textContent = "前往修改";
      go.onclick = () => {
        if (c.isOpenWidgetCheck) {
          state.widgetSubtab = "open";
          switchTab("widgets");
          $("owNameInput")?.focus();
          return;
        }
        const match = c.detail.match(/^items\[(\d+)\]/);
        if (match) {
          state.widgetSubtab = "legacy";
          state.selectedWidgetIdx = Number(match[1]);
          syncWidgetsInspector();
        }
        const field = c.detail.startsWith("name") ? "workNameInput" : match ? (c.detail.includes(".date") ? "wgDateInput" : "wgTextInput") :
          c.detail.startsWith("wall") ? "wallSourceSelect" : c.detail.startsWith("look.skin") ? "skinNameInput" : "manifestJsonEditor";
        switchTab(match ? "widgets" : field === "wallSourceSelect" ? "media" : field === "skinNameInput" ? "skin" : "protocol");
        $(field).focus();
      };
      box.append(go);
    }
    ul.appendChild(li);
  }

  if (!state.jsonFocused && !pendingJson) $("manifestJsonEditor").value = JSON.stringify(report.manifest,null,2);

  if (state.draft.wall?.source === "paint") {
    $("telemetryMedia").textContent = `渐变 (${state.draft.wall.pattern})`;
  } else if (state.mediaMeta) {
    $("telemetryMedia").textContent = `${state.mediaMeta.width}×${state.mediaMeta.height} · ${state.mediaMeta.mime.split("/")[1].toUpperCase()}`;
  } else {
    $("telemetryMedia").textContent = "无壁纸素材";
  }

  $("telemetryContrast").textContent = "对比度 —";
  if (state.draft.look?.skin) {
    const cr = contrastRatio(state.draft.look.skin.text, state.draft.look.skin.panel);
    $("telemetryContrast").textContent = `对比度 ${cr.toFixed(1)}:1`;
  }
  const maxMb = Math.round(LIMITS.MAX_MEDIA_BYTES / (1024 * 1024));
  $("telemetrySize").textContent = `${(report.totalBytes / (1024 * 1024)).toFixed(2)} / ${maxMb} MiB`;
}

function syncAll() {
  syncStageVisuals();
  syncInspectorControls();
  syncValidationAndTelemetry();
  preview.update();
}

/* ---------- Dragging with Smart Magnetic Snapping ---------- */
function startStageDrag(startEvent, excludeKey, onMoveSnapped) {
  dragStart = timeline[cursor];
  startEvent.preventDefault();
  const rect = $("tbStage").getBoundingClientRect();

  function move(ev) {
    const rawX = Math.max(0.03, Math.min(0.97, (ev.clientX - rect.left) / Math.max(rect.width, 1)));
    const rawY = Math.max(0.02, Math.min(0.93, (ev.clientY - rect.top) / Math.max(rect.height, 1)));
    const snapped = computeMagneticSnap(rawX, rawY, excludeKey, ev.altKey);
    onMoveSnapped(snapped.x, snapped.y);
  }

  function up() {
    clearSnapGuides();
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", cancel);
    dragStart = null;
    track();
  }
  function cancel(e) {
    if (e.type === "keydown" && e.key !== "Escape") return;
    document.querySelectorAll(".tb-part.is-selected").forEach(el => el.classList.remove("is-selected"));
    if (dragStart) restore(dragStart);
    up();
  }

  window.addEventListener("pointermove", move);
  window.addEventListener("keydown",cancel);
  window.addEventListener("pointercancel",cancel);
  window.addEventListener("pointerup", up);
}

function bindStagePartDragging() {
  for (const id of LAYOUT_PARTS) {
    const el = $(id === "time" ? "partTime" : id === "today" ? "partToday" : "partSearch");
    el.addEventListener("pointerdown", (ev) => {
      if (state.draft.kind !== "theme") return;
      const l = state.draft.look;
      if (l.desktop === "classic") {
        notify("经典常显模式下顶部部件固定居中；切换至其他 Dock 模式可自由拖拽");
        return;
      }
      el.classList.add("is-selected");
      startStageDrag(ev, `part:${id}`, (snappedStageX, snappedStageY) => {
        if (l.preset && THEME_KITS[l.preset]) {
          l.parts = THEME_KITS[l.preset].parts.map(([x, y, size], idx) => ({
            id: LAYOUT_PARTS[idx], x, y, size, visible: true,
          }));
          l.preset = "";
        }
        l.parts ??= createBlankThemeDraft().look.parts;
        const part = l.parts.find((p) => p.id === id);
        const bounds = computeExtensionBounds(l.desktop, l.side);
        part.x = Number(Math.max(0, Math.min(1, (snappedStageX - bounds.left) / bounds.width)).toFixed(3));
        part.y = Number(Math.max(0, Math.min(1, (snappedStageY - bounds.top) / bounds.span)).toFixed(3));
        syncAll();
      });
      window.addEventListener("pointerup", () => el.classList.remove("is-selected"), { once: true });
    });
  }
}

/* ---------- Tabs ---------- */
function switchTab(tabId) {
  if (document.querySelector('.insp-tab[data-tab="' + tabId + '"]')?.disabled) return;
  if (document.body.classList.contains("studio-zoom")) preview.enlarge(false);
  if (tabId !== state.activeTab) document.querySelector(".inspector-body").scrollTop = 0;
  state.activeTab = tabId;
  preview.guide();
  if (!state.inspectorOpen) {
    state.inspectorOpen = true;
    syncViewMenuChecks();
  }
  document.querySelectorAll(".insp-tab").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.tab === tabId));
  });
  document.querySelectorAll(".insp-pane").forEach((pane) => {
    pane.classList.toggle("is-active", pane.id === `pane${tabId[0].toUpperCase()}${tabId.slice(1)}`);
  });
}

/* ---------- Top Menu Bar Dropdown Handling ---------- */
function closeAllMenus() {
  document.querySelectorAll(".menu-group.is-open").forEach((g) => {
    g.classList.remove("is-open");
    g.querySelector(".menu-trigger")?.setAttribute("aria-expanded", "false");
  });
}

function bindMenuBar() {
  document.querySelectorAll(".menu-group").forEach((group) => {
    const trigger = group.querySelector(".menu-trigger");
    trigger.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const wasOpen = group.classList.contains("is-open");
      closeAllMenus();
      if (!wasOpen) {
        group.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  window.addEventListener("click", closeAllMenus);
  window.addEventListener("keydown", (ev) => {
    if (document.querySelector("dialog[open]")) return;
    if (ev.key === "Escape") {
      document.querySelector(".menu-group.is-open .menu-trigger")?.focus();
      closeAllMenus();
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "n") {
      ev.preventDefault();
      openNewProject(false);
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "o") {
      ev.preventDefault();
      $("projectOpenInput").click();
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s" && state.view === "editor") {
      ev.preventDefault();
      saveProjectFile();
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "e" && state.view === "editor") {
      ev.preventDefault();
      exportTabrariumFile();
    }
  });

  document.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.closest(".menu-group")?.querySelector(".menu-trigger")?.focus();
      closeAllMenus();
      const act = btn.dataset.action;
      if (act === "new-blank-theme") openNewProject(false);
      else if (act === "new-gradient-theme") openNewProject(true);
      else if (act === "new-open-widget") openNewOpenWidgetProject();
      else if (act === "new-widget") {
        openNewProject(true,true);
      } else if (act === "open-project") $("projectOpenInput").click();
      else if (act === "import-file") $("fileImportInput").click();
      else if (act === "save-project") saveProjectFile();
      else if (act === "export-package") exportTabrariumFile();
      else if (act === "extract-media") extractEmbeddedMedia();
      else if (act === "go-home") setViewMode("welcome");
      else if (act === "resume-project") setViewMode("editor");
      else if (act === "close-project") closeCurrentProject();
      else if (act === "toggle-snap") {
        state.snapEnabled = !state.snapEnabled;
        syncViewMenuChecks();
        notify(state.snapEnabled ? "已开启拖拽磁吸对齐" : "已关闭拖拽磁吸对齐");
      } else if (act === "toggle-safezone") {
        state.showSafeZone = !state.showSafeZone;
        syncAll();
      } else if (act === "toggle-pure") {
        state.pureWallView = !state.pureWallView;
        syncAll();
      } else if (act === "toggle-inspector") {
        state.inspectorOpen = !state.inspectorOpen;
        syncViewMenuChecks();
      } else if (act === "toggle-ui-theme") {
        state.uiTheme = state.uiTheme === "dark" ? "light" : "dark";
        try { localStorage.setItem(THEME_STORAGE_KEY, state.uiTheme); } catch { notify("仅本次显示生效"); }
        applyUiTheme();
      } else if (act === "load-demo") loadDemoPreset(btn.dataset.demo);
      else if (act === "open-tutorial") $("tutorialModal").showModal();
      else if (act === "copy-agent-prompt") {
        navigator.clipboard?.writeText(buildUniversalAgentPrompt(state.hasProject ? state.draft.name : "自定义主题"));
        notify("已复制 AI 全流程制作提示词");
      } else if (act === "open-protocol-tab") {
        if (state.view === "editor" && state.hasProject) {
          switchTab("protocol");
        } else {
          $("tutorialModal").showModal();
        }
      }
    });
  });
}

/* ---------- Project Open / Demo Load / File Import ---------- */

function runSmartPaletteExtraction(showToast = true) {
  const src = getActiveDrawableSource();
  if (!src) {
    if (showToast) notify("请先导入壁纸或切换为渐变背景");
    return;
  }
  if (!state.draft.look?.skin) return notify("取色仅用于独立风格");
  const result = extractPaletteFromSource(src, state.draft.look.side);
  Object.assign(state.draft.look.skin, result.skin);
  state.draft.look.accent = result.outerAccent;
  state.draft.look.tone = result.tone;
  syncAll();
  if (showToast) {
    notify(`已提取 6 色皮肤 · 对比度 ${result.contrast}:1 · 枚举锁定 ${result.outerAccent}`);
  }
}

async function bakeDynamicVideoIntoTheme() {
  if (state.isRecording) return;
  const src = getActiveDrawableSource();
  if (!src) return notify("请先载入底图或使用渐变壁纸");
  if (!fx.isActive()) return notify("请先选择一个动态特效预设");

  const [wStr, hStr] = $("fxResSelect").value.split("x");
  fx.setConfig({ loopSeconds: Number($("fxDurationSelect").value) });

  if (!confirm("生成的视频将替换当前壁纸，可撤销。建议先下载工程保留原片。继续？")) return;
  const base = timeline[cursor];
  state.isRecording = true;
  $("fxRecordProgressWrap").hidden = false;
  $("fxRecordProgressWrap").style.display = "flex";
  $("btnBakeDynamicVideo").disabled = true;

  try {
    const videoBlob = await fx.recordSeamlessVideo({
      sourceDrawable: src,
      wallFilter: state.draft.wall,
      width: Number(wStr),
      height: Number(hStr),
      fps: 30,
      onProgress: (ratio, frame, total) => {
        const pct = Math.round(ratio * 100);
        $("fxRecordBarFill").style.width = `${pct}%`;
        $("fxRecordPercent").textContent = `${pct}% (${frame}/${total})`;
      },
    });
    const meta = await probeMediaDimensions(videoBlob);
    if (base !== timeline[cursor]) throw Error("合成期间发生编辑，已保留当前修改");
    state.draft.wall = fileWall(state.draft.wall);
    state.draft.wall.bright = 100;
    state.draft.wall.blur = 0;
    fx.setConfig({ preset: "none" });
    setMedia(videoBlob, meta);
    syncAll();
    notify(`合成完成 (${videoBlob.type} · ${(videoBlob.size / 1e6).toFixed(2)} MB)`);
  } catch (err) {
    notify(`合成失败：${err.message}`);
  } finally {
    state.isRecording = false;
    $("btnBakeDynamicVideo").disabled = false;
    setTimeout(() => {
      $("fxRecordProgressWrap").hidden = true;
      $("fxRecordProgressWrap").style.display = "none";
      $("fxRecordBarFill").style.width = "0%";
    }, 1000);
  }
}

async function exportTabrariumFile() {
  try {
    const owCheck = validateOpenWidgets(state.openWidgets || []);
    if (!owCheck.ok) throw Error(owCheck.issues[0]);
    const preWire = getCompiledWireDraft();
    const check = validateWorkDetailed({...preWire,name:"检查"},state.mediaBlob,state.mediaMeta);
    if (!check.ok) throw Error(check.checks.find(c=>!c.ok).detail);
    const output=await nameOutput("export");
    if (!output) return;
    const {blob:media,meta} = capture();
    const exportWireDraft = getCompiledWireDraft();
    exportWireDraft.name = state.draft.name;
    const blob = await packTabrarium(exportWireDraft,media,meta);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = output.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 25000);
    saveRecentEntry(state.draft.name, state.draft.kind);
    notify(
      state.openWidgets?.length
        ? `已请求下载 v0.17.4 兼容分享包「${output.filename}」；记得同时「下载工程」无损保留开放组件与本地数据`
        : `已请求下载「${output.filename}」(${(blob.size / 1e6).toFixed(2)} MB)`
    );
  } catch (err) {
    switchTab("protocol");
    reportFailure(err.message);
  }
}

async function extractEmbeddedMedia() {
  if (!state.mediaBlob) return notify("当前工程没有内嵌壁纸素材");
  const output=await nameOutput("media");
  if (!output) return;
  const url = URL.createObjectURL(state.mediaBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = output.filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

function updateAiPromptPreview() {
  $("aiPromptOutput").value = buildWallpaperPrompt({
    subject: $("aiSubjectInput").value,
    style: $("aiStyleSelect").value,
    mood: $("aiMoodSelect").value,
    side: state.draft.look?.side || "left",
  });
}

/* ---------- 60fps FX Loop ---------- */
function startLiveFxLoop() {
  const canvas = $("tbFxCanvas");
  const ctx = canvas.getContext("2d");

  let drewFrame = false;
  function frame(nowMs) {
    if (!previewPaused && !document.hidden && state.view === "editor" && fx.isActive() && state.draft.kind !== "widget") {
      drewFrame = true;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.max(1, Math.floor(rect.width * dpr));
      const th = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      const loopMs = Math.max(4, Number(fx.config.loopSeconds || 10)) * 1000;
      const tn = (nowMs % loopMs) / loopMs;
      fx.renderFrame(ctx, canvas.width, canvas.height, tn, null, null);
      const camAmp = (Number(fx.config.camera || 0) / 100) * 1.4;
      const tau = Math.PI * 2 * tn;
      $("tbMediaLayer").style.transform =
        camAmp > 0
          ? `scale(${(1 + camAmp * 0.015).toFixed(4)}) translate(${(Math.sin(tau) * camAmp * 0.45).toFixed(2)}%, ${(Math.cos(tau) * camAmp * 0.35).toFixed(2)}%)`
          : "none";
    } else if (drewFrame) {
      drewFrame = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      $("tbMediaLayer").style.transform = "none";
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ---------- Bind All UI Events ---------- */
function bindEvents() {
  $("brandHomeBtn").addEventListener("click", () => {
    if (state.view === "editor") setViewMode("welcome");
  });
  $("btnResumeProject").addEventListener("click", () => {
    if (state.hasProject) setViewMode("editor");
  });
  $("btnPortalThemeToggle").addEventListener("click", () => {
    state.uiTheme = state.uiTheme === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_STORAGE_KEY, state.uiTheme); } catch { notify("仅本次显示生效"); }
    applyUiTheme();
  });
  $("btnPortalTutorial").addEventListener("click", () => ($("tutorialModal").showModal()));

  $("welcomeNewBlank").addEventListener("click", () => openNewProject(false));
  $("welcomeNewOpenWidget")?.addEventListener("click", () => openNewOpenWidgetProject());
  $("welcomeOpenFile").addEventListener("click", () => $("fileImportInput").click());
  $("welcomeOpenGradient").addEventListener("click", () => openNewProject(true));
  document.querySelectorAll("[data-welcome-demo]").forEach((b) => {
    b.addEventListener("click", () => loadDemoPreset(b.dataset.welcomeDemo));
  });

  $("closeTutorialBtn").addEventListener("click", () => ($("tutorialModal").close()));
  $("tutorialModal").addEventListener("click", (e) => {
    if (e.target === $("tutorialModal")) $("tutorialModal").close();
  });

  // File Inputs & Global Drag-Drop
  $("fileImportInput").addEventListener("change", (e) => {
    if (e.target.files?.[0]) handleIncomingFile(e.target.files[0]);
    e.target.value = "";
  });
  $("mediaOnlyInput").addEventListener("change", (e) => {
    if (e.target.files?.[0]) handleIncomingFile(e.target.files[0]);
    e.target.value = "";
  });
  $("projectOpenInput").addEventListener("change", (e) => {
    if (e.target.files?.[0]) handleIncomingFile(e.target.files[0]);
    e.target.value = "";
  });

  $("btnBlankUploadMedia").addEventListener("click", () => $("mediaOnlyInput").click());
  $("btnBlankUseGradient").addEventListener("click", () => {
    state.draft.wall = createBlankThemeDraft(true).wall;
    setMedia(null,null);
    syncAll();
  });

  window.addEventListener("dragover", (e) => {
    e.preventDefault();
    $("dropzoneBanner").classList.add("is-active");
  });
  window.addEventListener("dragleave", (e) => {
    if (e.relatedTarget === null) $("dropzoneBanner").classList.remove("is-active");
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    $("dropzoneBanner").classList.remove("is-active");
    if (e.dataTransfer?.files?.[0]) handleIncomingFile(e.dataTransfer.files[0]);
  });

  // Tabs & Editor Topbar
  document.querySelectorAll(".insp-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  $("validationStatusPill").addEventListener("click", () => switchTab("protocol"));
  $("btnTopSaveProject").addEventListener("click", saveProjectFile);
  $("btnExportPackage").addEventListener("click", exportTabrariumFile);
  $("workNameInput").addEventListener("input", (e) => {
    state.draft.name = e.target.value;
    $("resumeProjectName").textContent = e.target.value || "当前工程";
    syncValidationAndTelemetry();
  });
  for (const [id, kind] of [
    ["kindBtnTheme", "theme"],
    ["kindBtnWall", "wall"],
    ["kindBtnWidget", "widget"],
  ]) {
    $(id).addEventListener("click", () => {
      changeKind(kind);
    });
  }

  // Stage Status Bar Toggles
  $("btnToggleSnap").addEventListener("click", () => {
    state.snapEnabled = !state.snapEnabled;
    syncViewMenuChecks();
    notify(state.snapEnabled ? "磁吸对齐已开启" : "磁吸对齐已关闭");
  });
  $("btnToggleSafezone").addEventListener("click", () => {
    state.showSafeZone = !state.showSafeZone;
    syncAll();
  });
  $("btnTogglePureWall").addEventListener("click", () => {
    state.pureWallView = !state.pureWallView;
    syncAll();
  });
  $("btnAutoExtractStage").addEventListener("click", () => runSmartPaletteExtraction(true));
  $("btnAutoPaletteInspector").addEventListener("click", () => runSmartPaletteExtraction(true));

  // Layout Controls & 4 Authentic Desktop / Dock Modes
  const applyDesktopMode = (mode, nextSide) => {
    state.draft.look.desktop = mode;
    if (mode === "classic") delete state.draft.look.parts;
    if (nextSide) state.draft.look.side = nextSide;
    if (state.draft.look.preset && THEME_KITS[state.draft.look.preset]?.mode !== mode) {
      state.draft.look.preset = "";
    }
    syncAll();
  };

  document.querySelectorAll(".mode-sketch-card").forEach((card) => {
    card.addEventListener("click", () => {
      const mode = card.dataset.mode;
      if (mode === "side" && state.draft.look.desktop === "side") {
        const flipped = state.draft.look.side === "left" ? "right" : "left";
        applyDesktopMode("side", flipped);
        notify(`已切换至侧边 Dock · ${flipped === "right" ? "右侧" : "左侧"}`);
      } else {
        applyDesktopMode(mode);
      }
    });
  });

  $("lookDesktopSelect").addEventListener("change", (e) => applyDesktopMode(e.target.value));

  $("lookSideSelect").addEventListener("change", (e) => {
    state.draft.look.side = e.target.value;
    const presetKit = state.draft.look.preset && THEME_KITS[state.draft.look.preset];
    if (presetKit?.side && presetKit.side !== e.target.value) {
      state.draft.look.preset = "";
    }
    syncAll();
  });

  $("lookPresetSelect").addEventListener("change", (e) => {
    const val = e.target.value;
    state.draft.look.preset = val;
    if (val && THEME_KITS[val]) {
      delete state.draft.look.parts;
      state.draft.look.desktop = THEME_KITS[val].mode;
      if (THEME_KITS[val].side) state.draft.look.side = THEME_KITS[val].side;
    }
    syncAll();
  });

  $("btnAlignCenter").addEventListener("click", () => {
    if (state.draft.look.desktop === "classic") state.draft.look.desktop = "bottom";
    state.draft.look.preset = "";
    state.draft.look.parts = [
      { id: "time", x: 0.5, y: 0.18, size: 95, visible: true },
      { id: "today", x: 0.5, y: 0.32, size: 100, visible: true },
      { id: "search", x: 0.5, y: 0.48, size: 93, visible: true },
    ];
    syncAll();
    notify("已设为标准居中排布");
  });

  $("btnSnapGoldenLayout").addEventListener("click", () => {
    if (state.draft.look.desktop === "classic") state.draft.look.desktop = "bottom";
    state.draft.look.preset = "";
    if (state.draft.look.desktop !== "side") state.draft.look.side = "left";
    state.draft.look.parts = [
      { id: "time", x: 0.172, y: 0.086, size: 80, visible: true },
      { id: "today", x: 0.172, y: 0.185, size: 98, visible: true },
      { id: "search", x: 0.172, y: 0.302, size: 54, visible: true },
    ];
    state.showSafeZone = true;
    syncAll();
    notify("已对齐至左侧留白位");
  });

  $("btnAlignRightSafe").addEventListener("click", () => {
    if (state.draft.look.desktop === "classic") state.draft.look.desktop = "bottom";
    state.draft.look.preset = "";
    if (state.draft.look.desktop !== "side") state.draft.look.side = "right";
    state.draft.look.parts = [
      { id: "time", x: 0.815, y: 0.086, size: 80, visible: true },
      { id: "today", x: 0.815, y: 0.185, size: 98, visible: true },
      { id: "search", x: 0.815, y: 0.302, size: 54, visible: true },
    ];
    state.showSafeZone = true;
    syncAll();
    notify("已对齐至右侧留白位");
  });

  for (const [id, key] of [
    ["flagShowClock", "showClock"],
    ["flagShowDate", "showDate"],
    ["flagShowQuery", "showQuery"],
    ["flagHideDock", "hideDock"],
    ["flagShowGlass", "showGlass"],
    ["flagShowNames", "showNames"],
    ["flagShowGuide", "showGuide"],
  ]) {
    $(id).addEventListener("change", (e) => {
      state.draft.look[key] = e.target.checked ? "1" : "0";
      syncAll();
    });
  }

  for (const id of ["aiSubjectInput", "aiStyleSelect", "aiMoodSelect"]) {
    $(id).addEventListener("input", updateAiPromptPreview);
    $(id).addEventListener("change", updateAiPromptPreview);
  }
  $("btnCopyImagePrompt").addEventListener("click", () => {
    navigator.clipboard?.writeText($("aiPromptOutput").value);
    notify("已复制 16:9 生图提示词");
  });
  $("btnCopyAgentPrompt").addEventListener("click", () => {
    navigator.clipboard?.writeText(buildUniversalAgentPrompt($("aiSubjectInput").value));
    notify("已复制全流程 AI 制作提示词");
  });

  // Media & FX
  $("btnUploadMediaPane").addEventListener("click", () => $("mediaOnlyInput").click());
  $("wallSourceSelect").addEventListener("change", (e) => {
    if (e.target.value !== "file") setMedia(null,null);
    state.draft.wall = {...fileWall(state.draft.wall),source:e.target.value};
    if (e.target.value === "paint") {
      state.draft.wall.a = state.draft.wall.a || "#1e3a5f";
      state.draft.wall.b = state.draft.wall.b || "#e8b48a";
      state.draft.wall.angle = state.draft.wall.angle ?? 162;
      state.draft.wall.pattern = state.draft.wall.pattern || "hills";
    }
    syncAll();
  });
  $("wallFitSelect").addEventListener("change", (e) => ((state.draft.wall.fit = e.target.value), syncAll()));
  $("wallBrightRange").addEventListener("input", (e) => ((state.draft.wall.bright = Number(e.target.value)), syncAll()));
  $("wallBlurRange").addEventListener("input", (e) => ((state.draft.wall.blur = Number(e.target.value)), syncAll()));
  $("wallSpeedSelect").addEventListener("change", (e) => ((state.draft.wall.speed = e.target.value), syncAll()));

  for (const [pId, tId, prop] of [
    ["paintColorAPicker", "paintColorAText", "a"],
    ["paintColorBPicker", "paintColorBText", "b"],
  ]) {
    $(pId).addEventListener("input", (e) => ((state.draft.wall[prop] = e.target.value.toLowerCase()), syncAll()));
    $(tId).addEventListener("change", (e) => {
      const v = e.target.value.trim().toLowerCase();
      if (/^#[a-f0-9]{6}$/.test(v)) state.draft.wall[prop] = v;
      syncAll();
    });
  }
  $("paintPatternSelect").addEventListener("change", (e) => ((state.draft.wall.pattern = e.target.value), syncAll()));
  $("paintAngleRange").addEventListener("input", (e) => ((state.draft.wall.angle = Number(e.target.value)), syncAll()));

  $("fxPresetSelect").addEventListener("change", (e) => {
    fx.setConfig({ preset: e.target.value });
    syncAll();
  });
  for (const [id, prop] of [
    ["fxCountRange", "count"],
    ["fxBloomRange", "bloom"],
    ["fxTwinkleRange", "twinkle"],
    ["fxCameraRange", "camera"],
  ]) {
    $(id).addEventListener("input", (e) => {
      fx.setConfig({ [prop]: Number(e.target.value) });
      syncInspectorControls();
      syncPlayback();
      track();
    });
  }
  $("fxProtectSafeZone").addEventListener("change", (e) => fx.setConfig({ protectSafeZone: e.target.checked }));
  $("fxDurationSelect").addEventListener("change", (e) => fx.setConfig({ loopSeconds: Number(e.target.value) }));
  $("btnBakeDynamicVideo").addEventListener("click", bakeDynamicVideoIntoTheme);

  // Skin
  for (const [id, prop] of [
    ["skinNameInput", "name"],
    ["skinPaletteInput", "palette"],
    ["skinToneInput", "tone"],
  ]) {
    $(id).addEventListener("input", (e) => {
      state.draft.look.skin[prop] = e.target.value;
      syncValidationAndTelemetry();
      preview.update();
    });
  }
  for (const [id, objKey, prop] of [
    ["lookGlassRange", "look", "glass"],
    ["lookOpacityRange", "look", "opacity"],
    ["lookSizeRange", "look", "size"],
    ["lookSpaceRange", "look", "space"],
    ["skinGlowRange", "skin", "glow"],
    ["skinRadiusRange", "skin", "radius"],
    ["skinTrackingRange", "skin", "tracking"],
    ["skinDensityRange", "skin", "density"],
  ]) {
    $(id).addEventListener("input", (e) => {
      (objKey === "skin" ? state.draft.look.skin : state.draft.look)[prop] = Number(e.target.value);
      syncAll();
    });
  }

  // Widgets
  $("btnAddWidget").addEventListener("click", () => {
    state.draft.items = state.draft.items || [];
    if (state.draft.items.length >= 6) return notify("最多容纳 6 个组件");
    const skin = state.draft.look?.skin;
    state.draft.items.push({
      type: "note",
      text: "{{hour < 12 ? '早安' : '你好'}} · {{time}}",
      dynamic: true,
      date: "2026-12-31",
      ink: skin?.clock || "#f8fafc",
      paper: skin?.panel || "#0f172a",
      alpha: 68,
      scale: 100,
      x: state.draft.items.length < 3 ? 17 : 83,
      y: 32 + (state.draft.items.length % 3) * 20,
      style: "soft",
      font: "sans",
      align: "center",
      tilt: 0,
    });
    state.selectedWidgetIdx = state.draft.items.length - 1;
    syncAll();
  });
  $("btnDeleteWidget").addEventListener("click", () => {
    if (state.draft.kind === "widget" && state.draft.items.length <= 1) return notify("组件作品至少保留 1 个");
    if (state.selectedWidgetIdx >= 0) {
      state.draft.items.splice(state.selectedWidgetIdx, 1);
      state.selectedWidgetIdx = Math.max(-1, state.draft.items.length - 1);
      syncAll();
    }
  });
  const activeWidget = () => state.draft.items?.[state.selectedWidgetIdx];
  $("wgTypeSelect").addEventListener("change", (e) => activeWidget() && ((activeWidget().type = e.target.value), syncAll()));
  $("wgStyleSelect").addEventListener("change", (e) => activeWidget() && ((activeWidget().style = e.target.value), syncAll()));
  $("wgTextInput").addEventListener("input", (e) => {
    const w = activeWidget();
    if (w) {
      w.text = e.target.value;
      syncStageVisuals();
      syncValidationAndTelemetry();
    }
  });
  document.querySelectorAll(".var-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const w = activeWidget();
      if (!w) return;
      const next = (w.text + " " + chip.dataset.insert).trim();
      if (next.length > 180) return notify("文字超过 180 码元，请先缩短");
      w.dynamic = true;
      w.text = next;
      $("wgTextInput").value = w.text;
      syncAll();
    });
  });
  $("wgDateInput").addEventListener("change", (e) => activeWidget() && ((activeWidget().date = e.target.value), syncAll()));
  $("wgFontSelect").addEventListener("change", (e) => activeWidget() && ((activeWidget().font = e.target.value), syncAll()));
  $("wgPeriodSelect").addEventListener("change", (e) => activeWidget() && ((activeWidget().period = e.target.value), syncAll()));
  for (const [pId, tId, prop] of [
    ["wgInkPicker", "wgInkText", "ink"],
    ["wgPaperPicker", "wgPaperText", "paper"],
  ]) {
    $(pId).addEventListener("input", (e) => activeWidget() && ((activeWidget()[prop] = e.target.value.toLowerCase()), syncAll()));
    $(tId).addEventListener("change", (e) => {
      const w = activeWidget();
      const v = e.target.value.trim().toLowerCase();
      if (w && /^#[a-f0-9]{6}$/.test(v)) w[prop] = v;
      syncAll();
    });
  }
  for (const [id, prop] of [
    ["wgAlphaRange", "alpha"],
    ["wgScaleRange", "scale"],
    ["wgTiltRange", "tilt"],
  ]) {
    $(id).addEventListener("input", (e) => activeWidget() && ((activeWidget()[prop] = Number(e.target.value)), syncAll()));
  }

  // Protocol / Export
  const jsonEd = $("manifestJsonEditor");
  jsonEd.addEventListener("focus", () => (state.jsonFocused = true));
  jsonEd.addEventListener("blur", () => (state.jsonFocused = false));
  $("btnCopyManifestJson").addEventListener("click", () => {
    navigator.clipboard?.writeText(jsonEd.value);
    notify("已复制 JSON");
  });
  $("btnApplyManifestJson").addEventListener("click", () => {
    try {
      if (pendingJson && jsonBase !== timeline[cursor] && !confirm("画布在编辑 JSON 后发生变化。用这份 JSON 覆盖当前设计？可撤销。")) return;
      const parsed = JSON.parse(jsonEd.value);
      checkManifest(parsed);
      const usesMedia = parsed.wall?.source === "file";
      if (usesMedia && (parsed.bytes !== state.mediaBlob?.size || parsed.mime !== state.mediaBlob?.type))
        throw Error("mime / bytes 必须匹配当前原片，请在壁纸中选择文件");
      if (new TextEncoder().encode(JSON.stringify(parsed)).length > LIMITS.MAX_HEADER) throw Error("清单超过 32768 字节");
      state.draft = readDesign(parsed);
      if (!usesMedia) setMedia(null,null);
      state.selectedWidgetIdx = state.draft.items?.length ? 0 : -1;
      pendingJson = state.jsonFocused = false;
      syncAll();
      notify("已应用 JSON");
    } catch (err) {
      reportFailure("JSON 未应用。" + err.message);
    }
  });
  $("btnSaveProjectBottom").addEventListener("click", saveProjectFile);
  $("btnExportPackageBottom").addEventListener("click", exportTabrariumFile);
  $("btnExtractRawMedia").addEventListener("click", extractEmbeddedMedia);
}

/* ---------- Zero-Config Local Cache & Offline PWA Registration ---------- */
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker
      .register("./sw.js", { scope: "./" })
      .then((reg) => {
        setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
      })
      .catch(() => {});
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

const MOBILE_UA_RE =
  /Android.*Mobile|iPhone|iPod|Windows Phone|IEMobile|Opera Mini|BlackBerry|HarmonyOS|OpenHarmony|ArkWeb|MicroMessenger|MQQBrowser|QQ\/|Quark|UCBrowser|MiuiBrowser|HeyTapBrowser|VivoBrowser|HuaweiBrowser|HonorBrowser|baiduboxapp|SogouMobileBrowser|AlipayClient|DingTalk|Lark|Feishu|Weibo|\bPhone\b|\bMobi(?:le)?\b/i;

function isMobileBlocked() {
  if (document.documentElement.getAttribute("data-device") === "mobile") return true;
  const ua = navigator.userAgent || "";
  const uaMobile = navigator.userAgentData?.mobile === true || MOBILE_UA_RE.test(ua);
  const pureTouchMobile =
    (navigator.maxTouchPoints || 0) > 0 &&
    !!window.matchMedia?.("(hover: none) and (any-hover: none) and (pointer: coarse) and (any-pointer: coarse)").matches;
  const dpr = window.devicePixelRatio || 1;
  const rawMin = Math.min(window.screen.width || 9999, window.screen.height || 9999);
  const cssMin = rawMin > 900 && dpr >= 2 ? rawMin / dpr : rawMin;
  const touchPhoneScreen =
    !!window.matchMedia?.("(hover: none) and (pointer: coarse)").matches &&
    (rawMin <= 600 || cssMin <= 600);
  if (uaMobile || pureTouchMobile || touchPhoneScreen || location.search.includes("mobile=1")) {
    document.documentElement.setAttribute("data-device", "mobile");
    return true;
  }
  return false;
}

async function copyTextSafe(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback for mobile WebViews
    }
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/* ---------- Boot to Clean Welcome View (Desktop Only) ---------- */
function boot() {
  applyUiTheme();
  registerServiceWorker();

  if (isMobileBlocked()) {
    const copyBtn = $("btnCopyDesktopUrl");
    copyBtn?.addEventListener("click", async () => {
      const targetUrl = "https://tabrariumeditor.ipv64.net";
      const ok = await copyTextSafe(targetUrl);
      if (copyBtn) {
        copyBtn.textContent = ok ? "已复制 ✓" : "请长按复制";
        setTimeout(() => {
          copyBtn.textContent = "复制网址";
        }, 2000);
      }
      notify(ok ? "已复制网址，请发送至电脑浏览器打开" : "请长按上方网址手动复制");
    });
    return;
  }

  initDynamicForms();
  openWidgetsCtrl = createOpenWidgetsController({
    state,
    syncAll,
    switchTab,
    notify,
    reportFailure,
    startStageDrag,
    getActiveSkin: () =>
      state.draft.look ? previewSkin(state.draft.look, createBlankThemeDraft().look.skin) : createBlankThemeDraft().look.skin,
  });
  openWidgetsCtrl.bindEvents();
  bindMenuBar();
  bindStagePartDragging();
  bindEvents();
  bindEditing();
  preview=attachPreview({state,syncAll,switchTab,notify});
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{ if (state.draft.look?.tone==="system") syncAll(); });
  new ResizeObserver(() => {
    fitCards();
    openWidgetsCtrl?.fitOpenCards();
  }).observe($("tbStage"));
  document.addEventListener("visibilitychange",syncPlayback);
  startLiveFxLoop();
  setViewMode("welcome");
  setInterval(() => {
    if (state.view === "editor") syncStageVisuals();
  }, 20000);
}

boot();
