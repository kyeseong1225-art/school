(function () {
  const $ = (id) => document.getElementById(id);
  const { esc } = Lab;
  const code = (new URLSearchParams(location.search).get("s") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const me = Lab.deviceId();
  const GROUP_KEY = "labcheck:group:" + code;
  let group = sessionStorage.getItem(GROUP_KEY);
  let session = null;

  function show(id) {
    ["msg", "pick", "checks"].forEach((x) => $(x).classList.toggle("hidden", x !== id));
  }
  function message(title, text) {
    $("msg").innerHTML = `<strong>${esc(title)}</strong>${esc(text || "")}`;
    show("msg");
  }

  if (!code) {
    message("세션 코드가 없습니다", "선생님 화면의 QR코드를 다시 찍어 주세요.");
    return;
  }

  Store.ready.catch(() => message("연결하지 못했습니다", "와이파이 연결을 확인하고 새로고침해 주세요."));

  Store.watch(code, (data) => {
    session = data;
    if (!data) {
      sessionStorage.removeItem(GROUP_KEY);
      group = null;
      $("groupBadge").classList.add("hidden");
      $("hazardBand").classList.add("hidden");
      message("수업이 끝났거나 없는 세션입니다", "선생님 화면의 QR코드를 다시 찍어 주세요.");
      return;
    }
    render();
  });

  function render() {
    $("title").textContent = session.title || "실험 체크";
    const band = $("hazardBand");
    if (session.hazards && session.hazards.length) {
      band.textContent = "⚠ 위험 요소: " + session.hazards.join("  ·  ");
      band.classList.remove("hidden");
    } else band.classList.add("hidden");

    // 선생님이 연결을 해제했거나 다른 태블릿이 가져간 경우
    const owner = group && session.groups && session.groups[group] && session.groups[group].owner;
    if (group && owner !== me) {
      group = null;
      sessionStorage.removeItem(GROUP_KEY);
    }

    if (!group) renderPick();
    else renderChecks();
  }

  function renderPick() {
    $("groupBadge").classList.add("hidden");
    shownKey = null;
    const n = session.groupCount || 6;
    let html = "";
    for (let g = 1; g <= n; g++) {
      const owner = session.groups && session.groups[g] && session.groups[g].owner;
      const taken = owner && owner !== me;
      html += `<button type="button" data-g="${g}" ${taken ? "disabled" : ""}>${g}모둠${taken ? "<small>사용 중</small>" : ""}</button>`;
    }
    $("pickGrid").innerHTML = html;
    show("pick");
  }

  // 모둠을 고르고 체크를 시작할 때 안내 음성 재생 (버튼을 누른 뒤라 브라우저가 소리를 허용함)
  const startSound = new Audio("audio/start.wav");
  startSound.preload = "auto";
  function playStart() {
    try {
      startSound.currentTime = 0;
      const p = startSound.play();
      if (p && p.catch) p.catch(() => {}); // 무음 모드 등으로 막혀도 화면은 그대로 진행
    } catch (_) {}
  }

  $("pickGrid").addEventListener("click", async (e) => {
    const btn = e.target.closest("button");
    if (!btn || btn.disabled) return;
    const g = btn.dataset.g;
    btn.disabled = true;
    const ok = await Store.claim(code, g, me);
    if (!ok) {
      alert(`${g}모둠은 다른 태블릿이 이미 골랐습니다. 번호를 다시 확인하세요.`);
      if (session) render();
      return;
    }
    group = g;
    sessionStorage.setItem(GROUP_KEY, g);
    playStart();
    if (session) render();
  });

  let shownKey = null;           // 어떤 모둠·단계 목록을 보여 주고 있는지 (처음 보일 때만 등장 효과)
  let popped = { i: null, t: 0 }; // 방금 누른 항목 (체크 표시 톡 효과)
  function renderChecks() {
    const phase = session.phase || "before";
    const list = (session.checks && session.checks[phase]) || [];
    const marks = (session.groups && session.groups[group] && session.groups[group][phase]) || {};
    $("groupBadge").textContent = group + "모둠";
    $("groupBadge").classList.remove("hidden");
    $("phaseLabel").textContent = phase === "before" ? "실험 전 점검" : "정리·반납";

    const key = group + ":" + phase;
    const first = shownKey !== key;
    if (first && shownKey && shownKey.split(":")[0] === String(group)) {
      Motion.toast(phase === "after" ? "정리·반납 단계로 바뀌었어요" : "실험 전 점검 단계로 바뀌었어요");
    }
    shownKey = key;

    const done = list.filter((_, i) => marks[i]).length;
    $("progress").textContent = `${done} / ${list.length} 완료`;
    // 02 자라나는 그래프: 진행 막대
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;
    if (first) $("progressBar").style.width = "0%";
    requestAnimationFrame(() => requestAnimationFrame(() => ($("progressBar").style.width = pct + "%")));

    const recent = Date.now() - popped.t < 500 ? popped.i : null;
    $("checkList").innerHTML = list.map((t, i) => `
      <button type="button" class="check-item ${marks[i] ? "on" : ""}${String(i) === recent && marks[i] ? " pop" : ""}" data-i="${i}" aria-pressed="${!!marks[i]}"${first ? " data-reveal" : ""}>
        <span class="box">${marks[i] ? "✓" : ""}</span><span>${esc(t)}</span>
      </button>`).join("");
    if (first) Motion.reveal($("checkList")); // 04 스크롤 등장: 항목이 차례로 떠오름

    const all = list.length > 0 && done === list.length;
    $("allDone").textContent = phase === "before"
      ? "모두 체크했어요! 선생님이 시작하라고 할 때까지 기다리세요."
      : "정리·반납 끝! 수고했어요.";
    $("allDone").classList.toggle("hidden", !all);
    if (list.length === 0) {
      $("progress").textContent = "체크할 항목이 없습니다.";
    }
    show("checks");
  }

  $("checkList").addEventListener("click", (e) => {
    const btn = e.target.closest(".check-item");
    if (!btn || !session || !group) return;
    const phase = session.phase || "before";
    const i = btn.dataset.i;
    const on = !btn.classList.contains("on");
    btn.classList.toggle("on", on); // 바로 반응하도록 먼저 바꿈
    btn.classList.toggle("pop", on);
    btn.querySelector(".box").textContent = on ? "✓" : "";
    popped = { i, t: Date.now() };
    Store.set(code, `groups/${group}/${phase}/${i}`, on ? true : null);
  });
})();
