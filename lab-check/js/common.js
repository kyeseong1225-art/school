/* 교사·학생 화면이 함께 쓰는 계산과 도우미 */
(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* 준비물 총량 계산
     settings: { groups, classes, students, margin(0.1 = 10%) } */
  function calcItems(exp, settings) {
    const { groups, classes, students, margin } = settings;
    const rows = (exp.items || []).map((it) => {
      const base = it.per === "1인" ? students : groups;
      const times = it.type === "소모" ? classes : 1;
      if (it.qty === null || it.qty === undefined) {
        // 분량이 정해지지 않은 소모품은 교사가 적당량 준비 (경고하지 않음)
        if (it.type === "소모") return { ...it, total: null, loose: true, scope: "모둠", formula: "교사가 적당량 준비" };
        return {
          ...it, total: null, scope: "모둠",
          formula: `1${it.per === "1인" ? "인" : "모둠"} 수량을 교과서에서 찾지 못함 — 교사 입력 필요`
        };
      }
      const raw = it.qty * base * times;
      // 여유분은 소모품에만 붙임 (기구는 테이블 수만큼만 준비)
      const m = it.type === "소모" ? margin : 0;
      const total = Math.ceil(raw * (1 + m) - 1e-9);
      const formula =
        `${it.qty}${it.unit} × ${it.per === "1인" ? "학생 " + students + "명" : groups + "모둠"}` +
        (it.type === "소모" ? ` × ${classes}반` : "") +
        (m ? ` + ${Math.round(m * 100)}%` : "");
      return { ...it, total, formula, scope: "모둠" };
    });
    const shared = (exp.shared || []).map((it) => {
      const times = it.type === "소모" ? classes : 1;
      if (it.qty === null || it.qty === undefined) {
        if (it.type === "소모") return { ...it, total: null, loose: true, scope: "공용", formula: "교사가 적당량 준비" };
        return { ...it, total: null, scope: "공용", formula: "수량을 교과서에서 찾지 못함 — 교사 입력 필요" };
      }
      const total = it.qty * times;
      const formula = `${it.qty}${it.unit}` + (it.type === "소모" ? ` × ${classes}반` : "");
      return { ...it, total, formula, scope: "공용" };
    });
    return rows.concat(shared);
  }

  /* 실험의 위험 요소 → 수칙 목록, 빈 수칙 경고, MSDS 여부 */
  function safetyInfo(exp) {
    const H = window.HAZARDS || {};
    const cards = (exp.hazards || []).map((h) => ({
      name: h,
      icon: (H[h] && H[h].icon) || "⚠️",
      rules: (H[h] && H[h].rules) || [],
      after: (H[h] && H[h].after) || [],
      known: !!H[h]
    }));
    const missing = cards.filter((c) => c.rules.length === 0).map((c) => c.name);
    const msds = (exp.hazards || []).some((h) => H[h] && H[h].msds);
    return { cards, missing, msds };
  }

  /* 모둠 체크 항목 문구 */
  function buildChecks(exp, settings) {
    const perGroup = Math.ceil(settings.students / settings.groups);
    const label = (it) => {
      if (it.qty === null || it.qty === undefined) return it.name;
      const n = it.per === "1인" ? it.qty * perGroup : it.qty;
      return `${it.name} ${n}${it.unit}`;
    };
    const before = [];
    (exp.items || []).forEach((it) => before.push(`준비물: ${label(it)}`));
    const info = safetyInfo(exp);
    info.cards.forEach((c) => c.rules.forEach((r) => before.push(`안전: ${r}`)));
    ((exp.checks && exp.checks.before) || []).forEach((t) => before.push(`안전: ${t}`));
    if (info.msds) before.push("안전: 사용하는 약품의 MSDS 주의 사항을 확인했다");

    const after = [];
    (exp.items || []).filter((it) => it.type === "재사용").forEach((it) => after.push(`반납: ${label(it)}`));
    info.cards.forEach((c) => c.after.forEach((r) => after.push(`정리: ${r}`)));
    ((exp.checks && exp.checks.after) || []).forEach((t) => after.push(`정리: ${t}`));
    return { before, after };
  }

  /* 모둠 상태: none(시작 전) / doing(진행 중) / done(완료) */
  function groupStatus(session, g, phase) {
    const list = (session.checks && session.checks[phase]) || [];
    const marks = (session.groups && session.groups[g] && session.groups[g][phase]) || {};
    const done = list.filter((_, i) => marks[i]).length;
    const total = list.length;
    let state = "none";
    if (total > 0 && done === total) state = "done";
    else if (done > 0) state = "doing";
    if (total === 0) state = "done";
    return { done, total, state };
  }

  function newCode() {
    const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let s = "";
    const r = crypto.getRandomValues(new Uint32Array(6));
    for (let i = 0; i < 6; i++) s += chars[r[i] % chars.length];
    return s;
  }

  function deviceId() {
    let id = sessionStorage.getItem("labcheck:device");
    if (!id) {
      id = newCode() + newCode();
      sessionStorage.setItem("labcheck:device", id);
    }
    return id;
  }

  window.Lab = { esc, calcItems, safetyInfo, buildChecks, groupStatus, newCode, deviceId };
})();
