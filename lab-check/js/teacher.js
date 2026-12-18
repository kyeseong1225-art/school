(function () {
  const $ = (id) => document.getElementById(id);
  const { esc } = Lab;
  const EXPS = window.EXPERIMENTS || [];
  const SAVED = "labcheck:teacher";

  let code = null;        // 진행 중 세션 코드
  let session = null;     // 최근 세션 데이터
  let stopWatch = null;
  const live = { phase: null, code: null, state: {}, pct: {} }; // 모둠 상태 변화 감지용

  /* ---------- 모드 표시 ---------- */
  if (Store.mode === "firebase") {
    $("modeBadge").textContent = "Firebase 연결";
  } else {
    $("modeBadge").textContent = "로컬 시험 모드 (이 브라우저 안에서만 연동)";
    $("modeBadge").classList.add("warn");
  }
  Store.ready.catch((e) => {
    $("modeBadge").textContent = "Firebase 연결 실패";
    $("modeBadge").className = "badge off";
    alert("Firebase 를 불러오지 못했습니다. 인터넷 연결과 js/config.js 를 확인하세요.\n" + e.message);
  });

  /* ---------- 설정 ---------- */
  EXPS.forEach((e, i) => {
    const o = document.createElement("option");
    o.value = i;
    o.textContent = `[${e.kind || "실험"}] ${e.title} (${e.source})`;
    $("expSel").appendChild(o);
  });

  // 마지막으로 입력한 설정값을 기억 (새로고침해도 24명으로 돌아가지 않게)
  const SETTINGS_KEY = "labcheck-settings";
  const SETTING_IDS = ["expSel", "groupsIn", "classesIn", "studentsIn", "marginIn"];
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    SETTING_IDS.forEach((id) => { if (saved[id] != null && saved[id] !== "") $(id).value = saved[id]; });
  } catch (_) {}
  function saveSettings() {
    const o = {};
    SETTING_IDS.forEach((id) => (o[id] = $(id).value));
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(o));
  }

  const num = (id, min, max, def) => {
    const v = parseInt($(id).value, 10);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  };
  function settings() {
    return {
      groups: num("groupsIn", 1, 12, 6),
      classes: num("classesIn", 1, 20, 1),
      students: num("studentsIn", 1, 40, 24),
      margin: num("marginIn", 0, 100, 10) / 100
    };
  }
  const currentExp = () => EXPS[parseInt($("expSel").value, 10)] || null;

  /* ---------- 준비물·안전 표시 ---------- */
  function renderPrep() {
    const exp = currentExp();
    if (!exp) {
      $("itemBody").innerHTML = `<tr><td colspan="5">data/experiments.js 에 실험이 없습니다.</td></tr>`;
      return;
    }
    const s = settings();
    $("expMeta").textContent = "출처: " + (exp.source || "미기재");

    const rows = Lab.calcItems(exp, s);
    $("itemBody").innerHTML = rows.length
      ? rows.map((r) => `
        <tr>
          <td class="check-col"><span class="check-box"></span></td>
          <td>${esc(r.name)}${r.scope === "공용" ? ' <span class="tag">공용</span>' : ""}${r.per === "1인" ? ' <span class="tag">1인당</span>' : ""}${r.note ? `<div class="meta">${esc(r.note)}</div>` : ""}</td>
          <td class="num">${r.loose ? '<span class="loose">적당량</span>' : r.total === null ? '<span class="need">확인 필요</span>' : r.total + esc(r.unit)}</td>
          <td><span class="tag ${r.type === "소모" ? "consume" : ""}">${esc(r.type)}</span></td>
          <td class="formula">${esc(r.formula)}</td>
        </tr>`).join("")
      : `<tr><td colspan="5">준비물이 비어 있습니다. 교과서에서 확인해 채워 주세요.</td></tr>`;

    const info = Lab.safetyInfo(exp);
    $("safetyGrid").innerHTML = info.cards.map((c) => `
      <div class="safety-card">
        <h3>${esc(c.icon)} ${esc(c.name)}</h3>
        ${c.rules.length
          ? `<ul>${c.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`
          : `<div class="empty">수칙이 비어 있습니다. 학교 안전 매뉴얼에서 채워 주세요.</div>`}
      </div>`).join("");
    const extra = (exp.checks && exp.checks.before) || [];
    if (extra.length) {
      $("safetyGrid").innerHTML += `
        <div class="safety-card">
          <h3>✅ 실험 전 점검</h3>
          <ul>${extra.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
        </div>`;
    }
    const notes = exp.teacherNotes || [];
    if (notes.length) {
      $("safetyGrid").innerHTML += `
        <div class="safety-card teacher-note no-big">
          <h3>📘 교사용 지도 유의점</h3>
          <ul>${notes.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
        </div>`;
    }
    $("msdsBox").classList.toggle("hidden", !info.msds);
    $("noHazard").classList.toggle("hidden", info.cards.length > 0);

    const band = $("hazardBand");
    if (info.cards.length) {
      band.textContent = "⚠ 위험 요소: " + info.cards.map((c) => c.icon + " " + c.name).join("  ·  ");
      band.classList.remove("hidden");
    } else band.classList.add("hidden");

    const warns = [];
    if (!exp.reviewed) warns.push("이 실험 자료는 아직 교사 검토 전입니다. 교과서와 대조한 뒤 data/experiments.js 에서 reviewed 를 true 로 바꾸세요.");
    if (info.missing.length) warns.push(`안전 수칙이 비어 있는 위험 요소: ${info.missing.join(", ")}`);
    const unknown = rows.filter((r) => r.total === null && !r.loose).length;
    if (unknown) warns.push(`교과서에 수량이 없는 품목이 ${unknown}개 있습니다. data/experiments.js 에서 1모둠(또는 1인) 수량을 채워 주세요.`);
    $("reviewNotice").innerHTML = warns.map(esc).join("<br>");
    $("reviewNotice").classList.toggle("hidden", warns.length === 0);

    $("printTitle").textContent = `준비물 목록 — ${exp.title}`;
    $("printMeta").textContent =
      `${exp.grade} · ${exp.unit} | ${s.groups}모둠 · ${s.classes}반 · 학생 ${s.students}명 · 여유분 ${Math.round(s.margin * 100)}% | ` +
      new Date().toLocaleDateString("ko-KR");
  }
  SETTING_IDS.forEach((id) =>
    $(id).addEventListener("input", () => { renderPrep(); saveSettings(); })
  );

  // 수업 중 학생 수·모둠 수를 바꾸면 태블릿에 바로 반영.
  // 둘 다 체크 항목 개수는 바꾸지 않아(1인당 품목의 수량 표시만 바뀜) 이미 한 체크는 그대로 유지됨.
  let liveTimer = null;
  function pushLiveSettings() {
    if (!code || !session) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(async () => {
      const exp = currentExp();
      if (!exp || !code || !session) return;
      const s = settings();
      const oldN = session.groupCount || 6;
      if (s.groups < oldN) {
        // 줄어드는 모둠 중 태블릿이 연결됐거나 체크한 모둠이 있으면 확인
        const used = [];
        for (let g = s.groups + 1; g <= oldN; g++) if (session.groups && session.groups[g]) used.push(g + "모둠");
        if (used.length && !confirm(`모둠 수를 ${s.groups}개로 줄이면 ${used.join(", ")}의 연결과 체크 기록이 지워집니다. 줄일까요?`)) {
          $("groupsIn").value = oldN;
          renderPrep(); saveSettings();
          return;
        }
        for (let g = s.groups + 1; g <= oldN; g++) await Store.set(code, `groups/${g}`, null);
      }
      if (s.groups !== oldN) await Store.set(code, "groupCount", s.groups);
      await Store.set(code, "checks", Lab.buildChecks(exp, s));
      Motion.toast(`태블릿에 반영했어요 (${s.groups}모둠 · 학생 ${s.students}명)`, "ok");
    }, 500);
  }
  $("studentsIn").addEventListener("input", pushLiveSettings);
  $("groupsIn").addEventListener("input", pushLiveSettings);

  // 09 입력 확인: 칸을 벗어날 때 범위를 확인해 흔들거나 초록으로 표시
  [["groupsIn", "모둠 수"], ["classesIn", "반 수"], ["studentsIn", "학생 수"], ["marginIn", "여유분"]].forEach(([id, name]) => {
    $(id).addEventListener("change", () => {
      const el = $(id), v = Number(el.value), min = Number(el.min), max = Number(el.max);
      const ok = el.value !== "" && Number.isInteger(v) && v >= min && v <= max;
      Motion.flagInput(el, ok, ok ? "" : `${name}는 ${min}~${max} 사이로 넣어 주세요. 지금은 범위 안의 값으로 계산합니다.`);
    });
  });

  // 수업 중 실험을 바꾸면: 태블릿 연결은 그대로 두고, 체크 항목을 새 실험 것으로 바꾸고 체크 기록은 비움
  $("expSel").addEventListener("change", async () => {
    if (!code || !session) return;
    const exp = currentExp();
    if (!exp || exp.id === session.experimentId) return;
    const checked = Object.values(session.groups || {}).some((g) =>
      Object.keys(g.before || {}).length || Object.keys(g.after || {}).length);
    if (checked && !confirm(`「${exp.title}」로 바꾸면 모둠들이 지금까지 한 체크가 지워집니다. 태블릿 연결은 그대로 유지됩니다. 바꿀까요?`)) {
      const idx = EXPS.findIndex((e) => e.id === session.experimentId);
      $("expSel").value = idx; renderPrep(); saveSettings();
      return;
    }
    const s = settings();
    await Store.set(code, "experimentId", exp.id);
    await Store.set(code, "title", exp.title);
    await Store.set(code, "hazards", (exp.hazards || []).map((h) => ((window.HAZARDS[h] && window.HAZARDS[h].icon) || "⚠️") + " " + h));
    await Store.set(code, "checks", Lab.buildChecks(exp, s));
    await Store.set(code, "phase", "before");
    for (const g of Object.keys(session.groups || {})) {
      await Store.set(code, `groups/${g}/before`, null);
      await Store.set(code, `groups/${g}/after`, null);
    }
    Motion.toast(`실험을 바꿨어요: ${exp.title}`, "ok");
  });

  /* ---------- 배경 음악 (the_measured_breath) ----------
     점검하는 동안 교사 화면(전자칠판)에서만 작게 반복 재생. 태블릿에서는 틀지 않음(여러 대가 겹치면 시끄러움).
     모든 모둠이 끝나면 천천히 줄어들며 멈춰서 "다 됐다"는 신호가 됨. */
  const MUSIC_KEY = "labcheck-music";
  const music = new Audio("audio/bgm.mp3");
  music.loop = true;
  music.preload = "none";
  const MUSIC_VOL = 0.25;
  let musicWanted = localStorage.getItem(MUSIC_KEY) !== "off"; // 교사가 끈 적이 없으면 켬
  let fadeTimer = null;
  function fadeTo(target, ms, done) {
    clearInterval(fadeTimer);
    const steps = Math.max(1, Math.round(ms / 50)), from = music.volume;
    let i = 0;
    fadeTimer = setInterval(() => {
      i++;
      music.volume = Math.min(1, Math.max(0, from + (target - from) * (i / steps)));
      if (i >= steps) { clearInterval(fadeTimer); if (done) done(); }
    }, 50);
  }
  let musicOn = false; // 지금 "켜진" 상태인지 (서서히 줄어드는 중이면 false)
  function musicPlay() {
    if (musicOn) return;
    musicOn = true;
    updateMusicBtn(true);
    if (!music.paused) { fadeTo(MUSIC_VOL, 1000); return; } // 줄어들던 중이면 다시 키움
    music.volume = 0;
    const p = music.play();
    const ok = () => { if (musicOn) fadeTo(MUSIC_VOL, 2000); };
    // 화면을 누르기 전(새로고침 직후 등)에는 브라우저가 막음 → 버튼으로 켜면 됨
    if (p && p.then) p.then(ok).catch(() => { musicOn = false; updateMusicBtn(false); });
    else ok();
  }
  function musicStop(ms) {
    if (!musicOn) return;
    musicOn = false;
    updateMusicBtn(false);
    fadeTo(0, ms == null ? 1500 : ms, () => { if (!musicOn) music.pause(); });
  }
  function updateMusicBtn(on) {
    $("musicBtn").textContent = on ? "🎵 음악 끄기" : "🎵 음악 켜기";
    $("musicBtn").setAttribute("aria-pressed", String(on));
    $("musicBtn").classList.toggle("on", on);
  }
  // 지금 음악이 나와야 하는지: 교사가 원하고, 수업 중이고, 아직 다 끝나지 않았을 때
  function syncMusic(allDone) {
    if (!code || !musicWanted) { musicStop(); return; }
    if (allDone) { if (musicOn) { musicStop(4000); Motion.toast("모든 모둠 완료 — 음악을 천천히 멈춰요"); } }
    else musicPlay();
  }
  $("musicBtn").addEventListener("click", () => {
    musicWanted = !musicOn;
    localStorage.setItem(MUSIC_KEY, musicWanted ? "on" : "off");
    if (musicWanted) musicPlay(); else musicStop(800);
  });

  /* ---------- 수업 세션 ---------- */
  // 수업 중에도 실험·모둠 수·학생 수를 모두 바꿀 수 있음 (잠그는 칸 없음)
  function lockSettings() {}

  async function startSession() {
    const exp = currentExp();
    if (!exp) return;
    if (code && !confirm("진행 중인 수업 기록을 지우고 새로 시작할까요?")) return;
    if (code) await Store.remove(code);
    const s = settings();
    const newCode = Lab.newCode();
    const data = {
      experimentId: exp.id,
      title: exp.title,
      hazards: (exp.hazards || []).map((h) => ((window.HAZARDS[h] && window.HAZARDS[h].icon) || "⚠️") + " " + h),
      groupCount: s.groups,
      phase: "before",
      checks: Lab.buildChecks(exp, s),
      groups: {},
      createdAt: Date.now()
    };
    try {
      await Store.create(newCode, data);
    } catch (e) {
      alert("세션을 만들지 못했습니다: " + e.message);
      return;
    }
    attach(newCode);
    Motion.toast("수업을 시작했어요. QR코드를 보여 주세요", "ok");
  }

  function attach(c) {
    code = c;
    localStorage.setItem(SAVED, c);
    if (stopWatch) stopWatch();
    stopWatch = Store.watch(c, (data) => {
      if (!data) { detach(); return; }
      session = data;
      renderLive();
    });

    const url = new URL("student.html?s=" + c, location.href).href;
    $("codeText").textContent = c;
    $("urlText").textContent = url;
    $("qr").innerHTML = "";
    if (window.QRCode) new QRCode($("qr"), { text: url, width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M });
    else $("qr").textContent = "QR 라이브러리를 불러오지 못했습니다. 주소를 직접 입력하세요.";

    $("idle").classList.add("hidden");
    $("live").classList.remove("hidden");
    $("phaseTabs").classList.remove("hidden");
    $("endBtn").classList.remove("hidden");
    $("musicBtn").classList.remove("hidden");
    $("startBtn").textContent = "새 수업 시작";
    lockSettings(true);
  }

  function detach() {
    if (stopWatch) stopWatch();
    stopWatch = null;
    code = null;
    session = null;
    localStorage.removeItem(SAVED);
    $("idle").classList.remove("hidden");
    $("live").classList.add("hidden");
    $("phaseTabs").classList.add("hidden");
    $("endBtn").classList.add("hidden");
    $("musicBtn").classList.add("hidden");
    musicStop(1200);
    $("startBtn").textContent = "수업 시작 (QR코드 만들기)";
    lockSettings(false);
  }

  function renderLive() {
    const phase = session.phase || "before";
    document.querySelectorAll("#phaseTabs button").forEach((b) =>
      b.classList.toggle("on", b.dataset.phase === phase)
    );
    // 세션에 저장된 모둠 수로 입력칸을 맞춤 (선생님이 그 칸을 고치는 중일 때는 건드리지 않음)
    if (session.groupCount && document.activeElement !== $("groupsIn") &&
        String(session.groupCount) !== $("groupsIn").value) {
      $("groupsIn").value = session.groupCount; renderPrep(); saveSettings();
    }
    // 세션에 저장된 실험으로 선택을 맞춤 (새로고침 후 복구용)
    const idx = EXPS.findIndex((e) => e.id === session.experimentId);
    if (idx >= 0 && String(idx) !== $("expSel").value) { $("expSel").value = idx; renderPrep(); }

    const n = session.groupCount || 6;
    let doneCount = 0;
    const cards = [];
    const samePhase = live.phase === phase && live.code === code; // 처음 그릴 때와 단계 바뀔 때는 알림 없음
    const newly = [];
    if (!samePhase) { live.state = {}; live.pct = {}; }
    for (let g = 1; g <= n; g++) {
      const st = Lab.groupStatus(session, g, phase);
      if (st.state === "done") doneCount++;
      const owner = session.groups && session.groups[g] && session.groups[g].owner;
      const label = { none: "시작 전", doing: "진행 중", done: "모두 완료" }[st.state];
      const pct = st.total ? Math.round((st.done / st.total) * 100) : 100;
      const justDone = samePhase && st.state === "done" && live.state[g] && live.state[g] !== "done";
      if (justDone) newly.push(g);
      // 02 자라나는 그래프: 이전 너비로 그린 뒤 새 너비로 늘림
      const from = samePhase && live.pct[g] != null ? live.pct[g] : 0;
      cards.push(`
        <div class="group ${st.state}${justDone ? " just-done" : ""}">
          ${owner ? `<button class="release no-big" data-g="${g}" title="다른 태블릿으로 바꿀 때 누르세요">연결 해제</button>` : ""}
          <div class="gname">${g}모둠</div>
          <div class="gstate">${label}</div>
          <div class="gcount">${st.done} / ${st.total}</div>
          <div class="bar"><i style="width:${from}%" data-to="${pct}"></i></div>
          <div class="owner">${owner ? "태블릿 연결됨" : "태블릿 연결 전"}</div>
        </div>`);
      live.state[g] = st.state;
      live.pct[g] = pct;
    }
    $("groupGrid").innerHTML = cards.join("");
    requestAnimationFrame(() => requestAnimationFrame(() =>
      $("groupGrid").querySelectorAll(".bar i").forEach((i) => (i.style.width = i.dataset.to + "%"))
    ));
    live.phase = phase; live.code = code;

    const banner = $("readyBanner");
    const all = doneCount === n;
    // 11 토스트: 모둠이 끝나는 순간 알림
    if (newly.length) {
      if (all) Motion.toast(phase === "before" ? "모든 모둠 점검 완료! 실험을 시작해도 좋아요" : "모든 모둠 정리·반납 완료!", "ok");
      else Motion.toast(`${newly.join(", ")}모둠 ${phase === "before" ? "점검" : "정리"} 완료!`, "ok");
    }
    if (phase === "before") {
      banner.textContent = all ? "✅ 모든 모둠 점검 완료 — 실험 시작 가능" : `실험 전 점검 중 — ${doneCount} / ${n} 모둠 완료`;
    } else {
      banner.textContent = all ? "✅ 모든 모둠 정리·반납 완료" : `정리·반납 중 — ${doneCount} / ${n} 모둠 완료`;
    }
    banner.className = "ready-banner " + (all ? "go" : "wait");
    syncMusic(all);
  }

  $("startBtn").addEventListener("click", startSession);
  $("endBtn").addEventListener("click", async () => {
    if (!code || !confirm("수업을 끝내고 체크 기록을 지울까요?")) return;
    const c = code;
    detach();
    await Store.remove(c);
  });
  $("phaseTabs").addEventListener("click", (e) => {
    const p = e.target.dataset && e.target.dataset.phase;
    if (p && code) Store.set(code, "phase", p);
  });
  $("groupGrid").addEventListener("click", (e) => {
    const g = e.target.dataset && e.target.dataset.g;
    if (g && code && confirm(`${g}모둠 태블릿 연결을 해제할까요? 체크 내용은 남고, 다른 태블릿으로 다시 고를 수 있습니다.`)) {
      Store.set(code, "groups/" + g + "/owner", null);
      Motion.toast(`${g}모둠 연결을 해제했어요`);
    }
  });

  /* ---------- 크게 보기·인쇄 ---------- */
  $("bigBtn").addEventListener("click", () => {
    const on = document.body.classList.toggle("big");
    $("bigBtn").textContent = on ? "기본 화면" : "크게 보기";
  });
  $("printBtn").addEventListener("click", () => { renderPrep(); window.print(); });

  Store.onConnection((ok) => {
    if (Store.mode === "firebase") $("connBadge").textContent = ok ? "● 연결됨" : "○ 연결 끊김 — 다시 연결 중";
  });

  /* ---------- 시작 ---------- */
  renderPrep();
  // 모션: 머리 문구 타이핑, 줄어드는 머리글, 카드가 차례로 떠오르며 등장
  Motion.typeText(document.querySelector(".hero-title"));
  Motion.shrinkTopbar();
  document.querySelectorAll("main .card").forEach((el) => el.setAttribute("data-reveal", ""));
  Motion.reveal();
  const saved = localStorage.getItem(SAVED);
  if (saved) Store.ready.then(() => attach(saved));
})();
