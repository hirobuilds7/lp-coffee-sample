// サンプル焙煎所 LP — interactions（素のJS／依存なし）
// ★2026-08-25 濃色高級型への作り直しで「1文字フェードイン」を廃止した。理由2つ：
//   (1) 過剰アニメ＝AI臭方針（LP1 では 2026-08-12 に廃止済みやった＝こっちが取り残されとった）
//   (2) ★静止画で死ぬ＝ポートフォリオ/提案添付/出品サムネは全部スクショ＝発火前に撮ると無地で写る
//       （実害の記録＝05_LP_D2C商品.png がヒーローとフッター以外まっさらやった）

// 1. スクロール連動の出現アニメーション
(() => {
  const targets = document.querySelectorAll(".reveal");
  if (!targets.length) return;
  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -60px 0px" }
  );
  targets.forEach((el) => io.observe(el));
})();

// 2. ヘッダーの罫線＋スマホ追従CTA（ヒーローを過ぎたら表示）
(() => {
  const header = document.getElementById("siteHeader");
  const sticky = document.getElementById("stickyCta");
  const onScroll = () => {
    if (header) header.classList.toggle("scrolled", window.scrollY > 10);
    if (sticky) sticky.classList.toggle("visible", window.scrollY > 700);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();

// 3. デモ用CTA（架空プランのボタン）はページ遷移させない
(() => {
  document.querySelectorAll(".demo-cta").forEach((btn) => {
    btn.addEventListener("click", (e) => e.preventDefault());
  });
})();
