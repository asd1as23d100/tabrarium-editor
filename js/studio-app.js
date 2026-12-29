/**
 * studio-app.js
 * Tabrarium Theme Studio — Clean Light IDE Controller
 * Features: Welcome Start View, Top IDE Menu Bar, .tabrariumproj Save/Open,
 * Smart Magnetic Auto-Snapping Guides, .tabrarium Round-Trip Unpack/Pack.
 */

import {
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
} from "./tabrarium-protocol.js?v=pwa8";

import {
  contrastRatio,
  extractPaletteFromSource,
  buildWallpaperPrompt,
  buildUniversalAgentPrompt,
} from "./palette-prompt.js?v=pwa8";

import { DynamicFxCompositor } from "./fx-compositor.js?v=pwa8";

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
};

/* ---------- Application State ---------- */
const state = {
  view: "welcome", // "welcome" | "editor"
  hasProject: false,
  draft: createBlankThemeDraft(false),
  mediaBlob: null,
  mediaUrl: null,
  mediaMeta: null,
  selectedWidgetIdx: -1,
  snapEnabled: true,
  showSafeZone: false,
  pureWallView: false,
  inspectorOpen: true,
  uiTheme: localStorage.getItem(THEME_STORAGE_KEY) || "light",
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
    clearSnapGuides();
    renderRecentList();
  }
}

async function closeCurrentProject() {
  state.hasProject = false;
  state.selectedWidgetIdx = -1;
  fx.setConfig({ preset: "none" });
  await setMediaBlob(null);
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
  $("welcomeTutorialBtn").addEventListener("click", () => ($("tutorialModal").hidden = false));
  $("welcomePromptBtn").addEventListener("click", () => {
    navigator.clipboard?.writeText(buildUniversalAgentPrompt(state.draft.name));
    notify("已复制 AI 全流程制作提示词（含 look.accent 枚举锁）");
  });
}

/* ---------- Project File (.tabrariumproj) Save / Open ---------- */
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function saveProjectFile() {
  try {
    const proj = {
      format: "tabrarium-studio-project-v1",
      savedAt: new Date().toISOString(),
      draft: state.draft,
      fxConfig: fx.config,
      media: null,
    };

    if (state.mediaBlob && state.draft.wall?.source === "file") {
      if (state.mediaBlob.size <= 64 * 1024 * 1024) {
        proj.media = {
          mime: state.mediaBlob.type,
          dataUrl: await blobToDataUrl(state.mediaBlob),
        };
      } else {
        notify("媒体超过 64 MB，工程文件已保存全部配置（下次打开需重新拖入视频）");
      }
    }

    const blob = new Blob([JSON.stringify(proj, null, 2)], { type: "application/json" });
    const safeName = (state.draft.name || "未命名工程").replace(/[\\/:*?"<>|]/g, "-");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}.tabrariumproj`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    saveRecentEntry(state.draft.name, state.draft.kind);
    notify(`已保存工程文件「${safeName}.tabrariumproj」`);
  } catch (err) {
    notify(`保存工程失败：${err.message}`);
  }
}

async function openProjectFile(file) {
  try {
    const text = await file.text();
    const proj = JSON.parse(text);
    if (!proj.draft || typeof proj.draft !== "object") {
      throw new Error("无效的工程文件结构");
    }
    state.draft = proj.draft;
    state.hasProject = true;
    if (proj.fxConfig) fx.setConfig(proj.fxConfig);
    state.selectedWidgetIdx = state.draft.items?.length ? 0 : -1;

    if (proj.media?.dataUrl) {
      const resp = await fetch(proj.media.dataUrl);
      const raw = await resp.blob();
      await setMediaBlob(raw.slice(0, raw.size, proj.media.mime || raw.type));
    } else {
      await setMediaBlob(null);
    }

    setViewMode("editor");
    saveRecentEntry(state.draft.name, state.draft.kind);
    notify(`已打开工程「${state.draft.name}」`);
  } catch (err) {
    notify(`打开工程失败：${err.message}`);
  }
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
    xTargets.push({ pos: it.x / 100, label: `对齐组件${idx + 1}` });
    yTargets.push({ pos: it.y / 100, label: `对齐组件${idx + 1}` });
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
    font: "时间字体",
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
          <input type="range" id="partX_${id}" min="0.02" max="0.98" step="0.002" value="0.172" />
        </div>
        <div class="field-row">
          <label class="field-label" for="partY_${id}"><span>Y</span><span id="partYVal_${id}" class="field-val">0.09</span></label>
          <input type="range" id="partY_${id}" min="0.02" max="0.94" step="0.002" value="0.086" />
        </div>
        <div class="field-row">
          <label class="field-label" for="partSize_${id}"><span>字号%</span><span id="partSizeVal_${id}" class="field-val">80</span></label>
          <input type="range" id="partSize_${id}" min="35" max="180" step="1" value="80" />
        </div>
      </div>
    `;
    partsWrap.appendChild(card);

    const getPart = () => state.draft.look?.parts?.find((p) => p.id === id);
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

/* ---------- Media Loading ---------- */
async function setMediaBlob(blob) {
  if (state.mediaUrl) {
    URL.revokeObjectURL(state.mediaUrl);
    state.mediaUrl = null;
  }
  state.mediaBlob = blob;
  state.mediaMeta = null;

  const img = $("tbWallImg");
  const vid = $("tbWallVideo");
  img.hidden = true;
  vid.hidden = true;
  vid.pause();

  $("menuExtractMedia").disabled = !state.hasProject || !blob;

  if (!blob) {
    if (state.view === "editor") syncAll();
    return;
  }

  const meta = await probeMediaDimensions(blob);
  state.mediaMeta = meta;
  state.mediaUrl = URL.createObjectURL(blob);

  if (meta.isVideo) {
    vid.src = state.mediaUrl;
    vid.hidden = false;
    vid.playbackRate = Number(state.draft.wall?.speed || 1);
    vid.play().catch(() => {});
  } else {
    await new Promise((resolve) => {
      img.onload = resolve;
      img.onerror = resolve;
      img.src = state.mediaUrl;
    });
    img.hidden = false;
  }
  if (state.view === "editor") syncAll();
}

function getActiveDrawableSource() {
  if (state.draft.wall?.source === "paint") return $("tbPaintCanvas");
  if (state.mediaMeta?.isVideo) return $("tbWallVideo");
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
  const hasMediaOrPaint = d.kind === "widget" || w.source === "paint" || Boolean(state.mediaUrl);
  hud.classList.toggle("is-hidden", state.pureWallView || d.kind === "wall" || !hasMediaOrPaint);

  if (l && d.kind === "theme") {
    const s = l.skin || DEMO_PRESETS.teio.draft.look.skin;
    hud.dataset.search = s.search;
    hud.dataset.button = s.button;
    hud.dataset.dock = s.dock;
    hud.dataset.material = s.material;
    hud.dataset.desktop = l.desktop;
    hud.dataset.side = l.side;

    const faceMap = {
      line: '"Segoe UI Light",system-ui,sans-serif',
      sans: '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif',
      serif: 'Georgia,"Songti SC",serif',
      mono: 'ui-monospace,Consolas,monospace',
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

    const cal = calendarValues(new Date());
    const timeNode = $("partTimeContent");
    if (s.font === "line") timeNode.innerHTML = renderLineClockSVG(cal.time, s.tracking);
    else timeNode.textContent = cal.time;
    $("partTodayContent").textContent = cal.todayLong;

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
    $("tbDockZone").hidden = true;
    $("tbShelf").hidden = true;
    $("tbClassicSection").hidden = true;
  }

  renderStageWidgets();
}

function renderStageWidgets() {
  const wrap = $("tbWidgetsContainer");
  wrap.innerHTML = "";
  if (state.draft.kind === "wall") return;

  const items = state.draft.items || [];
  const now = new Date();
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
}

function syncInspectorControls() {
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

  if (l.parts) {
    for (const p of l.parts) {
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

  $("wgTypeSelect").value = active.type;
  $("wgStyleSelect").value = active.style || "soft";
  if (document.activeElement !== $("wgTextInput")) $("wgTextInput").value = active.text;
  $("wgDateInput").value = active.date || "2026-12-27";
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

function syncValidationAndTelemetry() {
  const report = validateWorkDetailed(state.draft, state.mediaBlob, state.mediaMeta);

  const failedChecks = report.checks.filter((c) => !c.ok);
  const onlyMissingMedia =
    !report.ok &&
    failedChecks.length === 1 &&
    !state.mediaBlob &&
    state.draft.kind !== "widget" &&
    state.draft.wall?.source === "file";

  const pill = $("validationStatusPill");
  pill.classList.toggle("is-warn", onlyMissingMedia);
  pill.classList.toggle("is-err", !report.ok && !onlyMissingMedia);
  $("validationStatusText").textContent = report.ok ? "校验通过" : onlyMissingMedia ? "待选壁纸" : "待完善";
  $("btnExportPackage").classList.toggle("is-dimmed", !report.ok);

  $("pktMagic").textContent = `${report.magic.trim()}\\r\\n`;
  $("pktLen").textContent = `${report.headerBytes} B`;
  $("pktJson").textContent = `${report.headerBytes} B UTF-8`;
  $("pktBlob").textContent =
    report.payloadBytes > 0 ? `${report.manifest.mime} · ${(report.payloadBytes / 1e6).toFixed(2)} MB` : "0 B";
  $("packetTotalReadout").textContent = `${(report.totalBytes / 1e6).toFixed(2)} MB`;

  const ul = $("validationChecklist");
  ul.innerHTML = "";
  for (const c of report.checks) {
    const li = document.createElement("li");
    li.className = `check-item ${c.ok ? "ok" : "err"}`;
    li.innerHTML = `<div><strong>${c.title}</strong><div style="color:var(--ink-muted);font-size:11px;">${c.detail}</div></div><span class="tag">${c.ok ? "PASS" : "ERR"}</span>`;
    ul.appendChild(li);
  }

  if (!state.jsonFocused) $("manifestJsonEditor").value = JSON.stringify(report.manifest, null, 2);

  if (state.draft.wall?.source === "paint") {
    $("telemetryMedia").textContent = `渐变 (${state.draft.wall.pattern})`;
  } else if (state.mediaMeta) {
    $("telemetryMedia").textContent = `${state.mediaMeta.width}×${state.mediaMeta.height} · ${state.mediaMeta.mime.split("/")[1].toUpperCase()}`;
  } else {
    $("telemetryMedia").textContent = "无壁纸素材";
  }

  if (state.draft.look?.skin) {
    const cr = contrastRatio(state.draft.look.skin.text, state.draft.look.skin.panel);
    $("telemetryContrast").textContent = `对比度 ${cr.toFixed(1)}:1`;
  }
  const maxMb = Math.round(LIMITS.MAX_MEDIA_BYTES / (1024 * 1024));
  $("telemetrySize").textContent = `${(report.totalBytes / (1024 * 1024)).toFixed(2)} / ${maxMb} MB`;
}

function syncAll() {
  syncStageVisuals();
  syncInspectorControls();
  syncValidationAndTelemetry();
}

/* ---------- Dragging with Smart Magnetic Snapping ---------- */
function startStageDrag(startEvent, excludeKey, onMoveSnapped) {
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
  }

  window.addEventListener("pointermove", move);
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
      if (l.preset && THEME_KITS[l.preset]) {
        l.parts = THEME_KITS[l.preset].parts.map(([x, y, size], idx) => ({
          id: LAYOUT_PARTS[idx],
          x,
          y,
          size,
          visible: true,
        }));
        l.preset = "";
      }
      const part = l.parts?.find((p) => p.id === id);
      if (!part) return;

      el.classList.add("is-selected");
      startStageDrag(ev, `part:${id}`, (snappedStageX, snappedStageY) => {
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
  state.activeTab = tabId;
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
    if (ev.key === "Escape") {
      closeAllMenus();
      $("tutorialModal").hidden = true;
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
      closeAllMenus();
      const act = btn.dataset.action;
      if (act === "new-blank-theme") openNewProject(false);
      else if (act === "new-gradient-theme") openNewProject(true);
      else if (act === "new-widget") {
        openNewProject(true);
        state.draft.kind = "widget";
        state.draft.name = "新建桌面组件";
        state.draft.items = [
          {
            type: "note",
            text: "{{hour < 12 ? '早安' : '你好'}} · {{time}}",
            dynamic: true,
            date: "2026-12-31",
            ink: "#f8fafc",
            paper: "#0f172a",
            alpha: 72,
            scale: 110,
            x: 50,
            y: 50,
            style: "soft",
            font: "sans",
            align: "center",
          },
        ];
        state.selectedWidgetIdx = 0;
        switchTab("widgets");
        syncAll();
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
        localStorage.setItem(THEME_STORAGE_KEY, state.uiTheme);
        applyUiTheme();
      } else if (act === "load-demo") loadDemoPreset(btn.dataset.demo);
      else if (act === "open-tutorial") $("tutorialModal").hidden = false;
      else if (act === "copy-agent-prompt") {
        navigator.clipboard?.writeText(buildUniversalAgentPrompt(state.hasProject ? state.draft.name : "自定义主题"));
        notify("已复制 AI 全流程制作提示词");
      } else if (act === "open-protocol-tab") {
        if (state.view === "editor" && state.hasProject) {
          switchTab("protocol");
        } else {
          $("tutorialModal").hidden = false;
        }
      }
    });
  });
}

/* ---------- Project Open / Demo Load / File Import ---------- */
async function openNewProject(useGradient = false) {
  state.draft = createBlankThemeDraft(useGradient);
  state.hasProject = true;
  state.selectedWidgetIdx = -1;
  fx.setConfig({ preset: "none" });
  await setMediaBlob(null);
  setViewMode("editor");
  switchTab(useGradient ? "skin" : "media");
  notify(useGradient ? "已创建渐变壁纸主题" : "已创建空白主题，拖入图片或视频即可开始");
}

async function loadDemoPreset(key) {
  const preset = DEMO_PRESETS[key];
  if (!preset) return;
  state.draft = structuredClone(preset.draft);
  state.hasProject = true;
  state.selectedWidgetIdx = state.draft.items.length ? 0 : -1;
  $("aiSubjectInput").value = preset.aiSubject;
  $("aiStyleSelect").value = preset.aiStyle;
  $("aiMoodSelect").value = preset.aiMood;
  fx.setConfig({ preset: preset.fxPreset });

  setViewMode("editor");
  if (preset.assetUrl) {
    try {
      const resp = await fetch(preset.assetUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const raw = await resp.blob();
      await setMediaBlob(raw.slice(0, raw.size, preset.assetMime));
    } catch (err) {
      notify(`载入示范壁纸失败：${err.message}`);
      syncAll();
    }
  } else {
    await setMediaBlob(null);
  }
  saveRecentEntry(state.draft.name, state.draft.kind);
  notify(`已打开示范工程「${state.draft.name}」`);
}

async function handleIncomingFile(file) {
  if (!file) return;
  try {
    if (/\.tabrariumproj$/i.test(file.name)) {
      await openProjectFile(file);
      return;
    }
    if (/\.tabrarium$/i.test(file.name)) {
      const unpacked = await unpackTabrarium(file);
      const d = unpacked.data;
      state.draft = {
        kind: d.kind,
        name: d.name,
        ...(d.wall ? { wall: d.wall } : {}),
        items: Array.isArray(d.items) ? d.items : [],
        ...(d.look ? { look: d.look } : {}),
      };
      if (state.draft.kind === "theme" && !state.draft.look.skin) {
        state.draft.look.surface = "custom";
        state.draft.look.skin = createBlankThemeDraft().look.skin;
      }
      state.hasProject = true;
      if (unpacked.mediaMeta?.isVideo) fx.setConfig({ preset: "none" });
      await setMediaBlob(unpacked.blob);
      setViewMode("editor");
      saveRecentEntry(state.draft.name, state.draft.kind);
      notify(`成功拆包 ${unpacked.signature}「${d.name}」`);
      return;
    }

    // Raw image / video file
    if (state.view !== "editor" || !state.hasProject) {
      state.draft = createBlankThemeDraft(false);
    }
    if (state.draft.kind === "widget") {
      state.draft.kind = "theme";
      state.draft.look = createBlankThemeDraft().look;
    }
    state.hasProject = true;
    state.draft.wall = state.draft.wall || { source: "file", fit: "cover", bright: 100, blur: 0, speed: "1" };
    state.draft.wall.source = "file";
    await setMediaBlob(file);
    if (file.type.startsWith("video/")) fx.setConfig({ preset: "none" });
    setViewMode("editor");
    runSmartPaletteExtraction(false);
    notify(`已载入素材「${file.name}」并自动匹配 6 色皮肤`);
  } catch (err) {
    notify(`导入失败：${err.message}`);
  }
}

function runSmartPaletteExtraction(showToast = true) {
  const src = getActiveDrawableSource();
  if (!src) {
    if (showToast) notify("请先导入壁纸或切换为渐变背景");
    return;
  }
  if (!state.draft.look) return;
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
    state.draft.wall.source = "file";
    state.draft.wall.bright = 100;
    state.draft.wall.blur = 0;
    fx.setConfig({ preset: "none" });
    await setMediaBlob(videoBlob);
    notify(`烘培完成 (${videoBlob.type} · ${(videoBlob.size / 1e6).toFixed(2)} MB)`);
  } catch (err) {
    notify(`烘培失败：${err.message}`);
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
    const blob = await packTabrarium(state.draft, state.mediaBlob, state.mediaMeta);
    const safeName = (state.draft.name || "我的主题").replace(/[\\/:*?"<>|]/g, "-");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}.tabrarium`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 25000);
    saveRecentEntry(state.draft.name, state.draft.kind);
    notify(`已导出「${safeName}.tabrarium」(${(blob.size / 1e6).toFixed(2)} MB)`);
  } catch (err) {
    switchTab("protocol");
    notify(err.message);
  }
}

function extractEmbeddedMedia() {
  if (!state.mediaBlob) return notify("当前工程没有内嵌壁纸素材");
  const ext = state.mediaBlob.type.split("/")[1]?.replace("jpeg", "jpg") || "bin";
  const safeName = (state.draft.name || "wallpaper").replace(/[\\/:*?"<>|]/g, "-");
  const url = URL.createObjectURL(state.mediaBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}.${ext}`;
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

  function frame(nowMs) {
    if (state.view === "editor" && fx.isActive() && state.draft.kind !== "widget") {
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
    } else if (canvas.width > 0) {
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
    localStorage.setItem(THEME_STORAGE_KEY, state.uiTheme);
    applyUiTheme();
  });
  $("btnPortalTutorial").addEventListener("click", () => ($("tutorialModal").hidden = false));

  $("welcomeNewBlank").addEventListener("click", () => openNewProject(false));
  $("welcomeOpenFile").addEventListener("click", () => $("fileImportInput").click());
  $("welcomeOpenGradient").addEventListener("click", () => openNewProject(true));
  document.querySelectorAll("[data-welcome-demo]").forEach((b) => {
    b.addEventListener("click", () => loadDemoPreset(b.dataset.welcomeDemo));
  });

  $("closeTutorialBtn").addEventListener("click", () => ($("tutorialModal").hidden = true));
  $("tutorialModal").addEventListener("click", (e) => {
    if (e.target === $("tutorialModal")) $("tutorialModal").hidden = true;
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
    if (e.target.files?.[0]) openProjectFile(e.target.files[0]);
    e.target.value = "";
  });

  $("btnBlankUploadMedia").addEventListener("click", () => $("mediaOnlyInput").click());
  $("btnBlankUseGradient").addEventListener("click", () => {
    state.draft.wall = createBlankThemeDraft(true).wall;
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
      state.draft.kind = kind;
      if (kind === "widget" && !state.draft.items?.length) {
        state.draft.items = [
          {
            type: "note",
            text: "{{hour < 12 ? '早安' : '你好'}} · {{time}}",
            dynamic: true,
            date: "2026-12-31",
            ink: "#f8fafc",
            paper: "#0f172a",
            alpha: 72,
            scale: 110,
            x: 50,
            y: 50,
            style: "soft",
            font: "sans",
            align: "center",
          },
        ];
        state.selectedWidgetIdx = 0;
        switchTab("widgets");
      }
      if (kind === "theme" && !state.draft.look) state.draft.look = createBlankThemeDraft().look;
      syncAll();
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

  $("tbHeaderLayout").addEventListener("click", () => {
    const l = state.draft.look;
    if (l.desktop === "bottom") {
      applyDesktopMode("side", "left");
      notify("桌面模式：侧边 Dock（左侧）");
    } else if (l.desktop === "side" && l.side !== "right") {
      applyDesktopMode("side", "right");
      notify("桌面模式：侧边 Dock（右侧）");
    } else if (l.desktop === "side") {
      applyDesktopMode("minimal");
      notify("桌面模式：极简侧栏");
    } else if (l.desktop === "minimal") {
      applyDesktopMode("classic");
      notify("桌面模式：经典常显");
    } else {
      applyDesktopMode("bottom");
      notify("桌面模式：底部 Dock");
    }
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
    state.draft.wall.source = e.target.value;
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
    syncInspectorControls();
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
      state.draft.look.skin[prop] = e.target.value.replace(/[<>]/g, "");
      syncValidationAndTelemetry();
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
      x: 24,
      y: 52 + state.draft.items.length * 8,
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
      w.dynamic = true;
      syncStageVisuals();
      syncValidationAndTelemetry();
    }
  });
  document.querySelectorAll(".var-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const w = activeWidget();
      if (!w) return;
      w.text = `${w.text} ${chip.dataset.insert}`.trim().slice(0, 180);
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
      const parsed = JSON.parse(jsonEd.value);
      state.draft = {
        kind: parsed.kind || state.draft.kind,
        name: parsed.name || state.draft.name,
        ...(parsed.wall ? { wall: parsed.wall } : {}),
        items: Array.isArray(parsed.items) ? parsed.items : [],
        ...(parsed.look ? { look: parsed.look } : {}),
      };
      state.jsonFocused = false;
      syncAll();
      notify("已应用 JSON");
    } catch (err) {
      notify(`JSON 错误：${err.message}`);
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
  bindMenuBar();
  bindStagePartDragging();
  bindEvents();
  startLiveFxLoop();
  setViewMode("welcome");
  setInterval(() => {
    if (state.view === "editor") syncStageVisuals();
  }, 20000);
}

boot();
