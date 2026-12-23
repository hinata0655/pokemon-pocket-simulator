const content = document.querySelector("#content");
const CARD_SOURCE = "https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/cards.ja.json";
const EXTRA_SOURCE = "https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/cards.extra.json";
let allCards = [];
let activePage = "home";
const pageInfo = {
  decks: ["デッキ管理", "全カードのデータベースを使ってデッキを作成できるようにします。"],
  battle: ["対戦", "デッキ管理の完成後、対戦エンジンを追加します。"],
  history: ["対戦履歴", "対戦結果と連動する履歴機能を追加します。"]
};
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function cardCategory(card) {
  if (card.type === "pokemon") return "ポケモン";
  if (card.type === "trainer") return "トレーナーズ";
  return card.type || "その他";
}
function renderCards() {
  content.innerHTML = `
    <div class="page-intro"><p class="eyebrow">CARD DATABASE</p><h1>カード一覧</h1>
    <p class="muted">ポケポケに実装された全カードを対象にします。性能が同一のレアリティ違い・別イラストは統合する方針です。効果情報まで照合できるまでは、誤統合を避けるためカード番号単位で表示します。</p></div>
    <div class="card-tools">
      <input id="card-search" type="search" placeholder="カード名・カード番号で検索" aria-label="カード検索">
      <select id="card-category" aria-label="カード種類"><option value="">すべての種類</option><option value="ポケモン">ポケモン</option><option value="トレーナーズ">トレーナーズ</option></select>
      <select id="card-set" aria-label="収録パック"><option value="">すべてのパック</option></select>
    </div>
    <div class="catalog-status" id="catalog-status">日本語カードデータを取得しています…</div>
    <div class="card-results" id="card-results"></div>
    <p class="data-note">カード情報の出典：オープンソースの Pokémon TCG Pocket Card Database。非公式データのため、未収録・誤記がないか継続して確認します。</p>`;
  const search = document.querySelector("#card-search");
  const category = document.querySelector("#card-category");
  const set = document.querySelector("#card-set");
  const results = document.querySelector("#card-results");
  const status = document.querySelector("#catalog-status");
  function draw() {
    const q = search.value.trim().toLocaleLowerCase("ja");
    const filtered = allCards.filter(card =>
      (!q || [card.name, card.number, card.set].some(v => String(v || "").toLocaleLowerCase("ja").includes(q))) &&
      (!category.value || card.category === category.value) &&
      (!set.value || card.set === set.value)
    );
    status.textContent = allCards.length ? `${filtered.length.toLocaleString()} / ${allCards.length.toLocaleString()} 件` : "カードデータがありません。";
    results.innerHTML = filtered.length ? filtered.map(card => `
      <article class="catalog-card">
        <div class="card-placeholder">🃏</div>
        <div class="catalog-card-info"><strong>${escapeHtml(card.name)}</strong><p>${escapeHtml(card.setName || card.set)} · No.${escapeHtml(card.number)}</p><span class="card-type">${escapeHtml(card.category)}</span></div>
      </article>`).join("") : '<p class="empty-state">該当するカードはありません。</p>';
  }
  [search, category, set].forEach(el => el.addEventListener("input", draw));
  set.addEventListener("change", draw);
  fetch(CARD_SOURCE).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(async raw => {
    const rows = Array.isArray(raw) ? raw : (raw.cards || []);
    const setNames = new Map();
    try {
      const setsResponse = await fetch("https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/sets.json");
      if (setsResponse.ok) {
        const setsData = await setsResponse.json();
        Object.values(setsData).flat().forEach(s => setNames.set(s.code, s.name?.ja || s.code));
      }
    } catch {}
    // Keep one catalog entry per printed card identity. Performance-based merging
    // is performed only after full effect text is available and compared.
    const unique = new Map();
    rows.forEach(card => {
      const key = [card.set, card.number].join("-");
      if (!unique.has(key)) unique.set(key, {
        ...card, category: card.type === "pokemon" ? "ポケモン" : "トレーナーズ",
        setName: setNames.get(card.set) || card.set
      });
    });
    allCards = [...unique.values()].sort((a,b) => a.name.localeCompare(b.name,"ja"));
    [...new Set(allCards.map(c => c.set))].sort().forEach(code => {
      const option = document.createElement("option");
      option.value = code; option.textContent = setNames.get(code) || code; set.append(option);
    });
    draw();
  }).catch(error => {
    status.textContent = "カードデータの取得に失敗しました。通信環境を確認して再読み込みしてください。";
    console.error(error);
  });
}
document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    const page = button.dataset.page; activePage = page;
    if (page === "home") { location.reload(); return; }
    if (page === "cards") { renderCards(); return; }
    const [title, description] = pageInfo[page];
    content.innerHTML = `<div class="welcome-card"><p class="eyebrow">UNDER DEVELOPMENT</p><h1>${title}</h1><p class="muted">${description}</p><div class="status-row"><span class="status-dot"></span> 開発予定</div></div>`;
  });
});