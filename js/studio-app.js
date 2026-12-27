/**
 * studio-app.js
 * Main Interactive Controller for Tabrarium Theme Studio
 */

import {
  OUTER_ACCENTS,
  THEME_KITS,
  SKIN_SPECS,
  LAYOUT_PARTS,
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
} from "./tabrarium-protocol.js";

import {
  contrastRatio,
  extractPaletteFromSource,
  buildWallpaperPrompt,
  buildUniversalAgentPrompt,
} from "./palette-prompt.js";

import { FX_PRESETS, DynamicFxCompositor } from "./fx-compositor.js";

const $ = (id) => document.getElementById(id);

/* ---------- Built-in Working Demonstration Presets ---------- */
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
    assetUrl: "./assets/blackhole-demo.webp",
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
          scale: 100,
          x: 17,
          y: 47,
          style: "pill",
          font: "sans",
          align: "center",
        },
      ],
      look: {
        surface: "custom",
        desktop: "minimal",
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
          { id: "time", x: 0.176, y: 0.088, size: 78, visible: true },
          { id: "today", x: 0.176, y: 0.186, size: 96, visible: true },
          { id: "search", x: 0.176, y: 0.304, size: 54, visible: true },
        ],
      },
    },
  },
};

/* ---------- Studio State ---------- */
const state = {
  draft: structuredClone(DEMO_PRESETS.teio.draft),
  mediaBlob: null,
  mediaUrl: null,
  mediaMeta: null,
  selectedWidgetIdx: -1,
  showSafeZone: false,
  pureWallView: false,
  activeTab: "layout",
  isRecording: false,
  jsonFocused: false,
};

const fx = new DynamicFxCompositor();
let toastTimer = null;

function notify(msg) {
  const el = $("toastNotice");
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3600);
}

/* ---------- Dynamic Form Builders ---------- */
function initDynamicForms() {
  // 1. Outer look.accent 5-enum swatches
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

  // 2. Inner look.skin 6 color controls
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
      if (key === "accent") {
        state.draft.look.accent = nearestOuterAccent(picker.value);
      }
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

  // 3. Inner look.skin 6 style choice dropdowns
  const choiceLabels = {
    font: "时间字体 (font)",
    search: "搜索框形态 (search)",
    button: "按钮形态 (button)",
    dock: "Dock 底座 (dock)",
    material: "面板材质 (material)",
    motion: "动效风格 (motion)",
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

  // 4. Core 3 Parts controls (time, today, search)
  const partTitles = { time: "时间 (time)", today: "日期 (today)", search: "搜索框 (search)" };
  const partsWrap = $("partsControlsContainer");
  partsWrap.innerHTML = "";
  for (const id of LAYOUT_PARTS) {
    const card = document.createElement("div");
    card.style.cssText =
      "padding:9px 10px;border-radius:8px;background:var(--bg-elevated);border:1px solid var(--line-subtle);display:flex;flex-direction:column;gap:7px;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;">
        <strong>${partTitles[id]}</strong>
        <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;">
          <span style="color:var(--ink-secondary);">可见</span>
          <input type="checkbox" id="partVis_${id}" checked style="accent-color:var(--accent-amber);" />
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

    const getPart = () => state.draft.look.parts?.find((p) => p.id === id);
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

/* ---------- Media Loading & Rendering ---------- */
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

  if (!blob) {
    syncAll();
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
  syncAll();
}

function getActiveDrawableSource() {
  if (state.draft.wall?.source === "paint") {
    return $("tbPaintCanvas");
  }
  if (state.mediaMeta?.isVideo) {
    return $("tbWallVideo");
  }
  const img = $("tbWallImg");
  if (!img.hidden && img.naturalWidth > 0) return img;
  return null;
}

/* ---------- Stage & Inspector Synchronization ---------- */
function syncStageVisuals() {
  const d = state.draft;
  const w = d.wall || { source: "paint", a: "#16294a", b: "#e8b278", angle: 168, pattern: "hills", fit: "cover", bright: 100, blur: 0, speed: "1" };
  const l = d.look;

  // 1. Wallpaper layer
  const paintCanvas = $("tbPaintCanvas");
  const img = $("tbWallImg");
  const vid = $("tbWallVideo");
  const mediaLayer = $("tbMediaLayer");

  if (d.kind === "widget") {
    paintCanvas.hidden = false;
    img.hidden = true;
    vid.hidden = true;
    paintProceduralWall(paintCanvas, { a: "#111b2e", b: "#1d3557", angle: 145, pattern: "plain" }, 1280, 720);
    mediaLayer.style.filter = "none";
  } else if (w.source === "paint") {
    paintCanvas.hidden = false;
    img.hidden = true;
    vid.hidden = true;
    paintProceduralWall(paintCanvas, w, 1280, 720);
    mediaLayer.style.filter = `brightness(${w.bright}%) blur(${w.blur}px)`;
  } else {
    paintCanvas.hidden = true;
    if (state.mediaMeta?.isVideo) {
      vid.hidden = false;
      img.hidden = true;
      vid.style.objectFit = w.fit === "contain" ? "contain" : "cover";
      vid.style.objectPosition = w.fit === "top" ? "center top" : w.fit === "bottom" ? "center bottom" : "center";
      vid.playbackRate = Number(w.speed || 1);
    } else if (state.mediaUrl) {
      img.hidden = false;
      vid.hidden = true;
      img.style.objectFit = w.fit === "contain" ? "contain" : "cover";
      img.style.objectPosition = w.fit === "top" ? "center top" : w.fit === "bottom" ? "center bottom" : "center";
    }
    mediaLayer.style.filter = `brightness(${w.bright}%) blur(${w.blur}px)`;
  }

  // 2. Safezone overlay
  const side = l?.side || "left";
  $("tbSafezoneOverlay").classList.toggle("is-visible", state.showSafeZone);
  $("safezoneHudBox").dataset.side = side;
  $("safezoneFocalBox").dataset.side = side;
  fx.setConfig({ safeSide: side });

  // 3. HUD Skin CSS Variables
  const hud = $("tbHudLayer");
  hud.classList.toggle("is-hidden", state.pureWallView || d.kind === "wall");

  if (l && d.kind === "theme") {
    const s = l.skin || DEMO_PRESETS.teio.draft.look.skin;
    hud.dataset.search = s.search;
    hud.dataset.button = s.button;
    hud.dataset.dock = s.dock;
    hud.dataset.material = s.material;
    hud.dataset.desktop = l.desktop;
    hud.dataset.side = l.side;

    const faceMap = {
      line: '"Segoe UI Light","Plus Jakarta Sans",system-ui,sans-serif',
      sans: '"Plus Jakarta Sans","Noto Sans SC",system-ui,sans-serif',
      serif: 'Georgia,"Songti SC",serif',
      mono: '"JetBrains Mono",Consolas,monospace',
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

    $("partSearchSplitBtn").hidden = s.search !== "split";

    // Render Clock & Date content
    const cal = calendarValues(new Date());
    const timeNode = $("partTimeContent");
    if (s.font === "line") {
      timeNode.innerHTML = renderLineClockSVG(cal.time, s.tracking);
    } else {
      timeNode.textContent = cal.time;
    }
    $("partTodayContent").textContent = cal.today;

    // Position Time, Today, Search parts
    const activeParts =
      l.preset && THEME_KITS[l.preset]
        ? THEME_KITS[l.preset].parts.map(([x, y, size], idx) => ({
            id: LAYOUT_PARTS[idx],
            x,
            y,
            size,
            visible: true,
          }))
        : l.parts || DEMO_PRESETS.teio.draft.look.parts;

    const flagMap = { time: l.showClock !== "0", today: l.showDate !== "0", search: l.showQuery !== "0" };
    const baseCqw = { time: 5.8, today: 1.55, search: 1.3 };

    for (const p of activeParts) {
      const el = $(p.id === "time" ? "partTime" : p.id === "today" ? "partToday" : "partSearch");
      const shown = p.visible && flagMap[p.id];
      el.hidden = !shown;
      el.style.left = `${p.x * 100}%`;
      el.style.top = `${p.y * 100}%`;
      if (p.id === "search") {
        const box = el.querySelector(".tb-search-box");
        box.style.width = `${(28 * p.size) / 54}cqw`;
      } else {
        el.style.fontSize = `calc(${baseCqw[p.id]}cqw * ${p.size / 100})`;
      }
    }

    $("tbDock").hidden = l.hideDock === "1";
    $("tbDock").style.transform =
      l.desktop === "side"
        ? `translateY(-50%) scale(${l.size / 100})`
        : `translateX(-50%) scale(${l.size / 100})`;
    document.querySelectorAll(".tb-dock-label").forEach((n) => {
      n.hidden = l.showNames === "0";
    });
    $("tbCornerTools").hidden = false;
  } else if (d.kind === "widget") {
    $("partTime").hidden = true;
    $("partToday").hidden = true;
    $("partSearch").hidden = true;
    $("tbDock").hidden = true;
    $("tbCornerTools").hidden = true;
  }

  // 4. Render Declarative Workshop Widgets (items)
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
    sans: '"Plus Jakarta Sans","Noto Sans SC",sans-serif',
    serif: 'Georgia,"Songti SC",serif',
    mono: '"JetBrains Mono",Consolas,monospace',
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
    const sc = Number(item.scale || 100) / 100;
    const tilt = Number(item.tilt || 0);
    card.style.transform = `translate(-50%, -50%) scale(${sc}) rotate(${tilt}deg)`;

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
      const label = !Number.isFinite(diff) ? "—" : diff === 0 ? "今天" : `${diff} 天`;
      card.innerHTML = `<b>${label}</b>`;
    }

    const span = document.createElement("span");
    try {
      span.textContent = item.dynamic === false ? item.text : expandExpression(item.text, now);
    } catch {
      span.textContent = item.text;
    }
    card.appendChild(span);

    // Pointer drag on stage
    card.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      state.selectedWidgetIdx = idx;
      switchTab("widgets");
      startStageDrag(ev, (nx, ny) => {
        item.x = Math.round(Math.max(4, Math.min(96, nx * 100)));
        item.y = Math.round(Math.max(5, Math.min(95, ny * 100)));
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
  const l = d.look || DEMO_PRESETS.teio.draft.look;
  const s = l.skin || DEMO_PRESETS.teio.draft.look.skin;

  if (document.activeElement !== $("workNameInput")) {
    $("workNameInput").value = d.name;
  }
  for (const k of ["theme", "wall", "widget"]) {
    const btn = $(k === "theme" ? "kindBtnTheme" : k === "wall" ? "kindBtnWall" : "kindBtnWidget");
    btn.setAttribute("aria-pressed", String(d.kind === k));
  }

  // Layout controls
  $("lookDesktopSelect").value = l.desktop;
  $("lookSideSelect").value = l.side;
  $("lookPresetSelect").value = l.preset || "";
  $("partsEditorSection").style.opacity = l.preset || l.desktop === "classic" ? "0.45" : "1";

  if (l.parts) {
    for (const p of l.parts) {
      const vx = $(`partX_${p.id}`);
      const vy = $(`partY_${p.id}`);
      const vs = $(`partSize_${p.id}`);
      const vv = $(`partVis_${p.id}`);
      if (vx) {
        vx.value = p.x;
        $(`partXVal_${p.id}`).textContent = p.x.toFixed(3);
      }
      if (vy) {
        vy.value = p.y;
        $(`partYVal_${p.id}`).textContent = p.y.toFixed(3);
      }
      if (vs) {
        vs.value = p.size;
        $(`partSizeVal_${p.id}`).textContent = p.size;
      }
      if (vv) vv.checked = p.visible;
    }
  }

  $("flagShowClock").checked = l.showClock !== "0";
  $("flagShowDate").checked = l.showDate !== "0";
  $("flagShowQuery").checked = l.showQuery !== "0";
  $("flagHideDock").checked = l.hideDock === "1";
  $("flagShowGlass").checked = l.showGlass !== "0";
  $("flagShowNames").checked = l.showNames !== "0";
  $("flagShowGuide").checked = l.showGuide !== "0";

  // Wallpaper & Paint controls
  if (d.wall) {
    $("wallSourceSelect").value = w.source;
    $("wallFitSelect").value = w.fit;
    $("wallBrightRange").value = w.bright;
    $("wallBrightVal").textContent = `${w.bright}%`;
    $("wallBlurRange").value = w.blur;
    $("wallBlurVal").textContent = `${w.blur} px`;
    $("wallSpeedSelect").value = String(w.speed || "1");

    const paintBox = $("paintWallControls");
    const isPaint = w.source === "paint";
    paintBox.hidden = !isPaint;
    paintBox.style.display = isPaint ? "flex" : "none";
    if (isPaint) {
      $("paintColorAPicker").value = w.a || "#16294a";
      $("paintColorAText").value = w.a || "#16294a";
      $("paintColorBPicker").value = w.b || "#e8b278";
      $("paintColorBText").value = w.b || "#e8b278";
      $("paintPatternSelect").value = w.pattern || "hills";
      $("paintAngleRange").value = w.angle ?? 168;
      $("paintAngleVal").textContent = `${w.angle ?? 168}°`;
    }
  }

  // FX controls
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

  // Skin controls
  $("outerAccentHexVal").textContent = l.accent;
  document.querySelectorAll(".accent-enum-swatch").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.val === l.accent));
  });

  if (document.activeElement !== $("skinNameInput")) $("skinNameInput").value = s.name;
  if (document.activeElement !== $("skinPaletteInput")) $("skinPaletteInput").value = s.palette;
  if (document.activeElement !== $("skinToneInput")) $("skinToneInput").value = s.tone;

  for (const key of Object.keys(SKIN_SPECS.colors)) {
    const p = $(`skinColorPicker_${key}`);
    const t = $(`skinColorText_${key}`);
    if (p) p.value = s[key];
    if (t && document.activeElement !== t) t.value = s[key];
  }
  for (const key of Object.keys(SKIN_SPECS.choices)) {
    const sel = $(`skinChoice_${key}`);
    if (sel) sel.value = s[key];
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

  // Widgets editor
  syncWidgetsInspector();

  // AI Prompt box
  updateAiPromptPreview();
}

function syncWidgetsInspector() {
  const list = state.draft.items || [];
  const tabs = $("widgetsListTabs");
  tabs.innerHTML = "";

  list.forEach((w, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `wf-step-chip${idx === state.selectedWidgetIdx ? " is-active" : ""}`;
    btn.textContent = `组件 ${idx + 1} · ${w.type}`;
    btn.addEventListener("click", () => {
      state.selectedWidgetIdx = idx;
      syncAll();
    });
    tabs.appendChild(btn);
  });

  if (state.selectedWidgetIdx >= list.length) {
    state.selectedWidgetIdx = list.length - 1;
  }
  const active = list[state.selectedWidgetIdx];
  const emptyBox = $("noWidgetPlaceholder");
  const form = $("widgetFormFields");

  if (!active) {
    emptyBox.hidden = false;
    form.hidden = true;
    form.style.display = "none";
    return;
  }

  emptyBox.hidden = true;
  form.hidden = false;
  form.style.display = "flex";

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

  // Topbar validation pill
  const pill = $("validationStatusPill");
  pill.classList.toggle("is-ok", report.ok);
  pill.classList.toggle("is-err", !report.ok);
  $("validationStatusText").textContent = report.ok
    ? `${report.magic.trim()} · 校验通过`
    : `${report.magic.trim()} · 待修正项`;

  // Packet diagram
  $("pktMagic").textContent = `${report.magic.trim()}\\r\\n (8B)`;
  $("pktLen").textContent = `${report.headerBytes} (4B BE)`;
  $("pktJson").textContent = `${report.headerBytes} B UTF-8`;
  $("pktBlob").textContent =
    report.payloadBytes > 0
      ? `${report.manifest.mime} (${(report.payloadBytes / 1e6).toFixed(2)} MB)`
      : "无内嵌文件 (0 B)";
  $("packetTotalReadout").textContent = `总计 ${(report.totalBytes / 1e6).toFixed(2)} MB`;

  // Checklist
  const ul = $("validationChecklist");
  ul.innerHTML = "";
  for (const c of report.checks) {
    const li = document.createElement("li");
    li.className = `check-item ${c.ok ? "ok" : "err"}`;
    li.innerHTML = `
      <div>
        <div style="font-weight:600;color:var(--ink-primary);">${c.title}</div>
        <div style="font-size:11.5px;color:var(--ink-secondary);">${c.detail}</div>
      </div>
      <span class="tag">${c.ok ? "PASS" : "ERR"}</span>
    `;
    ul.appendChild(li);
  }

  // Manifest JSON editor
  if (!state.jsonFocused) {
    $("manifestJsonEditor").value = JSON.stringify(report.manifest, null, 2);
  }

  // Bottom Stage Telemetry
  if (state.draft.wall?.source === "paint") {
    $("telemetryMedia").textContent = `素材: 程序化矢量渐变 (${state.draft.wall.pattern})`;
  } else if (state.mediaMeta) {
    const kindTag = state.mediaMeta.isVideo ? "动态视频" : "静态图像";
    $("telemetryMedia").textContent = `素材: ${state.mediaMeta.width}×${state.mediaMeta.height} · ${kindTag} (${state.mediaMeta.mime.split("/")[1].toUpperCase()})`;
  } else {
    $("telemetryMedia").textContent = "素材: 待上传文件";
  }

  if (state.draft.look?.skin) {
    const cr = contrastRatio(state.draft.look.skin.text, state.draft.look.skin.panel);
    const grade = cr >= 7 ? "AAA 极佳" : cr >= 4.5 ? "AA 良好" : "偏低";
    $("telemetryContrast").textContent = `文本对比度: ${cr.toFixed(1)}:1 (${grade})`;
  }

  $("telemetrySize").textContent = `包体容量: ${(report.totalBytes / (1024 * 1024)).toFixed(2)} / 96 MB`;
}

function syncAll() {
  syncStageVisuals();
  syncInspectorControls();
  syncValidationAndTelemetry();
}

/* ---------- Direct Canvas Dragging for Core Parts ---------- */
function startStageDrag(startEvent, onMoveNormalized) {
  startEvent.preventDefault();
  const stage = $("tbStage");
  const rect = stage.getBoundingClientRect();

  function move(ev) {
    const nx = (ev.clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (ev.clientY - rect.top) / Math.max(rect.height, 1);
    onMoveNormalized(nx, ny);
  }
  function up() {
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
      if (state.draft.look.preset) {
        state.draft.look.preset = "";
      }
      if (state.draft.look.desktop === "classic") {
        state.draft.look.desktop = "minimal";
      }
      const part = state.draft.look.parts?.find((p) => p.id === id);
      if (!part) return;

      el.classList.add("is-selected");
      startStageDrag(ev, (nx, ny) => {
        part.x = Number(Math.max(0.03, Math.min(0.97, nx)).toFixed(3));
        part.y = Number(Math.max(0.02, Math.min(0.92, ny)).toFixed(3));
        syncAll();
      });
      window.addEventListener("pointerup", () => el.classList.remove("is-selected"), { once: true });
    });
  }
}

/* ---------- Tab Navigation ---------- */
function switchTab(tabId) {
  state.activeTab = tabId;
  document.querySelectorAll(".insp-tab").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.tab === tabId));
  });
  document.querySelectorAll(".insp-pane").forEach((pane) => {
    pane.classList.toggle("is-active", pane.id === `pane${tabId[0].toUpperCase()}${tabId.slice(1)}`);
  });
  document.querySelectorAll(".wf-step-chip[data-goto-tab]").forEach((chip) => {
    chip.classList.toggle("is-active", chip.dataset.gotoTab === tabId);
  });
}

/* ---------- Preset Loading & File Import / Export ---------- */
async function loadDemoPreset(key) {
  const preset = DEMO_PRESETS[key];
  if (!preset) return;
  state.draft = structuredClone(preset.draft);
  state.selectedWidgetIdx = state.draft.items.length ? 0 : -1;

  $("aiSubjectInput").value = preset.aiSubject;
  $("aiStyleSelect").value = preset.aiStyle;
  $("aiMoodSelect").value = preset.aiMood;
  fx.setConfig({ preset: preset.fxPreset });

  if (preset.assetUrl) {
    try {
      const resp = await fetch(preset.assetUrl);
      const rawBlob = await resp.blob();
      const typedBlob = rawBlob.slice(0, rawBlob.size, preset.assetMime);
      await setMediaBlob(typedBlob);
      notify(`已载入示范工程「${state.draft.name}」`);
    } catch (err) {
      notify(`载入示范壁纸失败: ${err.message}`);
      syncAll();
    }
  } else {
    await setMediaBlob(null);
    notify(`已载入程序化渐变示范「${state.draft.name}」`);
  }
}

async function handleIncomingFile(file) {
  if (!file) return;
  try {
    if (/\.tabrarium$/i.test(file.name)) {
      const unpacked = await unpackTabrarium(file);
      const d = unpacked.data;
      state.draft = {
        kind: d.kind,
        name: d.name,
        ...(d.wall ? { wall: d.wall } : {}),
        ...(d.items ? { items: d.items } : { items: [] }),
        ...(d.look ? { look: d.look } : {}),
      };
      // Ensure skin exists if switching to custom in editor
      if (state.draft.kind === "theme" && !state.draft.look.skin) {
        state.draft.look.surface = "custom";
        state.draft.look.skin = structuredClone(DEMO_PRESETS.teio.draft.look.skin);
      }
      // If unpacked file is already a dynamic video wallpaper, disable extra canvas FX overlay by default
      if (unpacked.mediaMeta?.isVideo) {
        fx.setConfig({ preset: "none" });
      }
      await setMediaBlob(unpacked.blob);
      notify(`成功拆包 ${unpacked.signature} 作品「${d.name}」`);
    } else {
      // Raw image or video import
      if (state.draft.kind === "widget") {
        state.draft.kind = "theme";
        state.draft.look = state.draft.look || structuredClone(DEMO_PRESETS.teio.draft.look);
      }
      state.draft.wall = state.draft.wall || { source: "file", fit: "cover", bright: 100, blur: 0, speed: "1" };
      state.draft.wall.source = "file";
      await setMediaBlob(file);
      if (file.type.startsWith("video/")) {
        fx.setConfig({ preset: "none" });
      }
      runSmartPaletteExtraction(false);
      notify(`已载入壁纸素材 ${file.name} 并智能匹配印象配色`);
    }
  } catch (err) {
    notify(`导入失败：${err.message}`);
  }
}

function runSmartPaletteExtraction(showToast = true) {
  const src = getActiveDrawableSource();
  if (!src) {
    if (showToast) notify("请先载入一张壁纸或启用渐变背景");
    return;
  }
  if (!state.draft.look) return;

  const result = extractPaletteFromSource(src, state.draft.look.side);
  Object.assign(state.draft.look.skin, result.skin);
  state.draft.look.accent = result.outerAccent;
  state.draft.look.tone = result.tone;
  syncAll();

  if (showToast) {
    const sideNote =
      result.recommendedSide !== state.draft.look.side
        ? `（提示：画面 ${result.recommendedSide === "left" ? "左侧" : "右侧"} 留白更干净）`
        : "";
    notify(`已提取 6 色皮肤 · 对比度 ${result.contrast}:1 · 外层枚举自动锁定 ${result.outerAccent}${sideNote}`);
  }
}

async function bakeDynamicVideoIntoTheme() {
  if (state.isRecording) return;
  const src = getActiveDrawableSource();
  if (!src) {
    notify("请先选择一张底图或开启程序化渐变壁纸");
    return;
  }
  if (!fx.isActive()) {
    notify("请先选择一个动态粒子意象预设（当前为关闭状态）");
    return;
  }

  const [wStr, hStr] = $("fxResSelect").value.split("x");
  const width = Number(wStr);
  const height = Number(hStr);
  fx.setConfig({ loopSeconds: Number($("fxDurationSelect").value) });

  state.isRecording = true;
  const wrap = $("fxRecordProgressWrap");
  const bar = $("fxRecordBarFill");
  const pctText = $("fxRecordPercent");
  const btn = $("btnBakeDynamicVideo");

  wrap.hidden = false;
  wrap.style.display = "flex";
  btn.disabled = true;

  try {
    const videoBlob = await fx.recordSeamlessVideo({
      sourceDrawable: src,
      wallFilter: state.draft.wall,
      width,
      height,
      fps: 30,
      onProgress: (ratio, frame, total) => {
        const pct = Math.round(ratio * 100);
        bar.style.width = `${pct}%`;
        pctText.textContent = `${pct}% (${frame}/${total}帧)`;
      },
    });

    state.draft.wall.source = "file";
    // Reset wall filter to neutral because filter was baked cleanly into video frames
    state.draft.wall.bright = 100;
    state.draft.wall.blur = 0;
    // Turn off live FX overlay so it doesn't double-render on top of the baked video!
    fx.setConfig({ preset: "none" });
    await setMediaBlob(videoBlob);
    notify(`动态壁纸烘培完成 (${videoBlob.type} · ${(videoBlob.size / 1e6).toFixed(2)} MB)，已装入主题！`);
  } catch (err) {
    notify(`烘培视频失败：${err.message}`);
  } finally {
    state.isRecording = false;
    btn.disabled = false;
    setTimeout(() => {
      wrap.hidden = true;
      wrap.style.display = "none";
      bar.style.width = "0%";
    }, 1200);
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
    notify(`已打包下载「${safeName}.tabrarium」(${(blob.size / 1e6).toFixed(2)} MB)`);
  } catch (err) {
    switchTab("protocol");
    notify(err.message);
  }
}

function updateAiPromptPreview() {
  const prompt = buildWallpaperPrompt({
    subject: $("aiSubjectInput").value,
    style: $("aiStyleSelect").value,
    mood: $("aiMoodSelect").value,
    side: state.draft.look?.side || "left",
  });
  $("aiPromptOutput").value = prompt;
}

/* ---------- 60fps Live FX Animation Loop ---------- */
function startLiveFxLoop() {
  const canvas = $("tbFxCanvas");
  const ctx = canvas.getContext("2d");

  function frame(nowMs) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const loopMs = Math.max(4, Number(fx.config.loopSeconds || 10)) * 1000;
    const tn = (nowMs % loopMs) / loopMs;

    if (fx.isActive() && state.draft.kind !== "widget") {
      fx.renderFrame(ctx, canvas.width, canvas.height, tn, null, null);
      // Subtle camera float on underlying static media layer
      const camAmp = (Number(fx.config.camera || 0) / 100) * 1.4;
      const tau = Math.PI * 2 * tn;
      $("tbMediaLayer").style.transform =
        camAmp > 0
          ? `scale(${(1 + camAmp * 0.015).toFixed(4)}) translate(${(Math.sin(tau) * camAmp * 0.45).toFixed(2)}%, ${(Math.cos(tau) * camAmp * 0.35).toFixed(2)}%)`
          : "none";
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      $("tbMediaLayer").style.transform = "none";
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ---------- Event Wiring ---------- */
function bindAllEvents() {
  // Tabs & Breadcrumbs
  document.querySelectorAll(".insp-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll(".wf-step-chip[data-goto-tab]").forEach((chip) => {
    chip.addEventListener("click", () => switchTab(chip.dataset.gotoTab));
  });
  $("validationStatusPill").addEventListener("click", () => switchTab("protocol"));

  // Topbar Project Name & Kind
  $("workNameInput").addEventListener("input", (e) => {
    state.draft.name = e.target.value;
    syncValidationAndTelemetry();
  });
  for (const [id, kind] of [
    ["kindBtnTheme", "theme"],
    ["kindBtnWall", "wall"],
    ["kindBtnWidget", "widget"],
  ]) {
    $(id).addEventListener("click", () => {
      state.draft.kind = kind;
      if (kind === "widget" && (!state.draft.items || !state.draft.items.length)) {
        state.draft.items = [
          {
            type: "note",
            text: "{{hour < 12 ? '早安' : '你好'}} · {{time}}",
            dynamic: true,
            date: "2026-12-31",
            ink: "#ffe7a3",
            paper: "#0d1836",
            alpha: 72,
            scale: 115,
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
      if (kind === "theme" && !state.draft.look) {
        state.draft.look = structuredClone(DEMO_PRESETS.teio.draft.look);
      }
      syncAll();
    });
  }

  // Demo Presets
  $("demoPresetSelect").addEventListener("change", (e) => loadDemoPreset(e.target.value));

  // File Import & Drag-and-Drop
  $("btnImportFile").addEventListener("click", () => $("fileImportInput").click());
  $("btnUploadMediaPane").addEventListener("click", () => $("fileImportInput").click());
  $("fileImportInput").addEventListener("change", (e) => {
    if (e.target.files?.[0]) handleIncomingFile(e.target.files[0]);
    e.target.value = "";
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

  // Stage Footer Toggles
  $("btnToggleSafezone").addEventListener("click", (e) => {
    state.showSafeZone = !state.showSafeZone;
    e.currentTarget.setAttribute("aria-pressed", String(state.showSafeZone));
    syncStageVisuals();
  });
  $("btnTogglePureWall").addEventListener("click", (e) => {
    state.pureWallView = !state.pureWallView;
    e.currentTarget.setAttribute("aria-pressed", String(state.pureWallView));
    syncStageVisuals();
  });
  $("btnAutoExtractStage").addEventListener("click", () => runSmartPaletteExtraction(true));
  $("btnAutoPaletteInspector").addEventListener("click", () => runSmartPaletteExtraction(true));

  // Layout Pane
  $("lookDesktopSelect").addEventListener("change", (e) => {
    state.draft.look.desktop = e.target.value;
    if (state.draft.look.preset && THEME_KITS[state.draft.look.preset]?.mode !== e.target.value) {
      state.draft.look.preset = "";
    }
    syncAll();
  });
  $("lookSideSelect").addEventListener("change", (e) => {
    state.draft.look.side = e.target.value;
    syncAll();
  });
  $("lookPresetSelect").addEventListener("change", (e) => {
    const val = e.target.value;
    state.draft.look.preset = val;
    if (val && THEME_KITS[val]) {
      state.draft.look.desktop = THEME_KITS[val].mode;
    }
    syncAll();
  });
  $("btnSnapGoldenLayout").addEventListener("click", () => {
    state.draft.look.desktop = "minimal";
    state.draft.look.preset = "";
    const targetX = state.draft.look.side === "right" ? 0.815 : 0.172;
    state.draft.look.parts = [
      { id: "time", x: targetX, y: 0.086, size: 80, visible: true },
      { id: "today", x: targetX, y: 0.185, size: 98, visible: true },
      { id: "search", x: targetX, y: 0.302, size: 54, visible: true },
    ];
    state.showSafeZone = true;
    $("btnToggleSafezone").setAttribute("aria-pressed", "true");
    syncAll();
    notify(`已对齐至${state.draft.look.side === "right" ? "右侧" : "左侧"} UI 黄金留白标准坐标`);
  });

  for (const [id, key, invert] of [
    ["flagShowClock", "showClock", false],
    ["flagShowDate", "showDate", false],
    ["flagShowQuery", "showQuery", false],
    ["flagHideDock", "hideDock", true],
    ["flagShowGlass", "showGlass", false],
    ["flagShowNames", "showNames", false],
    ["flagShowGuide", "showGuide", false],
  ]) {
    $(id).addEventListener("change", (e) => {
      const on = e.target.checked;
      state.draft.look[key] = invert ? (on ? "1" : "0") : on ? "1" : "0";
      syncAll();
    });
  }

  // AI Prompt Generator
  for (const id of ["aiSubjectInput", "aiStyleSelect", "aiMoodSelect"]) {
    $(id).addEventListener("input", updateAiPromptPreview);
    $(id).addEventListener("change", updateAiPromptPreview);
  }
  $("btnCopyImagePrompt").addEventListener("click", () => {
    navigator.clipboard?.writeText($("aiPromptOutput").value);
    notify("已复制 16:9 黄金留白生图提示词");
  });
  $("btnCopyAgentPrompt").addEventListener("click", () => {
    const full = buildUniversalAgentPrompt($("aiSubjectInput").value);
    navigator.clipboard?.writeText(full);
    notify("已复制含 look.accent 枚举锁补丁的 AI 全流程打包提示词");
  });

  // Media & Dynamic FX Pane
  $("wallSourceSelect").addEventListener("change", (e) => {
    state.draft.wall.source = e.target.value;
    if (e.target.value === "paint") {
      state.draft.wall.a = state.draft.wall.a || "#16294a";
      state.draft.wall.b = state.draft.wall.b || "#e8b278";
      state.draft.wall.angle = state.draft.wall.angle ?? 168;
      state.draft.wall.pattern = state.draft.wall.pattern || "hills";
    }
    syncAll();
  });
  $("wallFitSelect").addEventListener("change", (e) => {
    state.draft.wall.fit = e.target.value;
    syncAll();
  });
  $("wallBrightRange").addEventListener("input", (e) => {
    state.draft.wall.bright = Number(e.target.value);
    syncAll();
  });
  $("wallBlurRange").addEventListener("input", (e) => {
    state.draft.wall.blur = Number(e.target.value);
    syncAll();
  });
  $("wallSpeedSelect").addEventListener("change", (e) => {
    state.draft.wall.speed = e.target.value;
    syncAll();
  });

  for (const [pickerId, textId, prop] of [
    ["paintColorAPicker", "paintColorAText", "a"],
    ["paintColorBPicker", "paintColorBText", "b"],
  ]) {
    $(pickerId).addEventListener("input", (e) => {
      state.draft.wall[prop] = e.target.value.toLowerCase();
      syncAll();
    });
    $(textId).addEventListener("change", (e) => {
      const v = e.target.value.trim().toLowerCase();
      if (/^#[a-f0-9]{6}$/.test(v)) state.draft.wall[prop] = v;
      syncAll();
    });
  }
  $("paintPatternSelect").addEventListener("change", (e) => {
    state.draft.wall.pattern = e.target.value;
    syncAll();
  });
  $("paintAngleRange").addEventListener("input", (e) => {
    state.draft.wall.angle = Number(e.target.value);
    syncAll();
  });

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
  $("fxProtectSafeZone").addEventListener("change", (e) => {
    fx.setConfig({ protectSafeZone: e.target.checked });
  });
  $("fxDurationSelect").addEventListener("change", (e) => {
    fx.setConfig({ loopSeconds: Number(e.target.value) });
  });
  $("btnBakeDynamicVideo").addEventListener("click", bakeDynamicVideoIntoTheme);

  // Skin Pane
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
      const target = objKey === "skin" ? state.draft.look.skin : state.draft.look;
      target[prop] = Number(e.target.value);
      syncAll();
    });
  }

  // Widgets Pane
  $("btnAddWidget").addEventListener("click", () => {
    state.draft.items = state.draft.items || [];
    if (state.draft.items.length >= 6) {
      notify("Tabrarium 桌面最多容纳 6 个工坊组件");
      return;
    }
    const skin = state.draft.look?.skin;
    state.draft.items.push({
      type: "note",
      text: "{{hour < 12 ? '早安，训练员' : '向着奇迹飞跃'}} · {{time}}",
      dynamic: true,
      date: "2026-12-31",
      ink: skin?.clock || "#ffe7a3",
      paper: skin?.panel || "#0d1836",
      alpha: 68,
      scale: 100,
      x: 22,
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
    if (state.draft.kind === "widget" && state.draft.items.length <= 1) {
      notify("独立「组件」类型作品必须保留 1 个组件");
      return;
    }
    if (state.selectedWidgetIdx >= 0) {
      state.draft.items.splice(state.selectedWidgetIdx, 1);
      state.selectedWidgetIdx = Math.max(-1, state.draft.items.length - 1);
      syncAll();
    }
  });

  const activeWidget = () => state.draft.items?.[state.selectedWidgetIdx];
  $("wgTypeSelect").addEventListener("change", (e) => {
    const w = activeWidget();
    if (w) {
      w.type = e.target.value;
      syncAll();
    }
  });
  $("wgStyleSelect").addEventListener("change", (e) => {
    const w = activeWidget();
    if (w) {
      w.style = e.target.value;
      syncAll();
    }
  });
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
      const input = $("wgTextInput");
      w.text = (w.text + " " + chip.dataset.insert).trim().slice(0, 180);
      input.value = w.text;
      syncAll();
    });
  });
  $("wgDateInput").addEventListener("change", (e) => {
    const w = activeWidget();
    if (w) {
      w.date = e.target.value;
      syncAll();
    }
  });
  $("wgFontSelect").addEventListener("change", (e) => {
    const w = activeWidget();
    if (w) {
      w.font = e.target.value;
      syncAll();
    }
  });
  $("wgPeriodSelect").addEventListener("change", (e) => {
    const w = activeWidget();
    if (w) {
      w.period = e.target.value;
      syncAll();
    }
  });
  for (const [pId, tId, prop] of [
    ["wgInkPicker", "wgInkText", "ink"],
    ["wgPaperPicker", "wgPaperText", "paper"],
  ]) {
    $(pId).addEventListener("input", (e) => {
      const w = activeWidget();
      if (w) {
        w[prop] = e.target.value.toLowerCase();
        syncAll();
      }
    });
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
    $(id).addEventListener("input", (e) => {
      const w = activeWidget();
      if (w) {
        w[prop] = Number(e.target.value);
        syncAll();
      }
    });
  }

  // Protocol & Export Pane
  const jsonEd = $("manifestJsonEditor");
  jsonEd.addEventListener("focus", () => {
    state.jsonFocused = true;
  });
  jsonEd.addEventListener("blur", () => {
    state.jsonFocused = false;
  });
  $("btnCopyManifestJson").addEventListener("click", () => {
    navigator.clipboard?.writeText(jsonEd.value);
    notify("已复制作品清单 JSON");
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
      notify("JSON 修改已同步应用至画布！");
    } catch (err) {
      notify(`JSON 语法解析错误：${err.message}`);
    }
  });

  $("btnExportPackage").addEventListener("click", exportTabrariumFile);
  $("btnExportPackageBottom").addEventListener("click", exportTabrariumFile);
  $("btnExtractRawMedia").addEventListener("click", () => {
    if (!state.mediaBlob) {
      notify("当前作品未包含内嵌图片或视频文件");
      return;
    }
    const ext = state.mediaBlob.type.split("/")[1]?.replace("jpeg", "jpg") || "bin";
    const safeName = (state.draft.name || "wallpaper").replace(/[\\/:*?"<>|]/g, "-");
    const url = URL.createObjectURL(state.mediaBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}-wallpaper.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    notify(`已导出独立媒体文件 ${safeName}-wallpaper.${ext}`);
  });
}

/* ---------- Boot ---------- */
async function boot() {
  initDynamicForms();
  bindStagePartDragging();
  bindAllEvents();
  startLiveFxLoop();
  await loadDemoPreset("teio");
  setInterval(() => syncStageVisuals(), 20000);
}

boot();
