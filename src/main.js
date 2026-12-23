const content = document.querySelector("#content");
let allCards = [];
const pageInfo = {
  decks: ["デッキ管理", "カードデータの準備後に、全カードからデッキを作成できるようにします。"],
  battle: ["対戦", "デッキ管理の実装後に、対戦エンジンを追加します。"],
  history: ["対戦履歴", "対戦機能と連動した履歴を保存できるようにします。"]
};
function renderCards() {
  content.innerHTML = `
    <div class="page-intro"><p class="eyebrow">CARD DATABASE</p><h1>カード一覧</h1>
    <p class="muted">ポケポケに実装されている全カードを対象にします。全種類のカードを対象にし、性能が同じレアリティ違い・別イラストは重複登録せず、同じカードとしてまとめます。効果や性能が異なるカードは別々に登録します。</p></div>
    <div class="card-tools">
      <input id="card-search" type="search" placeholder="カード名・カード番号で検索" aria-label="カード検索">
      <select id="card-category" aria-label="カード種類"><option value="">すべての種類</option><option>ポケモン</option><option>グッズ</option><option>サポート</option><option>ポケモンのどうぐ</option><option>スタジアム</option></select>
      <select id="card-set" aria-label="収録パック"><option value="">すべてのパック</option></select>
    </div>
    <div class="catalog-status" id="catalog-status">カードデータを読み込んでいます…</div>
    <div class="card-results" id="card-results"></div>`;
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
    status.textContent = allCards.length ? `${filtered.length} / ${allCards.length} 枚` : "カードデータはまだ登録されていません。全カードのデータを順次取り込みます。";
    results.innerHTML = filtered.length ? filtered.map(card => `
      <article class="catalog-card">
        <div class="card-placeholder">🃏</div>
        <div><strong>${escapeHtml(card.name)}</strong><p>${escapeHtml(card.set || "収録パック未設定")} · ${escapeHtml(card.number || "番号未設定")}</p><span class="card-type">${escapeHtml(card.category || "種類未設定")}</span></div>
      </article>`).join("") : '<p class="empty-state">該当するカードはありません。</p>';
  }
  [search, category, set].forEach(el => el.addEventListener("input", draw));
  set.addEventListener("change", draw);
  fetch("./data/cards.json").then(r => { if (!r.ok) throw new Error("catalog"); return r.json(); }).then(data => {
    allCards = Array.isArray(data.cards) ? data.cards : [];
    [...new Set(allCards.map(c => c.set).filter(Boolean))].sort().forEach(name => {
      const option = document.createElement("option"); option.value = name; option.textContent = name; set.append(option);
    });
    draw();
  }).catch(() => { status.textContent = "カードデータを読み込めませんでした。"; });
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    const page = button.dataset.page;
    if (page === "home") { location.reload(); return; }
    if (page === "cards") { renderCards(); return; }
    const [title, description] = pageInfo[page];
    content.innerHTML = `<div class="welcome-card"><p class="eyebrow">UNDER DEVELOPMENT</p><h1>${title}</h1><p class="muted">${description}</p><div class="status-row"><span class="status-dot"></span> 開発予定</div></div>`;
  });
});