/* 모션 효과 (「웹앱에 넣는 모션 효과 20가지」에서 골라 적용)
   외부 라이브러리 없이 동작. '움직임 줄이기'를 켠 기기에서는 효과 없이 바로 보임. */
(function () {
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const Motion = { reduce };

  /* 11 토스트 알림: 아래에서 올라와 2.4초 뒤 사라짐 */
  let toastBox = null;
  Motion.toast = function (text, kind) {
    if (!toastBox) {
      toastBox = document.createElement("div");
      toastBox.className = "toast-box";
      toastBox.setAttribute("aria-live", "polite");
      document.body.appendChild(toastBox);
    }
    const t = document.createElement("div");
    t.className = "toast " + (kind || "");
    t.textContent = text;
    toastBox.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => {
      t.classList.remove("show");
      setTimeout(() => t.remove(), reduce ? 0 : 300);
    }, 2400);
  };

  /* 07 눌리는 버튼: 누른 자리에서 물결이 퍼짐 */
  document.addEventListener("pointerdown", (e) => {
    if (reduce) return;
    const b = e.target.closest("button, .check-item");
    if (!b || b.disabled || b.closest(".no-ripple")) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2;
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = size + "px";
    s.style.left = e.clientX - r.left - size / 2 + "px";
    s.style.top = e.clientY - r.top - size / 2 + "px";
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    b.classList.add("has-ripple");
    b.appendChild(s);
    setTimeout(() => s.remove(), 600);
  });

  /* 09 입력 확인: 범위를 벗어나면 흔들고 안내, 맞으면 살짝 초록 테두리 */
  Motion.flagInput = function (el, ok, msg) {
    el.classList.remove("shake", "ok-flash");
    void el.offsetWidth; // 애니메이션 다시 시작
    el.classList.add(ok ? "ok-flash" : "shake");
    if (!ok && msg) Motion.toast(msg, "warn");
  };

  /* 04 스크롤 등장: [data-reveal] 요소가 화면에 들어오면 떠오르며 등장 */
  Motion.reveal = function (root) {
    const items = (root || document).querySelectorAll("[data-reveal]:not(.revealed)");
    if (reduce || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("revealed"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("revealed"); io.unobserve(en.target); }
      });
    }, { threshold: 0.08 });
    items.forEach((el, i) => {
      el.style.transitionDelay = Math.min(i, 6) * 0.08 + "s";
      io.observe(el);
    });
  };

  /* 01 타이핑: [data-type] 글자를 한 글자씩 (0.06초 간격), 처음 한 번만 */
  Motion.typeText = function (el) {
    if (!el || reduce) return;
    const full = el.innerHTML; // <br> 포함
    const tokens = full.split(/(<br\s*\/?>)/i).flatMap((p) => (/^<br/i.test(p) ? [p] : [...p]));
    el.style.minHeight = el.offsetHeight + "px"; // 높이가 출렁이지 않게
    el.innerHTML = "";
    el.classList.add("typing");
    let i = 0;
    const tick = () => {
      el.innerHTML = tokens.slice(0, ++i).join("");
      if (i < tokens.length) setTimeout(tick, 60);
      else setTimeout(() => el.classList.remove("typing"), 1200);
    };
    setTimeout(tick, 300);
  };

  /* 10 줄어드는 상단 메뉴: 아래로 내리면 머리글이 얇아짐 */
  Motion.shrinkTopbar = function () {
    const bar = document.querySelector(".topbar");
    if (!bar) return;
    const on = () => bar.classList.toggle("compact", window.scrollY > 60);
    window.addEventListener("scroll", on, { passive: true });
    on();
  };

  window.Motion = Motion;
})();
