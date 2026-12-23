const content = document.querySelector("#content");
const DATA_ROOT = "https://raw.githubusercontent.com/R4PH1/PTCGP-Data/main";
let allCards = [];
const pageInfo = {
  decks: ["デッキ管理", "カード一覧の基礎データが整ったら、デッキ作成機能を追加します。"],
  battle: ["対戦", "デッキ管理の完成後、対戦エンジンを追加します。"],
  history: ["対戦履歴", "対戦結果と連動する履歴機能を追加します。"]
};
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function normalizeId(card) {
  if (card.id) return String(card.id).toUpperCase();
  return `${card.set}-${String(card.number).padStart(3, "0")}`.toUpperCase();
}
function jaType(value) {
  const key = String(value ?? "").toLowerCase();
  return ({grass:"草",fire:"炎",water:"水",lightning:"雷",psychic:"超",fighting:"闘",darkness:"悪",metal:"鋼",dragon:"竜",colorless:"無"})[key] || value || "";
}
function jaStage(value) {
  const key = String(value ?? "").toLowerCase();
  return ({basic:"たね","1":"1進化","stage 1":"1進化","2":"2進化","stage 2":"2進化"})[key] || value || "";
}
function costText(cost) {
  return Array.isArray(cost) ? cost.map(x => ({Grass:"草",Fire:"炎",Water:"水",Lightning:"雷",Psychic:"超",Fighting:"闘",Darkness:"悪",Metal:"鋼",Dragon:"竜",Colorless:"無"}[x] || x)).join("・") : "";
}
function effectBlock(label, text) {
  if (!text) return "";
  return `<div class="effect-line"><b>${escapeHtml(label)}</b><p class="effect-original"><span>効果原文（英語）</span>${escapeHtml(text)}</p></div>`;
}
function renderCards() {
  content.innerHTML = `
    <div class="page-intro"><p class="eyebrow">CARD DATABASE</p><h1>カード一覧</h1>
    <p class="muted">カード名・収録パック・HP・弱点・ワザ・特性・トレーナーズの効果を確認できます。同じ性能の再録・レアリティ違いはまとめて表示します。</p></div>
    <div class="card-tools">
      <input id="card-search" type="search" placeholder="カード名・番号・ワザ名で検索" aria-label="カード検索">
      <select id="card-category"><option value="">すべての種類</option><option value="ポケモン">ポケモン</option><option value="グッズ">グッズ</option><option value="サポート">サポート</option><option value="ポケモンのどうぐ">ポケモンのどうぐ</option><option value="スタジアム">スタジアム</option><option value="化石">化石</option><option value="その他">その他</option></select>
      <select id="card-set"><option value="">すべてのパック</option></select>
    </div>
    <div class="catalog-status" id="catalog-status">日本語カード一覧とワザ・特性・効果データを取得しています…</div>
    <details class="coverage-panel" id="coverage-panel"><summary>カードデータの収録状況</summary><div id="coverage-report">照合中…</div></details>
    <div class="card-results" id="card-results"></div>
    <p class="data-note">カード名は日本語データを優先します。ワザ・特性・トレーナーズ効果は現在、英語原文で表示しています。日本語訳が確認できていない効果を推測で翻訳することはありません。</p>`;
  const search = document.querySelector("#card-search");
  const category = document.querySelector("#card-category");
  const set = document.querySelector("#card-set");
  const results = document.querySelector("#card-results");
  const status = document.querySelector("#catalog-status");
  const coverageReport = document.querySelector("#coverage-report");
  function draw() {
    const q = search.value.trim().toLocaleLowerCase("ja");
    const filtered = allCards.filter(card => {
      const searchText = [card.name, card.id, card.set, card.setName, ...(card.attacks || []).flatMap(a => [a.name, a.effect]), ...(card.abilities || []).flatMap(a => [a.name, a.effect]), card.effect].join(" ").toLocaleLowerCase("ja");
      const hasSet = !set.value || (card.versions || []).some(v => v.set === set.value);
      return (!q || searchText.includes(q)) && (!category.value || card.category === category.value) && hasSet;
    });
    status.textContent = `${filtered.length.toLocaleString()} 件表示 / ${allCards.length.toLocaleString()} 種類（性能が同じ再録は統合）`;
    results.innerHTML = filtered.length ? filtered.map(card => {
      const versions = (card.versions || []).map(v => `${v.set}-${v.number}`).join("、");
      const attacks = (card.attacks || []).map(a => `
        <div class="move-line"><div class="move-heading"><b>${escapeHtml(a.name)}</b><span>${escapeHtml(costText(a.cost))}　${escapeHtml(a.damage || "—")}</span></div>
        ${a.effect ? `<p class="effect-original"><span>効果原文（英語）</span>${escapeHtml(a.effect)}</p>` : ""}</div>`).join("");
      const abilities = (card.abilities || []).map(a => effectBlock(`特性：${a.name}`, a.effect)).join("");
      const trainer = card.effect ? effectBlock("カードの効果", card.effect) : "";
      const extraDetails = attacks || abilities || trainer;
      return `
        <article class="catalog-card catalog-card-detailed">
          <div class="card-placeholder">🃏</div>
          <div class="catalog-card-info"><strong>${escapeHtml(card.name)}</strong>
            <p>${escapeHtml(card.setName || card.set || "収録情報なし")} · No.${escapeHtml(card.number ?? "—")}</p>
            <span class="card-type">${escapeHtml(card.category)}</span>
            ${card.health ? `<p class="card-stats">HP ${escapeHtml(card.health)} · ${escapeHtml(card.element || "タイプ不明")}</p>` : ""}
            ${card.stage ? `<p class="card-stats">進化段階：${escapeHtml(card.stage)}${card.evolves_from ? `（${escapeHtml(card.evolves_from)}から進化）` : ""}</p>` : ""}
            ${card.weakness ? `<p class="card-stats">弱点：${escapeHtml(card.weakness)}</p>` : ""}
            ${card.retreatCost !== undefined && card.retreatCost !== null ? `<p class="card-stats">にげる：${escapeHtml(card.retreatCost)}</p>` : ""}
            ${card.hp && !card.health ? `<p class="card-stats">HP ${escapeHtml(card.hp)}</p>` : ""}
            ${extraDetails ? `<div class="card-effects">${abilities}${attacks}${trainer}</div>` : '<p class="card-stats effect-missing">効果データ未照合</p>'}
            ${!card.matchedMechanics ? '<p class="card-stats effect-missing">対戦効果データ：未照合（効果を推測で補っていません）</p>' : '<p class="card-stats">対戦効果データ：照合済み</p>'}
            ${(card.versions || []).length > 1 ? `<p class="card-versions">同じ性能の収録：${escapeHtml(versions)}</p>` : ""}
          </div>
        </article>`;
    }).join("") : '<p class="empty-state">該当するカードはありません。</p>';
  }
  const sources = [
    ["cards", "https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/cards.ja.json"],
    ["extra", "https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/cards.extra.json"],
    ["sets", "https://cdn.jsdelivr.net/npm/pokemon-tcg-pocket-database/dist/sets.json"],
    ["pokemon", `${DATA_ROOT}/data/Pokemon.json`],
    ["items", `${DATA_ROOT}/data/Items.json`],
    ["supporters", `${DATA_ROOT}/data/Supporters.json`],
    ["tools", `${DATA_ROOT}/data/Tools.json`],
    ["stadiums", `${DATA_ROOT}/data/Stadiums.json`],
    ["fossils", `${DATA_ROOT}/data/Fossils.json`],
    ["localizations", `${DATA_ROOT}/downloads/Localizations.json`]
  ];
  Promise.all(sources.map(async ([key, url]) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`データ取得失敗: ${key}`);
    return [key, await response.json()];
  })).then(entries => {
    const data = Object.fromEntries(entries);
    const basic = Array.isArray(data.cards) ? data.cards : (data.cards.cards || []);
    const extra = Array.isArray(data.extra) ? data.extra : (data.extra.cards || []);
    const extraById = new Map(extra.map(c => [normalizeId(c), c]));
    const mechanics = new Map();
    const addMechanics = (list, kind) => list.forEach(c => mechanics.set(normalizeId(c), {...c, kind}));
    addMechanics(data.pokemon, "pokemon");
    addMechanics(data.items, "item");
    addMechanics(data.supporters, "supporter");
    addMechanics(data.tools, "tool");
    addMechanics(data.stadiums, "stadium");
    addMechanics(data.fossils, "fossil");
    // duplicate_ids で同一性能と明示され、性能情報も一致するカードだけを統合する。
    const parent = new Map([...mechanics.keys()].map(id => [id, id]));
    const findRoot = id => {
      let root = id;
      while (parent.has(root) && parent.get(root) !== root) root = parent.get(root);
      let current = id;
      while (parent.has(current) && parent.get(current) !== current) {
        const next = parent.get(current); parent.set(current, root); current = next;
      }
      return root;
    };
    const performanceKey = card => JSON.stringify({
      kind: card.kind, hp: card.hp, type: card.type, stage: card.stage,
      evolves_from: card.evolves_from, weakness: card.weakness, retreat: card.retreat,
      attacks: card.attacks || [], abilities: card.abilities || [], effect: card.effect || ""
    });
    const unionSamePerformance = (a, b) => {
      const left = mechanics.get(a), right = mechanics.get(b);
      if (!left || !right || performanceKey(left) !== performanceKey(right)) return;
      const ra = findRoot(a), rb = findRoot(b);
      if (ra !== rb) { const root = ra < rb ? ra : rb; parent.set(ra, root); parent.set(rb, root); }
    };
    mechanics.forEach((card, id) => {
      (Array.isArray(card.duplicate_ids) ? card.duplicate_ids : []).forEach(other => {
        const otherId = String(other).toUpperCase();
        if (otherId !== id) unionSamePerformance(id, otherId);
      });
    });
    const duplicateGroupSizes = new Map();
    mechanics.forEach((card, id) => {
      const root = findRoot(id); duplicateGroupSizes.set(root, (duplicateGroupSizes.get(root) || 0) + 1);
    });
    const setNames = new Map();
    Object.values(data.sets).flat().forEach(s => setNames.set(s.code, s.name?.ja || s.name || s.code));
    const grouped = new Map();
    basic.forEach(card => {
      const id = normalizeId(card);
      const detail = extraById.get(id) || {};
      const mechanic = mechanics.get(id) || {};
      const duplicateRoot = mechanics.has(id) ? findRoot(id) : id;
      const groupKey = mechanics.has(id) && (duplicateGroupSizes.get(duplicateRoot) || 0) > 1
        ? "same-performance:" + duplicateRoot
        : "single:" + id;
      const type = mechanic.kind || (detail.type === "pokemon" ? "pokemon" : detail.type === "trainer" ? "trainer" : "unknown");
      const categoryName = ({pokemon:"ポケモン",item:"グッズ",supporter:"サポート",tool:"ポケモンのどうぐ",stadium:"スタジアム",fossil:"化石",trainer:"トレーナーズ（詳細未照合）",unknown:"その他"})[type];
      const enriched = {
        ...card, ...detail, id, category: categoryName,
        name: card.name || data.localizations?.[mechanic.name]?.JA || mechanic.name || detail.name || id,
        health: detail.health ?? detail.hp ?? mechanic.hp,
        element: jaType(detail.element || mechanic.type),
        stage: jaStage(detail.stage ?? mechanic.stage),
        weakness: jaType(detail.weakness || mechanic.weakness),
        retreatCost: detail.retreatCost ?? detail.retreat ?? mechanic.retreat,
        evolves_from: mechanic.evolves_from || null,
        attacks: mechanic.attacks || [],
        abilities: mechanic.abilities || [],
        effect: mechanic.effect || "",
        setName: setNames.get(card.set) || card.set,
        versions: [{set:card.set, number:card.number}],
        matchedMechanics: Boolean(mechanics.has(id))
      };
      const existing = grouped.get(groupKey);
      if (existing) {
        existing.versions.push({set:card.set, number:card.number});
      } else {
        grouped.set(groupKey, enriched);
      }
    });
    allCards = [...grouped.values()].sort((a,b) => String(a.name).localeCompare(String(b.name), "ja"));
    const availableSets = [...new Set(basic.map(c => c.set))].sort();
    availableSets.forEach(code => {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = setNames.get(code) || code;
      set.append(option);
    });
    const matched = basic.filter(card => mechanics.has(normalizeId(card))).length;
    const missingBySet = new Map();
    basic.filter(card => !mechanics.has(normalizeId(card))).forEach(card => {
      const code = card.set || "収録弾不明";
      missingBySet.set(code, (missingBySet.get(code) || 0) + 1);
    });
    const missingRows = [...missingBySet.entries()].sort((a,b) => a[0].localeCompare(b[0], "ja"));
    const mergedPrints = basic.length - allCards.length;
    coverageReport.innerHTML = `<p>カタログ収録：${basic.length.toLocaleString()}件（レアリティ・再録を含む）</p><p>一覧表示：${allCards.length.toLocaleString()}種類</p><p>同一性能として統合：${mergedPrints.toLocaleString()}件</p><p>効果データ照合済み：${matched.toLocaleString()}件</p><p class="effect-missing">効果データ未照合：${(basic.length-matched).toLocaleString()}件</p><p>統合は duplicate_ids で同一性能が確認でき、ワザ・特性・効果などの性能情報も一致したカードに限定しています。未照合カードは誤統合を避けるため個別表示です。</p><p>効果データの元データは2026年5月29日生成分です。新しい収録弾が含まれない可能性があります。</p>${missingRows.length ? `<p><b>未照合カードの収録弾別件数</b></p><ul>${missingRows.map(([code,count]) => `<li>${escapeHtml(setNames.get(code) || code)}（${escapeHtml(code)}）：${count}件</li>`).join("")}</ul>` : "<p>カードIDの未照合はありません。</p>"}`;
    draw();
    status.textContent += ` · 効果データ照合 ${matched.toLocaleString()} / ${basic.length.toLocaleString()} 件 · 同一性能を ${mergedPrints.toLocaleString()} 件統合`;
    if (missingRows.length) status.textContent += ` · 未照合 ${basic.length-matched} 枚`;
  }).catch(error => {
    status.textContent = "カードデータを取得できませんでした。通信環境を確認して再読み込みしてください。";
    console.error(error);
  });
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
