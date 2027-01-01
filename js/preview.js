import {contrastRatio} from "./palette-prompt.js?v=studio11";
import {hexToRgb, isLightColor, nearestOuterAccent} from "./tabrarium-protocol.js?v=studio11";

const $ = id => document.getElementById(id);
const modes = {minimal:"极简侧栏",side:"侧边 Dock",bottom:"底部 Dock",classic:"经典常显"};
const titles = {layout:"桌面布局", settings:"设置", wall:"壁纸库", search:"搜索引擎", apps:"全部应用", menu:"快捷菜单"};
const hints = {
  layout:"拖动侧栏滑块可直接改图标大小和间距。检查标题、数值、开关与背景能否分辨。",
  settings:"点列表切换预览。拖动滑块会修改当前主题的透明度和模糊。",
  wall:"检查壁纸库的背景、控件与标题。这里的滑块会修改当前壁纸。",
  search:"检查搜索底色、菜单文字和选中状态。示例搜索不会联网。",
  apps:"检查应用列表、名称和悬停效果。这里只展示示例图标。",
  menu:"检查弹出菜单的文字、边线与悬停颜色。这里不执行菜单操作。"
};
const fields = {
  accent:["强调色","侧栏标题、滑块、开关、选中态"],
  text:["文字","侧栏正文、搜索文字、工具图标"],
  panel:["面板底色","侧栏、菜单、工具和 Dock"],
  field:["搜索底色","搜索输入框"],
  clock:["时钟颜色","时间、日期和数字辉光"],
  rim:["边线","面板分隔、搜索框与 Dock 边缘"]
};
const palettes = {
  original:["","#174a6b","#102539","#e1eef9","#081322"],
  mint:["#a2f5d6","#075644","#124741","#d1f6e6","#072021"],
  sky:["#91dcff","#084873","#163f66","#d3edff","#081c33"],
  apricot:["#ffca94","#773408","#5e3623","#ffe5cc","#271814"],
  pink:["#fac8d1","#7d274e","#572e42","#ffe3ec","#271621"],
  lilac:["#cdc2ff","#483283","#3e3463","#e9e3ff","#19142f"]
};
const papers = {
  minimal:["#a8e7d0","#076451","#fbfcf8","#182725","#182725"],
  pencil:["#ffbad1","#434780","#fff9f1","#24243e","#24243e"],
  pixel:["#ffdc81","#5c3904","#fff5d5","#162345","#0c142e"],
  oil:["#ffdc81","#5c3904","#fff3d4","#101f3e","#08132e"],
  kanagawa:["#f5b595","#174871","#fcf4df","#10304e","#10304e"]
};

// Resolve the panel independently of desktop glass. Built-in artwork stays in the extension.
export function previewSkin(look, defaults) {
  if (look.skin) return look.skin;
  const {surface, palette, decor} = look;
  const tone = look.tone === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "mist") : look.tone;
  const light = tone === "mist" || (tone === "classic" && ["minimal","pencil","kanagawa"].includes(surface));
  const solid = surface !== "glass";
  const colors = solid && palette === "original" ? papers[surface] : palettes[palette];
  const panel = colors[solid ? (light ? 2 : tone === "night" ? 4 : 3) : ({classic:2,mist:3,night:4})[tone]];
  const accent = surface === "kanagawa" && palette === "original" && !light ? "#ffcb86" : colors[0] || look.accent;
  const text = light ? "#162c3c" : "#ffffff";
  return {...defaults, panel, field:panel, text, accent:light ? colors[1] : accent,
    font:decor?.font || (surface === "pixel" ? "mono" : "sans"),
    tracking:decor?.tracking ?? 0, clock:decor?.title || (solid ? text : "#ffffff"),
    radius:decor?.radius ?? (surface === "pixel" ? 2 : 14), rim:decor?.border || text,
    density:solid ? 100 : palette === "original" && tone === "classic" ? 91 : 96,
    motion:"none",material:solid ? "solid" : "frost",glow:0,search:"split",button:"soft"};
}

function mix(a,b,t) {
  const end = hexToRgb(b);
  return "#" + hexToRgb(a).map((v,i)=>Math.round(v*(1-t)+end[i]*t).toString(16).padStart(2,"0")).join("");
}
function checks(s) {
  return [
    ["text","侧栏正文",s.text,s.panel,4.5],
    ["accent","标题与数值",s.accent,s.panel,4.5],
    ["accent","滑块与开关",s.accent,s.panel,3],
    ["field","搜索文字",s.text,s.field,4.5]
  ].map(([key,title,fg,bg,min])=>{
    const ratio = contrastRatio(fg,bg);
    return {key,title,fg,bg,min,ratio,bad:ratio < min};
  });
}
function improve(fg,bg,min) {
  if (contrastRatio(fg,bg)>=min) return fg;
  const target = contrastRatio("#ffffff",bg) > contrastRatio("#000000",bg) ? "#ffffff" : "#000000";
  for (let i=0;i<100;i++) {
    const next = mix(fg,target,i/100);
    if (contrastRatio(next,bg) >= 7) return next;
  }
  return target;
}
function repair(s) {
  const next = {...s};
  if (contrastRatio(s.text,s.panel)<4.5) next.text=improve(s.text,s.panel,4.5);
  if (contrastRatio(s.accent,s.panel)<4.5) next.accent=improve(s.accent,s.panel,4.5);
  if (contrastRatio(next.text,s.field)<4.5) next.field=improve(s.field,next.text,4.5);
  return next;
}

const range = (id,label,min,max,unit) => `<label class="pv-range">${label} ${unit}<output id="pv-${id}-out"></output>
  <input id="pv-${id}" data-mirror="${id}" type="range" min="${min}" max="${max}"></label>`;
const toggle = (id,label) => `<label class="pv-switch">${label}<input type="checkbox" id="pv-${id}" data-mirror="${id}"></label>`;
const link = (to,label) => `<button data-open="${to}">${label}<span>›</span></button>`;
const menu = labels => labels.map((t,i)=>`<div class="pv-menu-row" tabindex="0">${t}<span>${i===0?"✓":""}</span></div>`).join("");
const samples = {
  layout:`<div class="pv-modes">${Object.entries(modes).map(([m,t])=>`<button data-layout="${m}"><span class="sketch-box sketch-${m}"><i></i><b></b></span>${t}</button>`).join("")}</div>
    <div class="pv-template"><b>布局模板</b><div><span>主题预设<small id="pvTemplate"></small></span><span>我的模板</span></div><small>仅示意扩展中的布局模板样式</small></div>
    <label class="pv-side" hidden>侧边 Dock 位置<select id="pvSide"><option value="left">左侧</option><option value="right">右侧</option></select></label>
    ${range("lookSizeRange","图标大小",75,110,"%")}${range("lookSpaceRange","图标间距",0,12,"px")}
    <h3>显示选项</h3>${toggle("flagHideDock","自动隐藏 Dock")}${toggle("flagShowGuide","显示 Dock 引导条")}${toggle("flagShowNames","网站名称")}${toggle("flagShowGlass","显示 Dock 背景")}${toggle("flagShowClock","显示时钟")}${toggle("flagShowDate","显示日期")}${toggle("flagShowQuery","显示搜索框")}`,
  settings:`<h3>个性化</h3><div class="pv-list">${link("layout","桌面布局")}${link("wall","壁纸")}${link("apps","应用")}</div>
    <h3>外观</h3><div class="pv-info"><strong id="pvSkin"></strong><p id="pvPalette"></p></div>
    ${range("lookOpacityRange","工具与 Dock 不透明度",15,90,"%")}${range("lookGlassRange","毛玻璃模糊",0,40,"px")}
    <h3>搜索</h3><div class="pv-list">${link("search","搜索引擎")}</div>`,
  wall:`<div class="pv-wall"><div><h3>当前壁纸</h3>
    ${range("wallBrightRange","亮度",35,120,"%")}${range("wallBlurRange","模糊",0,16,"px")}
    <p id="pvFit"></p></div><div><h3>壁纸设置</h3><div class="pv-list">${link("layout","桌面布局")}${link("settings","外观设置")}</div>
    <p>仅预览显示样式，不读取本机壁纸库。</p></div></div>`,
  search:menu(["Bing","Google","DuckDuckGo"]),
  menu:menu(["打开","编辑名称","移动到文件夹","从 Dock 移除"]),
  apps:'<div class="pv-apps"></div>'
};

export function attachPreview({state,syncAll,switchTab,notify}) {
  let scene = "desktop", lastTrigger, lastCheck = "";
  const layer=$("sceneLayer"),panel=$("scenePanel"),content=$("sceneBody");

  const compat=document.querySelector(".compat-palette");
  $("fallbackFields").append(document.querySelector(".builtin-palette"));
  function enlarge(on) {
    document.body.classList.toggle("studio-zoom",on);
    $("largePreview").textContent=on?"退出放大":"放大预览";
    $("largePreview").setAttribute("aria-pressed",String(on));
    $("inspectorColumn").inert=on;
    guide();
  }
  $("largePreview").onclick=()=>enlarge(!document.body.classList.contains("studio-zoom"));
  function show(next,trigger) {
    if (state.draft.kind !== "theme") next="desktop";
    if (next !== "desktop" && trigger && !layer.contains(trigger)) lastTrigger=trigger;
    scene=next;
    layer.hidden=scene==="desktop";
    if (!layer.hidden) {
      state.pureWallView=false;
      layer.dataset.scene=scene;
      $("sceneTitle").textContent=titles[scene];
      content.innerHTML=samples[scene];
      if (scene==="apps") {
        const grid=content.querySelector(".pv-apps");
        for (const app of document.querySelectorAll("#tbClassicApps .tb-classic-app")) {
          const clone=app.cloneNode(true);
          clone.tabIndex=0;
          grid.append(clone);
        }
      }
      panel.scrollTop=0;
    }
    syncAll();
    if (!layer.hidden && !trigger) $("closeScene").focus({preventScroll:true});
  }
  function close(focus=true) {
    if (scene==="desktop") return;
    show("desktop");
    if (focus) lastTrigger?.focus({preventScroll:true});
  }
  function review() {
    enlarge(false);
    show("layout",$("reviewColors"));
    switchTab("skin");
    $("colorReview").scrollIntoView({block:"nearest"});
    $("viewSidebar").focus({preventScroll:true});
  }
  $("previewModes").onclick=e=>{
    const b=e.target.closest("[data-scene]");
    if (b) show(b.dataset.scene,b);
  };
  $("reviewColors").onclick=review;
  $("viewSidebar").onclick=()=>show("layout",$("viewSidebar"));
  $("closeScene").onclick=()=>close();
  layer.querySelector(".preview-scrim").onclick=()=>close();
  window.addEventListener("keydown",e=>{
    if (e.key==="Escape" && state.view==="editor" && !document.querySelector("dialog[open],.menu-group.is-open") && $("loading").hidden) {
      if (document.body.classList.contains("studio-zoom")) { enlarge(false); $("largePreview").focus(); }
      else close();
    }
  },true);
  for (const [id,next] of Object.entries({tbHeaderLayout:"layout",tbToolSettings:"settings",tbToolWall:"wall",tbShelf:"apps"})) {
    $(id).onclick=()=>show(next,$(id));
  }
  $("tbToolZen").onclick=()=>{ $("btnTogglePureWall").click(); $("btnTogglePureWall").focus(); };
  for (const id of ["tbToolWorkshop","tbToolPet"]) {
    $(id).title+=" · 仅预览按钮，内容属于扩展";
    $(id).onclick=()=>notify("这里只预览工具按钮的形态与悬停效果。该功能由扩展提供。");
  }
  const launcher=$("tbDock").lastElementChild;
  launcher.setAttribute("role","button");
  launcher.tabIndex=0;
  launcher.onclick=()=>show("apps",launcher);
  launcher.onkeydown=e=>{ if (["Enter"," "].includes(e.key)) { e.preventDefault(); launcher.click(); } };
  $("tbDock").oncontextmenu=e=>{e.preventDefault();show("menu",launcher)};
  $("tbStage").addEventListener("contextmenu",e=>{
    if (state.draft.kind!=="theme" || !layer.hidden) return;
    e.preventDefault();show("menu",document.querySelector('[data-scene="menu"]'));
  });
  content.onclick=e=>{
    const b=e.target.closest("button");
    if (b?.dataset.open) show(b.dataset.open);
    if (b?.dataset.layout) document.querySelector('.mode-sketch-card[data-mode="'+b.dataset.layout+'"]').click();
  };
  content.oninput=e=>{
    const input=e.target, id=input.dataset.mirror;
    if (input.id==="pvSide") { $("lookSideSelect").value=input.value; $("lookSideSelect").dispatchEvent(new Event("change")); return; }
    if (!id) return;
    const source=$(id);
    if (input.type==="checkbox") source.checked=input.checked;
    else source.value=input.value;
    source.dispatchEvent(new Event(input.type==="checkbox"?"change":"input",{bubbles:true}));
  };
  document.querySelectorAll("#skinColorsGrid .field-row").forEach((row,i)=>{
    const key=row.querySelector("input").id.split("_").pop(), [title,hint]=fields[key];
    const label=row.querySelector(".field-label");
    label.textContent=title;
    row.querySelector("input[type=color]").setAttribute("aria-label",title);
    row.querySelector("input[type=text]").setAttribute("aria-label",title+"色值");
    const note=document.createElement("small");
    note.className="studio-hint";note.textContent=hint;
    const see=document.createElement("button");
    see.className="see-sample";see.type="button";
    const next=key==="clock"?"desktop":key==="field"?"search":key==="rim"?"settings":"layout";
    see.textContent=next==="desktop"?"看桌面":next==="layout"?"看侧栏":next==="settings"?"看设置":"看搜索";
    see.setAttribute("aria-label",title+" · "+see.textContent);
    see.onclick=()=>show(next,see);
    label.append(see);
    row.append(note);
  });
  $("repairColors").onclick=()=>{
    const l=state.draft.look;
    if (!l?.skin) return;
    const next=repair(l.skin);
    if (l.skin.accent!==next.accent) l.accent=nearestOuterAccent(next.accent);
    l.skin=next;
    syncAll();
    notify("已调整低对比颜色，可撤销。请在当前壁纸上复看侧栏。");
  };

  function updateReview(s) {
    const cache = [s.text,s.panel,s.field,s.accent,s.density].join();
    if (cache===lastCheck) return;
    lastCheck=cache;
    const rows=checks(s),bad=rows.filter(row=>row.bad);
    $("reviewColors").textContent=bad.length ? "对比偏低 · "+bad.length+" 项" : "检查配色";
    $("reviewColors").classList.toggle("risk",!!bad.length);
    $("contrastRows").replaceChildren(...rows.map(row=>{
      const b=document.createElement("button");
      b.className="contrast-row"+(row.bad?" risk":"");
      b.title="建议至少 "+row.min+":1，点击定位到"+fields[row.key][0];
      b.innerHTML='<span class="sample">Aa</span><span></span><b></b>';
      b.firstChild.style.backgroundColor=row.bg;
      b.firstChild.style.color=row.fg;
      b.children[1].textContent=row.title;
      b.lastChild.textContent=(row.bad?"偏低 · ":"")+row.ratio.toFixed(2)+":1";
      b.onclick=()=>{
        show(row.key==="field"?"search":"layout",$("viewSidebar"));
        const input=$("skinColorText_"+row.key);
        input.focus(); input.select();
      };
      return b;
    }));
    $("contrastNote").textContent="点击项目修改配色。纯色参考值为文字 4.5:1、控件 3:1。透明度、纹理和壁纸会影响实景。";
    $("repairColors").hidden=!bad.length;
    if (bad.length) {
      const proposed=repair(s);
      $("repairColors").textContent="改善"+["text","accent","field"].filter(k=>s[k]!==proposed[k]).map(k=>fields[k][0]).join("、")+" · 可撤销";
    }
  }

  function guide() {
    const d=state.draft, l=d.look, open=scene!=="desktop";
    let hint = d.kind==="wall" ? "独立壁纸仅导出壁纸参数和原片。视频可在画布下方暂停。" :
      d.kind==="widget" ? "独立组件只导出一张工坊卡。拖动调整位置，日期和文字会随作品分享。" :
      open ? hints[scene]+" 按 Esc 返回桌面。" :
      state.pureWallView ? "纯净壁纸模式已隐藏桌面。再次点击「纯净壁纸」恢复。" :
      state.activeTab==="skin" ? "选择「布局侧栏」检查标题、正文和滑块配色。时钟字体不会改变侧栏字体。" :
      state.activeTab==="widgets" ? "拖动卡片移动，前移或后移改变叠放顺序。勾选解析才会计算表达式。" :
      state.activeTab==="media" ? "导入壁纸保留原片。智能取色会改变独立风格，可撤销。" :
      state.activeTab==="protocol" ? "导出前请预览侧栏和搜索菜单。作品名称可在确认窗口修改。" :
      l.desktop==="classic" ? "经典常显的时钟、日期和搜索框位置固定。下方应用与日历为示例。" :
      "拖动时间、日期或搜索框调整布局。点左上角图标预览侧栏，右键 Dock 查看菜单。";
    if (l && !l.skin) hint="内置风格为近似预览。"+hint;
    if (scene==="search" && l?.showQuery==="0") hint="搜索框已隐藏。此处仅预览菜单样式。";
    if (document.body.classList.contains("studio-zoom")) hint=hint.replace("按 Esc 返回桌面。","按 Esc 退出放大。");
    if ($("previewGuide").textContent!==hint) $("previewGuide").textContent=hint;
  }
  function update() {
    const d=state.draft, l=d.look, theme=d.kind==="theme";
    $("previewBar").hidden=!theme;
    $("reviewColors").hidden=!l?.skin;
    if (!theme) reset();
    else if (state.pureWallView) {scene="desktop";layer.hidden=true;}
    for(const b of $("previewModes").children) b.setAttribute("aria-pressed",String(scene===b.dataset.scene));
    guide();
    if (!theme) return;
    const isCustom=!!l.skin;
    if (compat.dataset.custom!==String(isCustom)) {
      compat.dataset.custom=String(isCustom);
      compat.open=!isCustom;
      compat.querySelector("summary").textContent=isCustom?"高级 · 兼容配色":"内置风格配色";
      $("paletteGuide").textContent=isCustom?"独立风格使用六色设计。这里的明暗、配色和五种基础强调色仅作兼容记录，不改变当前显示。":"配色和明暗决定内置侧栏。使用原始玻璃风格时，基础强调色也可改变控件。";
    }
    $("partGuide").textContent=l.desktop==="classic"?"经典常显位置固定。切换为底部、侧边或极简布局后可编辑坐标。":
      l.preset?"当前由预设控制。拖动部件或清空内置布局预设后可分别调整。":"横纵坐标 0–1 对应扩展可用区域。关闭部件可见性或下方总开关都会隐藏该部件。";
    if (l.skin) updateReview(l.skin);
    if (layer.hidden) return;
    const hud=$("tbHudLayer");
    for(const k of ["accent","panel","field","rim","density","blur","text","radius","contrast","opacity"]) {
      layer.style.setProperty("--skin-"+k,hud.style.getPropertyValue("--skin-"+k));
    }
    layer.dataset.material=hud.dataset.material;
    layer.dataset.light=String(isLightColor(hud.style.getPropertyValue("--skin-panel")));
    layer.dataset.surface=l.surface;
    for (const el of content.querySelectorAll("[data-mirror]")) {
      const id=el.dataset.mirror;
      if (el.type==="checkbox") el.checked=$(id).checked;
      else {
        el.value=$(id).value;
        $("pv-"+id+"-out").value=el.value;
      }
    }
    for (const b of content.querySelectorAll("[data-layout]")) b.setAttribute("aria-pressed",String(l.desktop===b.dataset.layout));
    if (scene==="layout") {
      $("pvTemplate").textContent=(l.skin?.name || $("surface").selectedOptions[0]?.textContent)+" · "+modes[l.desktop];
      $("pvSide").parentElement.hidden=l.desktop!=="side";
      $("pvSide").value=l.side;
    }
    if (scene==="settings") {
      $("pvSkin").textContent=l.skin?.name || $("surface").selectedOptions[0]?.textContent || l.surface;
      $("pvPalette").textContent=l.skin ? l.skin.palette+" · "+l.skin.tone : l.palette+" · "+l.tone;
    }
    if (scene==="wall") $("pvFit").textContent=$("wallFitSelect").selectedOptions[0]?.textContent+" · "+(state.mediaMeta?.isVideo ? d.wall.speed+"×":"静态布局");
    if (scene==="search") {
      const a=$("partSearch").getBoundingClientRect(), b=$("tbStage").getBoundingClientRect();
      const left=a.width ? a.left-b.left : b.width/2-panel.offsetWidth/2;
      panel.style.left=Math.max(6,Math.min(left,b.width-panel.offsetWidth-6))+"px";
      const top=a.width ? a.bottom-b.top+6 : b.height/2-panel.offsetHeight/2;
      panel.style.top=Math.max(6,Math.min(top,b.height-panel.offsetHeight-6))+"px";
    } else {
      panel.style.removeProperty("left");
      panel.style.removeProperty("top");
    }
  }
  function reset() {scene="desktop";layer.hidden=true;lastTrigger=null;enlarge(false);}
  new ResizeObserver(()=>{ if (scene==="search") update(); }).observe($("tbStage"));
  return {update,guide,reset,review,close,enlarge};
}

const placeholder=/^(?:未命名(?:空白)?(?:主题|壁纸|作品|工程|组件)?|新建(?:渐变主题|桌面组件|开放式组件|自由组件|主题|壁纸|组件))$/;
const actions = {draft:"保存草稿",copy:"另存副本",project:"下载工程",export:"导出作品",media:"导出原片"};
const safeFilename = text => {
  let safe=text.replace(/[\\/:*?"<>|]/g,"-").replace(/[. ]+$/g,"");
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(safe)) safe="_"+safe;
  return safe;
};
export function askName(action,entry,{review,hasFx,downgradeMode="downgrade_cards"}) {
  const {draft,blob,openWidgets=[]}=entry;
  const dialog=$("naming"),input=$("outputName"),raw=action==="media",share=action==="export";
  const download=raw||share||action==="project";
  const title=actions[action],name=draft.name.trim(),blank=!name||placeholder.test(name);
  if (dialog.open) return Promise.resolve(null);
  $("namingTitle").textContent=title;
  $("nameLabel").textContent=raw?"原片文件名":"作品名称";
  $("namingHelp").textContent=raw?"只下载原始素材，不修改作品名称。":
    share?"作品名将写入分享包，并同步到当前编辑稿。":
    action==="project"?(openWidgets.length?"在电脑上无损保存完整工程（含原片、"+openWidgets.length+" 个开放式组件及全部本地离线数据表）。":"在电脑上保存可继续编辑的工程，包含原片。"):
    action==="copy"?"在此浏览器另存一份草稿（含开放组件与本地数据），原草稿保持不变。":
    "保存在此浏览器（含开放组件与本地数据），可从首页的本机草稿继续编辑。";
  input.value=blank?"":action==="copy" ? Array.from(name).reduce((a,c)=>a.length+c.length<=35?a+c:a,"")+" · 副本" : name;
  $("confirmNaming").textContent=title;
  const openExportNote = !openWidgets.length ? "" :
    downgradeMode === "appearance_only"
      ? `含 ${openWidgets.length} 个开放式组件：当前选择「仅导出外观」，开放组件与本地数据表不会写入 v0.17.4 分享包（请同时下载 .tabrariumproj 完整工程保存）。`
      : `含 ${openWidgets.length} 个开放式组件：已按 v0.17.4 (TABR02/03) 规范安全降级为兼容工坊卡快照，动态数据表与点击交互仅保存在 .tabrariumproj 工程中。`;
  const notices=share ? [
    openExportNote,
    draft.items?.length ? "包含 "+draft.items.length+" 张 v0.17.4 工坊卡的文字和日期。" : "",
    draft.kind==="theme" && !draft.items.length && (!openWidgets.length || downgradeMode==="appearance_only") ? "应用时选择替换组件会清空旧工坊卡。" : "",
    blob?"原片及其元数据会一同分享。旧版可能限制 96 MiB、4800 万像素。":"",
    hasFx?"未合成的预览特效不会写入。":"",
    "请确认素材分享权。作品不含工程历史、授权或本机应用数据。"
  ].filter(Boolean) : [];
  $("shareNotice").textContent=notices.join("\n");
  $("shareNotice").hidden=!notices.length;
  const low = !raw && draft.look?.skin ? checks(draft.look.skin).filter(c=>c.bad) : [];
  const inspect=$("inspectBeforeSave");
  inspect.hidden=!low.length;
  inspect.textContent=low.map(c=>c.title).join("、")+"对比偏低，返回检查配色 ›";
  function validate(show) {
    const value=input.value.trim();
    const filename=safeFilename(value);
    const error=!value||placeholder.test(value)?"请给作品取一个具体的名称。":
      input.value.length>40?"最多 40 个 UTF-16 码元，请缩短名称。":
      /[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(input.value)?"请删除控制字符。":
      !filename?"名称不能只包含句点和空格。":"";
    $("nameCount").textContent=input.value.length+" / 40";
    input.setAttribute("aria-invalid",String(!!error&&show));
    $("nameError").textContent=show?error:"";
    const file=share?"Tabrarium-"+filename+".tabrarium":raw?filename+"."+blob.type.split("/")[1]:filename+".tabrariumproj";
    $("nameResult").textContent=error ? "中文、英文或数字均可，最多 40 个 UTF-16 码元。" : download?"下载文件 · "+file:"本机草稿 · "+value;
    return error?null:{name:value,filename:file};
  }
  return new Promise(resolve=>{
    let result=null,goReview=false;
    dialog.onclose=()=>{
      resolve(result);
      if (goReview) review();
    };
    $("namingForm").onsubmit=e=>{
      e.preventDefault();
      result=validate(true);
      if (result) dialog.close(); else input.focus();
    };
    $("cancelNaming").onclick=()=>dialog.close();
    inspect.onclick=()=>{goReview=true;dialog.close();};
    input.oninput=()=>validate(true);
    validate(false);
    dialog.showModal();
    input.focus();input.select();
  });
}
