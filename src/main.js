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
    <p class="muted">全カードを対象に、HP・タイプ・進化段階・弱点・にげるエネルギーなどの情報を表示します。同じ性能のレアリティ違い・別イラストは、効果を照合してから統合します。</p></div>
    <div class="card-tools">
      <input id="card-search" type="search" placeholder="カード名・番号で検索" aria-label="カード検索">
      <select id="card-category"><option value="">すべての種類</option><option value="ポケモン">ポケモン</option><option value="トレーナーズ">トレーナーズ</option></select>
      <select id="card-set"><option value="">すべてのパック</option></select>
    </div>
    <div class="catalog-status" id="catalog-status">カードの詳細データを取得しています…</div>
    <div class="card-results" id="card-results"></div>
    <p class="data-note">カードデータは公開データベースを参照しています。技・特性・カード効果の完全な収録状況は、別途照合していきます。</p>`;
  const search = document.querySelector("#card-search");
  const category = document.querySelector("#card-category");
  const set = document.querySelector("#card-set");
  const results = document.querySelector("#card-results");
  const status = document.querySelector("#catalog-status");
  function draw() {
    const q = search.value.trim().toLocaleLowerCase("ja");
    const filtered = allCards.filter(card =>
      (!q || [card.name, card.number, card.set, card.setName].some(v => String(v || "").toLocaleLowerCase("ja").includes(q))) &&
      (!category.value || card.category === category.value) &&
      (!set.value || card.set === set.value)
    );
    status.textContent = allCards.length ? `${filtered.length.toLocaleString()} / ${allCards.length.toLocaleString()} 件` : "カードデータがありません。";
    results.innerHTML = filtered.length ? filtered.map(card => `
      <article class="catalog-card">
        <div class="card-placeholder">🃏</div>
        <div class="catalog-card-info"><strong>${escapeHtml(card.name)}</strong>
        <p>${escapeHtml(card.setName || card.set)} · No.${escapeHtml(card.number)}</p>
        <span class="card-type">${escapeHtml(card.category)}</span>
        ${card.health ? `<p class="card-stats">HP ${escapeHtml(card.health)} · ${escapeHtml(card.element || "タイプ不明")}</p>` : ""}
        ${card.stage ? `<p class="card-stats">進化段階：${escapeHtml(card.stage)}</p>` : ""}
        ${card.weakness ? `<p class="card-stats">弱点：${escapeHtml(card.weakness)}</p>` : ""}
        ${card.retreatCost !== undefined ? `<p class="card-stats">にげる：${escapeHtml(card.retreatCost)}</p>` : ""}
        </div>
      </article>`).join("") : '<p class="empty-state">該当するカードはありません。</p>';
  }
  Promise.all([
    fetch("https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/cards.ja.json").then(r => {if(!r.ok) throw Error("Japanese card list"); return r.json();}),
    fetch("https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/cards.extra.json").then(r => {if(!r.ok) throw Error("Detailed card list"); return r.json();}),
    fetch("https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/sets.json").then(r => r.ok ? r.json() : {})
  ]).then(([basicRaw, extraRaw, setsData]) => {
    const basic = Array.isArray(basicRaw) ? basicRaw : (basicRaw.cards || []);
    const extra = Array.isArray(extraRaw) ? extraRaw : (extraRaw.cards || []);
    const details = new Map(extra.map(c => [`${c.set}-${c.number}`, c]));
    const setNames = new Map();
    Object.values(setsData).flat().forEach(s => setNames.set(s.code, s.name?.ja || s.code));
    const unique = new Map();
    basic.forEach(card => {
      const key = `${card.set}-${card.number}`;
      if (unique.has(key)) return;
      const detail = details.get(key) || {};
      unique.set(key, {
        ...card, ...detail, name: card.name || detail.name,
        category: detail.type === "pokemon" ? "ポケモン" : "トレーナーズ",
        setName: setNames.get(card.set) || card.set
      });
    });
    allCards = [...unique.values()].sort((a,b) => String(a.name).localeCompare(String(b.name),"ja"));
    [...new Set(allCards.map(c => c.set))].sort().forEach(code => {
      const option = document.createElement("option");
      option.value = code; option.textContent = setNames.get(code) || code; set.append(option);
    });
    draw();
  }).catch(error => {
    status.textContent = "カードデータを取得できませんでした。通信環境を確認して再読み込みしてください。";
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