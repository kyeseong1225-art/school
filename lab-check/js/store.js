/*
  세션 저장소
  - Firebase 설정이 있으면 Firebase Realtime Database 의 sessions/{세션코드} 를 씁니다.
  - 없으면 브라우저 localStorage 를 쓰는 로컬 시험 모드입니다 (같은 브라우저의 탭끼리만 연동).

  세션 구조
  {
    experimentId, title, hazards: [...], groupCount, phase: "before" | "after",
    checks: { before: [문구...], after: [문구...] },
    groups: { "1": { owner: 기기ID, before: { "0": true, ... }, after: {...} }, ... },
    createdAt
  }
*/
(function () {
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
  const cfg = window.FIREBASE_CONFIG;
  const mode = cfg && cfg.apiKey && cfg.databaseURL ? "firebase" : "local";

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error("스크립트를 불러오지 못했습니다: " + src));
      document.head.appendChild(s);
    });
  }

  /* ---------- Firebase ---------- */
  let db = null;
  async function initFirebase() {
    await loadScript(SDK + "firebase-app-compat.js");
    await loadScript(SDK + "firebase-database-compat.js");
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    db = firebase.database();
  }
  const fbRef = (code, path) => db.ref("sessions/" + code + (path ? "/" + path : ""));

  const firebaseStore = {
    create: (code, data) => fbRef(code).set(data),
    set: (code, path, value) => fbRef(code, path).set(value),
    remove: (code) => fbRef(code).remove(),
    watch(code, cb) {
      const ref = fbRef(code);
      const handler = (snap) => cb(snap.val());
      ref.on("value", handler);
      return () => ref.off("value", handler);
    },
    async claim(code, group, owner) {
      const res = await fbRef(code, "groups/" + group + "/owner").transaction((cur) =>
        !cur || cur === owner ? owner : undefined
      );
      return res.committed;
    },
    onConnection(cb) {
      const ref = db.ref(".info/connected");
      ref.on("value", (s) => cb(!!s.val()));
    }
  };

  /* ---------- 로컬 시험 모드 ---------- */
  const KEY = (code) => "labcheck:" + code;
  const localListeners = {};
  function localRead(code) {
    const raw = localStorage.getItem(KEY(code));
    return raw ? JSON.parse(raw) : null;
  }
  function localWrite(code, data) {
    if (data === null) localStorage.removeItem(KEY(code));
    else localStorage.setItem(KEY(code), JSON.stringify(data));
    (localListeners[code] || []).forEach((cb) => cb(data));
  }
  function setPath(obj, path, value) {
    const parts = path.split("/");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    const last = parts[parts.length - 1];
    if (value === null) delete cur[last];
    else cur[last] = value;
  }
  window.addEventListener("storage", (e) => {
    if (!e.key || !e.key.startsWith("labcheck:")) return;
    const code = e.key.slice(9);
    if (!localListeners[code]) return; // 세션 데이터가 아닌 키(labcheck:teacher 등)는 무시
    let data = null;
    try { data = e.newValue ? JSON.parse(e.newValue) : null; } catch (_) { return; }
    (localListeners[code] || []).forEach((cb) => cb(data));
  });

  const localStore = {
    async create(code, data) { localWrite(code, data); },
    async set(code, path, value) {
      const data = localRead(code);
      if (!data) return;
      setPath(data, path, value);
      localWrite(code, data);
    },
    async remove(code) { localWrite(code, null); },
    watch(code, cb) {
      (localListeners[code] = localListeners[code] || []).push(cb);
      setTimeout(() => cb(localRead(code)), 0);
      return () => { localListeners[code] = localListeners[code].filter((f) => f !== cb); };
    },
    async claim(code, group, owner) {
      const data = localRead(code);
      if (!data) return false;
      const cur = data.groups && data.groups[group] && data.groups[group].owner;
      if (cur && cur !== owner) return false;
      setPath(data, "groups/" + group + "/owner", owner);
      localWrite(code, data);
      return true;
    },
    onConnection(cb) { cb(true); }
  };

  const impl = mode === "firebase" ? firebaseStore : localStore;
  const ready = mode === "firebase" ? initFirebase() : Promise.resolve();

  window.Store = {
    mode,
    ready,
    create: (...a) => ready.then(() => impl.create(...a)),
    set: (...a) => ready.then(() => impl.set(...a)),
    remove: (...a) => ready.then(() => impl.remove(...a)),
    claim: (...a) => ready.then(() => impl.claim(...a)),
    watch(code, cb) {
      let stop = null, cancelled = false;
      ready.then(() => { if (!cancelled) stop = impl.watch(code, cb); });
      return () => { cancelled = true; if (stop) stop(); };
    },
    onConnection: (cb) => ready.then(() => impl.onConnection(cb))
  };
})();
