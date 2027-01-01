/**
 * open-widgets-ui.js
 * Visual Authoring Workbench, Dynamic Simulation Sandbox, Spreadsheet Dataset Modal,
 * Template Reuse Manager & Capability Diff UI Controller for Open Composable Widgets.
 */

import {
  parseStructuredDatasetFile,
  recordsToCsv,
} from "./sample-datasets.js?v=studio11";

import {
  getActiveOpenContract,
  applyHandoffContractJson,
  ELEMENT_LABELS,
  ACTION_LABELS,
  VISIBILITY_RULES,
  SAFE_ICON_KEYS,
  makeUid,
  describeDate,
  validateSafeHttpsUrl,
  evaluateTemplate,
  flattenElements,
  findElementById,
  renderOpenWidgetDOM,
  validateOpenWidgets,
  buildCapabilityDiffReport,
  createPoetrySlipOpenWidget,
  createCourseCalendarOpenWidget,
  createBlankOpenWidget,
  createDefaultElement,
} from "./open-widgets.js?v=studio11";

import { computeExtensionBounds } from "./tabrarium-protocol.js?v=studio11";

const $ = (id) => document.getElementById(id);
const USER_TPL_STORAGE_KEY = "tabrarium.studio.openTemplates.v1";

function regenerateTreeIds(el) {
  el.id = makeUid(el.type || "el");
  if (Array.isArray(el.children)) {
    el.children.forEach(regenerateTreeIds);
  }
  return el;
}

export function cloneOpenWidgetFresh(srcWidget, suffix = "") {
  const copy = structuredClone(srcWidget);
  copy.id = makeUid("ow");
  if (suffix) copy.name = `${copy.name}${suffix}`.slice(0, 40);
  (copy.elements || []).forEach(regenerateTreeIds);
  return copy;
}

export function createOpenWidgetsController({
  state,
  syncAll,
  switchTab,
  notify,
  reportFailure,
  startStageDrag,
  getActiveSkin,
}) {
  // Per-widget transient interactive runtime state (not polluting undo stack during preview clicks)
  const runtimeMap = new Map();
  let rolloverTimer = null;
  let activeDatasetEditing = null; // { widgetIdx, dsIdx }

  function getRuntime(widget) {
    if (!runtimeMap.has(widget.id)) {
      runtimeMap.set(widget.id, {
        activeView: widget.defaultView || "default",
        expanded: false,
        selectedDateIso: null,
        selectedItemId: null,
      });
    }
    return runtimeMap.get(widget.id);
  }

  function currentSimDate() {
    if (state.sim.clockBaseMs != null && state.sim.clockStartedAt != null) {
      return new Date(state.sim.clockBaseMs + (Date.now() - state.sim.clockStartedAt));
    }
    if (state.sim.customDateIso) {
      const d = new Date(`${state.sim.customDateIso}T09:30:00`);
      if (Number.isFinite(d.getTime())) return d;
    }
    return new Date();
  }

  function stopRolloverTimer() {
    if (rolloverTimer) {
      clearInterval(rolloverTimer);
      rolloverTimer = null;
    }
  }

  function startRolloverSimulation(baseIsoDateTime, presetName) {
    stopRolloverTimer();
    const base = new Date(baseIsoDateTime);
    state.sim.preset = presetName;
    state.sim.clockBaseMs = base.getTime();
    state.sim.clockStartedAt = Date.now();
    state.sim.customDateIso = describeDate(base).iso;
    // Sync widget selectedDates to follow the simulated rollover date
    for (const rt of runtimeMap.values()) rt.selectedDateIso = null;
    syncAll();
    rolloverTimer = setInterval(() => {
      if (state.view !== "editor") return;
      const cur = currentSimDate();
      $("simDateInput").value = describeDate(cur).iso;
      syncAll();
    }, 1000);
  }

  /* ---------- Controlled Interactive Action Executor ---------- */
  function handleOpenWidgetAction(widget, action, ctx) {
    const rt = getRuntime(widget);
    if (!action || !action.type || action.type === "none") return;

    if (action.type === "switchView") {
      rt.activeView = action.targetView || widget.defaultView || "default";
      syncAll();
      return;
    }

    if (action.type === "toggleExpand") {
      rt.expanded = !rt.expanded;
      syncAll();
      return;
    }

    if (action.type === "selectDate") {
      if (action.iso) {
        rt.selectedDateIso = action.iso;
        rt.selectedItemId = null;
      } else {
        const offset = Number(action.offsetDays || 0);
        if (offset === 0) {
          rt.selectedDateIso = describeDate(currentSimDate()).iso;
        } else {
          const baseIso = rt.selectedDateIso || describeDate(currentSimDate()).iso;
          const d = new Date(`${baseIso}T12:00:00`);
          d.setDate(d.getDate() + offset);
          rt.selectedDateIso = describeDate(d).iso;
        }
        rt.selectedItemId = null;
      }
      syncAll();
      return;
    }

    if (action.type === "selectItem") {
      rt.selectedItemId = rt.selectedItemId === action.itemId ? null : action.itemId;
      syncAll();
      return;
    }

    if (action.type === "openUrl") {
      let resolvedUrl = "";
      try {
        resolvedUrl = evaluateTemplate(action.urlTpl || "", ctx).trim();
      } catch (err) {
        notify(`外链模板错误：${err.message}`);
        return;
      }
      const check = validateSafeHttpsUrl(resolvedUrl);
      const bar = $("safeUrlConfirmBar");
      bar.hidden = false;

      if (!check.ok) {
        bar.classList.add("is-blocked");
        $("safeUrlTitle").textContent = "外链已被安全沙盒拦截：";
        $("safeUrlDesc").textContent = check.reason;
        $("safeUrlCode").textContent = resolvedUrl || "(空)";
        $("safeUrlOpenLink").hidden = true;
        return;
      }

      if (state.sim.offline) {
        bar.classList.add("is-blocked");
        $("safeUrlTitle").textContent = "离线环境模拟中：";
        $("safeUrlDesc").textContent = "本地日期、诗库与课程表均离线正常渲染；外链跳转已按离线策略挂起 ";
        $("safeUrlCode").textContent = check.url;
        $("safeUrlOpenLink").hidden = true;
        return;
      }

      bar.classList.remove("is-blocked");
      $("safeUrlTitle").textContent = "受控安全外链（不自动联网）：";
      $("safeUrlDesc").textContent = `确认在浏览器新标签页访问 ${check.hostname} `;
      $("safeUrlCode").textContent = check.url;
      const link = $("safeUrlOpenLink");
      link.href = check.url;
      link.hidden = false;
    }
  }

  /* ---------- Render Open Widgets on 16:9 Stage ---------- */
  function renderStageOpenWidgets() {
    const wrap = $("tbOpenWidgetsContainer");
    if (!wrap) return;
    wrap.innerHTML = "";

    const openWidgets = state.openWidgets || [];
    const nowDate = currentSimDate();
    const simPayload = {
      now: nowDate,
      longestText: state.sim.longestText,
      emptyData: state.sim.emptyData,
      offline: state.sim.offline,
      narrowScreen: state.sim.narrowScreen,
    };

    $("stageViewportWrap")?.classList.toggle("is-sim-narrow", Boolean(state.sim.narrowScreen));

    if (state.draft.kind === "wall" || !openWidgets.length) return;

    const themeSkin = getActiveSkin();
    const l = state.draft.look;

    openWidgets.forEach((widget, idx) => {
      const rt = getRuntime(widget);
      const isSelected = state.widgetSubtab === "open" && idx === state.selectedOpenWidgetIdx;
      const card = renderOpenWidgetDOM({
        widget,
        widgetIdx: idx,
        isSelectedWidget: isSelected,
        selectedElementId: state.selectedOpenElementId,
        themeSkin,
        runtimeState: rt,
        sim: simPayload,
        canvasMode: state.canvasMode,
        onSelectElement: (wIdx, elId) => {
          state.widgetSubtab = "open";
          state.selectedOpenWidgetIdx = wIdx;
          state.selectedOpenElementId = elId;
          switchTab("widgets");
          syncAll();
        },
        onTriggerAction: handleOpenWidgetAction,
      });

      // Slot positioning & native desktop slot replacement in preview
      let posX = Number(widget.x ?? 50);
      let posY = Number(widget.y ?? 50);

      if (state.draft.kind === "theme" && l) {
        if (widget.slot === "today") {
          $("partToday").hidden = true;
          if (l.desktop === "classic") {
            posX = 50;
            posY = 23.2;
          } else {
            const bounds = computeExtensionBounds(l.desktop, l.side);
            const todayPart = l.parts?.find((p) => p.id === "today");
            if (todayPart) {
              posX = (bounds.left + todayPart.x * bounds.width) * 100;
              posY = (bounds.top + todayPart.y * bounds.span) * 100;
            }
          }
        } else if (widget.slot === "time") {
          $("partTime").hidden = true;
          if (l.desktop === "classic") {
            posX = 50;
            posY = 14.5;
          } else {
            const bounds = computeExtensionBounds(l.desktop, l.side);
            const timePart = l.parts?.find((p) => p.id === "time");
            if (timePart) {
              posX = (bounds.left + timePart.x * bounds.width) * 100;
              posY = (bounds.top + timePart.y * bounds.span) * 100;
            }
          }
        } else if (widget.slot === "classic_calendar" && l.desktop === "classic") {
          $("tbClassicCalendar").style.visibility = "hidden";
          posX = 27.5;
          posY = 66.5;
        }
      }

      card.style.left = `${posX}%`;
      card.style.top = `${posY}%`;
      const sc = Number(widget.scale || 100) / 100;
      card.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(3)})`;

      card.addEventListener("pointerdown", (ev) => {
        if (state.canvasMode !== "edit") return;
        ev.stopPropagation();
        const clickedEl = ev.target.closest("[data-el-id]");
        state.widgetSubtab = "open";
        state.selectedOpenWidgetIdx = idx;
        if (clickedEl) state.selectedOpenElementId = clickedEl.dataset.elId;
        switchTab("widgets");

        startStageDrag(ev, `openwidget:${idx}`, (nx, ny) => {
          if (widget.slot === "free" || state.draft.kind !== "theme" || !state.draft.look) {
            widget.x = Number((nx * 100).toFixed(1));
            widget.y = Number((ny * 100).toFixed(1));
          } else if (
            (widget.slot === "today" || widget.slot === "time") &&
            state.draft.look.desktop !== "classic"
          ) {
            const bounds = computeExtensionBounds(state.draft.look.desktop, state.draft.look.side);
            state.draft.look.preset = "";
            const p = state.draft.look.parts?.find((pt) => pt.id === widget.slot);
            if (p) {
              p.x = Number(Math.max(0, Math.min(1, (nx - bounds.left) / bounds.width)).toFixed(3));
              p.y = Number(Math.max(0, Math.min(1, (ny - bounds.top) / bounds.span)).toFixed(3));
            }
          }
          syncAll();
        });
        syncAll();
      });

      wrap.appendChild(card);
    });

    // Restore classic calendar visibility if no open widget claims classic_calendar
    if ($("tbClassicCalendar")) {
      const claimed = openWidgets.some((w) => w.slot === "classic_calendar") && l?.desktop === "classic";
      $("tbClassicCalendar").style.visibility = claimed ? "hidden" : "";
    }

    fitOpenCards();
  }

  function fitOpenCards() {
    const box = $("tbOpenWidgetsContainer");
    const bounds = $("tbStage")?.getBoundingClientRect();
    if (!box || !bounds?.width || !bounds?.height) return;
    const cards = [...box.children];
    for (const c of cards) c.style.translate = "";
    const rects = cards.map((c) => c.getBoundingClientRect());
    rects.forEach((rect, i) => {
      const dx = Math.max(bounds.left + 6 - rect.left, Math.min(0, bounds.right - rect.right - 6));
      const dy = Math.max(bounds.top + 6 - rect.top, Math.min(0, bounds.bottom - rect.bottom - 6));
      cards[i].style.translate = `${dx}px ${dy}px`;
    });
  }

  /* ---------- Saved User Template Library ---------- */
  function loadSavedTemplates() {
    try {
      const raw = localStorage.getItem(USER_TPL_STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveTemplateToLibrary(widget) {
    const list = loadSavedTemplates();
    const copy = cloneOpenWidgetFresh(widget);
    const filtered = list.filter((t) => t.name !== copy.name);
    filtered.unshift({ name: copy.name, savedAt: Date.now(), widget: copy });
    try {
      localStorage.setItem(USER_TPL_STORAGE_KEY, JSON.stringify(filtered.slice(0, 12)));
      refreshSavedTemplatesSelect();
      notify(`已保存组件模板「${copy.name}」至本机模板库`);
    } catch {
      notify("模板数据较大（如含366完整库），已改为下载 .tabwidget.json 模板文件");
      exportWidgetTemplateFile(widget);
    }
  }

  function exportWidgetTemplateFile(widget) {
    const doc = {
      format: "tabrarium-open-widget-template-v1",
      contract: getActiveOpenContract().specId,
      exportedAt: new Date().toISOString(),
      widget: cloneOpenWidgetFresh(widget),
    };
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safe = (widget.name || "custom-widget").replace(/[\\/:*?"<>|]/g, "-");
    a.download = `${safe}.tabwidget.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    notify(`已导出组件模板「${safe}.tabwidget.json」`);
  }

  function refreshSavedTemplatesSelect() {
    const sel = $("savedWidgetTplSelect");
    if (!sel) return;
    const list = loadSavedTemplates();
    sel.innerHTML = `<option value="">我的已存模板 (${list.length})…</option>`;
    list.forEach((item, i) => {
      sel.add(new Option(item.name, String(i)));
    });
  }

  /* ---------- Add / Spawn Open Widget ---------- */
  function addOpenWidgetInstance(widgetObj) {
    const max = getActiveOpenContract().quotas.MAX_OPEN_WIDGETS;
    state.openWidgets = state.openWidgets || [];
    if (state.openWidgets.length >= max) {
      notify(`最多同时放置 ${max} 个开放式组件`);
      return;
    }
    // Avoid duplicate non-free slot collisions automatically
    if (widgetObj.slot && widgetObj.slot !== "free") {
      const taken = state.openWidgets.some((w) => w.slot === widgetObj.slot);
      if (taken) {
        widgetObj.slot = "free";
        notify("目标槽位已被占用，新组件已自动改为自由放置");
      }
    }
    state.openWidgets.push(widgetObj);
    state.widgetSubtab = "open";
    state.selectedOpenWidgetIdx = state.openWidgets.length - 1;
    state.selectedOpenElementId = widgetObj.elements?.[0]?.id || null;
    syncAll();
  }

  /* ---------- Dynamic Element Property Form Builder ---------- */
  function collectAvailableFieldChips(widget) {
    const chips = [
      { label: "日期全称", tpl: "{{selectedDate.cnFull}}" },
      { label: "月日", tpl: "{{selectedDate.cnDate}}" },
      { label: "时间", tpl: "{{now.time}}" },
      { label: "早晚问候", tpl: "{{now.hour < 12 ? '早安' : '日安'}}" },
    ];
    const ds = widget.datasets?.[0];
    if (ds?.columns?.length) {
      for (const col of ds.columns.slice(0, 6)) {
        chips.push({ label: `主记录.${col}`, tpl: `{{record.${col}}}` });
      }
    }
    return chips;
  }

  function renderElementPropsEditor(widget) {
    const host = $("owElementPropsForm");
    if (!host) return;
    host.innerHTML = "";

    const flat = flattenElements(widget.elements || []);
    if (!flat.length) {
      host.textContent = "暂无元素，请点击上方「＋ 添加」增加视觉元素。";
      return;
    }
    let found = state.selectedOpenElementId ? findElementById(widget.elements, state.selectedOpenElementId) : null;
    if (!found) {
      state.selectedOpenElementId = flat[0].el.id;
      found = findElementById(widget.elements, state.selectedOpenElementId);
    }
    if (!found) return;
    const el = found.el;

    const addFieldRow = (labelText, controlEl) => {
      const row = document.createElement("div");
      row.className = "field-row";
      const lbl = document.createElement("span");
      lbl.className = "field-label";
      lbl.textContent = labelText;
      row.append(lbl, controlEl);
      host.appendChild(row);
      return row;
    };

    const mkInput = (val, onInput, placeholder = "") => {
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "input-control";
      inp.value = val ?? "";
      inp.placeholder = placeholder;
      inp.addEventListener("input", () => onInput(inp.value));
      return inp;
    };

    const mkSelect = (options, current, onChange) => {
      const sel = document.createElement("select");
      sel.className = "select-control";
      for (const [v, text] of options) {
        sel.add(new Option(text, v));
      }
      sel.value = current ?? options[0]?.[0] ?? "";
      sel.addEventListener("change", () => onChange(sel.value));
      return sel;
    };

    // 1. Common Element Label
    addFieldRow(
      `元素名称 (${ELEMENT_LABELS[el.type] || el.type})`,
      mkInput(el.label || "", (v) => {
        el.label = v.slice(0, 32);
        renderElementTreeList(widget);
      })
    );

    // 2. Type-specific controls
    if (el.type === "text" || el.type === "badge" || el.type === "button") {
      const tplInput = mkInput(
        el.tpl || "",
        (v) => {
          el.tpl = v.slice(0, 220);
          renderStageOpenWidgets();
        },
        "输入文本或 {{record.字段 || '默认回退'}}"
      );
      addFieldRow("显示文本 / 动态字段绑定", tplInput);

      // Quick field insertion chips
      const chipWrap = document.createElement("div");
      chipWrap.className = "chip-row";
      for (const ch of collectAvailableFieldChips(widget)) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "var-chip";
        b.textContent = ch.label;
        b.title = ch.tpl;
        b.addEventListener("click", () => {
          el.tpl = ((el.tpl || "") + (el.tpl ? " " : "") + ch.tpl).slice(0, 220);
          tplInput.value = el.tpl;
          syncAll();
        });
        chipWrap.appendChild(b);
      }
      host.appendChild(chipWrap);
    }

    if (el.type === "text") {
      const grid = document.createElement("div");
      grid.className = "field-grid-3";
      const sizeSel = mkSelect(
        [["12", "小 12"], ["14", "标准 14"], ["16", "中大 16"], ["18", "诗句 18"], ["22", "主标题 22"], ["28", "大字 28"]],
        String(Math.round(Number(el.size) || 14)),
        (v) => { el.size = Number(v); syncAll(); }
      );
      const weightSel = mkSelect(
        [["normal", "常规"], ["medium", "中等"], ["bold", "加粗"]],
        el.weight || "normal",
        (v) => { el.weight = v; syncAll(); }
      );
      const alignSel = mkSelect(
        [["left", "左对齐"], ["center", "居中"], ["right", "右对齐"]],
        el.align || "left",
        (v) => { el.align = v; syncAll(); }
      );
      grid.append(sizeSel, weightSel, alignSel);
      addFieldRow("字号 / 字重 / 对齐", grid);

      const grid2 = document.createElement("div");
      grid2.className = "field-grid-2";
      const colSel = mkSelect(
        [["@widget.ink", "组件主文字色"], ["@widget.muted", "次要柔和文字色"], ["@widget.accent", "组件强调色"]],
        el.color?.startsWith("@") ? el.color : "@widget.ink",
        (v) => { el.color = v; syncAll(); }
      );
      const dirSel = mkSelect(
        [["horizontal", "横排标准"], ["vertical", "古风竖排"]],
        el.writingMode || "horizontal",
        (v) => { el.writingMode = v; syncAll(); }
      );
      grid2.append(colSel, dirSel);
      addFieldRow("颜色令牌 / 排版方向", grid2);
    }

    if (el.type === "badge") {
      addFieldRow(
        "标签样式",
        mkSelect(
          [["pill", "圆角胶囊 (pill)"], ["seal", "古风朱砂印章 (seal)"], ["outline", "细线描边 (outline)"]],
          el.variant || "pill",
          (v) => { el.variant = v; syncAll(); }
        )
      );
    }

    if (el.type === "button") {
      const grid = document.createElement("div");
      grid.className = "field-grid-2";
      grid.append(
        mkSelect(
          [["soft", "柔光胶囊"], ["solid", "实色高亮"], ["outline", "描边按钮"], ["tab", "视图切换页签"], ["ghost", "极简文字"]],
          el.variant || "soft",
          (v) => { el.variant = v; syncAll(); }
        ),
        mkSelect(
          [["", "无图标"], ...SAFE_ICON_KEYS.map((k) => [k, `图标: ${k}`])],
          el.icon || "",
          (v) => { el.icon = v; syncAll(); }
        )
      );
      addFieldRow("按钮形态与图标", grid);
    }

    if (el.type === "box") {
      const grid = document.createElement("div");
      grid.className = "field-grid-2";
      grid.append(
        mkSelect(
          [["column", "纵向排列"], ["row", "横向排列"], ["grid", "双列网格"]],
          el.direction || "column",
          (v) => { el.direction = v; syncAll(); }
        ),
        mkSelect(
          [["stretch", "撑满宽度"], ["between", "两端对齐"], ["center", "居中对齐"], ["start", "靠左/靠顶"]],
          el.align || "stretch",
          (v) => { el.align = v; syncAll(); }
        )
      );
      addFieldRow("容器方向与对齐", grid);
    }

    if (el.type === "icon") {
      addFieldRow(
        "内置安全矢量图标",
        mkSelect(
          SAFE_ICON_KEYS.map((k) => [k, k]),
          el.icon || "sparkle",
          (v) => { el.icon = v; syncAll(); }
        )
      );
    }

    if (el.type === "shape") {
      addFieldRow(
        "装饰形状",
        mkSelect(
          [["divider", "水平细分割线"], ["bar", "强调色横条"], ["dot", "圆点"], ["ring", "圆环"]],
          el.kind || "divider",
          (v) => { el.kind = v; syncAll(); }
        )
      );
    }

    if (el.type === "image") {
      const row = document.createElement("div");
      row.style.display = "flex";
      row.style.gap = "6px";
      const motifSel = mkSelect(
        [["builtin:mountains", "内置水墨远山纹样"], ["builtin:grid", "内置几何网格纹样"], ["custom", "本地上传小图 (≤192KB)"]],
        el.src?.startsWith("data:") ? "custom" : el.src || "builtin:mountains",
        (v) => {
          if (v !== "custom") {
            el.src = v;
            syncAll();
          }
        }
      );
      const upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "btn btn-sm";
      upBtn.textContent = "选本地图";
      upBtn.onclick = () => {
        const picker = document.createElement("input");
        picker.type = "file";
        picker.accept = "image/png,image/jpeg,image/webp,image/gif";
        picker.onchange = () => {
          const f = picker.files?.[0];
          if (!f) return;
          if (f.size > 196608) return notify("组件内嵌装饰小图请控制在 192 KB 以内");
          const reader = new FileReader();
          reader.onload = () => {
            el.src = String(reader.result);
            syncAll();
          };
          reader.readAsDataURL(f);
        };
        picker.click();
      };
      row.append(motifSel, upBtn);
      addFieldRow("装饰图形来源（禁外链）", row);
    }

    if (el.type === "date") {
      addFieldRow(
        "日期与日历视图形态",
        mkSelect(
          [
            ["inline", "单行公历日期与星期"],
            ["weekStrip", "交互式七日周历条（支持点选日期与数据打点）"],
            ["monthGrid", "交互式紧凑月历网格（支持点选日期与数据打点）"],
          ],
          el.mode || "inline",
          (v) => { el.mode = v; syncAll(); }
        )
      );
    }

    if (el.type === "list") {
      addFieldRow(
        "数据过滤规则",
        mkSelect(
          [
            ["selectedWeekday", "按选定日期的星期匹配 (1-7 / 周一..周日)"],
            ["selectedMmdd", "按选定日期的月-日匹配 (01-01..12-31 含02-29)"],
            ["selectedIso", "按完整日期 YYYY-MM-DD 匹配"],
            ["all", "展示前 N 条记录"],
          ],
          el.filterMode || "all",
          (v) => { el.filterMode = v; syncAll(); }
        )
      );
      addFieldRow("列表主标题模板", mkInput(el.primaryTpl || "", (v) => { el.primaryTpl = v; syncAll(); }, "{{item.course}}"));
      addFieldRow("列表副标题模板", mkInput(el.secondaryTpl || "", (v) => { el.secondaryTpl = v; syncAll(); }, "{{item.time}} · {{item.room}}"));
      addFieldRow("空数据回退文案", mkInput(el.emptyText || "", (v) => { el.emptyText = v; syncAll(); }, "今日无排课"));
    }

    // 3. Declarative Visibility Rule
    el.visibleWhen = el.visibleWhen || { kind: "always" };
    const visWrap = document.createElement("div");
    visWrap.style.display = "flex";
    visWrap.style.gap = "6px";
    const visSel = mkSelect(
      Object.entries(VISIBILITY_RULES),
      el.visibleWhen.kind || "always",
      (v) => {
        el.visibleWhen.kind = v;
        syncAll();
      }
    );
    visWrap.appendChild(visSel);
    if (el.visibleWhen.kind === "viewIs") {
      const viewValInp = mkInput(
        el.visibleWhen.value || "",
        (v) => {
          el.visibleWhen.value = v.trim();
          renderStageOpenWidgets();
        },
        "视图名，如 week / month / card"
      );
      visWrap.appendChild(viewValInp);
    }
    addFieldRow("显示条件", visWrap);

    // 4. Controlled Click Action
    el.action = el.action || { type: "none" };
    const actSel = mkSelect(
      Object.entries(ACTION_LABELS).filter(([k]) => k !== "selectItem"),
      el.action.type || "none",
      (v) => {
        el.action = { type: v };
        if (v === "openUrl") el.action.urlTpl = "https://so.gushiwen.cn/";
        if (v === "switchView") {
          el.action.targetView = "month";
          if (el.type === "button") el.activeViewMatch = "month";
        }
        if (v === "selectDate") el.action.offsetDays = 0;
        syncAll();
      }
    );
    addFieldRow("点击交互动作（预览模式生效）", actSel);

    if (el.action.type === "openUrl") {
      addFieldRow(
        "安全外链地址 (仅限 https:// 或 {{record.url}})",
        mkInput(
          el.action.urlTpl || "",
          (v) => {
            el.action.urlTpl = v.trim();
            syncAll();
          },
          "https://..."
        )
      );
    } else if (el.action.type === "switchView") {
      addFieldRow(
        "目标视图名",
        mkInput(
          el.action.targetView || "",
          (v) => {
            el.action.targetView = v.trim();
            if (el.type === "button") el.activeViewMatch = v.trim();
            syncAll();
          },
          "例如 week / month / vertical"
        )
      );
    }
  }

  function renderElementTreeList(widget) {
    const treeEl = $("owElementTree");
    if (!treeEl) return;
    treeEl.innerHTML = "";
    const flat = flattenElements(widget.elements || []);
    for (const { el, depth } of flat) {
      const row = document.createElement("div");
      row.className = `el-tree-item${el.id === state.selectedOpenElementId ? " is-selected" : ""}`;
      row.style.paddingLeft = `${8 + (depth - 1) * 14}px`;
      const nameSpan = document.createElement("span");
      nameSpan.textContent = `${depth > 1 ? "└ " : ""}${el.label || ELEMENT_LABELS[el.type] || el.type}`;
      const typeBadge = document.createElement("span");
      typeBadge.className = "el-tree-type";
      typeBadge.textContent = el.type;
      row.append(nameSpan, typeBadge);
      row.addEventListener("click", () => {
        state.selectedOpenElementId = el.id;
        syncAll();
      });
      treeEl.appendChild(row);
    }
  }

  function renderDatasetsInspector(widget, widgetIdx) {
    const wrap = $("owDatasetsContainer");
    if (!wrap) return;
    wrap.innerHTML = "";
    const list = widget.datasets || [];
    $("btnOwAddDataset").disabled = list.length >= getActiveOpenContract().quotas.MAX_DATASETS_PER_WIDGET;

    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "studio-hint";
      empty.textContent = "尚未附加本地数据表。可点击右上角「＋ 新增表」或直接导入 CSV / JSON。";
      wrap.appendChild(empty);
      return;
    }

    list.forEach((ds, dsIdx) => {
      const card = document.createElement("div");
      card.className = "dataset-card";

      const head = document.createElement("div");
      head.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:6px;";
      const title = document.createElement("strong");
      title.style.fontSize = "12px";
      title.textContent = `${ds.name || "本地数据表"} · ${ds.rows?.length || 0} 条`;
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-ghost btn-sm";
      delBtn.style.color = "var(--err)";
      delBtn.textContent = "移除";
      delBtn.onclick = () => {
        widget.datasets.splice(dsIdx, 1);
        syncAll();
      };
      head.append(title, delBtn);

      const modeSel = document.createElement("select");
      modeSel.className = "select-control";
      for (const [val, txt] of [
        ["mmdd", "按公历月-日索引 (01-01..12-31 含02-29闰日)"],
        ["weekday", "按选定星期过滤 (1..7 / 周一..周日)"],
        ["isoDate", "按完整日期 YYYY-MM-DD 匹配"],
        ["rotation", "按年内天数自动轮播"],
        ["all", "列表全量读取"],
      ]) {
        modeSel.add(new Option(txt, val));
      }
      modeSel.value = ds.queryMode || "all";
      modeSel.onchange = () => {
        ds.queryMode = modeSel.value;
        if (ds.queryMode === "mmdd") ds.keyField = "mmdd";
        else if (ds.queryMode === "weekday") ds.keyField = "weekday";
        else if (ds.queryMode === "isoDate") ds.keyField = "date";
        syncAll();
      };

      const actions = document.createElement("div");
      actions.className = "field-grid-3";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-primary btn-sm";
      editBtn.textContent = "可视化编辑表";
      editBtn.onclick = () => openDatasetModal(widgetIdx, dsIdx);

      const impBtn = document.createElement("button");
      impBtn.type = "button";
      impBtn.className = "btn btn-sm";
      impBtn.textContent = "导入 CSV/JSON";
      impBtn.onclick = () => {
        activeDatasetEditing = { widgetIdx, dsIdx };
        $("datasetFileInput").click();
      };

      const expBtn = document.createElement("button");
      expBtn.type = "button";
      expBtn.className = "btn btn-sm";
      expBtn.textContent = "导出 CSV";
      expBtn.onclick = () => downloadDatasetAsCsv(ds);

      actions.append(editBtn, impBtn, expBtn);
      card.append(head, modeSel, actions);
      wrap.appendChild(card);
    });
  }

  /* ---------- Visual Dataset Spreadsheet Modal ---------- */
  function downloadDatasetAsCsv(ds) {
    const csv = "\uFEFF" + recordsToCsv(ds.rows || [], ds.columns);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(ds.name || "dataset").replace(/[\\/:*?"<>|]/g, "-")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  function downloadDatasetAsJson(ds) {
    const blob = new Blob([JSON.stringify(ds.rows || [], null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(ds.name || "dataset").replace(/[\\/:*?"<>|]/g, "-")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }

  function renderDatasetModalTable() {
    if (!activeDatasetEditing) return;
    const w = state.openWidgets?.[activeDatasetEditing.widgetIdx];
    const ds = w?.datasets?.[activeDatasetEditing.dsIdx];
    if (!ds) return;

    ds.columns = ds.columns?.length ? ds.columns : Object.keys(ds.rows?.[0] || { id: "", title: "" });
    const cols = ds.columns;
    const rows = ds.rows || [];
    const q = ($("dsSearchInput").value || "").trim().toLowerCase();

    $("dsModalTitle").textContent = `${ds.name || "本地结构化数据表"}`;
    $("dsModalStats").textContent = `共 ${rows.length} 条记录 · 字段：${cols.join(", ")}`;

    const thead = $("dsTableHead");
    thead.innerHTML = "";
    const trH = document.createElement("tr");
    const thIdx = document.createElement("th");
    thIdx.textContent = "#";
    trH.appendChild(thIdx);
    for (const col of cols) {
      const th = document.createElement("th");
      th.textContent = col;
      trH.appendChild(th);
    }
    const thOp = document.createElement("th");
    thOp.textContent = "操作";
    trH.appendChild(thOp);
    thead.appendChild(trH);

    const matchedIndices = [];
    rows.forEach((r, idx) => {
      if (!q || cols.some((c) => String(r[c] ?? "").toLowerCase().includes(q))) {
        matchedIndices.push(idx);
      }
    });

    const MAX_RENDER = 120;
    const shown = matchedIndices.slice(0, MAX_RENDER);
    $("dsFilterHint").textContent =
      matchedIndices.length > MAX_RENDER
        ? `匹配 ${matchedIndices.length} 条，当前展示前 ${MAX_RENDER} 条（可用上方搜索框精准检索如 02-29）`
        : `当前展示 ${shown.length} / ${rows.length} 条记录`;

    const tbody = $("dsTableBody");
    tbody.innerHTML = "";
    for (const rIdx of shown) {
      const rowObj = rows[rIdx];
      const tr = document.createElement("tr");
      const tdNum = document.createElement("td");
      tdNum.style.color = "var(--ink-muted)";
      tdNum.style.fontFamily = "var(--font-mono)";
      tdNum.textContent = String(rIdx + 1);
      tr.appendChild(tdNum);

      for (const col of cols) {
        const td = document.createElement("td");
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "ds-cell-input";
        inp.maxLength = 240;
        inp.value = String(rowObj[col] ?? "");
        inp.addEventListener("change", () => {
          rowObj[col] = inp.value.slice(0, 240);
          syncAll();
        });
        td.appendChild(inp);
        tr.appendChild(td);
      }

      const tdDel = document.createElement("td");
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-ghost btn-sm";
      delBtn.style.color = "var(--err)";
      delBtn.textContent = "删";
      delBtn.onclick = () => {
        rows.splice(rIdx, 1);
        renderDatasetModalTable();
        syncAll();
      };
      tdDel.appendChild(delBtn);
      tr.appendChild(tdDel);
      tbody.appendChild(tr);
    }
  }

  function openDatasetModal(widgetIdx, dsIdx) {
    activeDatasetEditing = { widgetIdx, dsIdx };
    $("dsSearchInput").value = "";
    renderDatasetModalTable();
    $("datasetModal").showModal();
  }

  /* ---------- Sync Open Widget Inspector & Protocol Capability Diff ---------- */
  function syncInspector() {
    const openList = state.openWidgets || [];
    $("openWidgetCountBadge").textContent = String(openList.length);

    const isOpenSub = state.widgetSubtab !== "legacy";
    $("widgetSysOpenBtn").setAttribute("aria-selected", String(isOpenSub));
    $("widgetSysLegacyBtn").setAttribute("aria-selected", String(!isOpenSub));
    $("openWidgetsSubpane").hidden = !isOpenSub;
    $("openWidgetsSubpane").style.display = isOpenSub ? "flex" : "none";
    $("legacyWidgetsSubpane").hidden = isOpenSub;
    $("legacyWidgetsSubpane").style.display = isOpenSub ? "none" : "flex";

    // Simulation Bar button states
    $("btnCanvasModeEdit").setAttribute("aria-pressed", String(state.canvasMode === "edit"));
    $("btnCanvasModeInteract").setAttribute("aria-pressed", String(state.canvasMode === "interact"));
    $("simPresetLive").setAttribute("aria-pressed", String(state.sim.preset === "live"));
    $("simPresetCrossDay").setAttribute("aria-pressed", String(state.sim.preset === "crossDay"));
    $("simPresetCrossYear").setAttribute("aria-pressed", String(state.sim.preset === "crossYear"));
    $("simPresetLeapDay").setAttribute("aria-pressed", String(state.sim.preset === "leapDay"));
    $("simToggleLongText").setAttribute("aria-pressed", String(Boolean(state.sim.longestText)));
    $("simToggleEmptyData").setAttribute("aria-pressed", String(Boolean(state.sim.emptyData)));
    $("simToggleNarrow").setAttribute("aria-pressed", String(Boolean(state.sim.narrowScreen)));
    $("simToggleOffline").setAttribute("aria-pressed", String(Boolean(state.sim.offline)));
    if (document.activeElement !== $("simDateInput")) {
      $("simDateInput").value = describeDate(currentSimDate()).iso;
    }

    refreshSavedTemplatesSelect();

    // Tabs of open widgets
    const tabs = $("openWidgetsListTabs");
    tabs.innerHTML = "";
    openList.forEach((w, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `wf-step-chip${idx === state.selectedOpenWidgetIdx ? " is-active" : ""}`;
      b.textContent = w.name || `开放组件 ${idx + 1}`;
      b.onclick = () => {
        state.selectedOpenWidgetIdx = idx;
        state.selectedOpenElementId = w.elements?.[0]?.id || null;
        syncAll();
      };
      tabs.appendChild(b);
    });

    if (state.selectedOpenWidgetIdx >= openList.length) {
      state.selectedOpenWidgetIdx = openList.length - 1;
    }
    const active = openList[state.selectedOpenWidgetIdx];
    $("noOpenWidgetBox").hidden = Boolean(active);
    $("openWidgetEditorWrap").hidden = !active;
    $("openWidgetEditorWrap").style.display = active ? "flex" : "none";

    if (active) {
      if (document.activeElement !== $("owNameInput")) $("owNameInput").value = active.name || "";
      $("owSlotSelect").value = active.slot || "free";
      $("owSlotSelect").disabled = state.draft.kind === "widget";
      $("owWidthRange").value = active.width ?? 32;
      $("owWidthVal").textContent = `${active.width ?? 32} cqw`;
      $("owScaleRange").value = active.scale ?? 100;
      $("owScaleVal").textContent = `${active.scale ?? 100}%`;
      $("owXRange").value = active.x ?? 50;
      $("owXVal").textContent = `${active.x ?? 50}%`;
      $("owYRange").value = active.y ?? 50;
      $("owYVal").textContent = `${active.y ?? 50}%`;
      $("owZIndexRange").value = active.zIndex ?? 2;
      $("owZIndexVal").textContent = String(active.zIndex ?? 2);
      $("owFreeCoordsRow").style.opacity = active.slot && active.slot !== "free" && state.draft.kind === "theme" ? "0.48" : "1";

      $("owStyleModeSelect").value = active.styleMode || "inherit";
      const st = active.style || {};
      $("owFontSelect").value = st.font || "sans";
      const showIndepColors = active.styleMode === "independent" || state.draft.kind === "widget";
      $("owIndepColorsGrid").style.opacity = showIndepColors ? "1" : "0.45";

      for (const [k, def] of [
        ["Paper", st.paper || "#10202b"],
        ["Ink", st.ink || "#f6f3eb"],
        ["Accent", st.accent || "#e2b878"],
        ["Rim", st.rim || "#88a9a6"],
      ]) {
        $(`ow${k}Picker`).value = def;
        if (document.activeElement !== $(`ow${k}Text`)) $(`ow${k}Text`).value = def;
      }

      $("owAlphaRange").value = st.alpha ?? 78;
      $("owAlphaVal").textContent = `${st.alpha ?? 78}%`;
      $("owBlurRange").value = st.blur ?? 16;
      $("owBlurVal").textContent = `${st.blur ?? 16} px`;
      $("owRadiusRange").value = st.radius ?? 18;
      $("owRadiusVal").textContent = `${st.radius ?? 18} px`;
      $("owPadRange").value = st.padding ?? 14;
      $("owPadVal").textContent = `${st.padding ?? 14} px`;

      renderElementTreeList(active);
      renderElementPropsEditor(active);
      renderDatasetsInspector(active, state.selectedOpenWidgetIdx);
    }

    syncContractDiffPanel();
  }

  function syncContractDiffPanel() {
    const contract = getActiveOpenContract();
    const diff = buildCapabilityDiffReport(state.draft, state.openWidgets || []);
    $("contractStatusText").textContent = `当前规范：${contract.statusLabel} · 目标扩展基线：${contract.hostBaseline}`;

    const wrap = $("downgradeStrategyWrap");
    wrap.hidden = !diff.hasOpenWidgets;
    wrap.style.display = diff.hasOpenWidgets ? "flex" : "none";
    if (!diff.hasOpenWidgets) return;

    $("v0174DowngradeSelect").value = state.downgradeMode || "downgrade_cards";
    const box = $("capabilityDiffBox");
    box.innerHTML = "";

    const sum = document.createElement("div");
    sum.textContent = diff.summary;
    box.appendChild(sum);

    for (const r of diff.rows) {
      const item = document.createElement("div");
      item.className = "cap-diff-item";
      const title = document.createElement("strong");
      title.textContent = `${r.widgetName} · ${r.feature}`;
      const meta = document.createElement("div");
      meta.className = "cap-diff-meta";
      const t1 = document.createElement("span");
      t1.className = "cap-tag-proto";
      t1.textContent = r.studioStatus;
      const t2 = document.createElement("span");
      t2.className = "cap-tag-host";
      t2.textContent = r.v0174Status;
      meta.append(t1, t2);
      const plan = document.createElement("div");
      plan.style.color = "var(--ink-secondary)";
      plan.textContent = `降级处理：${r.downgradePlan}`;
      item.append(title, meta, plan);
      box.appendChild(item);
    }
  }

  /* ---------- Bind All Open-Widget & Simulation UI Events ---------- */
  function bindEvents() {
    $("widgetSysOpenBtn").onclick = () => {
      state.widgetSubtab = "open";
      syncAll();
    };
    $("widgetSysLegacyBtn").onclick = () => {
      state.widgetSubtab = "legacy";
      syncAll();
    };

    // Canvas mode & Simulation Bar
    $("btnCanvasModeEdit").onclick = () => {
      state.canvasMode = "edit";
      $("safeUrlConfirmBar").hidden = true;
      syncAll();
      notify("画布编辑模式：点击组件或子元素直接选中编辑，拖拽可磁吸移动");
    };
    $("btnCanvasModeInteract").onclick = () => {
      state.canvasMode = "interact";
      syncAll();
      notify("交互预览模式：可点击切换周/月历、选定日期、展开详情或测试安全外链");
    };

    $("simPresetLive").onclick = () => {
      stopRolloverTimer();
      state.sim.preset = "live";
      state.sim.customDateIso = null;
      state.sim.clockBaseMs = null;
      state.sim.clockStartedAt = null;
      for (const rt of runtimeMap.values()) rt.selectedDateIso = null;
      syncAll();
    };

    $("simPresetCrossDay").onclick = () => {
      const now = new Date();
      const iso = describeDate(now).iso;
      startRolloverSimulation(`${iso}T23:59:55`, "crossDay");
      notify("已启动跨日模拟：23:59:55 → 5秒后自动跨入次日 00:00:00");
    };

    $("simPresetCrossYear").onclick = () => {
      const yr = new Date().getFullYear();
      startRolloverSimulation(`${yr}-12-31T23:59:55`, "crossYear");
      notify(`已启动跨年模拟：${yr}-12-31 23:59:55 → 自动跨入 ${yr + 1}-01-01`);
    };

    $("simPresetLeapDay").onclick = () => {
      stopRolloverTimer();
      state.sim.preset = "leapDay";
      state.sim.clockBaseMs = null;
      state.sim.clockStartedAt = null;
      state.sim.customDateIso = "2028-02-29";
      for (const rt of runtimeMap.values()) rt.selectedDateIso = "2028-02-29";
      syncAll();
      notify("已切换至闰年闰日 2028-02-29（检验第 366 条闰日记录）");
    };

    $("simDateInput").onchange = (e) => {
      if (!e.target.value) return;
      stopRolloverTimer();
      state.sim.preset = "custom";
      state.sim.clockBaseMs = null;
      state.sim.clockStartedAt = null;
      state.sim.customDateIso = e.target.value;
      for (const rt of runtimeMap.values()) rt.selectedDateIso = e.target.value;
      syncAll();
    };

    for (const [btnId, simKey, msg] of [
      ["simToggleLongText", "longestText", "极限最长文本排版压力模拟"],
      ["simToggleEmptyData", "emptyData", "空数据回退状态模拟"],
      ["simToggleNarrow", "narrowScreen", "1024×640 紧凑窄屏桌面模拟"],
      ["simToggleOffline", "offline", "断网离线沙盒环境模拟"],
    ]) {
      $(btnId).onclick = () => {
        state.sim[simKey] = !state.sim[simKey];
        if (simKey === "offline" && state.sim.offline) $("safeUrlConfirmBar").hidden = true;
        syncAll();
        notify(`${msg}：${state.sim[simKey] ? "已开启" : "已关闭"}`);
      };
    }

    $("safeUrlDismissBtn").onclick = () => {
      $("safeUrlConfirmBar").hidden = true;
    };

    // Archetype & Template buttons
    $("btnAddOpenBlank").onclick = () => addOpenWidgetInstance(createBlankOpenWidget());
    $("btnAddOpenPoem").onclick = () => addOpenWidgetInstance(createPoetrySlipOpenWidget());
    $("btnAddOpenCourse").onclick = () => addOpenWidgetInstance(createCourseCalendarOpenWidget());
    $("btnSpawnSavedTpl").onclick = () => {
      const idx = $("savedWidgetTplSelect").value;
      if (idx === "") return notify("请先在下拉框选择一个已保存的模板");
      const list = loadSavedTemplates();
      const entry = list[Number(idx)];
      if (entry?.widget) addOpenWidgetInstance(cloneOpenWidgetFresh(entry.widget));
    };
    $("btnImportWidgetTpl").onclick = () => $("widgetTemplateInput").click();
    $("widgetTemplateInput").onchange = async (e) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const w = parsed.widget || parsed;
        const check = validateOpenWidgets([w]);
        if (!check.ok) throw new Error(check.issues[0]);
        addOpenWidgetInstance(cloneOpenWidgetFresh(w));
        notify(`已导入开放组件模板「${w.name}」`);
      } catch (err) {
        reportFailure(`组件模板导入失败：${err.message}`);
      }
    };

    const activeOw = () => state.openWidgets?.[state.selectedOpenWidgetIdx];

    $("btnDuplicateOpenWidget").onclick = () => {
      const w = activeOw();
      if (!w) return;
      const dup = cloneOpenWidgetFresh(w, " · 副本");
      dup.slot = "free";
      dup.x = Math.min(90, (Number(w.x) || 50) + 6);
      dup.y = Math.min(88, (Number(w.y) || 50) + 6);
      addOpenWidgetInstance(dup);
    };
    $("btnSaveOpenWidgetTpl").onclick = () => activeOw() && saveTemplateToLibrary(activeOw());
    $("btnExportOpenWidgetTpl").onclick = () => activeOw() && exportWidgetTemplateFile(activeOw());
    $("btnDeleteOpenWidget").onclick = () => {
      if (state.selectedOpenWidgetIdx < 0 || !activeOw()) return;
      state.openWidgets.splice(state.selectedOpenWidgetIdx, 1);
      state.selectedOpenWidgetIdx = Math.max(-1, state.openWidgets.length - 1);
      state.selectedOpenElementId = activeOw()?.elements?.[0]?.id || null;
      syncAll();
    };

    // Widget Placement & Style controls
    $("owNameInput").oninput = (e) => {
      const w = activeOw();
      if (!w) return;
      w.name = e.target.value;
      syncAll();
    };
    $("owSlotSelect").onchange = (e) => {
      const w = activeOw();
      if (!w) return;
      const targetSlot = e.target.value;
      if (
        targetSlot !== "free" &&
        state.openWidgets.some((other, i) => i !== state.selectedOpenWidgetIdx && other.slot === targetSlot)
      ) {
        e.target.value = w.slot || "free";
        return notify("该宿主槽位已被另一个开放组件占用");
      }
      w.slot = targetSlot;
      syncAll();
    };

    for (const [id, prop] of [
      ["owWidthRange", "width"],
      ["owScaleRange", "scale"],
      ["owXRange", "x"],
      ["owYRange", "y"],
      ["owZIndexRange", "zIndex"],
    ]) {
      $(id).oninput = (e) => {
        const w = activeOw();
        if (!w) return;
        w[prop] = Number(e.target.value);
        syncAll();
      };
    }

    $("owStyleModeSelect").onchange = (e) => {
      const w = activeOw();
      if (!w) return;
      w.styleMode = e.target.value;
      syncAll();
    };
    $("owFontSelect").onchange = (e) => {
      const w = activeOw();
      if (!w) return;
      w.style = w.style || {};
      w.style.font = e.target.value;
      syncAll();
    };

    for (const [k, prop] of [
      ["Paper", "paper"],
      ["Ink", "ink"],
      ["Accent", "accent"],
      ["Rim", "rim"],
    ]) {
      $(`ow${k}Picker`).oninput = (e) => {
        const w = activeOw();
        if (!w) return;
        w.styleMode = "independent";
        w.style = w.style || {};
        w.style[prop] = e.target.value.toLowerCase();
        syncAll();
      };
      $(`ow${k}Text`).onchange = (e) => {
        const w = activeOw();
        const v = e.target.value.trim().toLowerCase();
        if (w && /^#[a-f0-9]{6}$/.test(v)) {
          w.styleMode = "independent";
          w.style = w.style || {};
          w.style[prop] = v;
        }
        syncAll();
      };
    }

    for (const [id, prop] of [
      ["owAlphaRange", "alpha"],
      ["owBlurRange", "blur"],
      ["owRadiusRange", "radius"],
      ["owPadRange", "padding"],
    ]) {
      $(id).oninput = (e) => {
        const w = activeOw();
        if (!w) return;
        w.style = w.style || {};
        w.style[prop] = Number(e.target.value);
        syncAll();
      };
    }

    // Element Tree add / reorder / delete
    $("btnOwAddElement").onclick = () => {
      const w = activeOw();
      if (!w) return;
      const flat = flattenElements(w.elements || []);
      if (flat.length >= getActiveOpenContract().quotas.MAX_ELEMENTS_PER_WIDGET) {
        return notify("单个组件元素数量已达上限");
      }
      const newEl = createDefaultElement($("owAddElTypeSelect").value);
      const sel = state.selectedOpenElementId ? findElementById(w.elements, state.selectedOpenElementId) : null;
      const selDepth = flat.find((x) => x.el.id === state.selectedOpenElementId)?.depth || 1;
      if (sel?.el?.type === "box" && selDepth < getActiveOpenContract().quotas.MAX_TREE_DEPTH) {
        sel.el.children = sel.el.children || [];
        sel.el.children.push(newEl);
      } else if (sel?.parentList) {
        sel.parentList.splice(sel.index + 1, 0, newEl);
      } else {
        w.elements = w.elements || [];
        w.elements.push(newEl);
      }
      state.selectedOpenElementId = newEl.id;
      syncAll();
    };

    for (const [btnId, delta] of [
      ["btnOwElUp", -1],
      ["btnOwElDown", 1],
    ]) {
      $(btnId).onclick = () => {
        const w = activeOw();
        if (!w || !state.selectedOpenElementId) return;
        const found = findElementById(w.elements, state.selectedOpenElementId);
        if (!found) return;
        const nextIdx = found.index + delta;
        if (nextIdx < 0 || nextIdx >= found.parentList.length) return;
        const list = found.parentList;
        [list[found.index], list[nextIdx]] = [list[nextIdx], list[found.index]];
        syncAll();
      };
    }

    $("btnOwElDelete").onclick = () => {
      const w = activeOw();
      if (!w || !state.selectedOpenElementId) return;
      const flat = flattenElements(w.elements || []);
      if (flat.length <= 1) return notify("组件至少保留 1 个视觉元素");
      const found = findElementById(w.elements, state.selectedOpenElementId);
      if (!found) return;
      found.parentList.splice(found.index, 1);
      state.selectedOpenElementId = flattenElements(w.elements)[0]?.el?.id || null;
      syncAll();
    };

    // Dataset creation, import & modal events
    $("btnOwAddDataset").onclick = () => {
      const w = activeOw();
      if (!w) return;
      w.datasets = w.datasets || [];
      if (w.datasets.length >= getActiveOpenContract().quotas.MAX_DATASETS_PER_WIDGET) return;
      w.datasets.push({
        id: makeUid("ds"),
        name: `本地数据表 ${w.datasets.length + 1}`,
        queryMode: "all",
        keyField: "id",
        columns: ["id", "title", "subtitle", "tag"],
        rows: [{ id: "1", title: "示例记录", subtitle: "点击可视化编辑表修改或导入 CSV", tag: "新表" }],
        fallback: {},
      });
      syncAll();
    };

    $("datasetFileInput").onchange = async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !activeDatasetEditing) return;
      try {
        const quotas = getActiveOpenContract().quotas;
        const { columns, rows } = await parseStructuredDatasetFile(
          file,
          quotas.MAX_ROWS_PER_DATASET,
          quotas.MAX_COLS_PER_DATASET
        );
        if (!columns.length) throw new Error("数据文件不包含有效列");
        const w = state.openWidgets?.[activeDatasetEditing.widgetIdx];
        const ds = w?.datasets?.[activeDatasetEditing.dsIdx];
        if (!ds) return;
        ds.name = file.name.replace(/\.(csv|tsv|json)$/i, "").slice(0, 32);
        ds.columns = columns;
        ds.rows = rows;
        if (columns.includes("mmdd")) {
          ds.queryMode = "mmdd";
          ds.keyField = "mmdd";
        } else if (columns.includes("weekday")) {
          ds.queryMode = "weekday";
          ds.keyField = "weekday";
        }
        if ($("datasetModal").open) renderDatasetModalTable();
        syncAll();
        notify(`已导入「${file.name}」（${rows.length} 条记录 · ${columns.length} 列）`);
      } catch (err) {
        reportFailure(`数据导入失败：${err.message}`);
      }
    };

    $("dsSearchInput").oninput = () => renderDatasetModalTable();
    $("dsAddRowBtn").onclick = () => {
      if (!activeDatasetEditing) return;
      const ds = state.openWidgets?.[activeDatasetEditing.widgetIdx]?.datasets?.[activeDatasetEditing.dsIdx];
      if (!ds) return;
      if ((ds.rows?.length || 0) >= getActiveOpenContract().quotas.MAX_ROWS_PER_DATASET) {
        return notify("已达单表最大行数上限");
      }
      const blank = {};
      for (const c of ds.columns || ["title"]) blank[c] = "";
      ds.rows = ds.rows || [];
      ds.rows.unshift(blank);
      renderDatasetModalTable();
      syncAll();
    };
    $("dsAddColBtn").onclick = () => {
      if (!activeDatasetEditing) return;
      const ds = state.openWidgets?.[activeDatasetEditing.widgetIdx]?.datasets?.[activeDatasetEditing.dsIdx];
      if (!ds) return;
      if ((ds.columns?.length || 0) >= getActiveOpenContract().quotas.MAX_COLS_PER_DATASET) {
        return notify("已达单表最大字段列数上限 (12 列)");
      }
      const raw = prompt("请输入新字段列名（英文字母、数字或中文，最多 20 字）：", `field_${(ds.columns?.length || 0) + 1}`);
      if (!raw) return;
      const cleanCol = raw.trim().replace(/[^\w\u4e00-\u9fa5-]/g, "_").slice(0, 20);
      if (!cleanCol || ds.columns.includes(cleanCol)) return notify("列名无效或已存在");
      ds.columns.push(cleanCol);
      for (const r of ds.rows || []) r[cleanCol] = "";
      renderDatasetModalTable();
      syncAll();
    };
    $("dsModalImportBtn").onclick = () => $("datasetFileInput").click();
    $("dsModalExportCsvBtn").onclick = () => {
      const ds = state.openWidgets?.[activeDatasetEditing?.widgetIdx]?.datasets?.[activeDatasetEditing?.dsIdx];
      if (ds) downloadDatasetAsCsv(ds);
    };
    $("dsModalExportJsonBtn").onclick = () => {
      const ds = state.openWidgets?.[activeDatasetEditing?.widgetIdx]?.datasets?.[activeDatasetEditing?.dsIdx];
      if (ds) downloadDatasetAsJson(ds);
    };
    $("dsModalCloseBtn").onclick = () => $("datasetModal").close();
    $("dsModalDoneBtn").onclick = () => $("datasetModal").close();

    // Handoff Capability Contract & Downgrade Mode
    $("v0174DowngradeSelect").onchange = (e) => {
      state.downgradeMode = e.target.value;
      syncAll();
    };
    $("btnLoadHandoffContract").onclick = () => $("handoffContractInput").click();
    $("handoffContractInput").onchange = async (e) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      try {
        const updated = applyHandoffContractJson(await f.text());
        syncAll();
        notify(`已载入并对齐能力合同：${updated.specId}`);
      } catch (err) {
        reportFailure(`载入能力合同失败：${err.message}`);
      }
    };
    $("btnExportProtoContract").onclick = () => {
      const contract = getActiveOpenContract();
      const blob = new Blob([JSON.stringify(contract, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Tabrarium-Studio-OpenWidget-Contract-Prototype.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      notify("已导出 Studio 开放组件原型能力合同 JSON");
    };
  }

  return {
    currentSimDate,
    stopRolloverTimer,
    renderStageOpenWidgets,
    fitOpenCards,
    syncInspector,
    bindEvents,
    addOpenWidgetInstance,
  };
}
