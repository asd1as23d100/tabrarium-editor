import {checkManifest, readDesign, probeMediaDimensions} from "./tabrarium-protocol.js?v=studio11";
import {validateOpenWidgets} from "./open-widgets.js?v=studio11";

// One record per project. Compare and write inside the same IndexedDB transaction.
function transaction(mode, run) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("tabrarium-studio-drafts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("works", {keyPath:"id"});
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      let tx;
      try { tx = db.transaction("works", mode); }
      catch (err) { reject(err); return; }
      finally { db.close(); }
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || Error("草稿已在其他标签页修改，请另存副本或重新打开"));
      try { run(tx.objectStore("works"), value => { result = value; }); }
      catch (err) { reject(err); tx.abort(); }
    };
  });
}
export function saveLocal(snapshot, ref) {
  const id = ref?.id || crypto.randomUUID();
  return transaction("readwrite", (store, done) => {
    const read = store.get(id);
    read.onsuccess = () => {
      if (read.result?.revision !== ref?.revision) return store.transaction.abort();
      const next = {id, revision:(ref?.revision || 0) + 1};
      store.put({...snapshot,...next,updated:Date.now()});
      done(next);
    };
  });
}
export function listLocal() {
  const rows = [];
  return transaction("readonly", (store, done) => {
    const req = store.openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return done(rows.sort((a,b) => b.updated - a.updated));
      const {id,draft,openWidgets,updated} = c.value;
      rows.push({id, name:draft.name, openCount:openWidgets?.length || 0, updated});
      c.continue();
    };
  });
}
export function loadLocal(id) {
  return transaction("readonly", (store, done) => {
    const req = store.get(id);
    req.onsuccess = () => done(req.result);
  });
}

const v1 = "tabrarium-studio-project-v1";
const v2 = "tabrarium-studio-project-v2";
const prefix = "STPROJ2\n"; // private project only, never a workshop file
const maxJson = 96 * 1024 * 1024;
const maxHeadV2 = 1024 * 1024; // 1 MiB metadata budget for openWidgets + 366-row offline datasets

export async function makeProject({draft,fxConfig,blob,openWidgets}) {
  const cleanOpen = Array.isArray(openWidgets) && openWidgets.length ? structuredClone(openWidgets) : undefined;
  const doc = {
    format:v1,
    savedAt:new Date().toISOString(),
    draft,
    fxConfig,
    ...(cleanOpen ? {openWidgets:cleanOpen} : {}),
    media:null
  };
  if (blob?.size > 64 * 1024 * 1024) {
    doc.format = v2;
    doc.media = {mime:blob.type,bytes:blob.size};
    const head = new TextEncoder().encode(JSON.stringify(doc));
    if (head.length > maxHeadV2) throw Error("工程元数据与本地数据表超过 1 MiB 上限");
    const size = new DataView(new ArrayBuffer(4));
    size.setUint32(0, head.length);
    return new Blob([prefix,size,head,blob], {type:"application/octet-stream"});
  }
  if (blob) {
    const dataUrl = await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    doc.media = {mime:blob.type,dataUrl};
  }
  return new Blob([JSON.stringify(doc,null,2)], {type:"application/json"});
}

export async function parseProject(file) {
  let doc, blob = null;
  if (await file.slice(0,8).text() === prefix) {
    const length = new DataView(await file.slice(8,12).arrayBuffer()).getUint32(0);
    if (!length || length > maxHeadV2) throw Error("工程清单长度异常");
    doc = JSON.parse(await file.slice(12,12+length).text());
    if (doc.format !== v2 || doc.media?.bytes !== file.size - 12 - length)
      throw Error("工程媒体长度不符");
    blob = file.slice(12+length,file.size,doc.media.mime);
  } else {
    if (file.size > maxJson) throw Error("旧版 JSON 工程超过 96 MiB");
    doc = JSON.parse(await file.text());
    if (doc.format !== v1) throw Error("无法识别工程版本，请保留源稿");
    if (doc.media) {
      const {dataUrl,mime} = doc.media;
      if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:" + mime + ";base64,"))
        throw Error("工程媒体仅支持内嵌原片");
      const bytes = Uint8Array.fromBase64(dataUrl.slice(dataUrl.indexOf(",")+1));
      blob = new Blob([bytes],{type:mime});
    }
  }
  for (const k of Object.keys(doc)) if (!["format","savedAt","draft","fxConfig","media","openWidgets"].includes(k))
    throw Error("工程含未知字段 " + k + "，请保留源稿");
  return prepareProject({draft:doc.draft,fxConfig:doc.fxConfig,blob,openWidgets:doc.openWidgets || []},doc.format === v1);
}

export async function prepareProject({draft,fxConfig,blob,openWidgets = []}, legacy = false) {
  const d = structuredClone(draft);
  // v1 kept inactive controls even when a preset was selected.
  if (legacy) {
    if (d.look && (d.look.preset || d.look.desktop === "classic")) delete d.look.parts;
    if (d.wall && d.wall.source !== "paint") for (const k of ["a","b","angle","pattern"]) delete d.wall[k];
    if (d.kind === "wall" && !d.items?.length) delete d.items;
  }
  const data = {...d, mime:blob?.type || "", bytes:blob?.size || 0};
  if ("mime" in d || "bytes" in d) throw Error("工程的媒体信息应位于 media 中");
  // Keep unfinished text/date edits in private drafts, never relax wire validation.
  const test = structuredClone(data);
  if (typeof test.name === "string" && test.name.length <= 40 && !test.name.trim()) test.name = "草稿";
  if (Array.isArray(test.items)) for (const w of test.items) {
    if (w?.dynamic === true) w.dynamic = false;
    if (w?.date === "") w.date = "2000-01-01";
  }
  for (const k of ["name","palette","tone"]) if (test.look?.skin?.[k] === "") test.look.skin[k] = "草稿";
  checkManifest(test, null, true);
  if (openWidgets !== undefined) {
    if (!Array.isArray(openWidgets)) throw Error("openWidgets 必须为数组");
    if (openWidgets.length) {
      const owCheck = validateOpenWidgets(openWidgets);
      if (!owCheck.ok) throw Error(owCheck.issues[0]);
    }
  }
  if (fxConfig) {
    for (const [k,v] of Object.entries(fxConfig)) {
      if (k === "preset" && typeof v === "string" && /^[a-z0-9_]{1,48}$/i.test(v) && !Object.hasOwn(Object.prototype,v)) continue;
      if (k === "safeSide" && ["left","right"].includes(v)) continue;
      if (k === "protectSafeZone" && typeof v === "boolean") continue;
      if (["count","camera","bloom","twinkle","loopSeconds"].includes(k) && Number.isFinite(v) && v >= 0 && v <= 180) continue;
      throw Error("fxConfig." + k + " 不受支持，请保留源稿");
    }
  }
  return {
    draft:readDesign(data),
    fxConfig,
    blob,
    openWidgets:structuredClone(openWidgets || []),
    meta:blob ? await probeMediaDimensions(blob) : null
  };
}
