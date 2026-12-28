const content = document.querySelector("#content");
const DATA_ROOT = "https://raw.githubusercontent.com/R4PH1/PTCGP-Data/main";
let allCards = [];
const pageInfo = {
  decks: ["デッキ管理", "20枚デッキを作成・保存できます。"],
  battle: ["対戦", "デッキ管理の完成後、対戦エンジンを追加します。"],
  history: ["対戦履歴", "対戦結果と連動する履歴機能を追加します。"]
};
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function normalizeId(card) {
  // SP1のミュウはカタログ上 -1〜-3 で表現されるが、同一性能のカード。
  if (String(card.set || "").toUpperCase() === "SP1" && Number(card.number) < 0) return "SP1-028";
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
function renderCards(onLoaded) {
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
    ["localizations", `${DATA_ROOT}/downloads/Localizations.json`],
    ["gameplayV5", "https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/data/v5/cards.gameplay.min.json"],
    ["collectionV5", "https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/data/v5/cards.collection.min.json"],
    ["promoA", "https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/data/v5/pa/pa.gameplay.min.json"],
    ["promoB", "https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/data/v5/pb/pb.gameplay.min.json"],
    ["promoC", "https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/data/v5/pc/pc.gameplay.min.json"],
    ["sp1", "https://raw.githubusercontent.com/PocketDecks/pokemon-tcg-pocket-cards/main/data/v5/sp1/sp1.gameplay.min.json"]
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
    // 最新のゲームプレイ用データを優先して、古い効果データを補完・更新する。
    const normalizeV5SetId = (setCode, number) => {
      const code = String(setCode || "").toLowerCase();
      const set = ({pa:"PROMO-A",pb:"PROMO-B",pc:"PROMO-C"})[code] || code.toUpperCase();
      return `${set}-${String(number).padStart(3, "0")}`.toUpperCase();
    };
    const normalizeV5CardId = value => {
      const id = String(value || "").toLowerCase();
      return id.replace(/^pa-/, "PROMO-A-").replace(/^pb-/, "PROMO-B-").replace(/^pc-/, "PROMO-C-").toUpperCase();
    };
    const energyNames = {G:"Grass",R:"Fire",W:"Water",L:"Lightning",P:"Psychic",F:"Fighting",D:"Darkness",M:"Metal",C:"Colorless"};
    const v5Kind = card => {
      if (card.type === "Pokémon") return "pokemon";
      const subtype = String(card.subtype || "").toLowerCase();
      if (subtype.includes("supporter")) return "supporter";
      if (subtype.includes("tool")) return "tool";
      if (subtype.includes("stadium")) return "stadium";
      if (subtype.includes("fossil")) return "fossil";
      return "item";
    };
    const toV5Mechanics = card => {
      const kind = v5Kind(card);
      const ability = card.ability?.exists ? [{name:card.ability.name || "", effect:card.ability.effect || ""}] : [];
      const attacks = Object.values(card.attacks || {}).filter(a => a && a.name).map(a => ({
        name:a.name,
        cost:Array.from(String(a.cost || "")).map(symbol => energyNames[symbol] || symbol).filter(Boolean),
        damage:a.damage === null || a.damage === undefined ? "" : `${a.damage}${a.damage_suffix || ""}`,
        effect:a.effect || ""
      }));
      return {
        ...card,
        id:normalizeV5CardId(card.id),
        kind,
        type:card.subtype || card.type,
        hp:card.health,
        retreat:card.retreat,
        abilities:ability,
        attacks,
        effect:card.card_text || ""
      };
    };
    data.gameplayV5.forEach(card => {
      const id = normalizeV5CardId(card.id);
      mechanics.set(id, toV5Mechanics(card));
    });
    // 集約版に含まれないプロモ・特殊パックのカード効果を、セット別データから補完する。
    // pa/pb/pc/sp1 のIDも共通形式へ正規化し、既存カードと同じ照合経路に載せる。
    [data.promoA, data.promoB, data.promoC, data.sp1].forEach(setCards => {
      setCards.forEach(card => {
        const id = normalizeV5CardId(card.id);
        mechanics.set(id, toV5Mechanics(card));
      });
    });
    // PocketDecksの現行V5データにまだ含まれていないPROMO-Cのカードを補完。
    // カード性能はVociferix/ptcgp-dataのカード定義と照合して登録。
    const promoCMechanics = [
      {id:"pc-014",name:"Venomoth",type:"Pokémon",subtype:"Grass",stage:"Stage 1",health:80,retreat:1,weakness:"Fire",ability:{exists:true,name:"Stinging Scales",effect:"Once during your turn, you may use this Ability. Do 10 damage to each of your opponent’s Pokémon that has damage on it."},attacks:{"1":{cost:"CC",name:"Flap",damage:50,effect:null}}},
      {id:"pc-015",name:"Bellsprout",type:"Pokémon",subtype:"Grass",stage:"Basic",health:60,retreat:1,weakness:"Fire",ability:{exists:false},attacks:{"1":{cost:"G",name:"Trip Over",damage:10,damage_suffix:"+",effect:"Flip a coin. If heads, this attack does 20 more damage."}}},
      {id:"pc-016",name:"Weepinbell",type:"Pokémon",subtype:"Grass",stage:"Stage 1",health:90,retreat:2,weakness:"Fire",ability:{exists:false},attacks:{"1":{cost:"GC",name:"Blot",damage:30,effect:"Heal 10 damage from this Pokémon."}}},
      {id:"pc-017",name:"Mega Victreebel ex",type:"Pokémon",subtype:"Grass",stage:"Stage 2",health:230,retreat:3,weakness:"Fire",ability:{exists:false},attacks:{"1":{cost:"GG",name:"Noxious Acid",damage:80,effect:"Your opponent’s Active Pokémon is now Poisoned. Do 30 damage to this Pokémon instead of the usual amount for this Special Condition."}}},
      {id:"pc-018",name:"Heracross",type:"Pokémon",subtype:"Grass",stage:"Basic",health:100,retreat:2,weakness:"Fire",ability:{exists:false},attacks:{"1":{cost:"GCC",name:"Megahorn",damage:130,effect:"Flip a coin. If tails, this attack does nothing."}}},
      {id:"pc-019",name:"Volcarona",type:"Pokémon",subtype:"Fire",stage:"Stage 1",health:120,retreat:3,weakness:"Water",ability:{exists:false},attacks:{"1":{cost:"RRCC",name:"Flare Shot",damage:180,effect:"Discard all Energy from this Pokémon."}}},
      {id:"pc-020",name:"Fennekin",type:"Pokémon",subtype:"Fire",stage:"Basic",health:60,retreat:1,weakness:"Water",ability:{exists:false},attacks:{"1":{cost:"R",name:"Scratch",damage:20,effect:null}}},
      {id:"pc-021",name:"Bouffalant",type:"Pokémon",subtype:"Colorless",stage:"Basic",health:100,retreat:2,weakness:"Fighting",ability:{exists:false},attacks:{"1":{cost:"CC",name:"Rising Lunge",damage:40,damage_suffix:"+",effect:"Flip a coin. If heads, this attack does 40 more damage."}}},
      {id:"pc-022",name:"Lechonk",type:"Pokémon",subtype:"Colorless",stage:"Basic",health:60,retreat:1,weakness:"Fighting",ability:{exists:false},attacks:{"1":{cost:"C",name:"Follow the Scent",damage:0,effect:"Flip a coin. If heads, put a random card from your discard pile into your hand."}}},
      {id:"pc-023",name:"Alder",type:"Trainer",subtype:"Supporter",card_text:"During this turn, attacks used by your Bouffalant and Volcarona cost 2 less [C] Energy."},
      {id:"pc-024",name:"Togepi",type:"Pokémon",subtype:"Psychic",stage:"Basic",health:60,retreat:1,weakness:"Metal",ability:{exists:false},attacks:{"1":{cost:"C",name:"Fairy Wind",damage:10,effect:null}}},
      {id:"pc-025",name:"Mareep",type:"Pokémon",subtype:"Lightning",stage:"Basic",health:70,retreat:1,weakness:"Fighting",ability:{exists:false},attacks:{"1":{cost:"L",name:"Rear Kick",damage:10,effect:null}}},
      {id:"pc-026",name:"Flaaffy",type:"Pokémon",subtype:"Lightning",stage:"Stage 1",health:90,retreat:1,weakness:"Fighting",ability:{exists:false},attacks:{"1":{cost:"LC",name:"Electric Punch",damage:40,effect:null}}},
      {id:"pc-027",name:"Ampharos",type:"Pokémon",subtype:"Lightning",stage:"Stage 2",health:140,retreat:1,weakness:"Fighting",ability:{exists:false},attacks:{"1":{cost:"LLC",name:"Zapping Bullet",damage:90,effect:"1 of your opponent’s Benched Pokémon is chosen at random. This attack also does 20 damage to it."}}}
    ];
    promoCMechanics.forEach(card => mechanics.set(normalizeV5CardId(card.id), toV5Mechanics(card)));
    // collectionデータのalternate_versionsは同じ性能の収録違いを明示する。
    // 収録IDから元カードの効果を参照できるようにする。
    data.collectionV5.forEach(card => {
      const sourceId = normalizeV5CardId(card.id);
      const sourceMechanic = mechanics.get(sourceId);
      if (!sourceMechanic) return;
      (card.alternate_versions || []).forEach(version => {
        const aliasId = normalizeV5SetId(version.set_code, version.id);
        if (!mechanics.has(aliasId)) mechanics.set(aliasId, {...sourceMechanic, id:aliasId, sourceId});
      });
    });
    // 日本語カタログではSP1のミュウ3種が負数の番号で表現されるため、
    // PocketDecks側のSP1-028〜030と同じ性能グループへ対応付ける。
    const sp1MewMechanic = mechanics.get("SP1-028") || mechanics.get("SP1-029") || mechanics.get("SP1-030");
    if (sp1MewMechanic) {
      basic.filter(card => card.set === "SP1" && Number(card.number) < 0).forEach(card => {
        const aliasId = normalizeId(card);
        mechanics.set(aliasId, {...sp1MewMechanic, id:aliasId, sourceId:"SP1-028"});
      });
    }
    // 同一性能として明示された別IDにも元カードの効果データを引き継ぐ。
    // IDは大文字に正規化し、既に独立したデータがあるカードは上書きしない。
    [...mechanics.entries()].forEach(([id, card]) => {
      (Array.isArray(card.duplicate_ids) ? card.duplicate_ids : []).forEach(other => {
        const aliasId = String(other).toUpperCase();
        if (!mechanics.has(aliasId)) mechanics.set(aliasId, {...card, id: aliasId, sourceId: id});
      });
    });
    // mechanics データの duplicate_ids は同一性能カードの収録違いを示す。
    // カタログ内に存在するIDを連結成分としてまとめ、レアリティ・再録を1種類に統合する。
    const catalogIds = new Set(basic.map(card => normalizeId(card)));
    const parent = new Map([...catalogIds].map(id => [id, id]));
    const findRoot = id => {
      let root = id;
      while (parent.has(root) && parent.get(root) !== root) root = parent.get(root);
      let current = id;
      while (parent.has(current) && parent.get(current) !== current) {
        const next = parent.get(current); parent.set(current, root); current = next;
      }
      return root;
    };
    const unionCards = (a, b) => {
      if (!parent.has(a) || !parent.has(b)) return;
      const ra = findRoot(a), rb = findRoot(b);
      if (ra !== rb) { const root = ra < rb ? ra : rb; parent.set(ra, root); parent.set(rb, root); }
    };
    // PROMO-Cのうち既存カードと性能が同じものを同じグループへ統合。
    const promoCAliases = {
      "PROMO-C-014":[["C2",5],["C2",118]],
      "PROMO-C-020":[["SP1",17],["C2",12],["C2",90]],
      "PROMO-C-024":[["C2",39]],
      "PROMO-C-025":[["B1",82],["B3b",94],["B4b",88],["B4b",295],["P-B",15]],
      "PROMO-C-026":[["B1",83],["B3b",95],["B4b",89],["B4b",296]],
      "PROMO-C-027":[["B1",84],["B3b",96]]
    };
    Object.entries(promoCAliases).forEach(([source, versions]) => {
      versions.forEach(([setCode, number]) => unionCards(source, normalizeV5SetId(setCode, number)));
    });
    data.collectionV5.forEach(card => {
      const sourceId = normalizeV5CardId(card.id);
      (card.alternate_versions || []).forEach(version => {
        unionCards(sourceId, normalizeV5SetId(version.set_code, version.id));
      });
    });
    basic.filter(card => card.set === "SP1" && Number(card.number) < 0).forEach(card => {
      unionCards(normalizeId(card), "SP1-028");
    });
    mechanics.forEach((card, id) => {
      (Array.isArray(card.duplicate_ids) ? card.duplicate_ids : []).forEach(other => {
        const otherId = String(other).toUpperCase();
        if (otherId !== id) unionCards(id, otherId);
      });
    });
    const setNames = new Map();

    Object.values(data.sets).flat().forEach(s => setNames.set(s.code, s.name?.ja || s.name || s.code));
    const grouped = new Map();
    basic.forEach(card => {
      const id = normalizeId(card);
      const detail = extraById.get(id) || {};
      const mechanic = mechanics.get(id) || {};
      const groupKey = "same-performance:" + findRoot(id);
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
        evolves_from: mechanic.evolves_from ? (data.localizations?.[mechanic.evolves_from]?.JA || mechanic.evolves_from) : null,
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
    coverageReport.innerHTML = `<p>カタログ収録：${basic.length.toLocaleString()}件（レアリティ・再録を含む）</p><p>一覧表示：${allCards.length.toLocaleString()}種類</p><p>同一性能として統合：${mergedPrints.toLocaleString()}件</p><p>効果データ照合済み：${matched.toLocaleString()}件</p><p class="effect-missing">効果データ未照合：${(basic.length-matched).toLocaleString()}件</p><p>統合は mechanics データの duplicate_ids に明示された同一性能カードに基づいています。効果データ未照合のカードは、重複関係が明示されている場合のみ統合しています。</p><p>最新のゲームプレイ用データを優先し、alternate_versionsで確認できる同一性能の収録違いも統合しています。参照データに含まれないカードは未照合のまま残しています。</p>${missingRows.length ? `<p><b>未照合カードの収録弾別件数</b></p><ul>${missingRows.map(([code,count]) => `<li>${escapeHtml(setNames.get(code) || code)}（${escapeHtml(code)}）：${count}件</li>`).join("")}</ul>` : "<p>カードIDの未照合はありません。</p>"}`;
    draw();
    status.textContent += ` · 効果データ照合 ${matched.toLocaleString()} / ${basic.length.toLocaleString()} 件 · 同一性能を ${mergedPrints.toLocaleString()} 件統合`;
    if (missingRows.length) status.textContent += ` · 未照合 ${basic.length-matched} 枚`;
    if (typeof onLoaded === "function") onLoaded();
  }).catch(error => {
    status.textContent = "カードデータを取得できませんでした。通信環境を確認して再読み込みしてください。";
    console.error(error);
  });
}

const DECK_KEY = "pokemon-pocket-simulator-decks-v1";
function renderDecks() {
  if (!allCards.length) {
    content.innerHTML = '<div class="catalog-status">カードデータを読み込んでいます…</div>';
    renderCards(renderDecks);
    return;
  }
  let decks = [];
  try {
    const stored = JSON.parse(localStorage.getItem(DECK_KEY) || "[]");
    decks = Array.isArray(stored) ? stored.filter(d => d && typeof d.id === "string" && typeof d.name === "string" && Array.isArray(d.cards)).map(d => ({...d, cards:d.cards.filter(x => x && typeof x.cardId === "string" && Number.isInteger(x.count) && x.count > 0 && x.count <= 2)})) : [];
  } catch { decks = []; }
  const ENERGY_TYPES=["草","炎","水","雷","超","闘","悪","鋼"];
  const inferEnergyTypes=deck=>[...new Set(deck.cards.flatMap(item=>{
    const card=allCards.find(c=>c.id===item.cardId);
    return card?.category==="ポケモン" && ENERGY_TYPES.includes(card.element)?[card.element]:[];
  }))];
  decks.forEach(deck=>{
    if(!Array.isArray(deck.energyTypes))deck.energyTypes=inferEnergyTypes(deck);
    deck.energyTypes=deck.energyTypes.filter(type=>ENERGY_TYPES.includes(type)).slice(0,3);
  });
  let selected = decks[0]?.id || null;
  let searchText = "";
  const save = () => localStorage.setItem(DECK_KEY, JSON.stringify(decks));
  const count = deck => deck.cards.reduce((n,x)=>n+x.count,0);
  const draw = () => {
    const deck = decks.find(x=>x.id===selected);
    content.innerHTML = '<div class="page-intro"><p class="eyebrow">DECK BUILDER</p><h1>デッキ管理</h1><p class="muted">カードを検索して追加し、20枚のデッキを作成できます。保存先はこのブラウザです。</p></div><div class="deck-layout"><section class="deck-panel"><div class="deck-panel-heading"><h2>デッキ一覧</h2><button class="primary-button" id="deck-new">＋ 新規作成</button></div><div id="deck-list"></div></section><section class="deck-panel"><div class="deck-panel-heading"><h2 id="deck-title">デッキ内容</h2><div><button class="subtle-button" id="deck-rename">名前変更</button> <button class="subtle-button" id="deck-delete">削除</button></div></div><p id="deck-count" class="muted"></p><div class="deck-progress"><span id="deck-progress"></span></div><section class="deck-energy-settings"><h3>使用するエネルギー</h3><p class="muted">このデッキのエネルギーゾーンに出すタイプを1〜3種類選択してください。</p><div id="deck-energy-options" class="deck-energy-options"></div></section><div id="deck-selected"></div></section><section class="deck-panel deck-card-browser"><h2>カードを追加</h2><input class="deck-search" id="deck-search" placeholder="カード名・番号で検索"><div class="deck-card-results" id="deck-results"></div><p class="data-note">1種類につき最大2枚、合計20枚まで。性能が同じ再録カードは1種類として扱います。</p></section></div>';
    const list=content.querySelector("#deck-list");
    decks.forEach(d=>{
      const b=document.createElement("button"); b.className="deck-list-item"; b.textContent=d.name+" · "+count(d)+"/20枚";
      b.onclick=()=>{selected=d.id;draw();}; list.append(b);
    });
    const title=content.querySelector("#deck-title"), selectedBox=content.querySelector("#deck-selected");
    const total=deck?count(deck):0;
    title.textContent=deck?deck.name:"デッキ未選択";
    content.querySelector("#deck-count").textContent=deck?total+" / 20 枚":"新規作成してください";
    const energyOptions=content.querySelector("#deck-energy-options");
    ENERGY_TYPES.forEach(type=>{
      const label=document.createElement("label"); label.className="deck-energy-option";
      const checkbox=document.createElement("input"); checkbox.type="checkbox"; checkbox.value=type;
      checkbox.checked=!!deck?.energyTypes.includes(type); checkbox.disabled=!deck;
      checkbox.addEventListener("change",()=>{
        if(!deck)return;
        const checked=[...energyOptions.querySelectorAll("input:checked")];
        if(checked.length>3){checkbox.checked=false;return;}
        deck.energyTypes=ENERGY_TYPES.filter(value=>checked.some(input=>input.value===value));
        save();
      });
      label.append(checkbox,document.createTextNode(type)); energyOptions.append(label);
    });
    content.querySelector("#deck-progress").style.width=(total/20*100)+"%";
    if(deck) deck.cards.forEach(item=>{
      const card=allCards.find(x=>x.id===item.cardId); if(!card)return;
      const row=document.createElement("div"); row.className="deck-card-row";
      const info=document.createElement("div"); info.innerHTML="<b>"+escapeHtml(card.name)+"</b><small>"+escapeHtml(card.category)+"</small>";
      const actions=document.createElement("div"); actions.className="deck-card-actions";
      const minus=document.createElement("button"); minus.textContent="−"; minus.onclick=()=>change(item.cardId,-1);
      const qty=document.createElement("strong"); qty.textContent=String(item.count);
      const plus=document.createElement("button"); plus.textContent="＋"; plus.onclick=()=>change(item.cardId,1);
      actions.append(minus,qty,plus); row.append(info,actions); selectedBox.append(row);
    });
    if(deck && !deck.cards.length) selectedBox.textContent="カードを追加してください。";
    content.querySelector("#deck-new").onclick=()=>{
      const name=prompt("デッキ名を入力してください","デッキ"+(decks.length+1));
      if(!name?.trim())return;
      const d={id:"deck-"+Date.now(),name:name.trim(),cards:[],energyTypes:[]}; decks.push(d); selected=d.id; save(); draw();
    };
    content.querySelector("#deck-rename").onclick=()=>{
      if(!deck)return;
      const name=prompt("新しいデッキ名を入力してください",deck.name);
      if(!name?.trim())return;
      deck.name=name.trim(); save(); draw();
    };
    content.querySelector("#deck-delete").onclick=()=>{
      if(!deck || !confirm("このデッキを削除しますか？"))return;
      decks=decks.filter(x=>x.id!==selected); selected=decks[0]?.id||null; save(); draw();
    };
    const search=content.querySelector("#deck-search"); search.value=searchText;
    const results=content.querySelector("#deck-results");
    const showCards=()=>{
      searchText=search.value;
      results.innerHTML="";
      allCards.filter(x=>!searchText || (x.name+" "+x.id+" "+x.setName).toLocaleLowerCase("ja").includes(searchText.toLocaleLowerCase("ja"))).slice(0,80).forEach(card=>{
        const row=document.createElement("div"); row.className="deck-card-option";
        const info=document.createElement("div"); info.innerHTML="<b>"+escapeHtml(card.name)+"</b><small>"+escapeHtml(card.category)+" · "+escapeHtml(card.setName||card.set)+"</small>";
        const btn=document.createElement("button"); btn.textContent="追加";
        const item=deck?.cards.find(x=>x.cardId===card.id);
        if(!deck || total>=20 || (item?.count||0)>=2)btn.disabled=true;
        btn.onclick=()=>{let target=deck.cards.find(x=>x.cardId===card.id);if(target)target.count++;else deck.cards.push({cardId:card.id,count:1});save();draw();};
        row.append(info,btn);results.append(row);
      });
    };
    search.addEventListener("input",showCards); showCards();
    function change(cardId,delta){
      const item=deck.cards.find(x=>x.cardId===cardId);if(!item)return;
      if(delta>0 && (item.count>=2 || count(deck)>=20))return;
      item.count+=delta;if(item.count<=0)deck.cards=deck.cards.filter(x=>x!==item);
      save();draw();
    }
  };
  draw();
}


function renderBattle() {
  if (!allCards.length) { content.innerHTML = '<div class="catalog-status">カードデータを読み込んでいます…</div>'; renderCards(renderBattle); return; }
  let decks=[];
  try {
    const stored=JSON.parse(localStorage.getItem("pokemon-pocket-simulator-decks-v1")||"[]");
    decks=Array.isArray(stored)?stored.filter(d=>d&&typeof d.id==="string"&&typeof d.name==="string"&&Array.isArray(d.cards)): [];
  } catch {}
  const deckSize=d=>d.cards.reduce((n,c)=>n+(Number.isInteger(c.count)&&c.count>0?c.count:0),0);
  const deckIssues=d=>{
    const issues=[];
    if(deckSize(d)!==20) issues.push("合計20枚ではありません");
    if(d.cards.some(c=>!c||typeof c.cardId!=="string"||!Number.isInteger(c.count)||c.count<1||c.count>2)) issues.push("カード枚数の設定に不備があります");
    if(new Set(d.cards.map(c=>c.cardId)).size!==d.cards.length) issues.push("同じカードが重複登録されています");
    if(!Array.isArray(d.energyTypes)||d.energyTypes.filter(type=>["草","炎","水","雷","超","闘","悪","鋼"].includes(type)).length<1) issues.push("エネルギータイプを1種類以上選択してください");
    if(Array.isArray(d.energyTypes)&&d.energyTypes.filter(type=>["草","炎","水","雷","超","闘","悪","鋼"].includes(type)).length>3) issues.push("エネルギータイプは最大3種類です");
    return issues;
  };
  const complete=decks.filter(d=>deckIssues(d).length===0);
  content.innerHTML='<div class="page-intro"><p class="eyebrow">BATTLE SETUP</p><h1>対戦準備</h1><p class="muted">CPU対CPU形式の対戦準備画面です。完成した20枚デッキを2つ選択します。</p></div><div class="battle-setup"><section class="deck-panel"><p class="eyebrow">PLAYER 1</p><h2>CPU 1</h2><label for="battle-deck-a">使用デッキ</label><select id="battle-deck-a" class="battle-select"></select><div id="battle-info-a" class="battle-deck-info"></div></section><div class="battle-versus">VS</div><section class="deck-panel"><p class="eyebrow">PLAYER 2</p><h2>CPU 2</h2><label for="battle-deck-b">使用デッキ</label><select id="battle-deck-b" class="battle-select"></select><div id="battle-info-b" class="battle-deck-info"></div></section></div><section class="deck-panel battle-actions"><div id="battle-status" class="battle-status"></div><button id="battle-ready" class="primary-button">対戦の初期状態を作成</button></section><section id="battle-board" class="deck-panel battle-board" hidden></section><p class="data-note">山札のシャッフル、たねポケモンを含む初期手札、バトル場1匹とベンチ最大3匹の自動配置まで実装しています。ターン進行などは今後追加します。</p>';
  const a=content.querySelector("#battle-deck-a"), b=content.querySelector("#battle-deck-b");
  const options=decks.map(d=>'<option value="'+escapeHtml(d.id)+'">'+escapeHtml(d.name)+'（'+deckSize(d)+'/20枚）</option>').join("");
  a.innerHTML='<option value="">デッキを選択してください</option>'+options;
  b.innerHTML='<option value="">デッキを選択してください</option>'+options;
  if(complete[0])a.value=complete[0].id;
  if(complete[1])b.value=complete[1].id;
  function info(select,target) {
    const deck=decks.find(d=>d.id===select.value);
    if(!deck){target.textContent="デッキを選択してください。";return;}
    const issues=deckIssues(deck);
    target.innerHTML='<strong>'+deckSize(deck)+' / 20 枚</strong><p>'+deck.cards.length+'種類のカードを登録</p><span class="'+(issues.length?'deck-incomplete':'deck-ready')+'">'+(issues.length?escapeHtml(issues.join("・")):"使用可能")+'</span>';
  }
  const ia=content.querySelector("#battle-info-a"), ib=content.querySelector("#battle-info-b");
  const status=content.querySelector("#battle-status");
  const refresh=()=>{info(a,ia);info(b,ib);status.textContent="CPU 1とCPU 2に使用させるデッキを選択してください。";};
  a.addEventListener("change",refresh); b.addEventListener("change",refresh); refresh();
  content.querySelector("#battle-ready").addEventListener("click",()=>{
    const da=decks.find(d=>d.id===a.value), db=decks.find(d=>d.id===b.value);
    if(!da||!db){status.textContent="CPU 1とCPU 2のデッキを選択してください。";return;}
    if(da.id===db.id){status.textContent="異なるデッキを2つ選択してください。";return;}
    const issuesA=deckIssues(da), issuesB=deckIssues(db);
    if(issuesA.length||issuesB.length){status.textContent="両方のデッキを確認してください。20枚・同じカードは最大2枚が条件です。";return;}
    const isBasicPokemon=id=>{
      const card=allCards.find(item=>item.id===id);
      return !!card && card.category==="ポケモン" && ["basic","たね"].includes(String(card.stage||"").trim().toLowerCase());
    };
    const hasBasicPokemon=deck=>deck.cards.some(item=>item.count>0&&isBasicPokemon(item.cardId));
    if(!hasBasicPokemon(da)||!hasBasicPokemon(db)){status.textContent="両方のデッキに、たねポケモンを少なくとも1枚入れてください。";return;}
    const shuffle=cards=>{
      for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}
      return cards;
    };
    const makePlayer=deck=>{
      const cards=shuffle(deck.cards.flatMap(item=>Array.from({length:item.count},()=>item.cardId)));
      let hand=[],mulligans=0;
      // たねポケモンが初期手札に入るまで、手札を山札に戻して引き直す。
      do {
        hand=cards.splice(0,5);
        if(hand.some(isBasicPokemon))break;
        cards.push(...hand);
        shuffle(cards);
        mulligans++;
      } while(mulligans<1000);
      // 極端な乱数偏りでも、たねポケモンを含む5枚を必ず確保する。
      if(!hand.some(isBasicPokemon)){
        const basicIndex=cards.findIndex(isBasicPokemon);
        const basic=cards.splice(basicIndex,1)[0];
        hand=[basic,...cards.splice(0,4)];
      }
      // 初期配置：たねポケモン1匹をバトル場、残り最大3匹をベンチへ置く。
      const basicIndexes=hand.map((id,index)=>isBasicPokemon(id)?index:-1).filter(index=>index>=0);
      const activeIndex=basicIndexes[0];
      const active=hand.splice(activeIndex,1)[0];
      const bench=[];
      while(bench.length<3){
        const nextIndex=hand.findIndex(isBasicPokemon);
        if(nextIndex<0)break;
        bench.push(hand.splice(nextIndex,1)[0]);
      }
      const energyTypes=Array.isArray(deck.energyTypes)?deck.energyTypes.filter(type=>["草","炎","水","雷","超","闘","悪","鋼"].includes(type)):[];
      return {deckId:deck.id,deckName:deck.name,deck:cards,hand,active,bench,activeStack:[],benchStacks:bench.map(()=>[]),benchEvolvedThisTurn:bench.map(()=>false),benchPlayedThisTurn:bench.map(()=>false),benchAbilityUsedThisTurn:bench.map(()=>false),activePlayedThisTurn:false,supporterUsedThisTurn:false,evolvedThisTurn:false,turnsTaken:0,discard:[],points:0,mulligans,energyTypes,energyZone:{available:null,next:energyTypes.length?energyTypes[Math.floor(Math.random()*energyTypes.length)]:null},attachedThisTurn:false,attackUsedThisTurn:false,retreatUsedThisTurn:false,activeDamage:0,activeEnergy:[],activeAbilityUsedThisTurn:false,activeConditions:{poisoned:false,burned:false,asleep:false,paralyzed:false,confused:false},cannotAttackTurn:null,cannotRetreatTurn:null,preventAttackDamageTurn:null,damageReductionTurn:null,damageReduction:0,damageOutputReductionTurn:null,damageOutputReduction:0,cannotPlayItemTurn:null,cannotPlaySupporterTurn:null,cannotAttachActiveEnergyTurn:null,opponentAttackFailsTurn:null,attackCostIncreaseTurn:null,attackCostIncrease:0,retaliationTurn:null,retaliationDamage:0,activeMovedFromBenchTurn:null,stadiumPlayedThisTurn:false,stadiumEffectUsedThisTurn:false,sweetsRelayUses:0,sweetsRelayUsedLastTurn:false,knockedOutByAttackLastTurn:false,benchEnergy:bench.map(()=>[]),benchDamage:bench.map(()=>0)};
    };
    const firstPlayer=Math.random()<0.5?0:1;
    const match={id:"match-"+Date.now(),mode:"CPU-vs-CPU",status:"running",turn:1,currentPlayer:firstPlayer,firstPlayer,secondPlayer:1-firstPlayer,players:[makePlayer(da),makePlayer(db)],stadium:null,log:[],createdAt:new Date().toISOString()};
    const drawOne=player=>{
      if(!player.deck.length){match.log.push(player.deckName+"：山札が0枚のためカードを引けませんでした。");return null;}
      const drawn=player.deck.shift(); player.hand.push(drawn);
      match.log.push(player.deckName+"：カードを1枚引きました。"); return drawn;
    };
    const emptyConditions=()=>({poisoned:false,burned:false,asleep:false,paralyzed:false,confused:false});
    const ensureConditions=player=>{player.activeConditions={...emptyConditions(),...(player.activeConditions||{})};return player.activeConditions;};
    const processBetweenTurns=playerIndex=>{
      const player=match.players[playerIndex],state=ensureConditions(player);
      if(player.delayedAttackDamage&&player.delayedAttackDamage.turn===match.turn){const delayed=player.delayedAttackDamage.amount||0;player.activeDamage=(player.activeDamage||0)+delayed;player.delayedAttackDamage=null;match.log.push("ワザ効果：遅れて発生するダメージ"+delayed+"を受けました。");}
      if(state.poisoned){player.activeDamage=(player.activeDamage||0)+10;match.log.push(player.deckName+"："+cardLabel(player.active)+"はどくで10ダメージを受けました。");}
      if(state.burned){player.activeDamage=(player.activeDamage||0)+20;match.log.push(player.deckName+"："+cardLabel(player.active)+"はやけどで20ダメージを受けました。");if(Math.random()<0.5){state.burned=false;match.log.push("やけどが回復しました（オモテ）。");}else{match.log.push("やけどは続きます（ウラ）。");}}
      const active=allCards.find(card=>card.id===player.active),hp=Number(active?.health??active?.hp??0);
      if(hp>0&&player.activeDamage>=hp){const winner=1-playerIndex,name=String(active?.name||""),mega=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(name),prize=mega?3:(/\bex\b|ＥＸ/i.test(name)?2:1);match.players[winner].points+=prize;player.discard.push(...(player.activeStack||[]),player.active,...(player.activeEnergy||[]).map(type=>"エネルギー:"+type));player.activeStack=[];player.activeEnergy=[];player.activeDamage=0;player.activeConditions=emptyConditions();match.log.push(player.deckName+"："+cardLabel(active.id)+"が状態異常できぜつ。CPU "+(winner+1)+"が"+prize+"ポイント獲得しました。");if(player.bench.length){player.active=player.bench.shift();player.activeEnergy=(player.benchEnergy||[]).shift()||[];player.activeDamage=(player.benchDamage||[]).shift()||0;player.activeStack=(player.benchStacks||[]).shift()||[];player.evolvedThisTurn=(player.benchEvolvedThisTurn||[]).shift()||false;player.activePlayedThisTurn=(player.benchPlayedThisTurn||[]).shift()||false;player.activeAbilityUsedThisTurn=(player.benchAbilityUsedThisTurn||[]).shift()||false;player.activeAbilityUsedThisTurn=(player.benchAbilityUsedThisTurn||[]).shift()||false;player.benchEvolvedThisTurn=player.benchEvolvedThisTurn||[];player.benchPlayedThisTurn=player.benchPlayedThisTurn||[];player.activeConditions=emptyConditions();match.log.push(player.deckName+"："+cardLabel(player.active)+"をバトル場に出しました。");}else{match.status="finished";match.winner=winner;match.log.push("ベンチポケモンがいないため、CPU "+(winner+1)+"の勝利です。");}if(match.players[winner].points>=3){match.status="finished";match.winner=winner;match.log.push("3ポイントに到達したため、CPU "+(winner+1)+"の勝利です。");}return;}
      if(state.asleep){if(Math.random()<0.5){state.asleep=false;match.log.push(player.deckName+"："+cardLabel(player.active)+"はねむりから回復しました（オモテ）。");}else{match.log.push(player.deckName+"："+cardLabel(player.active)+"はまだねむっています（ウラ）。");}}
      const stadiumCard=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
      const stadiumText=String(stadiumCard?.effect||"").toLowerCase();
      if(/at the end of each player's turn, that player draws cards until they have 3 cards in their hand/i.test(stadiumText)){
        while(player.hand.length<3&&player.deck.length)drawOne(player);
      }
      if(/at the end of each player's turn, that player heals 20 damage from each of their pok[eé]mon that has any \[w\] energy attached/i.test(stadiumText)){
        let healed=0;
        if((player.activeEnergy||[]).includes("水")){const before=player.activeDamage||0;player.activeDamage=Math.max(0,before-20);healed+=before-player.activeDamage;}
        (player.bench||[]).forEach((id,index)=>{if((player.benchEnergy?.[index]||[]).includes("水")){const before=player.benchDamage[index]||0;player.benchDamage[index]=Math.max(0,before-20);healed+=before-player.benchDamage[index];}});
        if(healed)match.log.push("スタジアム「"+stadiumCard.name+"」の効果で合計"+healed+"ダメージ回復しました。");
      }
      if(state.paralyzed){state.paralyzed=false;match.log.push(player.deckName+"："+cardLabel(player.active)+"のマヒが回復しました。");}
      const opponent=match.players[1-playerIndex];
      if(opponent){opponent.knockedOutByAttackLastTurn=!!opponent.knockedOutByAttackThisTurn;opponent.knockedOutByAttackThisTurn=false;}
      player.sweetsRelayUsedLastTurn=!!player.sweetsRelayUsedThisTurn;
      player.sweetsRelayUsedThisTurn=false;
    };
    const beginEnergyTurn=(player,playerIndex)=>{
      player.turnsTaken=(player.turnsTaken||0)+1;
      player.evolvedThisTurn=false;
      player.benchEvolvedThisTurn=(player.bench||[]).map(()=>false);
      player.benchPlayedThisTurn=(player.bench||[]).map(()=>false);
      player.benchAbilityUsedThisTurn=(player.bench||[]).map(()=>false);
      player.benchAbilityUsedThisTurn=(player.bench||[]).map(()=>false);
      player.activePlayedThisTurn=false;
      player.supporterUsedThisTurn=false;
      player.stadiumPlayedThisTurn=false;
      player.stadiumEffectUsedThisTurn=false;
      player.attachedThisTurn=false;
      player.attackUsedThisTurn=false;
      player.retreatUsedThisTurn=false;
      player.activeAbilityUsedThisTurn=false;
      if(match.turn===1 && playerIndex===match.firstPlayer){
        match.log.push(player.deckName+"：先攻の最初のターンのためエネルギーは発生しません。");
        return;
      }
      // 未使用エネルギーが残っている場合は保持し、新しいエネルギーを重ねない。
      if(player.energyZone.available===null){
        player.energyZone.available=player.energyZone.next;
        player.energyZone.next=player.energyTypes.length?player.energyTypes[Math.floor(Math.random()*player.energyTypes.length)]:null;
      }
      if(player.energyZone.available!==null){
        match.log.push(player.deckName+"："+player.energyZone.available+"エネルギーがエネルギーゾーンにあります。");
      }else{
        match.log.push(player.deckName+"：エネルギーゾーンに設定できるエネルギータイプがありません。");
      }
    };
    drawOne(match.players[match.currentPlayer]);
    beginEnergyTurn(match.players[match.currentPlayer],match.currentPlayer);
    try{
      localStorage.setItem("pokemon-pocket-simulator-battle-setup-v1",JSON.stringify({player1DeckId:da.id,player2DeckId:db.id,mode:"CPU-vs-CPU",preparedAt:match.createdAt}));
      localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));
    }catch{status.textContent="対戦データを保存できませんでした。ブラウザの保存設定を確認してください。";return;}
    status.textContent="初期配置が完了しました。先攻はCPU "+(match.firstPlayer+1)+"、後攻はCPU "+(match.secondPlayer+1)+"です。第1ターンのドローも完了しました。";
    const board=content.querySelector("#battle-board");
    const cardLabel=id=>{const card=allCards.find(c=>c.id===id);return card?card.name:id;};
    const energyJa={Grass:"草",Fire:"炎",Water:"水",Lightning:"雷",Psychic:"超",Fighting:"闘",Darkness:"悪",Metal:"鋼",Colorless:"無",G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無"};
    const attackCost=a=>Array.isArray(a.cost)?a.cost.map(x=>energyJa[x]||x):[];
    const canPayAttack=(player,attack)=>{
      const cost=attackCost(attack),attached=player.activeEnergy||[],needed={};
      cost.filter(x=>x!=="無").forEach(type=>needed[type]=(needed[type]||0)+1);
      for(const [type,count] of Object.entries(needed))if(attached.filter(x=>(energyJa[x]||x)===type).length<count)return false;
      return attached.length>=cost.length+(player.attackCostIncreaseTurn===match.turn?(Number(player.attackCostIncrease)||0):0);
    };
    board.hidden=false;
    let autoTurnRunning=false;
    const renderBoard=()=>{
      board.innerHTML="<h2>対戦状況</h2>"+(match.stadium?"<p class=\"battle-turn-order\">スタジアム："+escapeHtml(cardLabel(match.stadium.id))+"</p>":"")+"<p class=\"battle-turn-order\">先攻：CPU "+(match.firstPlayer+1)+"　／　後攻：CPU "+(match.secondPlayer+1)+"<br>第"+match.turn+"ターン：CPU "+(match.currentPlayer+1)+"の番</p>"+match.players.map((player,index)=>{
        const isCurrent=match.currentPlayer===index;
        const activeStadium=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
        const activeStadiumText=String(activeStadium?.effect||"").toLowerCase();
        const canUseStadiumEffect=isCurrent&&!player.stadiumEffectUsedThisTurn&&/once during each player's turn/i.test(activeStadiumText);
        const stadiumEffectButton=canUseStadiumEffect?"<button class=\"subtle-button\" data-use-stadium=\""+index+"\">スタジアム効果を使う（"+escapeHtml(activeStadium.name)+"）</button>":"";
        const canAttach=isCurrent&&player.energyZone.available!==null&&!player.attachedThisTurn;
        const activeButton=canAttach&&player.cannotAttachActiveEnergyTurn!==match.turn?"<button class=\"subtle-button\" data-energy-target=\"active\" data-player-index=\""+index+"\">"+player.energyZone.available+"をバトル場につける</button>":"";
        const activeCard=allCards.find(card=>card.id===player.active);const activeConditions=ensureConditions(player);const activeAbility=activeCard?.abilities?.find(item=>item&&item.name);const abilityButton=isCurrent&&activeAbility&&!player.activeAbilityUsedThisTurn?"<button class=\"subtle-button\" data-use-ability=\""+index+"\">特性「"+escapeHtml(activeAbility.name)+"」を使う</button>":"";
        const stadiumCard=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
        const peculiarPlaza=/retreat cost of each \[ p \] pok[eé]mon in play \(both yours and your opponent's\) is 2 less/i.test(String(stadiumCard?.effect||""));
        const retreatCost=Math.max(0,(Number(activeCard?.retreatCost??activeCard?.retreat??0)||0)-(peculiarPlaza&&jaType(activeCard?.element)==="超"?2:0));
        const canRetreat=isCurrent&&!player.retreatUsedThisTurn&&player.cannotRetreatTurn!==match.turn&&!activeConditions.asleep&&!activeConditions.paralyzed&&player.bench.length>0&&(player.activeEnergy||[]).length>=retreatCost;
        const retreatButton=player.bench.length?"<p class=\"card-stats\">にげるエネルギー："+retreatCost+"個</p>"+(canRetreat?"<span class=\"muted\">ベンチのポケモンを選んで交代できます。</span>":(isCurrent&&player.retreatUsedThisTurn?"<span class=\"muted\">このターンはすでににげています。</span>":"")):"";
        const evolutionOptions=player.hand.map((id,handIndex)=>({id,handIndex,card:allCards.find(card=>card.id===id)})).filter(item=>item.card&&item.card.category==="ポケモン"&&item.card.evolves_from);
        const canEvolveBase=(id,used)=>player.turnsTaken>=2&&!used&&allCards.some(card=>card.id===id);
        const sameCardName=(a,b)=>String(a||"").trim().toLocaleLowerCase("ja")===String(b||"").trim().toLocaleLowerCase("ja");
        const isEvolutionStage=(card,stage)=>{const value=String(card?.stage||"").toLocaleLowerCase("ja");return stage===1?(/1進化|stage\s*1|^1$/i.test(value)):stage===2?(/2進化|stage\s*2|^2$/i.test(value)):false;};
        const candyOptions=player.hand.map((id,handIndex)=>({id,handIndex,card:allCards.find(card=>card.id===id)})).filter(item=>item.card&&item.card.category==="グッズ"&&/^(ふしぎなアメ|rare candy)$/i.test(String(item.card.name||"").trim()));
        const canCandyEvolve=(baseId,used)=>{const base=allCards.find(card=>card.id===baseId);return player.turnsTaken>=2&&!used&&base?.category==="ポケモン"&&(/たね|basic/i.test(String(base.stage||""))||String(base.stage||"").toLocaleLowerCase("ja")==="basic");};
        const candyEvolutionButtons=(target,baseId,used,benchIndex=null)=>candyOptions.flatMap(candy=>evolutionOptions.filter(item=>isEvolutionStage(item.card,2)&&canCandyEvolve(baseId,used)&&(()=>{const stage1=allCards.find(card=>card.category==="ポケモン"&&isEvolutionStage(card,1)&&sameCardName(card.name,item.card.evolves_from));return sameCardName(item.card.evolves_from,allCards.find(card=>card.id===baseId)?.name)||!!(stage1&&sameCardName(stage1.evolves_from,allCards.find(card=>card.id===baseId)?.name));})()).map(item=>"<button class=\"subtle-button\" data-rare-candy-target=\""+target+"\" data-candy-index=\""+candy.handIndex+"\" data-evolution-index=\""+item.handIndex+"\" "+(benchIndex===null?"":"data-bench-index=\""+benchIndex+"\"")+" data-player-index=\""+index+"\">ふしぎなアメ："+escapeHtml(item.card.name)+"に進化</button>")).join("");
        const activeEvolutionButtons=evolutionOptions.filter(item=>canEvolveBase(player.active,player.evolvedThisTurn||player.activePlayedThisTurn)&&sameCardName(item.card.evolves_from,activeCard?.name)).map(item=>"<button class=\"subtle-button\" data-evolve-target=\"active\" data-hand-index=\""+item.handIndex+"\" data-player-index=\""+index+"\">"+escapeHtml(item.card.name)+"に進化</button>").join("");
        const activeCandyButtons=candyEvolutionButtons("active",player.active,player.evolvedThisTurn||player.activePlayedThisTurn);
        const attacksHtml=(activeCard?.attacks||[]).map((attack,attackIndex)=>{
          const cost=attackCost(attack),payable=canPayAttack(player,attack);
          const disabled=!isCurrent||player.attackUsedThisTurn||player.cannotAttackTurn===match.turn||player.opponentAttackFailsTurn===match.turn||!payable||activeConditions.asleep||activeConditions.paralyzed;
          return "<button class=\"subtle-button\" data-attack-index=\""+attackIndex+"\" data-player-index=\""+index+"\" "+(disabled?"disabled":"")+">"+escapeHtml(attack.name)+"（"+escapeHtml(cost.join("・")||"コストなし")+"／"+escapeHtml(attack.damage||"効果")+")</button>";
        }).join("");
        const benchHtml=player.bench.length?player.bench.map((id,i)=>{const benchCard=allCards.find(card=>card.id===id),benchAbility=benchCard?.abilities?.find(item=>item&&item.name),abilityButton=isCurrent&&benchAbility&&!player.benchAbilityUsedThisTurn?.[i]?"<button class=\"subtle-button\" data-use-bench-ability=\""+index+"\" data-bench-index=\""+i+"\">特性「"+escapeHtml(benchAbility.name)+"」を使う</button>":"";return "<span class=\"battle-hand-card\">"+escapeHtml(cardLabel(id))+"（"+player.benchEnergy[i].length+"エネ／ダメージ："+(player.benchDamage?.[i]||0)+ "）</span>"+abilityButton+(canAttach?"<button class=\"subtle-button\" data-energy-target=\"bench\" data-bench-index=\""+i+"\" data-player-index=\""+index+"\">"+player.energyZone.available+"をつける</button>":"")+(canRetreat?"<button class=\"subtle-button\" data-retreat-index=\""+i+"\" data-player-index=\""+index+"\">ここに交代</button>":"");}).join(""):"<span class='muted'>なし</span>";
        const benchEvolutionButtons=player.bench.map((id,i)=>evolutionOptions.filter(item=>canEvolveBase(id,player.benchEvolvedThisTurn?.[i]||player.benchPlayedThisTurn?.[i])&&sameCardName(item.card.evolves_from,allCards.find(card=>card.id===id)?.name)).map(item=>"<button class=\"subtle-button\" data-evolve-target=\"bench\" data-bench-index=\""+i+"\" data-hand-index=\""+item.handIndex+"\" data-player-index=\""+index+"\">"+escapeHtml(allCards.find(card=>card.id===id)?.name||"ベンチ")+"を"+escapeHtml(item.card.name)+"に進化</button>").join("")+candyEvolutionButtons("bench",id,player.benchEvolvedThisTurn?.[i]||player.benchPlayedThisTurn?.[i],i)).join("");
        return "<div class=\"battle-player-state\"><h3>CPU "+(index+1)+"："+escapeHtml(player.deckName)+(isCurrent?"（行動中）":"")+"</h3><p>山札："+player.deck.length+"枚　手札："+player.hand.length+"枚　引き直し："+player.mulligans+"回</p><p class=\"muted\">設定エネルギー："+(player.energyTypes.length?player.energyTypes.join("・"):"未設定")+" ／ エネルギーゾーン："+(player.energyZone.available||"なし")+"（次回："+(player.energyZone.next||"なし")+"）</p><div class=\"battle-placement\"><div><strong>バトル場</strong><span class=\"battle-hand-card battle-active-card\">"+escapeHtml(cardLabel(player.active))+"</span><p>エネルギー："+player.activeEnergy.length+"個（"+player.activeEnergy.join("・")+"）</p><p>受けているダメージ："+player.activeDamage+"（HP："+(activeCard?.health??activeCard?.hp??"不明")+"）</p>"+(Object.entries(activeConditions).filter(([,on])=>on).length?"<p class=\"card-stats\">状態異常："+Object.entries(activeConditions).filter(([,on])=>on).map(([key])=>({poisoned:"どく",burned:"やけど",asleep:"ねむり",paralyzed:"マヒ",confused:"こんらん"}[key])).join("・")+"</p>":"<p class=\"card-stats\">状態異常：なし</p>")+abilityButton+activeButton+retreatButton+activeEvolutionButtons+activeCandyButtons+benchEvolutionButtons+stadiumEffectButton+"<div class=\"battle-attack-options\"><strong>ワザ</strong>"+(attacksHtml||"<p class=\"muted\">登録されたワザがありません。</p>")+(player.attackUsedThisTurn?"<p class=\"muted\">このターンは攻撃済みです。</p>":"")+"</div></div><div><strong>ベンチ（"+player.bench.length+"/3）</strong><div class=\"battle-hand\">"+benchHtml+"</div></div></div><p><strong>手札</strong></p><div class=\"battle-hand\">"+player.hand.map((id,handIndex)=>{const card=allCards.find(item=>item.id===id);const isBasic=card&&card.category==="ポケモン"&&(/たね|basic/i.test(String(card.stage||""))||String(card.stage||"").toLocaleLowerCase("ja")==="basic");const isTrainer=card&&(card.category==="グッズ"||card.category==="サポート");const isStadium=card?.category==="スタジアム";const isCandy=isTrainer&&/^(ふしぎなアメ|rare candy)$/i.test(String(card.name||"").trim());const canUseStadium=isCurrent&&isStadium&&!player.stadiumPlayedThisTurn;const canUseTrainer=isCurrent&&isTrainer&&!isCandy&&player.cannotPlayTrainerTurn!==match.turn&&(card.category!=="サポート"||(!player.supporterUsedThisTurn&&player.cannotPlaySupporterTurn!==match.turn))&&(card.category!=="グッズ"||player.cannotPlayItemTurn!==match.turn);return "<span class=\"battle-hand-card\">"+escapeHtml(cardLabel(id))+"</span>"+(isCurrent&&isBasic&&player.bench.length<3?"<button class=\"subtle-button\" data-play-basic-index=\""+handIndex+"\" data-player-index=\""+index+"\">ベンチに出す</button>":"")+(canUseTrainer?"<button class=\"subtle-button\" data-play-trainer-index=\""+handIndex+"\" data-player-index=\""+index+"\">"+(card.category==="サポート"?"サポートを使う":"グッズを使う")+"</button>":"")+(canUseStadium?"<button class=\"subtle-button\" data-play-stadium-index=\""+handIndex+"\" data-player-index=\""+index+"\">スタジアムを出す</button>":"");}).join("")+"</div><p class=\"muted\">ポイント："+player.points+"</p></div>";
      }).join("")+"<div class=\"battle-actions\"><button id=\"battle-auto-turn\" class=\"primary-button\" "+(match.status==="finished"?"disabled":"")+">このCPUの自動行動</button><button id=\"battle-next-turn\" class=\"subtle-button\" "+(match.status==="finished"?"disabled":"")+">ターン終了・次のCPUへ</button></div>"+(match.status==="finished"?"<p class=\"deck-ready\">対戦終了：CPU "+((match.winner??0)+1)+"の勝利</p>":"")+"<h3>対戦ログ</h3><ol class=\"battle-log\">"+match.log.slice(-12).map(line=>"<li>"+escapeHtml(line)+"</li>").join("")+"</ol><p class=\"data-note\">エネルギー生成・手動付与・にげる（1ターン1回、必要エネルギーをトラッシュ）・ワザのコスト判定・弱点（+20）・きぜつ・ポイント計算を実装しています。抵抗力はありません。グッズ・サポートは使用後にトラッシュされます。単純なドロー・回復・ポケモンサーチ・エネルギー操作・ポケモン入れ替えに加え、一部の条件文（exの有無、場のポケモン数・指定ポケモンの有無、バトル場のダメージ有無）を評価します。未対応の効果はログに表示して処理しません。サポートは自分の番に1枚までです。ワザの条件付き追加ダメージ（ex条件・ダメージ有無・場のポケモン数）を一部処理し、対応する条件のand結合と一部のコイントス追加ダメージも計算します。未対応の条件文・ワザ効果は自動処理しません。特性はドロー・回復・エネルギー操作・相手へのダメージに加え、一部条件付き効果と、ドロー＋回復を文章の順番にかかわらず処理する複合効果に対応しています。その他の複合効果・常時型特性・CPUの自動判断は未対応です。</p>";
      board.querySelectorAll("[data-use-stadium]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.useStadium),player=match.players[playerIndex];
        const stadium=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
        const effect=String(stadium?.effect||"").toLowerCase();
        if(playerIndex!==match.currentPlayer||!stadium||player.stadiumEffectUsedThisTurn||!/once during each player's turn/i.test(effect))return;
        const randomTake=(predicate,label)=>{
          const candidates=player.deck.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>predicate(x.card));
          if(!candidates.length){match.log.push("スタジアム効果："+label+"：山札に対象カードがありませんでした。");return;}
          const chosen=candidates[Math.floor(Math.random()*candidates.length)];player.deck.splice(chosen.index,1);player.hand.push(chosen.id);
          match.log.push("スタジアム効果："+chosen.card.name+"を手札に加えました。");
        };
        if(/flip a coin\. if heads, that player puts a random pok[eé]mon from their deck into their hand/i.test(effect)){
          const heads=Math.random()<0.5;match.log.push("スタジアム効果：コイントス"+(heads?"オモテ":"ウラ")+"。");if(heads)randomTake(c=>c?.category==="ポケモン","ポケモンを手札に");
        }else if(/put a random basic \[ g \] pok[eé]mon from their deck into their hand/i.test(effect)){
          randomTake(c=>c?.category==="ポケモン"&&/たね|basic/i.test(String(c.stage||""))&&jaType(c.element)==="草","草のたねポケモンを手札に");
        }else if(/shuffle a basic pok[eé]mon from their hand into their deck\. if they do, they draw a card/i.test(effect)){
          const choices=player.hand.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>x.card?.category==="ポケモン"&&/たね|basic/i.test(String(x.card.stage||"")));
          if(choices.length){const chosen=choices[Math.floor(Math.random()*choices.length)];player.hand.splice(chosen.index,1);player.deck.push(chosen.id);for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}drawOne(player);}
        }else if(/choose a card in your hand and switch it with a random pok[eé]mon tool card in your deck/i.test(effect)){
          const tools=player.deck.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>x.card?.category==="ポケモンのどうぐ");
          if(tools.length&&player.hand.length){const handIndex=Math.floor(Math.random()*player.hand.length),tool=tools[Math.floor(Math.random()*tools.length)],old=player.hand[handIndex];player.hand[handIndex]=tool.id;player.deck.splice(tool.index,1);player.deck.push(old);for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}match.log.push("スタジアム効果：手札のカードをポケモンのどうぐと交換しました。");}
        }else if(/flip 3 coins\. if all of them are heads, that player draws cards until they have 7 cards in their hand/i.test(effect)){
          let heads=0;for(let i=0;i<3;i++)if(Math.random()<0.5)heads++;match.log.push("スタジアム効果：3回のコイントスでオモテ"+heads+"回。");if(heads===3)while(player.hand.length<7&&player.deck.length)drawOne(player);
        }else if(/flip a coin\. if heads, draw a card/i.test(effect)){
          const heads=Math.random()<0.5;match.log.push("スタジアム効果：コイントス"+(heads?"オモテ":"ウラ")+"。");if(heads)drawOne(player);
        }else if(/discard the energy that has been generated in their energy zone/i.test(effect)){
          if(player.energyZone.available!==null){player.energyZone.available=null;if(player.energyZone.next!==null){player.energyZone.available=player.energyZone.next;player.energyZone.next=player.energyTypes.length?player.energyTypes[Math.floor(Math.random()*player.energyTypes.length)]:null;}match.log.push("スタジアム効果：エネルギーゾーンのエネルギーを入れ替えました。");}
        }
        player.stadiumEffectUsedThisTurn=true;
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-play-stadium-index]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex],handIndex=Number(button.dataset.playStadiumIndex);
        const id=player?.hand?.[handIndex],card=allCards.find(c=>c.id===id);
        if(playerIndex!==match.currentPlayer||card?.category!=="スタジアム"||player.stadiumPlayedThisTurn)return;
        if(match.stadium){const previous=match.players[match.stadium.ownerIndex];if(previous)previous.discard.push(match.stadium.id);}
        player.hand.splice(handIndex,1);match.stadium={id,ownerIndex:playerIndex};player.stadiumPlayedThisTurn=true;
        match.log.push(player.deckName+"："+card.name+"をスタジアムに出しました。");
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-play-trainer-index]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex];
        const handIndex=Number(button.dataset.playTrainerIndex),cardId=player?.hand?.[handIndex],card=allCards.find(item=>item.id===cardId);
        if(playerIndex!==match.currentPlayer||!card||!["グッズ","サポート"].includes(card.category))return;
        if(card.category==="グッズ"&&player.cannotPlayItemTurn===match.turn)return;
        if(card.category==="サポート"&&player.cannotPlaySupporterTurn===match.turn)return;
        if(player.cannotPlayTrainerTurn===match.turn)return;
        const isSupporter=card.category==="サポート";
        if(isSupporter&&player.supporterUsedThisTurn)return;
        if(/^(ふしぎなアメ|rare candy)$/i.test(String(card.name||"").trim()))return;
        player.hand.splice(handIndex,1);
        if(isSupporter)player.supporterUsedThisTurn=true;
        let effect=String(card.effect||"").trim().replace(/\[\s*([A-Z])\s*\]/g,"[$1]");
        match.log.push(player.deckName+"："+card.name+(isSupporter?"（サポート）":"（グッズ）")+"を使用しました。");
        let effectHandled=false;
        // 条件文を評価してから、後続の効果処理へ渡す。
        const conditional=effect.match(/^if[ ]+(.+?),[ ]*(.+)$/i);
        if(conditional){
          const conditionText=conditional[1].trim();
          const actionText=conditional[2].trim();
          const opponent=match.players[1-playerIndex];
          const getCard=id=>allCards.find(item=>item.id===id);
          const inPlay=p=>[p?.active,...(p?.bench||[])].filter(Boolean).map(getCard).filter(Boolean);
          const isEx=c=>!!(c?.ex||c?.mega||/(?:\\bex\\b|ＥＸ|メガ)/i.test(String(c?.name||"")));
          const checkOneCondition=raw=>{
            const c=raw.trim().replace(/[.]$/,"").toLowerCase();
            let m;
            if((m=c.match(/^(your|your opponent's) active pok[eé]mon is a pok[eé]mon ex$/i))){
              const p=m[1].startsWith("your opponent")?opponent:player;
              return !!p?.active&&isEx(getCard(p.active));
            }
            if((m=c.match(/^(you|your opponent) have ([0-9]+) or more pok[eé]mon in play$/i))){
              const p=m[1]==="you"?player:opponent;
              return inPlay(p).length>=Number(m[2]);
            }
            if((m=c.match(/^(you|your opponent) have (.+) in play$/i))){
              const p=m[1]==="you"?player:opponent;
              const wanted=m[2].replace(/^a[n]?[ ]+/,"").replace(/[ ]+pok[eé]mon$/,"").trim();
              return inPlay(p).some(x=>String(x.name||"").toLowerCase()===wanted);
            }
            if((m=c.match(/^(your|your opponent's) active pok[eé]mon (has damage on it|has no damage on it)$/i))){
              const p=m[1].startsWith("your opponent")?opponent:player;
              const damaged=(Number(p?.activeDamage)||0)>0;
              return m[2]==="has damage on it"?damaged:!damaged;
            }
            return null;
          };
          const clauses=conditionText.split(/[ ]+and[ ]+/i);
          const results=clauses.map(checkOneCondition);
          if(results.every(value=>value!==null)){
            if(results.every(Boolean)){
              effect=actionText;
              match.log.push("カード効果：条件を満たしたため、効果を処理します。");
            }else{
              effect="";
              effectHandled=true;
              match.log.push("カード効果：条件を満たしていないため、追加効果は発動しませんでした。");
            }
          }
        }
        // 実在カードのタイプ指定回復・特殊状態回復効果。
        const waterEnergyHeal=effect.match(/^heal 40 damage from each of your pok[eé]mon that has any \[W\] energy attached\.?$/i);
        const healAndClear=effect.match(/^heal (30|10) damage from 1 of your pok[eé]mon, and it recovers from all special conditions\.?$/i);
        const healActiveRemoveRandom=effect.match(/^heal 10 damage and remove a random special condition from your active pok[eé]mon\.?$/i);
        const healNamedMiltank=effect.match(/^heal 60 damage from 1 of your miltank, and it recovers from being asleep, paralyzed, and confused\.?$/i);
        if(waterEnergyHeal){
          const targets=[{id:player.active,damage:Number(player.activeDamage)||0,energy:player.activeEnergy||[],set:v=>player.activeDamage=v},...(player.bench||[]).map((id,index)=>({id,damage:Number(player.benchDamage?.[index])||0,energy:player.benchEnergy?.[index]||[],set:v=>player.benchDamage[index]=v}))].filter(x=>x.energy.includes("水"));
          let healed=0;
          targets.forEach(x=>{const after=Math.max(0,x.damage-40);healed+=x.damage-after;x.set(after);});
          match.log.push("カード効果：水エネルギーが付いているポケモンのダメージを合計"+healed+"回復しました。");
          effectHandled=true;
        }else if(healAndClear){
          const amount=Number(healAndClear[1]);
          const targets=[{id:player.active,damage:Number(player.activeDamage)||0,set:v=>player.activeDamage=v,active:true},...(player.bench||[]).map((id,index)=>({id,damage:Number(player.benchDamage?.[index])||0,set:v=>player.benchDamage[index]=v,active:false}))].filter(x=>x.damage>0).sort((a,b)=>b.damage-a.damage);
          if(targets.length){
            const target=targets[0],after=Math.max(0,target.damage-amount);
            target.set(after);
            if(target.active)player.activeConditions=emptyConditions();
            match.log.push("カード効果："+cardLabel(target.id)+"のダメージを"+(target.damage-after)+"回復しました。"+(target.active?"特殊状態もすべて回復しました。":""));
          }else match.log.push("カード効果：回復できるダメージがありませんでした。");
          effectHandled=true;
        }else if(healActiveRemoveRandom){
          const before=Number(player.activeDamage)||0;
          player.activeDamage=Math.max(0,before-10);
          const conditions=ensureConditions(player);
          const present=Object.keys(conditions).filter(key=>conditions[key]);
          let removed="";
          if(present.length){const key=present[Math.floor(Math.random()*present.length)];conditions[key]=false;removed=key;}
          match.log.push("カード効果：バトル場のダメージを"+(before-player.activeDamage)+"回復し、特殊状態"+(removed?"を1つ回復しました。":"はありませんでした。"));
          effectHandled=true;
        }else if(healNamedMiltank){
          const targets=[{id:player.active,damage:Number(player.activeDamage)||0,set:v=>player.activeDamage=v,active:true},...(player.bench||[]).map((id,index)=>({id,damage:Number(player.benchDamage?.[index])||0,set:v=>player.benchDamage[index]=v,active:false}))].filter(x=>String(allCards.find(c=>c.id===x.id)?.name||"").toLowerCase()==="miltank"&&x.damage>0).sort((a,b)=>b.damage-a.damage);
          if(targets.length){
            const target=targets[0],after=Math.max(0,target.damage-60);target.set(after);
            if(target.active){const state=ensureConditions(player);state.asleep=false;state.paralyzed=false;state.confused=false;}
            match.log.push("カード効果：ミルタンクのダメージを"+(target.damage-after)+"回復しました。"+(target.active?"ねむり・マヒ・こんらんも回復しました。":""));
          }else match.log.push("カード効果：回復できるミルタンクがいませんでした。");
          effectHandled=true;
        }
        // 実在カードのコイントス連続処理：ウラが出るまで相手のエネルギーをトラッシュ。
        const repeatedEnergyDiscard=/^flip a coin until you get tails\. for each heads, discard a random energy from your opponent's active pok[eé]mon\.?$/i.test(effect);
        if(repeatedEnergyDiscard){
          const target=match.players[1-playerIndex],energies=target.activeEnergy||[];
          let heads=0,discarded=0,flips=0;
          while(flips<20&&Math.random()<0.5){heads++;flips++;if(energies.length){const index=Math.floor(Math.random()*energies.length);const [type]=energies.splice(index,1);target.discard.push("エネルギー:"+type);discarded++;}} 
          if(flips<20)flips++;
          match.log.push("カード効果：コイントス"+flips+"回（オモテ"+heads+"回）。相手のバトル場からエネルギーを"+discarded+"個トラッシュしました。");
          effectHandled=true;
        }
        // 条件を満たした場合は、後続の効果文を通常の効果処理へ渡す。
        const drawMatch=effect.match(/^draw[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?\.?$/i);
        if(drawMatch){
          const drawCount=({a:1,one:1,two:2,three:3,four:4,five:5})[drawMatch[1].toLowerCase()]||Number(drawMatch[1]);
          if(Number.isInteger(drawCount)&&drawCount>0&&drawCount<=5){
            let drawn=0;
            for(let i=0;i<drawCount;i++){if(!player.deck.length)break;player.hand.push(player.deck.shift());drawn++;}
            match.log.push("カード効果：山札から"+drawn+"枚引きました。"+(drawn<drawCount?"（山札切れ）":""));
            effectHandled=true;
          }
        }
        // 自分のバトル場の回復だけを対象にする。
        const healMatch=effect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+your active pok[eé]mon\.?$/i);
        if(healMatch){
          const heal=Math.max(0,Number(healMatch[1]));
          const before=Math.max(0,Number(player.activeDamage)||0);
          player.activeDamage=Math.max(0,before-heal);
          match.log.push("カード効果：バトル場の"+cardLabel(player.active)+"のダメージを"+(before-player.activeDamage)+"回復しました。");
          effectHandled=true;
        }
        // 自分のポケモン1匹を選ぶ回復。CPUシミュレーションでは回復量が最大になる対象を選ぶ。
        const healOne=effect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+1[ ]+of[ ]+your[ ]+pok[eé]mon\.?$/i);
        const healEach=effect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+each[ ]+of[ ]+your[ ]+pok[eé]mon\.?$/i);
        const healAll=effect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+all[ ]+of[ ]+your[ ]+pok[eé]mon\.?$/i);
        if(healOne||healEach||healAll){
          const amount=Number((healOne||healEach||healAll)[1]);
          const targets=[{label:"バトル場の"+cardLabel(player.active),get:()=>player.activeDamage||0,set:v=>player.activeDamage=v}];
          (player.bench||[]).forEach((id,i)=>targets.push({label:"ベンチの"+cardLabel(id),get:()=>player.benchDamage?.[i]||0,set:v=>{player.benchDamage=player.benchDamage||player.bench.map(()=>0);player.benchDamage[i]=v;}}));
          const selected=healOne?targets.filter(x=>x.get()>0).sort((a,b)=>b.get()-a.get()).slice(0,1):targets;
          let healed=0;
          selected.forEach(target=>{const before=target.get(),after=Math.max(0,before-amount);target.set(after);healed+=before-after;});
          match.log.push("カード効果："+(healOne?"ポケモン1匹":healEach||healAll?"自分のポケモン全員":"")+"のダメージを合計"+healed+"回復しました。");
          effectHandled=true;
        }
        // 手札が指定枚数になるまで引く。
        const drawUntil=effect.match(/^draw[ ]+cards[ ]+until[ ]+you[ ]+have[ ]+([0-9]+)[ ]+cards?[ ]+in[ ]+your[ ]+hand\.?$/i);
        if(drawUntil){
          const target=Math.max(0,Math.min(20,Number(drawUntil[1])));
          let drawn=0;
          while(player.hand.length<target&&player.deck.length){player.hand.push(player.deck.shift());drawn++;}
          match.log.push("カード効果：手札が"+player.hand.length+"枚になるまで引きました（"+drawn+"枚）。");
          effectHandled=true;
        }
        // 手札を山札に戻してから指定枚数を引く。
        const shuffleDraw=effect.match(/^shuffle[ ]+your[ ]+hand[ ]+into[ ]+your[ ]+deck[.]?[ ]+draw[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?\.?$/i);
        if(shuffleDraw){
          player.deck.push(...player.hand);
          player.hand=[];
          for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}
          const count=({a:1,one:1,two:2,three:3,four:4,five:5})[shuffleDraw[1].toLowerCase()]||Number(shuffleDraw[1]);
          let drawn=0;for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());drawn++;}
          match.log.push("カード効果：手札を山札に戻してシャッフルし、"+drawn+"枚引きました。");
          effectHandled=true;
        }
        // 手札からランダムにカードをトラッシュする効果。
        const discardOpponentRandom=/^(?:your opponent discards|discard) (?:a|one|1) random card from (?:your opponent's|their) hand\.?$/i.test(effect);
        const discardOwnRandom=effect.match(/^discard (?:a|one|1) random card from your hand[.]? (?:then,? )?draw (a|one|two|three|four|five|[0-9]+) cards?\.?$/i);
        if(discardOpponentRandom){
          const target=match.players[1-playerIndex];
          if(target?.hand?.length){
            const index=Math.floor(Math.random()*target.hand.length);
            const [discarded]=target.hand.splice(index,1);
            target.discard.push(discarded);
            match.log.push("カード効果：相手の手札からランダムに1枚をトラッシュしました。");
          }else{
            match.log.push("カード効果：相手の手札が空のため、トラッシュできませんでした。");
          }
          effectHandled=true;
        }else if(discardOwnRandom){
          if(player.hand.length){
            const index=Math.floor(Math.random()*player.hand.length);
            const [discarded]=player.hand.splice(index,1);
            player.discard.push(discarded);
            const count=({a:1,one:1,two:2,three:3,four:4,five:5})[discardOwnRandom[1].toLowerCase()]||Number(discardOwnRandom[1]);
            let drawn=0;
            for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());drawn++;}
            match.log.push("カード効果：手札1枚をトラッシュし、"+drawn+"枚引きました。");
          }else{
            match.log.push("カード効果：手札が空のため、カードをトラッシュできませんでした。");
          }
          effectHandled=true;
        }
        // 実在カードのトラッシュ関連効果だけを個別に処理する。
        const randomBasicRecovery=/^put 1 random basic pok[eé]mon from your discard pile into your hand\.?$/i.test(effect);
        const randomWaterRecovery=/^put a random basic \[ w \] pok[eé]mon from your discard pile into your hand\.?$/i.test(effect);
        const opponentItemRecovery=/^put a random item card, except any team rocket's thieving machine, from your opponent's discard pile into your hand\.?$/i.test(effect);
        const fisherRecovery=effect.match(/^flip 3 coins\. for each heads, a \[ w \] pok[eé]mon is chosen at random from your discard pile and put into your hand\.?$/i);
        const pokemonFlute=/^put a basic pok[eé]mon from your opponent's discard pile onto their bench\.?$/i.test(effect);
        if(randomBasicRecovery||randomWaterRecovery||opponentItemRecovery||fisherRecovery){
          const source=opponentItemRecovery?match.players[1-playerIndex]:player;
          const candidates=source.discard.map((id,index)=>({id,index,card:allCards.find(item=>item.id===id)})).filter(item=>{
            if(!item.card)return false;
            if(opponentItemRecovery)return item.card.category==="グッズ"&&!/team rocket's thieving machine/i.test(String(item.card.name||""));
            if(randomBasicRecovery)return item.card.category==="ポケモン"&&/たね|basic/i.test(String(item.card.stage||""));
            if(randomWaterRecovery)return item.card.category==="ポケモン"&&item.card.element==="水"&&/たね|basic/i.test(String(item.card.stage||""));
            return item.card.category==="ポケモン"&&item.card.element==="水";
          });
          const count=fisherRecovery?Array.from({length:3},()=>Math.random()<0.5?1:0).reduce((x,y)=>x+y,0):1;
          let recovered=0;
          for(let n=0;n<count&&candidates.length;n++){
            const pick=Math.floor(Math.random()*candidates.length);
            const chosen=candidates.splice(pick,1)[0];
            source.discard.splice(source.discard.indexOf(chosen.id),1);
            player.hand.push(chosen.id);
            recovered++;
          }
          match.log.push("カード効果：トラッシュから"+recovered+"枚を手札に加えました。");
          effectHandled=true;
        }else if(pokemonFlute){
          const target=match.players[1-playerIndex];
          const candidates=target.discard.map(id=>({id,card:allCards.find(item=>item.id===id)})).filter(item=>item.card?.category==="ポケモン"&&/たね|basic/i.test(String(item.card.stage||"")));
          if(target.bench.length<3&&candidates.length){
            const chosen=candidates[Math.floor(Math.random()*candidates.length)];
            target.discard.splice(target.discard.indexOf(chosen.id),1);
            target.bench.push(chosen.id);
            target.benchEnergy.push([]);target.benchDamage.push(0);target.benchStacks.push([]);
            target.benchEvolvedThisTurn.push(false);target.benchPlayedThisTurn.push(false);target.benchAbilityUsedThisTurn.push(false);
            match.log.push("カード効果：相手のトラッシュから"+chosen.card.name+"を相手のベンチに出しました。");
          }else{
            match.log.push("カード効果：相手のベンチに空きがないか、対象のたねポケモンがありませんでした。");
          }
          effectHandled=true;
        }
        // 実在カードの単純な山札サーチ効果。
        const basicSearch=/^(?:put (?:a|1) random basic pok[eé]mon from your deck into your hand|search your deck for a basic pok[eé]mon and put it into your hand(?:[.] then, shuffle your deck)?)\.?$/i.test(effect);
        const lowHpBasics=effect.match(/^put 2 random basic pok[eé]mon with 50 hp or less from your deck into your hand\.?$/i);
        const megaSearch=/^put a random mega evolution pok[eé]mon ex from your deck into your hand\.?$/i.test(effect);
        const stadiumSearch=/^put a random stadium card from your deck into your hand\.?$/i.test(effect);
        const pokemonSearch=/^search your deck for a pok[eé]mon and put it into your hand(?:[.] then, shuffle your deck)?[.]?$/i.test(effect);
        if(basicSearch||lowHpBasics||megaSearch||stadiumSearch||pokemonSearch){
          const candidates=player.deck.map(id=>({id,card:allCards.find(item=>item.id===id)})).filter(item=>{
            const c=item.card;
            if(!c)return false;
            if(stadiumSearch)return c.category==="スタジアム";
            if(megaSearch)return c.category==="ポケモン"&&!!c.mega&&!!c.ex;
            if(lowHpBasics)return c.category==="ポケモン"&&/たね|basic/i.test(String(c.stage||""))&&Number(c.hp||c.health||0)<=50;
            if(basicSearch)return c.category==="ポケモン"&&/たね|basic/i.test(String(c.stage||""));
            return c.category==="ポケモン";
          });
          const wanted=lowHpBasics?2:1;
          let found=0;
          for(let n=0;n<wanted&&candidates.length;n++){
            const chosenIndex=Math.floor(Math.random()*candidates.length);
            const chosen=candidates.splice(chosenIndex,1)[0];
            const deckIndex=player.deck.indexOf(chosen.id);
            if(deckIndex>=0){player.deck.splice(deckIndex,1);player.hand.push(chosen.id);found++;}
          }
          match.log.push("カード効果：山札から"+found+"枚を手札に加えました。"+(found<wanted?"（条件に合うカードが不足）":""));
          for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}
          effectHandled=true;
        }
        // エネルギーゾーン／トラッシュから、指定タイプのエネルギーを付与する単純な効果。
        const energyTypeByCode={G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼"};
        const zoneEnergy=effect.match(/^attach a \[([GRWLPFDM])\] energy from your energy zone to your (active pok[eé]mon|1 of your benched \[[GRWLPFDM]\] pok[eé]mon)\.?$/i);
        const discardEnergy=effect.match(/^attach a \[([GRWLPFDM])\] energy from your discard pile to your active pok[eé]mon\.?$/i);
        if(zoneEnergy){
          const energyType=energyTypeByCode[zoneEnergy[1].toUpperCase()];
          const available=player.energyZone?.available;
          if(available!==energyType){
            match.log.push("カード効果：エネルギーゾーンに指定された"+energyType+"エネルギーがないため、付与できませんでした。");
            effectHandled=true;
          }else if(zoneEnergy[2].toLowerCase().includes("active")){
            player.activeEnergy=player.activeEnergy||[];
            player.activeEnergy.push(energyType);
            player.energyZone.available=null;
            match.log.push("カード効果："+energyType+"エネルギーをバトル場の"+cardLabel(player.active)+"につけました。");
            effectHandled=true;
          }else{
            const requiredType=energyTypeByCode[zoneEnergy[2].match(/\[([GRWLPFDM])\]/i)?.[1]?.toUpperCase()||""];
            const candidates=player.bench.map((id,index)=>({id,index,card:allCards.find(item=>item.id===id)}))
              .filter(item=>item.card&&jaType(item.card.element)===requiredType);
            if(candidates.length){
              const target=candidates[Math.floor(Math.random()*candidates.length)];
              player.benchEnergy[target.index]=player.benchEnergy[target.index]||[];
              player.benchEnergy[target.index].push(energyType);
              player.energyZone.available=null;
              match.log.push("カード効果："+energyType+"エネルギーをベンチの"+cardLabel(target.id)+"につけました。");
            }else{
              match.log.push("カード効果：指定タイプのベンチポケモンがいないため、エネルギーをつけられませんでした。");
            }
            effectHandled=true;
          }
        }else if(discardEnergy){
          const energyType=energyTypeByCode[discardEnergy[1].toUpperCase()];
          const discardIndex=(player.discard||[]).findIndex(item=>item==="エネルギー:"+energyType);
          if(discardIndex>=0){
            player.discard.splice(discardIndex,1);
            player.activeEnergy=player.activeEnergy||[];
            player.activeEnergy.push(energyType);
            match.log.push("カード効果：トラッシュから"+energyType+"エネルギーをバトル場の"+cardLabel(player.active)+"につけました。");
          }else{
            match.log.push("カード効果：トラッシュに指定された"+energyType+"エネルギーがありませんでした。");
          }
          effectHandled=true;
        }
        // 自分のバトル場のエネルギーをトラッシュする単純な効果。
        const discardOwnEnergy=effect.match(/^discard (all|an?|one) energy from your active pok[eé]mon\.?$/i);
        if(discardOwnEnergy){
          const energies=player.activeEnergy||[];
          const count=discardOwnEnergy[1].toLowerCase()==="all"?energies.length:Math.min(1,energies.length);
          const removed=energies.splice(0,count);
          player.discard.push(...removed.map(type=>"エネルギー:"+type));
          match.log.push("カード効果：バトル場の"+cardLabel(player.active)+"からエネルギー"+removed.length+"個をトラッシュしました。");
          effectHandled=true;
        }
        // 入れ替え先の選択を要求しない単純な入れ替え効果は、候補からランダムに選ぶ。
        const switchOwn=/^switch your active pok[eé]mon with 1 of your benched pok[eé]mon\.?$/i.test(effect);
        const switchOpponent=/^switch your opponent's active pok[eé]mon with 1 of their benched pok[eé]mon\.?$/i.test(effect);
        if(switchOwn||switchOpponent){
          const targetPlayer=switchOpponent?match.players[1-playerIndex]:player;
          if(targetPlayer?.bench?.length){
            const index=Math.floor(Math.random()*targetPlayer.bench.length);
            const nextActive=targetPlayer.bench.splice(index,1)[0];
            const nextEnergy=(targetPlayer.benchEnergy||[]).splice(index,1)[0]||[];
            const nextDamage=(targetPlayer.benchDamage||[]).splice(index,1)[0]||0;
            const nextStack=(targetPlayer.benchStacks||[]).splice(index,1)[0]||[];
            const nextEvolved=(targetPlayer.benchEvolvedThisTurn||[]).splice(index,1)[0]||false;
            const nextPlayed=(targetPlayer.benchPlayedThisTurn||[]).splice(index,1)[0]||false;
            targetPlayer.benchAbilityUsedThisTurn=targetPlayer.benchAbilityUsedThisTurn||targetPlayer.bench.map(()=>false);
            const nextAbilityUsed=targetPlayer.benchAbilityUsedThisTurn.splice(index,1)[0]||false;
            targetPlayer.bench.push(targetPlayer.active);
            targetPlayer.benchEnergy.push(targetPlayer.activeEnergy||[]);
            targetPlayer.benchDamage.push(targetPlayer.activeDamage||0);
            targetPlayer.benchStacks.push(targetPlayer.activeStack||[]);
            targetPlayer.benchEvolvedThisTurn.push(targetPlayer.evolvedThisTurn||false);
            targetPlayer.benchPlayedThisTurn.push(targetPlayer.activePlayedThisTurn||false);
            targetPlayer.benchAbilityUsedThisTurn.push(targetPlayer.activeAbilityUsedThisTurn||false);
            targetPlayer.activeAbilityUsedThisTurn=nextAbilityUsed;
            targetPlayer.active=nextActive;
            targetPlayer.activeEnergy=nextEnergy;
            targetPlayer.activeDamage=nextDamage;
            targetPlayer.activeStack=nextStack;
            targetPlayer.evolvedThisTurn=nextEvolved;
            targetPlayer.activePlayedThisTurn=nextPlayed;
            match.log.push("カード効果："+(switchOpponent?"相手":"自分")+"のバトル場を"+cardLabel(nextActive)+"に入れ替えました。");
          }else{
            match.log.push("カード効果：入れ替え先のベンチポケモンがいませんでした。");
          }
          effectHandled=true;
        }
        // バトル場のポケモンを手札／山札へ戻す効果。進化前カードもまとめ、ベンチから後任を出す。
        const returnActive=effect.match(/^(?:put|return) (your active pok[eé]mon|your opponent's active pok[eé]mon)(?: and all cards attached to it)? into (your|their) (hand|deck)\.?$/i);
        if(returnActive){
          const isOpponent=/^your opponent/i.test(returnActive[1]);
          const target=isOpponent?match.players[1-playerIndex]:player;
          const destination=returnActive[3].toLowerCase();
          if(target?.bench?.length){
            const returned=[...(target.activeStack||[]),target.active];
            const energies=target.activeEnergy||[];
            if(energies.length)target.discard.push(...energies.map(type=>"エネルギー:"+type));
            if(destination==="hand")target.hand.push(...returned);
            else{
              target.deck.push(...returned);
              for(let i=target.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[target.deck[i],target.deck[j]]=[target.deck[j],target.deck[i]];}
            }
            target.active=target.bench.shift();
            target.activeEnergy=(target.benchEnergy||[]).shift()||[];
            target.activeDamage=(target.benchDamage||[]).shift()||0;
            target.activeStack=(target.benchStacks||[]).shift()||[];
            target.evolvedThisTurn=(target.benchEvolvedThisTurn||[]).shift()||false;
            target.activePlayedThisTurn=(target.benchPlayedThisTurn||[]).shift()||false;
            target.activeAbilityUsedThisTurn=(target.benchAbilityUsedThisTurn||[]).shift()||false;
            target.activeConditions=emptyConditions();
            match.log.push("カード効果："+(isOpponent?"相手":"自分")+"のバトル場のポケモン"+returned.length+"枚を"+(destination==="hand"?(isOpponent?"相手の手札":"手札"):(isOpponent?"相手の山札":"山札"))+"に戻し、ベンチから"+cardLabel(target.active)+"をバトル場に出しました。付いていたエネルギーはトラッシュしました。");
          }else{
            match.log.push("カード効果：バトル場のポケモンを戻すには、交代するベンチポケモンが必要です。");
          }
          effectHandled=true;
        }
        // ベンチポケモンを手札へ戻す／山札へ戻す効果。進化前カードも一緒に移動する。
        const returnBench=effect.match(/^(?:put|return) (1 of your benched pok[eé]mon|your benched pok[eé]mon|all of your benched pok[eé]mon)(?: and all cards attached to it)? into your (hand|deck)\.?$/i);
        if(returnBench){
          const allTargets=/^(?:your benched|all of your benched)/i.test(returnBench[1]);
          const destination=returnBench[2].toLowerCase();
          const indexes=player.bench.map((id,index)=>index).filter(index=>!!player.bench[index]);
          const chosen=allTargets?indexes:(indexes.length?[indexes[Math.floor(Math.random()*indexes.length)]]:[]);
          const returned=[];
          for(const index of chosen.sort((a,b)=>b-a)){
            const id=player.bench[index];
            const stack=(player.benchStacks||[])[index]||[];
            returned.push(...stack,id);
            const energies=(player.benchEnergy||[])[index]||[];
            if(energies.length)player.discard.push(...energies.map(type=>"エネルギー:"+type));
            player.bench.splice(index,1);
            player.benchEnergy.splice(index,1);
            player.benchDamage.splice(index,1);
            player.benchStacks.splice(index,1);
            player.benchEvolvedThisTurn.splice(index,1);
            player.benchPlayedThisTurn.splice(index,1);
            player.benchAbilityUsedThisTurn.splice(index,1);
          }
          if(returned.length){
            if(destination==="hand")player.hand.push(...returned);
            else{
              player.deck.push(...returned);
              for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}
            }
            match.log.push("カード効果："+returned.length+"枚のポケモンカード（進化前を含む）を"+(destination==="hand"?"手札":"山札")+"に戻しました。付いていたエネルギーはトラッシュしました。");
          }else{
            match.log.push("カード効果：戻せるベンチポケモンがいませんでした。");
          }
          effectHandled=true;
        }
        // 実在する手札入れ替え・相手の手札妨害効果。
        const opponentPlayer=match.players[1-playerIndex];
        const shuffleIntoDeck=(target)=>{
          const count=target.hand.length;
          target.deck.push(...target.hand);
          target.hand=[];
          for(let i=target.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[target.deck[i],target.deck[j]]=[target.deck[j],target.deck[i]];}
          return count;
        };
        const drawCards=(target,count)=>{
          let drawn=0;
          for(let i=0;i<count&&target.deck.length;i++){target.hand.push(target.deck.shift());drawn++;}
          return drawn;
        };
        const bothShuffleDraw=/^each player shuffles the cards in their hand into their deck, then draws that many cards\.?$/i.test(effect);
        const opponentShuffleDraw=effect.match(/^your opponent shuffles their hand into their deck and draws (a card|[0-9]+ cards)\.?$/i);
        const opponentShufflePoints=/^your opponent shuffles their hand into their deck and draws a card for each of their remaining points needed to win\.?$/i.test(effect);
        const opponentDiscardToFour=/^your opponent discards cards from their hand until they have 4 cards in their hand\.?$/i.test(effect);
        const shuffleHandDrawOpponent=/^shuffle your hand into your deck\. draw a card for each card in your opponent's hand\.?$/i.test(effect);
        if(bothShuffleDraw){
          const ownCount=shuffleIntoDeck(player),opponentCount=shuffleIntoDeck(opponentPlayer);
          const ownDrawn=drawCards(player,ownCount),opponentDrawn=drawCards(opponentPlayer,opponentCount);
          match.log.push("カード効果：お互いに手札を山札に戻してシャッフルし、それぞれ"+ownDrawn+"枚・"+opponentDrawn+"枚引きました。");
          effectHandled=true;
        }else if(opponentShuffleDraw||opponentShufflePoints){
          const count=opponentShufflePoints?Math.max(0,3-(Number(opponentPlayer.points)||0)):(/^a card$/i.test(opponentShuffleDraw[1])?1:Number(opponentShuffleDraw[1].match(/[0-9]+/)[0]));
          shuffleIntoDeck(opponentPlayer);
          const drawn=drawCards(opponentPlayer,count);
          match.log.push("カード効果：相手は手札を山札に戻してシャッフルし、"+drawn+"枚引きました。");
          effectHandled=true;
        }else if(opponentDiscardToFour){
          let discarded=0;
          while(opponentPlayer.hand.length>4){
            const index=Math.floor(Math.random()*opponentPlayer.hand.length);
            opponentPlayer.discard.push(opponentPlayer.hand.splice(index,1)[0]);
            discarded++;
          }
          match.log.push("カード効果：相手は手札が4枚になるまで"+discarded+"枚トラッシュしました。");
          effectHandled=true;
        }else if(shuffleHandDrawOpponent){
          const count=opponentPlayer.hand.length;
          const returned=shuffleIntoDeck(player);
          const drawn=drawCards(player,count);
          match.log.push("カード効果：手札"+returned+"枚を山札に戻してシャッフルし、相手の手札枚数に合わせて"+drawn+"枚引きました。");
          effectHandled=true;
        }
        // 実在するエネルギー移動・相手の交代／エネルギートラッシュ効果。
        const moveAnyBenchEnergy=/^move an energy from 1 of your benched pok[eé]mon to your active pok[eé]mon\.?$/i.test(effect);
        const moveTypedBenchEnergy=effect.match(/^move a \[([RWL])\] ,? ?\[([RWL])\] ,? or \[([RWL])\] energy from 1 of your benched pok[eé]mon to your active pok[eé]mon\.?$/i);
        if(moveAnyBenchEnergy||moveTypedBenchEnergy){
          const allowed=moveTypedBenchEnergy?moveTypedBenchEnergy.slice(1).map(code=>({R:"炎",W:"水",L:"雷"}[code.toUpperCase()])):null;
          const candidates=(player.bench||[]).map((id,index)=>({index,energies:player.benchEnergy?.[index]||[]})).filter(item=>item.energies.some(type=>!allowed||allowed.includes(type)));
          if(candidates.length){
            const source=candidates[Math.floor(Math.random()*candidates.length)];
            const energyIndex=source.energies.findIndex(type=>!allowed||allowed.includes(type));
            const [energy]=player.benchEnergy[source.index].splice(energyIndex,1);
            player.activeEnergy.push(energy);
            match.log.push("カード効果："+energy+"エネルギーをベンチからバトル場に移しました。");
          }else match.log.push("カード効果：移動できるエネルギーがベンチにありませんでした。");
          effectHandled=true;
        }
        const switchDamagedOpponent=/^switch in 1 of your opponent's benched pok[eé]mon that has damage on it to the active spot\.?$/i.test(effect);
        const switchDamagedOwn=/^switch your active pok[eé]mon that has damage on it with 1 of your benched pok[eé]mon\.?$/i.test(effect);
        if(switchDamagedOpponent||switchDamagedOwn){
          const target=switchDamagedOpponent?opponentPlayer:player;
          const candidates=(target.bench||[]).map((id,index)=>({id,index,damage:Number(target.benchDamage?.[index])||0})).filter(item=>item.damage>0);
          const validActive=!switchDamagedOwn||(Number(target.activeDamage)||0)>0;
          if(candidates.length&&validActive){
            const chosen=candidates[Math.floor(Math.random()*candidates.length)],i=chosen.index;
            const next={id:target.bench.splice(i,1)[0],energy:(target.benchEnergy.splice(i,1)[0]||[]),damage:target.benchDamage.splice(i,1)[0]||0,stack:target.benchStacks.splice(i,1)[0]||[],evolved:target.benchEvolvedThisTurn.splice(i,1)[0]||false,played:target.benchPlayedThisTurn.splice(i,1)[0]||false,abilityUsed:target.benchAbilityUsedThisTurn.splice(i,1)[0]||false};
            target.bench.push(target.active);target.benchEnergy.push(target.activeEnergy||[]);target.benchDamage.push(target.activeDamage||0);target.benchStacks.push(target.activeStack||[]);target.benchEvolvedThisTurn.push(target.evolvedThisTurn||false);target.benchPlayedThisTurn.push(target.activePlayedThisTurn||false);target.benchAbilityUsedThisTurn.push(target.activeAbilityUsedThisTurn||false);
            target.active=next.id;target.activeEnergy=next.energy;target.activeDamage=next.damage;target.activeStack=next.stack;target.evolvedThisTurn=next.evolved;target.activePlayedThisTurn=next.played;target.activeAbilityUsedThisTurn=next.abilityUsed;target.activeConditions=emptyConditions();
            match.log.push("カード効果："+(switchDamagedOpponent?"相手":"自分")+"のダメージを受けたポケモンをバトル場に入れ替えました。");
          }else match.log.push("カード効果：条件に合う交代先がいないため、入れ替えませんでした。");
          effectHandled=true;
        }
        const opponentEnergyDiscard=effect.match(/^discard (?:a \[([RWL])\] energy|a random energy) from your opponent's active pok[eé]mon\.?$/i);
        if(opponentEnergyDiscard){
          const energies=opponentPlayer.activeEnergy||[];
          const wanted=opponentEnergyDiscard[1]?({R:"炎",W:"水",L:"雷"}[opponentEnergyDiscard[1].toUpperCase()]):null;
          const candidates=energies.map((type,index)=>({type,index})).filter(item=>!wanted||item.type===wanted);
          if(candidates.length){
            const chosen=candidates[Math.floor(Math.random()*candidates.length)];
            energies.splice(chosen.index,1);opponentPlayer.discard.push("エネルギー:"+chosen.type);
            match.log.push("カード効果：相手のバトル場から"+chosen.type+"エネルギーをトラッシュしました。");
          }else match.log.push("カード効果：相手のバトル場に対象のエネルギーがありませんでした。");
          effectHandled=true;
        }
        // 実在カードの山札上部確認・選別効果。
        const topThreeLook=/^look at the top 3 cards of your deck\.?$/i.test(effect);
        const topThreeChoose=/^look at the top 3 cards of your deck and put 1 of them into your hand\. shuffle back into your deck\.?$/i.test(effect);
        const topFourStageOne=/^look at the top 4 cards of your deck\. put all stage 1 pok[eé]mon you find there into your hand\. shuffle the other cards back into your deck\.?$/i.test(effect);
        const topFourTools=/^look at the top 4 cards of your deck\. put all pok[eé]mon tool cards you find there into your hand\. shuffle the other cards back into your deck\.?$/i.test(effect);
        const topPsychic=/^look at the top card of your deck\. if that card is a \[P\] pok[eé]mon, put it into your hand\. if it is not a \[P\] pok[eé]mon, put it on the bottom of your deck\.?$/i.test(effect);
        if(topThreeLook){
          const shown=player.deck.slice(0,3).map(id=>cardLabel(id));
          match.log.push("カード効果：山札の上から"+shown.length+"枚を確認しました："+(shown.join("、")||"カードなし"));
          effectHandled=true;
        }else if(topThreeChoose||topFourStageOne||topFourTools){
          const count=topThreeChoose?3:4;
          const top=player.deck.splice(0,count);
          let selected=[];
          if(topThreeChoose&&top.length)selected=[top[Math.floor(Math.random()*top.length)]];
          else selected=top.filter(id=>{
            const c=allCards.find(item=>item.id===id);
            if(!c)return false;
            if(topFourStageOne)return c.category==="ポケモン"&&String(c.stage||"").includes("1進化");
            return c.category==="ポケモンのどうぐ";
          });
          selected.forEach(id=>player.hand.push(id));
          player.deck.push(...top.filter(id=>!selected.includes(id)));
          for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}
          match.log.push("カード効果：山札の上から確認したカードのうち"+selected.length+"枚を手札に加え、残りを山札に戻してシャッフルしました。");
          effectHandled=true;
        }else if(topPsychic){
          if(player.deck.length){
            const id=player.deck.shift(),c=allCards.find(item=>item.id===id);
            if(c&&c.category==="ポケモン"&&jaType(c.element)==="超")player.hand.push(id);
            else player.deck.push(id);
            match.log.push("カード効果：山札の一番上を確認しました。"+(player.hand.includes(id)?"超ポケモンを手札に加えました。":"条件に合わないカードを山札の下に置きました。"));
          }else match.log.push("カード効果：山札がありませんでした。");
          effectHandled=true;
        }
        // タイプ・進化段階・エネルギー条件が指定された回復効果。
        const healGrass=effect.match(/^heal 50 damage from 1 of your \[G\] pok[eé]mon\.?$/i);
        const healStageTwo=effect.match(/^heal 60 damage from 1 of your stage 2 pok[eé]mon\.?$/i);
        const healPsychic=effect.match(/^heal 90 damage from 1 of your \[P\] pok[eé]mon that has 2 or more \[P\] energy attached\. if you healed any damage in this way, discard 2 \[P\] energy from that pok[eé]mon\.?$/i);
        if(healGrass||healStageTwo||healPsychic){
          const candidates=[{id:player.active,damage:Number(player.activeDamage)||0,energies:player.activeEnergy||[],set:v=>player.activeDamage=v},...(player.bench||[]).map((id,i)=>({id,damage:Number(player.benchDamage?.[i])||0,energies:player.benchEnergy?.[i]||[],set:v=>player.benchDamage[i]=v}))].filter(x=>{
            const c=allCards.find(item=>item.id===x.id);
            if(!c||x.damage<=0)return false;
            if(healGrass)return c.category==="ポケモン"&&jaType(c.element)==="草";
            if(healStageTwo)return c.category==="ポケモン"&&String(c.stage||"").includes("2進化");
            return c.category==="ポケモン"&&jaType(c.element)==="超"&&x.energies.filter(e=>e==="超").length>=2;
          }).sort((a,b)=>b.damage-a.damage);
          if(candidates.length){
            const target=candidates[0],amount=healGrass?50:healStageTwo?60:90,before=target.damage;
            target.set(Math.max(0,before-amount));
            if(healPsychic&&before>0&&before>Math.max(0,before-amount)){
              let removed=0;
              for(let i=target.energies.length-1;i>=0&&removed<2;i--)if(target.energies[i]==="超"){target.energies.splice(i,1);removed++;}
            }
            match.log.push("カード効果："+cardLabel(target.id)+"のダメージを"+Math.min(before,amount)+"回復しました。");
          }else match.log.push("カード効果：条件に合う回復対象がいませんでした。");
          effectHandled=true;
        }
        const drawForMega=/^draw a card for each mega evolution pok[eé]mon ex in play \(both yours and your opponent's\)\.?$/i.test(effect);
        if(drawForMega){
          const megaCount=[player,opponentPlayer].reduce((sum,p)=>sum+[p.active,...(p.bench||[])].filter(Boolean).filter(id=>{const c=allCards.find(item=>item.id===id);return !!c?.mega&&!!c?.ex;}).length,0);
          const drawn=drawCards(player,megaCount);
          match.log.push("カード効果：場のメガシンカexの数に応じて"+drawn+"枚引きました。");
          effectHandled=true;
        }
        const discardEnergyFromAbility=/^discard a random energy from among the energy attached to all of your opponent's pok[eé]mon that have an ability\.?$/i.test(effect);
        if(discardEnergyFromAbility){
          const candidates=[{p:opponentPlayer,energies:opponentPlayer.activeEnergy||[],label:"バトル場"},...(opponentPlayer.bench||[]).map((id,i)=>({p:opponentPlayer,energies:opponentPlayer.benchEnergy?.[i]||[],label:"ベンチ"}))].filter(x=>{
            const id=x.label==="バトル場"?x.p.active:x.p.bench[[...x.p.bench].findIndex((v,i)=>x.p.benchEnergy?.[i]===x.energies)];
            const c=allCards.find(item=>item.id===id);
            return !!c?.abilities?.length&&x.energies.length>0;
          });
          const pool=candidates.flatMap(x=>x.energies.map((type,index)=>({type,index,container:x.energies,label:x.label})));
          if(pool.length){
            const chosen=pool[Math.floor(Math.random()*pool.length)];
            chosen.container.splice(chosen.index,1);opponentPlayer.discard.push("エネルギー:"+chosen.type);
            match.log.push("カード効果：特性を持つ相手ポケモンからエネルギーを1個トラッシュしました。");
          }else match.log.push("カード効果：対象となる相手ポケモンにエネルギーがありませんでした。");
          effectHandled=true;
        }
        // 実在カードのコイントス付きサーチ・指定カードサーチ・ポケモン交換。
        const coinEnergy=/^flip a coin\. if heads, take a \[L\] energy from your energy zone and attach it to 1 of your benched \[L\] pok[eé]mon\.?$/i.test(effect);
        const coinDeckSearch=/^flip a coin\. if heads, put a random item card from your deck into your hand\. if tails, put a random pok[eé]mon tool card from your deck into your hand\.?$/i.test(effect);
        if(coinEnergy){
          if(Math.random()<0.5&&player.energyZone?.available==="雷"){
            const candidates=(player.bench||[]).map((id,index)=>({id,index,card:allCards.find(item=>item.id===id)})).filter(x=>x.card&&jaType(x.card.element)==="雷");
            if(candidates.length){
              const chosen=candidates[Math.floor(Math.random()*candidates.length)];
              player.benchEnergy[chosen.index]=player.benchEnergy[chosen.index]||[];
              player.benchEnergy[chosen.index].push("雷");player.energyZone.available=null;
              match.log.push("カード効果：コイントス成功。ベンチの"+cardLabel(chosen.id)+"に雷エネルギーをつけました。");
            }else match.log.push("カード効果：コイントス成功しましたが、対象のベンチポケモンがいませんでした。");
          }else match.log.push("カード効果：コイントス失敗、または雷エネルギーがありませんでした。");
          effectHandled=true;
        }else if(coinDeckSearch){
          const itemWon=Math.random()<0.5;
          const candidates=player.deck.map(id=>({id,card:allCards.find(item=>item.id===id)})).filter(x=>x.card&&(itemWon?x.card.category==="グッズ":x.card.category==="ポケモンのどうぐ"));
          if(candidates.length){
            const chosen=candidates[Math.floor(Math.random()*candidates.length)],i=player.deck.indexOf(chosen.id);
            player.deck.splice(i,1);player.hand.push(chosen.id);
            match.log.push("カード効果：コイントス"+(itemWon?"成功":"失敗")+"。"+chosen.card.name+"を手札に加えました。");
          }else match.log.push("カード効果：コイントス結果に合うカードが山札にありませんでした。");
          effectHandled=true;
        }
        const namedPair=effect.match(/^put 2 random cards from among (.+) from your deck into your hand\.?$/i);
        const swapPokemon=effect.match(/^put 2 random pok[eé]mon from your deck into your hand\. for each pok[eé]mon you put into your hand in this way, choose a pok[eé]mon to shuffle from your hand into your deck\.?$/i);
        const swapOnePokemon=effect.match(/^choose a pok[eé]mon in your hand and switch it with a random pok[eé]mon in your deck\.?$/i);
        if(namedPair||swapPokemon||swapOnePokemon){
          const names=namedPair?namedPair[1].split(/,\s*and\s*|,\s*/).map(x=>x.trim().replace(/^['"]|['"]$/g,"").toLowerCase()):null;
          const candidates=player.deck.map(id=>({id,card:allCards.find(item=>item.id===id)})).filter(x=>{
            if(!x.card)return false;
            if(namedPair)return names.includes(String(x.card.name||"").toLowerCase());
            return x.card.category==="ポケモン";
          });
          if(swapOnePokemon){
            const handIndex=player.hand.findIndex(id=>allCards.find(c=>c.id===id)?.category==="ポケモン");
            if(handIndex>=0&&candidates.length){
              const selected=player.hand[handIndex],chosen=candidates[Math.floor(Math.random()*candidates.length)],deckIndex=player.deck.indexOf(chosen.id);
              player.hand.splice(handIndex,1);player.deck.splice(deckIndex,1);player.hand.push(chosen.id);player.deck.push(selected);
              for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}
              match.log.push("カード効果："+cardLabel(selected)+"を山札に戻し、"+chosen.card.name+"を手札に加えました。");
            }else match.log.push("カード効果：交換できるポケモンが手札または山札にありませんでした。");
          }else{
            const wanted=namedPair?2:2;
            const selected=[];
            for(let i=0;i<wanted&&candidates.length;i++){
              const index=Math.floor(Math.random()*candidates.length),chosen=candidates.splice(index,1)[0];
              const deckIndex=player.deck.indexOf(chosen.id);
              if(deckIndex>=0){player.deck.splice(deckIndex,1);player.hand.push(chosen.id);selected.push(chosen.id);}
            }
            if(swapPokemon){
              for(let i=0;i<selected.length;i++){
                const handPokemon=player.hand.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>x.card?.category==="ポケモン"&&!selected.includes(x.id));
                if(!handPokemon.length)break;
                const replace=handPokemon[Math.floor(Math.random()*handPokemon.length)];
                player.hand.splice(replace.index,1);player.deck.push(replace.id);
              }
              for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}
            }
            match.log.push("カード効果："+selected.length+"枚の対象カードを山札から手札に加えました。");
          }
          effectHandled=true;
        }
        player.discard.push(cardId);
        if(!effectHandled){
          if(effect)match.log.push("カード効果は未対応のため、自動処理していません："+effect);
          else match.log.push("カード効果データがないため、自動処理していません。");
        }
        // ワザの効果によるバトル場とベンチの入れ替え。ダメージ・きぜつ処理の後に適用する。
        const switchAttackOwn=/^(?:switch|switch your) your active pok[eé]mon with 1 of your benched pok[eé]mon\.?$/i.test(attackEffect);
        const switchAttackOpponent=/^(?:switch|switch your) your opponent's active pok[eé]mon with 1 of their benched pok[eé]mon\.?$|^switch out your opponent's active pok[eé]mon to the bench\.?\s*(?:\(your opponent chooses the new active pok[eé]mon\)\.)?$/i.test(attackEffect);
        if(!attackFailed&&(switchAttackOwn||switchAttackOpponent)&&match.status!=="finished"){
          const target=switchAttackOpponent?opponent:player;
          if(target?.bench?.length){
            const index=Math.floor(Math.random()*target.bench.length);
            const nextActive=target.bench.splice(index,1)[0];
            const nextEnergy=(target.benchEnergy||[]).splice(index,1)[0]||[];
            const nextDamage=(target.benchDamage||[]).splice(index,1)[0]||0;
            const nextStack=(target.benchStacks||[]).splice(index,1)[0]||[];
            const nextEvolved=(target.benchEvolvedThisTurn||[]).splice(index,1)[0]||false;
            const nextPlayed=(target.benchPlayedThisTurn||[]).splice(index,1)[0]||false;
            target.benchAbilityUsedThisTurn=target.benchAbilityUsedThisTurn||target.bench.map(()=>false);
            const nextAbilityUsed=target.benchAbilityUsedThisTurn.splice(index,1)[0]||false;
            target.bench.push(target.active);
            target.benchEnergy.push(target.activeEnergy||[]);
            target.benchDamage.push(target.activeDamage||0);
            target.benchStacks.push(target.activeStack||[]);
            target.benchEvolvedThisTurn.push(target.evolvedThisTurn||false);
            target.benchPlayedThisTurn.push(target.activePlayedThisTurn||false);
            target.benchAbilityUsedThisTurn.push(target.activeAbilityUsedThisTurn||false);
            target.active=nextActive;target.activeEnergy=nextEnergy;target.activeDamage=nextDamage;
            target.activeStack=nextStack;target.evolvedThisTurn=nextEvolved;
            target.activePlayedThisTurn=nextPlayed;target.activeAbilityUsedThisTurn=nextAbilityUsed;
            target.activeConditions=emptyConditions();
            match.log.push("ワザ効果："+(switchAttackOpponent?"相手":"自分")+"のバトル場を"+cardLabel(nextActive)+"に入れ替えました。");
          }else{
            match.log.push("ワザ効果：入れ替え先のベンチポケモンがいないため、入れ替えませんでした。");
          }
        }
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-play-basic-index]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex];
        const handIndex=Number(button.dataset.playBasicIndex),cardId=player?.hand?.[handIndex],card=allCards.find(item=>item.id===cardId);
        const isBasic=card&&card.category==="ポケモン"&&(/たね|basic/i.test(String(card.stage||""))||String(card.stage||"").toLocaleLowerCase("ja")==="basic");
        if(playerIndex!==match.currentPlayer||!isBasic||player.bench.length>=3)return;
        player.hand.splice(handIndex,1);
        player.bench.push(cardId);
        player.benchEnergy.push([]);
        player.benchDamage.push(0);
        player.benchStacks.push([]);
        player.benchEvolvedThisTurn.push(false);
        player.benchAbilityUsedThisTurn=player.benchAbilityUsedThisTurn||player.bench.map(()=>false);
        player.benchAbilityUsedThisTurn.push(false);
        player.benchPlayedThisTurn=player.benchPlayedThisTurn||player.bench.map(()=>false);
        player.benchPlayedThisTurn.push(true);
        player.benchAbilityUsedThisTurn=player.benchAbilityUsedThisTurn||player.bench.map(()=>false);
        player.benchAbilityUsedThisTurn.push(false);
        match.log.push(player.deckName+"："+card.name+"を手札からベンチに出しました。");
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      const evaluateAbilityCondition=(condition,playerIndex,sourceBenchIndex=null)=>{
        const player=match.players[playerIndex],opponent=match.players[1-playerIndex];
        const ownActive=allCards.find(card=>card.id===player?.active),opponentActive=allCards.find(card=>card.id===opponent?.active);
        const c=String(condition||"").trim().replace(/[.]$/,"").toLowerCase();
        let m;
        if(/^(?:your active pok[eé]mon is a pok[eé]mon ex|your active pok[eé]mon is ex)$/.test(c))return !!(ownActive?.ex||ownActive?.mega||/(?:\bex\b|ＥＸ|メガ)/i.test(ownActive?.name||""));
        if(/^(?:your opponent's active pok[eé]mon is a pok[eé]mon ex|your opponent's active pok[eé]mon is ex)$/.test(c))return !!(opponentActive?.ex||opponentActive?.mega||/(?:\bex\b|ＥＸ|メガ)/i.test(opponentActive?.name||""));
        if((m=c.match(/^(you|your opponent) have ([0-9]+) or more pok[eé]mon in play$/i))){const p=m[1]==="you"?player:opponent;return 1+(p?.bench||[]).length>=Number(m[2]);}
        if(/^(?:this pok[eé]mon|your active pok[eé]mon) has damage on it$/.test(c))return sourceBenchIndex===null?(Number(player?.activeDamage)||0)>0:(Number(player?.benchDamage?.[sourceBenchIndex])||0)>0;
        if(/^your opponent's active pok[eé]mon has damage on it$/.test(c))return (Number(opponent?.activeDamage)||0)>0;
        if(/^(?:this pok[eé]mon|your active pok[eé]mon) has no damage on it$/.test(c))return sourceBenchIndex===null?(Number(player?.activeDamage)||0)===0:(Number(player?.benchDamage?.[sourceBenchIndex])||0)===0;
        return null;
      };
      const applyDamageToOpponentBench=(ownerIndex,amount,targetMode,sourceName)=>{
        const owner=match.players[ownerIndex],target=match.players[1-ownerIndex];
        if(!owner||!target||amount<=0||!target.bench?.length)return 0;
        const stadiumCard=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
        if(/prevent all damage done to benched pok[eé]mon \(both yours and your opponent's\) by the opponent's attacks and abilities/i.test(String(stadiumCard?.effect||"")))return 0;
        let indices=target.bench.map((id,index)=>index);
        if(targetMode==="random"){
          indices=[indices[Math.floor(Math.random()*indices.length)]];
        }else if(targetMode==="one"){
          indices.sort((a,b)=>{
            const ca=allCards.find(card=>card.id===target.bench[a]),cb=allCards.find(card=>card.id===target.bench[b]);
            const ra=Math.max(0,Number(ca?.health??ca?.hp??9999)-(target.benchDamage?.[a]||0));
            const rb=Math.max(0,Number(cb?.health??cb?.hp??9999)-(target.benchDamage?.[b]||0));
            return ra-rb;
          });
          indices=indices.slice(0,1);
        }
        let knocked=0;
        for(const index of indices.sort((a,b)=>b-a)){
          const id=target.bench[index],card=allCards.find(item=>item.id===id);
          target.benchDamage[index]=(target.benchDamage[index]||0)+amount;
          match.log.push("ワザ効果："+cardLabel(id)+"（ベンチ）に"+amount+"ダメージ。");
          const hp=Number(card?.health??card?.hp??0);
          if(hp>0&&target.benchDamage[index]>=hp){
            const name=String(card?.name||"");
            const prize=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(name)?3:(/\\bex\\b|ＥＸ/i.test(name)?2:1);
            owner.points+=prize;
            target.knockedOutByAttackThisTurn=true;
            target.discard.push(...(target.benchStacks?.[index]||[]),id,...(target.benchEnergy?.[index]||[]).map(type=>"エネルギー:"+type));
            target.bench.splice(index,1);
            target.benchEnergy.splice(index,1);
            target.benchDamage.splice(index,1);
            target.benchStacks?.splice(index,1);
            target.benchEvolvedThisTurn?.splice(index,1);
            target.benchPlayedThisTurn?.splice(index,1);
            target.benchAbilityUsedThisTurn?.splice(index,1);
            knocked++;
            match.log.push(target.deckName+"："+cardLabel(id)+"がベンチでワザ効果によりきぜつ。CPU "+(ownerIndex+1)+"が"+prize+"ポイント獲得。");
          }
        }
        if(owner.points>=3){match.status="finished";match.winner=ownerIndex;match.log.push("3ポイントに到達したため、CPU "+(ownerIndex+1)+"の勝利です。");}
        if(knocked)match.log.push("ワザ「"+sourceName+"」のベンチきぜつ："+knocked+"匹。");
        return knocked;
      };
      const applyDamageToOwnBench=(ownerIndex,amount,sourceName)=>{
        const owner=match.players[ownerIndex],opponent=match.players[1-ownerIndex];
        if(!owner||!opponent||amount<=0||!owner.bench?.length)return 0;
        let knocked=0;
        for(let index=owner.bench.length-1;index>=0;index--){
          const id=owner.bench[index],card=allCards.find(item=>item.id===id);
          owner.benchDamage[index]=(owner.benchDamage[index]||0)+amount;
          match.log.push("ワザ効果："+cardLabel(id)+"（自分のベンチ）に"+amount+"ダメージ。");
          const hp=Number(card?.health??card?.hp??0);
          if(hp>0&&owner.benchDamage[index]>=hp){
            const name=String(card?.name||"");
            const prize=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(name)?3:(/ex|ＥＸ/i.test(name)?2:1);
            opponent.points+=prize;
            owner.discard.push(...(owner.benchStacks?.[index]||[]),id,...(owner.benchEnergy?.[index]||[]).map(type=>"エネルギー:"+type));
            owner.bench.splice(index,1);owner.benchEnergy.splice(index,1);owner.benchDamage.splice(index,1);
            owner.benchStacks?.splice(index,1);owner.benchEvolvedThisTurn?.splice(index,1);
            owner.benchPlayedThisTurn?.splice(index,1);owner.benchAbilityUsedThisTurn?.splice(index,1);
            knocked++;match.log.push(owner.deckName+"："+cardLabel(id)+"がベンチでワザ効果によりきぜつ。CPU "+(1-ownerIndex+1)+"が"+prize+"ポイント獲得。");
          }
        }
        if(opponent.points>=3){match.status="finished";match.winner=1-ownerIndex;match.log.push("3ポイントに到達したため、CPU "+(1-ownerIndex+1)+"の勝利です。");}
        if(knocked)match.log.push("ワザ「"+sourceName+"」による自分のベンチきぜつ："+knocked+"匹。");
        return knocked;
      };
      const applyAbilityDamageToDamagedOpponent=(ownerIndex,amount,abilityName)=>{
        const owner=match.players[ownerIndex],target=match.players[1-ownerIndex];
        if(!owner||!target)return;
        let knockedBench=0;
        const currentStadium=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
        const protectsBench=/prevent all damage done to benched pok[eé]mon \(both yours and your opponent's\) by the opponent's attacks and abilities/i.test(String(currentStadium?.effect||""));
        for(let i=(target.bench||[]).length-1;i>=0&&!protectsBench;i--){
          if((target.benchDamage?.[i]||0)<=0)continue;
          target.benchDamage[i]=(target.benchDamage[i]||0)+amount;
          const card=allCards.find(item=>item.id===target.bench[i]);
          const hp=Number(card?.health??card?.hp??0);
          if(hp>0&&target.benchDamage[i]>=hp){
            const name=String(card?.name||"");
            const prize=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(name)?3:(/\bex\b|ＥＸ/i.test(name)?2:1);
            owner.points+=prize;
            target.discard.push(...(target.benchStacks?.[i]||[]),target.bench[i],...(target.benchEnergy?.[i]||[]).map(type=>"エネルギー:"+type));
            target.bench.splice(i,1);target.benchEnergy.splice(i,1);target.benchDamage.splice(i,1);
            target.benchStacks?.splice(i,1);target.benchEvolvedThisTurn?.splice(i,1);target.benchPlayedThisTurn?.splice(i,1);target.benchAbilityUsedThisTurn?.splice(i,1);
            knockedBench++;
            match.log.push(target.deckName+"："+cardLabel(card?.id)+"が特性のダメージできぜつ。CPU "+(ownerIndex+1)+"が"+prize+"ポイント獲得。");
          }
        }
        if((target.activeDamage||0)>0){
          target.activeDamage=(target.activeDamage||0)+amount;
          const card=allCards.find(item=>item.id===target.active),hp=Number(card?.health??card?.hp??0);
          if(hp>0&&target.activeDamage>=hp){
            const name=String(card?.name||"");
            const prize=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(name)?3:(/\bex\b|ＥＸ/i.test(name)?2:1);
            owner.points+=prize;
            target.discard.push(...(target.activeStack||[]),target.active,...(target.activeEnergy||[]).map(type=>"エネルギー:"+type));
            target.activeStack=[];target.activeEnergy=[];target.activeDamage=0;target.activeConditions=emptyConditions();
            match.log.push(target.deckName+"："+cardLabel(card?.id)+"が特性のダメージできぜつ。CPU "+(ownerIndex+1)+"が"+prize+"ポイント獲得。");
            if(target.bench.length){
              target.active=target.bench.shift();target.activeEnergy=(target.benchEnergy||[]).shift()||[];target.activeDamage=(target.benchDamage||[]).shift()||0;target.activeStack=(target.benchStacks||[]).shift()||[];target.evolvedThisTurn=(target.benchEvolvedThisTurn||[]).shift()||false;target.activePlayedThisTurn=(target.benchPlayedThisTurn||[]).shift()||false;target.activeAbilityUsedThisTurn=(target.benchAbilityUsedThisTurn||[]).shift()||false;
              match.log.push(target.deckName+"："+cardLabel(target.active)+"をバトル場に出しました。");
            }else{match.status="finished";match.winner=ownerIndex;match.log.push("ベンチポケモンがいないため、CPU "+(ownerIndex+1)+"の勝利です。");}
          }
        }
        if(owner.points>=3){match.status="finished";match.winner=ownerIndex;match.log.push("3ポイントに到達したため、CPU "+(ownerIndex+1)+"の勝利です。");}
        match.log.push(owner.deckName+"："+abilityName+"で相手のダメージを受けているポケモンに"+amount+"ダメージ。ベンチ"+knockedBench+"匹がきぜつ。");
      };
      board.querySelectorAll("[data-use-bench-ability]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.useBenchAbility),benchIndex=Number(button.dataset.benchIndex),player=match.players[playerIndex];
        if(playerIndex!==match.currentPlayer||!player||!Number.isInteger(benchIndex)||!player.bench[benchIndex])return;
        player.benchAbilityUsedThisTurn=player.benchAbilityUsedThisTurn||player.bench.map(()=>false);
        if(player.benchAbilityUsedThisTurn[benchIndex])return;
        const benchCard=allCards.find(card=>card.id===player.bench[benchIndex]),ability=benchCard?.abilities?.find(item=>item&&item.name);
        if(!ability)return;
        player.benchAbilityUsedThisTurn[benchIndex]=true;
        const raw=String(ability.effect||"").trim();
        let effect=raw.replace(/^once during your turn,[ ]*(?:you may use this ability\.?[ ]*)?/i,"").replace(/^you may[ ]+/i,"").trim().replace(/[’‘]/g,"'");
        let draw,healSelf,healBench,attachSelf,attachBench,damageEachDamaged;
        let handled=false;
        const conditional=effect.match(/^if[ ]+(.+?),[ ]*(.+)$/i);
        if(conditional){
          const checks=conditional[1].split(/[ ]+and[ ]+/i).map(part=>evaluateAbilityCondition(part,playerIndex,benchIndex));
          if(checks.every(value=>value!==null)){
            if(checks.every(Boolean)){effect=conditional[2].trim();match.log.push("特性条件：条件成立。");}
            else{effect="";handled=true;match.log.push("特性条件：条件不成立のため追加効果は発動しません。");}
          }
        }
        draw=effect.match(/^(?:draw|draws)[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?\.?$/i);
        healSelf=effect.match(/^heal[ ]+([0-9]+)[ ]+damage from this pok[eé]mon\.?$/i);
        healBench=effect.match(/^heal[ ]+([0-9]+)[ ]+damage from 1 of your benched pok[eé]mon\.?$/i);
        attachSelf=effect.match(/^attach a \[([GRWLPFDM])\] energy from your energy zone to this pok[eé]mon\.?$/i);
        attachBench=effect.match(/^attach a \[([GRWLPFDM])\] energy from your energy zone to 1 of your benched \[([GRWLPFDM])\] pok[eé]mon\.?$/i);
        damageEachDamaged=effect.match(/^do ([0-9]+) damage to each of your opponent's pok[eé]mon that has damage on it\.?$/i);
        const combined=effect.match(/^draw[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?[.]?[ ]+heal[ ]+([0-9]+)[ ]+damage from this pok[eé]mon\.?$/i);
        const combinedReverse=effect.match(/^heal[ ]+([0-9]+)[ ]+damage from this pok[eé]mon[.]?[ ]+draw[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?\.?$/i);
        if(combinedReverse){
          const count=({a:1,one:1,two:2,three:3,four:4,five:5})[combinedReverse[2].toLowerCase()]||Number(combinedReverse[2]);
          let actual=0;for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());actual++;}
          const healed=Math.min(Number(combinedReverse[1]),player.benchDamage?.[benchIndex]||0);
          player.benchDamage[benchIndex]=Math.max(0,(player.benchDamage?.[benchIndex]||0)-healed);
          match.log.push(player.deckName+"："+ability.name+"を使用。ベンチの"+benchCard.name+"のダメージを"+healed+"回復し、"+actual+"枚引きました。");
          handled=true;
        }
        if(!handled&&combined){
          const count=({a:1,one:1,two:2,three:3,four:4,five:5})[combined[1].toLowerCase()]||Number(combined[1]);
          let actual=0;for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());actual++;}
          const healed=Math.min(Number(combined[2]),player.benchDamage?.[benchIndex]||0);
          player.benchDamage[benchIndex]=Math.max(0,(player.benchDamage?.[benchIndex]||0)-healed);
          match.log.push(player.deckName+"："+ability.name+"を使用。"+actual+"枚引き、ベンチの"+benchCard.name+"のダメージを"+healed+"回復しました。");
          handled=true;
        }
        if(!handled&&damageEachDamaged){applyAbilityDamageToDamagedOpponent(playerIndex,Number(damageEachDamaged[1]),ability.name);handled=true;}
        else if(!handled&&draw){const count=({a:1,one:1,two:2,three:3,four:4,five:5})[draw[1].toLowerCase()]||Number(draw[1]);let actual=0;for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());actual++;}match.log.push(player.deckName+"："+ability.name+"を使用。"+actual+"枚引きました。");handled=true;}
        else if(!handled&&healSelf){const amount=Math.min(Number(healSelf[1]),player.benchDamage?.[benchIndex]||0);player.benchDamage[benchIndex]=Math.max(0,(player.benchDamage?.[benchIndex]||0)-amount);match.log.push(player.deckName+"："+ability.name+"を使用。ベンチの"+benchCard.name+"のダメージを"+amount+"回復しました。");handled=true;}
        else if(!handled&&healBench){const targets=player.bench.map((id,i)=>({id,i})).filter(x=>(player.benchDamage?.[x.i]||0)>0);if(targets.length){const target=targets[Math.floor(Math.random()*targets.length)],amount=Math.min(Number(healBench[1]),player.benchDamage[target.i]||0);player.benchDamage[target.i]-=amount;match.log.push(player.deckName+"："+ability.name+"を使用。ベンチの"+cardLabel(target.id)+"のダメージを"+amount+"回復しました。");}else match.log.push("回復できるベンチポケモンがいません。");handled=true;}
        else if(!handled&&attachSelf){const types={G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼"},type=types[attachSelf[1].toUpperCase()];if(player.energyZone.available===type&&!player.attachedThisTurn){player.benchEnergy[benchIndex].push(type);player.energyZone.available=null;player.attachedThisTurn=true;if(player.asleepIfAttachActiveTurn===match.turn&&button.dataset.energyTarget==="active"){ensureConditions(player).asleep=true;match.log.push("エネルギーをつけたためバトルポケモンがねむりになりました。");}match.log.push(player.deckName+"："+ability.name+"を使用。"+type+"エネルギーをベンチの"+benchCard.name+"につけました。");}else match.log.push("指定エネルギーがエネルギーゾーンにないか、今ターンすでにエネルギーをつけています。");handled=true;}
        else if(!handled&&attachBench){const types={G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼"},type=types[attachBench[1].toUpperCase()],required=types[attachBench[2].toUpperCase()],targets=player.bench.map((id,i)=>({id,i,card:allCards.find(card=>card.id===id)})).filter(x=>x.card?.element===required);if(player.energyZone.available===type&&!player.attachedThisTurn&&targets.length){const target=targets[Math.floor(Math.random()*targets.length)];player.benchEnergy[target.i].push(type);player.energyZone.available=null;player.attachedThisTurn=true;match.log.push(player.deckName+"："+ability.name+"を使用。ベンチの"+cardLabel(target.id)+"に"+type+"エネルギーをつけました。");}else match.log.push("条件に合うベンチポケモン、指定エネルギー、またはエネルギーをつける権利がありません。");handled=true;}
        if(!handled)match.log.push("ベンチの特性「"+ability.name+"」は未対応のため、自動処理していません："+(raw||"効果データなし"));
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-use-ability]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.useAbility),player=match.players[playerIndex];
        if(playerIndex!==match.currentPlayer||!player||player.activeAbilityUsedThisTurn)return;
        const active=allCards.find(card=>card.id===player.active),ability=active?.abilities?.find(item=>item&&item.name);
        if(!ability)return;
        player.activeAbilityUsedThisTurn=true;
        const raw=String(ability.effect||"").trim();
        let effect=raw.replace(/^once during your turn,[ ]*(?:you may use this ability\.?[ ]*)?/i,"").replace(/^you may[ ]+/i,"").trim().replace(/[’‘]/g,"'");
        let draw,heal,attach,damageEachDamaged;
        let handled=false;
        const conditional=effect.match(/^if[ ]+(.+?),[ ]*(.+)$/i);
        if(conditional){
          const checks=conditional[1].split(/[ ]+and[ ]+/i).map(part=>evaluateAbilityCondition(part,playerIndex,null));
          if(checks.every(value=>value!==null)){
            if(checks.every(Boolean)){effect=conditional[2].trim();match.log.push("特性条件：条件成立。");}
            else{effect="";handled=true;match.log.push("特性条件：条件不成立のため追加効果は発動しません。");}
          }
        }
        draw=effect.match(/^(?:draw|draws)[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?\.?$/i);
        heal=effect.match(/^heal[ ]+([0-9]+)[ ]+damage from your active pok[eé]mon\.?$/i);
        attach=effect.match(/^attach a \[([GRWLPFDM])\] energy from your energy zone to your active pok[eé]mon\.?$/i);
        damageEachDamaged=effect.match(/^do ([0-9]+) damage to each of your opponent's pok[eé]mon that has damage on it\.?$/i);
        const combined=effect.match(/^draw[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?[.]?[ ]+heal[ ]+([0-9]+)[ ]+damage from your active pok[eé]mon\.?$/i);
        const combinedReverse=effect.match(/^heal[ ]+([0-9]+)[ ]+damage from your active pok[eé]mon[.]?[ ]+draw[ ]+(a|one|two|three|four|five|[0-9]+)[ ]+cards?\.?$/i);
        if(combinedReverse){
          const count=({a:1,one:1,two:2,three:3,four:4,five:5})[combinedReverse[2].toLowerCase()]||Number(combinedReverse[2]);
          let actual=0;for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());actual++;}
          const healed=Math.min(Number(combinedReverse[1]),player.activeDamage||0);
          player.activeDamage=Math.max(0,(player.activeDamage||0)-healed);
          match.log.push(player.deckName+"："+ability.name+"を使用。バトル場のダメージを"+healed+"回復し、"+actual+"枚引きました。");
          handled=true;
        }
        if(!handled&&combined){
          const count=({a:1,one:1,two:2,three:3,four:4,five:5})[combined[1].toLowerCase()]||Number(combined[1]);
          let actual=0;for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());actual++;}
          const healed=Math.min(Number(combined[2]),player.activeDamage||0);
          player.activeDamage=Math.max(0,(player.activeDamage||0)-healed);
          match.log.push(player.deckName+"："+ability.name+"を使用。"+actual+"枚引き、バトル場のダメージを"+healed+"回復しました。");
          handled=true;
        }
        if(!handled&&damageEachDamaged){applyAbilityDamageToDamagedOpponent(playerIndex,Number(damageEachDamaged[1]),ability.name);handled=true;}
        else         if(draw){
          const count=({a:1,one:1,two:2,three:3,four:4,five:5})[draw[1].toLowerCase()]||Number(draw[1]);
          let actual=0;for(let i=0;i<count&&player.deck.length;i++){player.hand.push(player.deck.shift());actual++;}
          match.log.push(player.deckName+"："+ability.name+"を使用。"+actual+"枚引きました。");
          handled=true;
        }else if(!handled&&heal){
          const amount=Math.min(Number(heal[1]),player.activeDamage||0);player.activeDamage=Math.max(0,(player.activeDamage||0)-amount);
          match.log.push(player.deckName+"："+ability.name+"を使用。バトル場のダメージを"+amount+"回復しました。");
          handled=true;
        }else if(!handled&&attach){
          const types={G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼"},type=types[attach[1].toUpperCase()];
          if(player.energyZone.available===type&&!player.attachedThisTurn){player.activeEnergy.push(type);player.energyZone.available=null;player.attachedThisTurn=true;match.log.push(player.deckName+"："+ability.name+"を使用。"+type+"エネルギーをバトル場につけました。");}
          else match.log.push(player.deckName+"："+ability.name+"を使用しましたが、指定エネルギーがエネルギーゾーンにないか、今ターンすでにエネルギーをつけています。");
          handled=true;
        }
        if(!handled)match.log.push("特性「"+ability.name+"」の効果は未対応のため、自動処理していません："+(raw||"効果データなし"));
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-attack-index]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex];
        if(playerIndex!==match.currentPlayer||player.attackUsedThisTurn)return;
        const activeCard=allCards.find(card=>card.id===player.active);
        const attack=activeCard?.attacks?.[Number(button.dataset.attackIndex)];
        if(!attack||!canPayAttack(player,attack))return;
        const opponent=match.players[1-playerIndex];
        const attackerConditions=ensureConditions(player);
        if(attackerConditions.asleep||attackerConditions.paralyzed){match.log.push("状態異常のためワザを使えません。");return;}
        if(attackerConditions.confused){
          const heads=Math.random()<0.5;
          match.log.push("こんらんのコイントス："+(heads?"オモテ。ワザを使います。":"ウラ。ワザは失敗し、自分に20ダメージ。"));
          if(!heads){
            player.activeDamage=(player.activeDamage||0)+20;
        player.ignoreWeaknessThisAttack=false;
        player.attackUsedThisTurn=true;
            const confusedCard=allCards.find(card=>card.id===player.active),confusedHp=Number(confusedCard?.health??confusedCard?.hp??0);
            if(confusedHp>0&&player.activeDamage>=confusedHp){
              const confusedName=String(confusedCard?.name||"");
              const prize=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(confusedName)?3:(/\bex\b|ＥＸ/i.test(confusedName)?2:1);
              opponent.points+=prize;
              player.discard.push(...(player.activeStack||[]),player.active,...(player.activeEnergy||[]).map(type=>"エネルギー:"+type));
              player.activeStack=[];player.activeEnergy=[];player.activeDamage=0;player.activeConditions=emptyConditions();
              match.log.push(player.deckName+"："+cardLabel(confusedCard?.id)+"がこんらんのダメージできぜつ。CPU "+(1-playerIndex+1)+"が"+prize+"ポイント獲得しました。");
              if(player.bench.length){
                player.active=player.bench.shift();player.activeEnergy=(player.benchEnergy||[]).shift()||[];player.activeDamage=(player.benchDamage||[]).shift()||0;player.activeStack=(player.benchStacks||[]).shift()||[];player.evolvedThisTurn=(player.benchEvolvedThisTurn||[]).shift()||false;player.activePlayedThisTurn=(player.benchPlayedThisTurn||[]).shift()||false;player.activeAbilityUsedThisTurn=(player.benchAbilityUsedThisTurn||[]).shift()||false;player.benchEvolvedThisTurn=player.benchEvolvedThisTurn||[];player.benchPlayedThisTurn=player.benchPlayedThisTurn||[];
                match.log.push(player.deckName+"："+cardLabel(player.active)+"をバトル場に出しました。");
              }else{match.status="finished";match.winner=1-playerIndex;match.log.push("ベンチポケモンがいないため、CPU "+(1-playerIndex+1)+"の勝利です。");}
              if(opponent.points>=3){match.status="finished";match.winner=1-playerIndex;match.log.push("3ポイントに到達したため、CPU "+(1-playerIndex+1)+"の勝利です。");}
            }
            try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
            renderBoard();return;
          }
        }
        const defenderCard=allCards.find(card=>card.id===opponent.active);
        const rawDamage=Math.max(0,Number.parseInt(String(attack.damage||"").match(/\d+/)?.[0]||"0",10));
        // ワザ効果にある条件付き追加ダメージ・コイントスを評価する。
        let conditionalBonus=0;
        let forcedDamage=null;
        let attackEffect=String(attack.effect||"").trim().replace(/[’‘]/g,"'");
        // コイントスで「ウラならワザを使わない」効果。
        let attackFailed=false;
        const coinNothing=attackEffect.match(/^flip a coin\.?[ ]+if tails,[ ]+this attack does nothing\.?$/i);
        if(coinNothing){
          attackFailed=Math.random()>=0.5;
          match.log.push("ワザのコイントス："+(attackFailed?"ウラ。ワザは失敗しました。":"オモテ。ワザは成功しました。"));
        }
        const coinTwoTailsEarly=/flip 2 coins\. if both of them are tails, this attack does nothing/i.test(attackEffect);
        if(coinTwoTailsEarly){const heads=(Math.random()<0.5?1:0)+(Math.random()<0.5?1:0);if(heads===0)attackFailed=true;match.log.push("ワザ効果：2回のコイントスは"+heads+"回オモテ。"+(attackFailed?"ワザは失敗。":"ワザ成功。"));}
        const lowHpFailEarly=/if this pok[eé]mon's remaining hp is 60 or less, this attack does nothing/i.test(attackEffect);
        if(lowHpFailEarly){const hp=Number(activeCard?.health??activeCard?.hp??0);if(hp-(player.activeDamage||0)<=60)attackFailed=true;}
        const discardOneEarly=/discard a card from your hand\. if you can't, this attack does nothing/i.test(attackEffect);
        if(discardOneEarly){if(player.hand.length){const discarded=player.hand.splice(Math.floor(Math.random()*player.hand.length),1)[0];player.discard.push(discarded);match.log.push("ワザ効果：手札を1枚トラッシュしました。");}else attackFailed=true;}
        const discardTwoEarly=/discard 2 cards from your hand\. if you can't discard 2 cards, this attack does nothing/i.test(attackEffect);
        if(discardTwoEarly){if(player.hand.length>=2){for(let n=0;n<2;n++){const at=Math.floor(Math.random()*player.hand.length);player.discard.push(player.hand.splice(at,1)[0]);}}else attackFailed=true;}
        const opponentActive=allCards.find(card=>card.id===opponent.active);
        if(opponent.preventAttackDamageTurn===match.turn){attackFailed=true;match.log.push("相手の防御効果により、このワザのダメージと効果は防がれました。");}
        if(attackFailed)attackEffect="";
        const isExCard=c=>!!(c?.ex||c?.mega||/(?:\bex\b|ＥＸ|メガ)/i.test(String(c?.name||"")));
        const evaluateAttackCondition=raw=>{
          const condition=String(raw||"").trim().replace(/[.]$/,"").toLowerCase();
          if(/^(?:your opponent's active pok[eé]mon is a pok[eé]mon ex|the opponent's active pok[eé]mon is a pok[eé]mon ex)$/.test(condition))return isExCard(opponentActive);
          if(/^(?:this pok[eé]mon has damage on it|this pok[eé]mon is damaged)$/.test(condition))return (Number(player.activeDamage)||0)>0;
          if(/^your opponent's active pok[eé]mon has damage on it$/.test(condition))return (Number(opponent.activeDamage)||0)>0;
          if(/^you have [0-9]+ or more pok[eé]mon in play$/.test(condition))return 1+(player.bench||[]).length>=Number(condition.match(/[0-9]+/)[0]);
          if(/^your opponent has [0-9]+ or more pok[eé]mon in play$/.test(condition))return 1+(opponent.bench||[]).length>=Number(condition.match(/[0-9]+/)[0]);
          return null;
        };
        const conditionDamage=attackEffect.match(/^if[ ]+(.+?),[ ]+this attack does[ ]+([0-9]+)[ ]+more damage\.?$/i);
        if(conditionDamage){
          const conditions=conditionDamage[1].split(/[ ]+and[ ]+/i);
          const results=conditions.map(evaluateAttackCondition);
          const conditionMet=results.every(value=>value===true);
          if(results.every(value=>value!==null)&&conditionMet)conditionalBonus+=Number(conditionDamage[2]);
          match.log.push("ワザ条件："+(results.some(value=>value===null)?"未対応の条件を含むため追加ダメージを適用しません。":conditionMet?"すべて成立。追加ダメージ"+conditionDamage[2]+"。":"条件不成立。追加ダメージなし。"));
        }
        // 自分の場のポケモン数に応じた追加ダメージ。
        const ownBenchCountDamage=attackEffect.match(/^this attack does ([0-9]+) damage for each of your benched(?: \[([A-Z])\])? pok[eé]mon\.?$/i);
        if(ownBenchCountDamage){
          const required=ownBenchCountDamage[2]?({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼"})[ownBenchCountDamage[2]]:null;
          const count=(player.bench||[]).filter(id=>{const c=allCards.find(x=>x.id===id);return !required||jaType(c?.element)===required;}).length;
          forcedDamage=Number(ownBenchCountDamage[1])*count;
          match.log.push("ワザ効果：自分のベンチポケモン数に応じた合計ダメージ"+forcedDamage+"。");
        }
        const perPokemon=attackEffect.match(/^this attack does[ ]+([0-9]+)[ ]+more damage for each of your pok[eé]mon in play\.?$/i);
        if(perPokemon){
          const bonus=Number(perPokemon[1])*(1+(player.bench||[]).length);
          conditionalBonus+=bonus;
          match.log.push("ワザ効果：自分の場のポケモン数に応じて追加ダメージ"+bonus+"。");
        }
        // コイントスによる追加ダメージ。結果はCPU対戦ごとにランダムで決定する。
        const coinMore=attackEffect.match(/^flip a coin\. if heads, this attack does[ ]+([0-9]+)[ ]+more damage\.?$/i);
        const coinEach=attackEffect.match(/^flip ([1-9][0-9]*) coins?\. this attack does[ ]+([0-9]+)[ ]+(more )?damage for each heads\.?$/i);
        if(coinMore){
          const heads=Math.random()<0.5;
          const bonus=heads?Number(coinMore[1]):0;
          conditionalBonus+=bonus;
          match.log.push("コイントス："+(heads?"オモテ。追加ダメージ"+bonus+"。":"ウラ。追加ダメージなし。"));
        }else if(coinEach){
          const count=Number(coinEach[1]),damagePerHead=Number(coinEach[2]);
          let heads=0;
          for(let i=0;i<count;i++)if(Math.random()<0.5)heads++;
          const bonus=heads*damagePerHead;
          if(coinEach[3])conditionalBonus+=bonus;else forcedDamage=bonus;
          match.log.push("コイントス："+count+"回中オモテ"+heads+"回。"+(coinEach[3]?"追加":"合計")+"ダメージ"+bonus+"。");
        }
        // 追加のワザ効果（複数文の効果文にも個別に適用）。
        if(!attackFailed){
          // ワザの効果でカードを引く。
          const drawMatches=[...attackEffect.matchAll(/draw (?:a card|([0-9]+) cards?)\.?/gi)];
          for(const found of drawMatches){
            const count=Math.max(1,Number(found[1]||1));
            for(let n=0;n<count;n++)drawOne(player);
          }
          if(drawMatches.length)match.log.push("ワザ効果："+drawMatches.reduce((sum,m)=>sum+Number(m[1]||1),0)+"枚引きました。");
          // 自分のバトルポケモンから指定またはランダムなエネルギーをトラッシュ。
          const discardAll=/discard all energy from this pok[eé]mon/i.test(attackEffect);
          const discardRandom=attackEffect.match(/discard a random energy from this pok[eé]mon/i);
          const discardTyped=attackEffect.match(/discard ([0-9]+) \[([A-Z])\] energy from this pok[eé]mon/i);
          const discardAny=attackEffect.match(/discard ([0-9]+) energy from this pok[eé]mon/i);
          if(discardAll||discardRandom||discardTyped||discardAny){
            let removed=[];
            if(discardAll)removed=player.activeEnergy.splice(0);
            else if(discardRandom&&player.activeEnergy.length){const at=Math.floor(Math.random()*player.activeEnergy.length);removed=player.activeEnergy.splice(at,1);}
            else if(discardTyped){const energy=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼"})[discardTyped[2]];for(let n=0;n<Number(discardTyped[1]);n++){const at=player.activeEnergy.indexOf(energy);if(at<0)break;removed.push(...player.activeEnergy.splice(at,1));}}
            else if(discardAny)removed=player.activeEnergy.splice(0,Math.min(Number(discardAny[1]),player.activeEnergy.length));
            player.discard.push(...removed.map(type=>"エネルギー:"+type));
            match.log.push("ワザ効果："+removed.length+"個のエネルギーをトラッシュしました。");
          }
          // コイントス成功時に相手のバトルポケモンへ状態異常。
          const coinStatus=attackEffect.match(/flip a coin\. if heads, your opponent's active pok[eé]mon is now (poisoned|burned|asleep|paralyzed|confused)/i);
          if(coinStatus){
            const heads=Math.random()<0.5;
            match.log.push("コイントス："+(heads?"オモテ":"ウラ")+"。");
            if(heads){const kind=coinStatus[1].toLowerCase(),state=ensureConditions(opponent);state[kind]=true;match.log.push("ワザ効果：相手のバトルポケモンは"+({poisoned:"どく",burned:"やけど",asleep:"ねむり",paralyzed:"マヒ",confused:"こんらん"}[kind])+"になりました。");}
          }
          // 自分のバトルポケモンをベンチと入れ替える。
          if(/switch this pok[eé]mon with 1 of your benched pok[eé]mon/i.test(attackEffect)&&(player.bench||[]).length){
            const index=0;
            const old={id:player.active,energy:player.activeEnergy||[],damage:player.activeDamage||0,stack:player.activeStack||[],conditions:player.activeConditions||emptyConditions()};
            player.active=player.bench[index];
            player.activeMovedFromBenchTurn=match.turn;
            player.activeEnergy=(player.benchEnergy||[])[index]||[];
            player.activeDamage=(player.benchDamage||[])[index]||0;
            player.activeStack=(player.benchStacks||[])[index]||[];
            player.activeConditions=emptyConditions();
            player.bench[index]=old.id;
            player.benchEnergy[index]=old.energy;
            player.benchDamage[index]=old.damage;
            player.benchStacks=player.benchStacks||player.bench.map(()=>[]);
            player.benchStacks[index]=old.stack;
            match.log.push("ワザ効果："+cardLabel(old.id)+"とベンチのポケモンを入れ替えました。");
          }
          // 自分への追加ダメージ。
          const selfDamage=attackEffect.match(/this pok[eé]mon also does ([0-9]+) damage to itself/i);
          if(selfDamage){const amountToSelf=Number(selfDamage[1]);player.activeDamage=(player.activeDamage||0)+amountToSelf;match.log.push("ワザ効果："+cardLabel(player.active)+"自身に"+amountToSelf+"ダメージ。");}
            // 次のターンだけ有効なワザ由来の制限・防御効果。
          if(/during your opponent's next turn, the defending pok[eé]mon can't retreat/i.test(attackEffect))opponent.cannotRetreatTurn=match.turn+1;
          if(/during your next turn, this pok[eé]mon can't attack/i.test(attackEffect))player.cannotAttackTurn=match.turn+2;
          if(/during your opponent's next turn, prevent all damage from[—-]and effects of[—-]attacks done to this pok[eé]mon/i.test(attackEffect))player.preventAttackDamageTurn=match.turn+1;
          const reduceSelf=attackEffect.match(/during your opponent's next turn, this pok[eé]mon takes [−-]([0-9]+) damage from attacks/i);
          if(reduceSelf){player.damageReductionTurn=match.turn+1;player.damageReduction=Number(reduceSelf[1]);}
          const reduceDefender=attackEffect.match(/during your opponent's next turn, attacks used by the defending pok[eé]mon do [−-]([0-9]+) damage/i);
          if(reduceDefender){opponent.damageOutputReductionTurn=match.turn+1;opponent.damageOutputReduction=Number(reduceDefender[1]);}
        // 相手のバトルポケモンのエネルギーをランダムにトラッシュ。
          const opponentDiscard=attackEffect.match(/discard a random energy from your opponent's active pok[eé]mon/i);
          if(opponentDiscard&&opponent.activeEnergy?.length){const at=Math.floor(Math.random()*opponent.activeEnergy.length),removed=opponent.activeEnergy.splice(at,1)[0];opponent.discard.push("エネルギー:"+removed);match.log.push("ワザ効果：相手のバトルポケモンの"+removed+"エネルギーをトラッシュしました。");}
        }
        // 追加ダメージ条件の汎用パターン。
        const energyBonus=attackEffect.match(/this attack does ([0-9]+) more damage for each energy attached to your opponent's active pok[eé]mon/i);
        if(energyBonus){const bonus=Number(energyBonus[1])*(opponent.activeEnergy||[]).length;conditionalBonus+=bonus;match.log.push("ワザ効果：相手のバトルポケモンのエネルギー数に応じて追加ダメージ"+bonus+"。");}
        const puppyPile=attackEffect.match(/reveal all of your pok[eé]mon in play and in your hand that have the puppy pile attack, and this attack does ([0-9]+) damage for each pok[eé]mon you revealed/i);
        if(puppyPile){
          const hasPuppyPile=id=>(allCards.find(c=>c.id===id)?.attacks||[]).some(a=>/puppy pile/i.test(a.name||""));
          const revealed=[player.active,...(player.bench||[]),...(player.hand||[])].filter(hasPuppyPile);
          conditionalBonus+=Number(puppyPile[1])*revealed.length;
          match.log.push("ワザ効果：Puppy Pileを持つポケモンを"+revealed.length+"匹公開。追加ダメージ"+(Number(puppyPile[1])*revealed.length)+"。");
        }
        const opponentBenchBonus=attackEffect.match(/this attack does ([0-9]+) more damage for each of your opponent's benched pok[eé]mon/i);
        if(opponentBenchBonus){const bonus=Number(opponentBenchBonus[1])*(opponent.bench||[]).length;conditionalBonus+=bonus;match.log.push("ワザ効果：相手のベンチ数に応じて追加ダメージ"+bonus+"。");}
        const bothBenchBonus=attackEffect.match(/this attack does ([0-9]+) more damage for each benched pok[eé]mon \(both yours and your opponent's\)/i);
        if(bothBenchBonus){const bonus=Number(bothBenchBonus[1])*((player.bench||[]).length+(opponent.bench||[]).length);conditionalBonus+=bonus;match.log.push("ワザ効果：両者のベンチ数に応じて追加ダメージ"+bonus+"。");}
        const ownDamageBonus=attackEffect.match(/this attack does more damage equal to the damage this pok[eé]mon has on it/i);
        if(ownDamageBonus){const bonus=Number(player.activeDamage)||0;conditionalBonus+=bonus;match.log.push("ワザ効果：このポケモンが受けているダメージ分を追加。");}
        const coinUntilMore=attackEffect.match(/flip a coin until you get tails\. this attack does ([0-9]+) more damage for each heads/i);
        const coinUntilDamage=attackEffect.match(/flip a coin until you get tails\. this attack does ([0-9]+) damage for each heads/i);
        if(coinUntilMore||coinUntilDamage){const per=Number((coinUntilMore||coinUntilDamage)[1]);let heads=0;while(heads<30&&Math.random()<0.5)heads++;const bonus=heads*per;if(coinUntilMore)conditionalBonus+=bonus;match.log.push("ワザ効果：コイントスでオモテ"+heads+"回。"+(coinUntilMore?"追加":"合計")+"ダメージ"+bonus+"。");if(coinUntilDamage)forcedDamage=bonus;}
        const ownTypeEnergyBonus=attackEffect.match(/if this pok[eé]mon has at least ([0-9]+) extra \[([A-Z])\] energy attached, this attack does ([0-9]+) more damage/i);
        if(ownTypeEnergyBonus){const type=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無色"})[ownTypeEnergyBonus[2]],count=(player.activeEnergy||[]).filter(x=>x===type).length;if(count>=Number(ownTypeEnergyBonus[1]))conditionalBonus+=Number(ownTypeEnergyBonus[3]);}
        const abilityBonus=attackEffect.match(/if your opponent's active pok[eé]mon has an ability, this attack does ([0-9]+) more damage/i);
        if(abilityBonus&&opponentActive?.abilities?.length)conditionalBonus+=Number(abilityBonus[1]);
        const toolBonus=attackEffect.match(/if this pok[eé]mon has a pok[eé]mon tool attached, this attack does ([0-9]+) more damage/i);
        if(toolBonus&&(player.activeTools||[]).length)conditionalBonus+=Number(toolBonus[1]);
        // 相手ベンチの1匹を指定する追加ダメージ。CPUでは残りHPが最も少ない対象を選ぶ。
        const onePokemonDamage=attackEffect.match(/this attack does ([0-9]+) damage to 1 of your opponent's (?:benched )?pok[eé]mon/i);
        if(onePokemonDamage&&!attackFailed){
          const extra=Number(onePokemonDamage[1]);
          if(/benched pok[eé]mon/i.test(onePokemonDamage[0])&&(opponent.bench||[]).length)applyDamageToOpponentBench(playerIndex,extra,"one",attack.name);
          else if((opponent.bench||[]).length)applyDamageToOpponentBench(playerIndex,extra,"one",attack.name);
          else amount+=extra;
        }
        // 山札からカードを探す効果（該当候補からCPUがランダム選択）。
        if(!attackFailed){
          const takeRandomFromDeck=(predicate,destination,label)=>{
            const candidates=player.deck.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>predicate(x.card));
            if(!candidates.length){match.log.push("ワザ効果："+label+"：山札に対象カードがありませんでした。");return null;}
            const chosen=candidates[Math.floor(Math.random()*candidates.length)];
            player.deck.splice(chosen.index,1);
            if(destination==="hand")player.hand.push(chosen.id);
            else if(destination==="bench"&&(player.bench||[]).length<3){player.bench.push(chosen.id);player.benchEnergy.push([]);player.benchDamage.push(0);player.benchStacks.push([]);player.benchEvolvedThisTurn.push(false);player.benchPlayedThisTurn.push(true);player.benchAbilityUsedThisTurn.push(false);}
            else {player.deck.splice(chosen.index,0,chosen.id);return null;}
            match.log.push("ワザ効果："+label+"「"+cardLabel(chosen.id)+"」を"+(destination==="hand"?"手札に加えました。":"ベンチに出しました。"));
            return chosen.id;
          };
          if(/put a random pok[eé]mon from your deck into your hand/i.test(attackEffect))takeRandomFromDeck(c=>c?.category==="ポケモン","hand","ポケモンを手札に");
          if(/put 1 random basic pok[eé]mon from your deck onto your bench/i.test(attackEffect))takeRandomFromDeck(c=>c?.category==="ポケモン"&&/たね|basic/i.test(String(c?.stage||"")),"bench","たねポケモンをベンチに");
          const supporterSearch=/put a random supporter card from your deck into your hand/i.test(attackEffect);
          if(supporterSearch)takeRandomFromDeck(c=>c?.category==="サポート","hand","サポートを手札に");
          const grassSearch=attackEffect.match(/put 1 random \[G\] pok[eé]mon from your deck into your hand/i);
          if(grassSearch)takeRandomFromDeck(c=>c?.category==="ポケモン"&&/草|grass/i.test(String(c?.element||"")),"hand","草ポケモンを手札に");
          const weedleSearch=/put 1 random weedle from your deck onto your bench/i.test(attackEffect);
          if(weedleSearch)takeRandomFromDeck(c=>String(c?.name||"").toLowerCase()==="weedle","bench","ビードルをベンチに");
          const topOpponent=attackEffect.match(/discard the top ([0-9]+) cards? of your opponent's deck/i);
          if(topOpponent){const count=Math.min(Number(topOpponent[1]),opponent.deck.length),discarded=opponent.deck.splice(0,count);opponent.discard.push(...discarded);match.log.push("ワザ効果：相手の山札の上から"+count+"枚をトラッシュしました。");}
          else if(/discard the top card of your opponent's deck/i.test(attackEffect)&&opponent.deck.length){const discarded=opponent.deck.shift();opponent.discard.push(discarded);match.log.push("ワザ効果：相手の山札の一番上をトラッシュしました。");}
          if(/discard the top card of your deck/i.test(attackEffect)&&player.deck.length){const discarded=player.deck.shift();player.discard.push(discarded);match.log.push("ワザ効果：自分の山札の一番上をトラッシュしました。");}
          if(/discard a random card from your opponent's hand/i.test(attackEffect)&&opponent.hand.length){const at=Math.floor(Math.random()*opponent.hand.length),id=opponent.hand.splice(at,1)[0];opponent.discard.push(id);match.log.push("ワザ効果：相手の手札をランダムに1枚トラッシュしました。");}
          if(/your opponent reveals their hand\. choose a supporter card you find there and discard it/i.test(attackEffect)){
            const supporter=opponent.hand.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>x.card?.category==="サポート");
            if(supporter.length){const chosen=supporter[Math.floor(Math.random()*supporter.length)];opponent.hand.splice(chosen.index,1);opponent.discard.push(chosen.id);match.log.push("ワザ効果：相手の手札を公開し、サポート「"+chosen.card.name+"」をトラッシュしました。");}
            else match.log.push("ワザ効果：相手の手札を公開しましたが、サポートはありませんでした。");
          }
          if(/your opponent reveals their hand/i.test(attackEffect)&&!/choose a supporter card/i.test(attackEffect))match.log.push("ワザ効果：相手の手札を公開しました。");
          const randomChosenDamage=attackEffect.match(/1 of your opponent's pok[eé]mon is chosen at random\. do ([0-9]+) damage to it/i);
          if(randomChosenDamage){
            const targets=[{kind:"active"},...(opponent.bench||[]).map((id,index)=>({kind:"bench",index}))];
            if(targets.length){const chosen=targets[Math.floor(Math.random()*targets.length)],damage=Number(randomChosenDamage[1]);if(chosen.kind==="active"){opponent.activeDamage=(opponent.activeDamage||0)+damage;match.log.push("ワザ効果：相手のバトルポケモンに"+damage+"ダメージ。");}else applyDamageToOpponentBench(playerIndex,damage,"random",attack.name);}
          }
          const randomThree=attackEffect.match(/1 of your opponent's pok[eé]mon is chosen at random 3 times\. for each time a pok[eé]mon was chosen, do ([0-9]+) damage to it/i);
          if(randomThree){for(let n=0;n<3;n++){const targets=[{kind:"active"},...(opponent.bench||[]).map((id,index)=>({kind:"bench",index}))];if(!targets.length)break;const chosen=targets[Math.floor(Math.random()*targets.length)],damage=Number(randomThree[1]);if(chosen.kind==="active")opponent.activeDamage=(opponent.activeDamage||0)+damage;else applyDamageToOpponentBench(playerIndex,damage,"random",attack.name);}}
          const opponentEnergyCoin=/flip a coin\. if heads, discard a random energy from your opponent's active pok[eé]mon/i.test(attackEffect);
          if(opponentEnergyCoin){const heads=Math.random()<0.5;match.log.push("ワザ効果のコイントス："+(heads?"オモテ":"ウラ")+"。");if(heads&&opponent.activeEnergy?.length){const at=Math.floor(Math.random()*opponent.activeEnergy.length),removed=opponent.activeEnergy.splice(at,1)[0];opponent.discard.push("エネルギー:"+removed);}}
          if(/flip a coin until you get tails\. for each heads, discard a random energy from your opponent's active pok[eé]mon/i.test(attackEffect)){let heads=0;while(heads<30&&Math.random()<0.5)heads++;for(let n=0;n<heads&&opponent.activeEnergy?.length;n++){const at=Math.floor(Math.random()*opponent.activeEnergy.length),removed=opponent.activeEnergy.splice(at,1)[0];opponent.discard.push("エネルギー:"+removed);}match.log.push("ワザ効果：コイントスのオモテ"+heads+"回分、相手のエネルギーをトラッシュしました。")}

          if(/shuffle your hand into your deck\. draw a card for each card in your opponent's hand/i.test(attackEffect)){const count=opponent.hand.length;player.deck.push(...player.hand);player.hand=[];for(let i=player.deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[player.deck[i],player.deck[j]]=[player.deck[j],player.deck[i]];}for(let i=0;i<count;i++)drawOne(player);match.log.push("ワザ効果：手札を山札に戻してシャッフルし、相手の手札枚数分引きました。");}
          // エネルギーゾーンからワザ効果でエネルギーをつける。
          const energySymbol=attackEffect.match(/take a \[([A-Z])\] energy from your energy zone and attach it to this pok[eé]mon/i);
          const energyJaSymbol=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無"});
          if(energySymbol){const type=energyJaSymbol[energySymbol[1]],available=player.energyZone?.available;if(available!==null&&available!==undefined&&(!type||type==="無"||available===type)){player.activeEnergy.push(available);player.energyZone.available=null;match.log.push("ワザ効果："+available+"エネルギーをバトルポケモンにつけました。");}}
          const benchAttach=attackEffect.match(/take a \[([A-Z])\] energy from your energy zone and attach it to 1 of your benched(?: \[([A-Z])\])? pok[eé]mon/i);
          if(benchAttach&&player.bench.length&&player.energyZone?.available!==null&&player.energyZone?.available!==undefined){const type=energyJaSymbol[benchAttach[1]],required=energyJaSymbol[benchAttach[2]];const indices=player.bench.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>(!required||x.card?.element===required)&&(!type||type==="無"||player.energyZone.available===type));if(indices.length){const chosen=indices[0].index;player.benchEnergy[chosen].push(player.energyZone.available);match.log.push("ワザ効果："+player.energyZone.available+"エネルギーをベンチの"+cardLabel(player.bench[chosen])+"につけました。");player.energyZone.available=null;}}
          const selfSleep=/this pok[eé]mon is now asleep/i.test(attackEffect);
          const selfConfused=/this pok[eé]mon is now confused/i.test(attackEffect);
          if(selfSleep||selfConfused){const state=ensureConditions(player);if(selfSleep)state.asleep=true;if(selfConfused)state.confused=true;match.log.push("ワザ効果："+cardLabel(player.active)+"に状態異常が発生しました。");}
          const switchOpponent=/switch out your opponent's active pok[eé]mon to the bench/i.test(attackEffect);
          if(switchOpponent&&opponent.bench.length){const old={id:opponent.active,energy:opponent.activeEnergy||[],damage:opponent.activeDamage||0,stack:opponent.activeStack||[]};const index=0;opponent.active=opponent.bench.splice(index,1)[0];opponent.activeEnergy=opponent.benchEnergy.splice(index,1)[0]||[];opponent.activeDamage=opponent.benchDamage.splice(index,1)[0]||0;opponent.activeStack=opponent.benchStacks.splice(index,1)[0]||[];opponent.activeConditions=emptyConditions();opponent.bench.push(old.id);opponent.benchEnergy.push(old.energy);opponent.benchDamage.push(old.damage);opponent.benchStacks.push(old.stack);match.log.push("ワザ効果：相手のバトルポケモンをベンチと入れ替えました。");}
          const ownBenchDamage=attackEffect.match(/this attack also does ([0-9]+) damage to each of your benched pok[eé]mon/i);
          if(ownBenchDamage){const damage=Number(ownBenchDamage[1]);for(let i=player.bench.length-1;i>=0;i--){player.benchDamage[i]=(player.benchDamage[i]||0)+damage;const benchCard=allCards.find(c=>c.id===player.bench[i]),hp=Number(benchCard?.health??benchCard?.hp??0);match.log.push("ワザ効果：自分のベンチ「"+cardLabel(player.bench[i])+"」に"+damage+"ダメージ。");if(hp>0&&player.benchDamage[i]>=hp){const id=player.bench[i],name=String(benchCard?.name||""),prize=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(name)?3:(/\\bex\\b|ＥＸ/i.test(name)?2:1);opponent.points+=prize;player.discard.push(...(player.benchStacks?.[i]||[]),id,...(player.benchEnergy?.[i]||[]).map(type=>"エネルギー:"+type));player.bench.splice(i,1);player.benchDamage.splice(i,1);player.benchEnergy.splice(i,1);player.benchStacks?.splice(i,1);player.benchEvolvedThisTurn?.splice(i,1);player.benchPlayedThisTurn?.splice(i,1);player.benchAbilityUsedThisTurn?.splice(i,1);match.log.push("自分のベンチポケモンがきぜつ。相手が"+prize+"ポイント獲得しました。");if(opponent.points>=3){match.status="finished";match.winner=1-playerIndex;}}}}
          const opponentAllDamage=attackEffect.match(/this attack does ([0-9]+) damage to each of your opponent's pok[eé]mon/i);
          if(opponentAllDamage){const damage=Number(opponentAllDamage[1]);conditionalBonus+=damage;applyDamageToOpponentBench(playerIndex,damage,"all",attack.name);}
          const ownBenchScale=attackEffect.match(/this attack does ([0-9]+) damage for each of your benched pok[eé]mon/i);
          if(ownBenchScale)conditionalBonus+=Number(ownBenchScale[1])*(player.bench||[]).length;
          const randomTargetDamage=attackEffect.match(/1 of your opponent's pok[eé]mon is chosen at random\. do ([0-9]+) damage to it/i);
          if(randomTargetDamage&&opponent.bench.length)applyDamageToOpponentBench(playerIndex,Number(randomTargetDamage[1]),"one",attack.name);
          // 両者の場からランダムにエネルギーをトラッシュ。
          if(/discard a random energy from among the energy attached to all pok[eé]mon \(both yours and your opponent's\)/i.test(attackEffect)){const candidates=[];for(const [side,p] of [[0,player],[1,opponent]]){(p.activeEnergy||[]).forEach((type,index)=>candidates.push({p,side,zone:"active",index,type}));(p.benchEnergy||[]).forEach((arr,bi)=>arr.forEach((type,index)=>candidates.push({p,side,zone:"bench",bi,index,type})));}if(candidates.length){const x=candidates[Math.floor(Math.random()*candidates.length)];if(x.zone==="active")x.p.activeEnergy.splice(x.index,1);else x.p.benchEnergy[x.bi].splice(x.index,1);x.p.discard.push("エネルギー:"+x.type);match.log.push("ワザ効果：場のエネルギーを1個トラッシュしました。");}}
        }
        // 条件付き攻撃の追加パターン。
        const abilityConditionBonus=attackEffect.match(/if your opponent's active pok[eé]mon has an ability, this attack does ([0-9]+) more damage/i);
        if(abilityConditionBonus&&opponentActive?.abilities?.some(a=>a?.name||a?.effect))conditionalBonus+=Number(abilityConditionBonus[1]);
        const poisonedBonus=attackEffect.match(/if your opponent's active pok[eé]mon is poisoned, this attack does ([0-9]+) more damage/i);
        if(poisonedBonus&&ensureConditions(opponent).poisoned)conditionalBonus+=Number(poisonedBonus[1]);
        const supporterBonus=attackEffect.match(/if you played a supporter card from your hand during this turn, this attack does ([0-9]+) more damage/i);
        if(supporterBonus&&player.supporterUsedThisTurn)conditionalBonus+=Number(supporterBonus[1]);
        const lastRelayBonus=attackEffect.match(/if 1 of your pok[eé]mon used sweets relay during your last turn, this attack does ([0-9]+) more damage/i);
        if(lastRelayBonus&&player.sweetsRelayUsedLastTurn)conditionalBonus+=Number(lastRelayBonus[1]);
        const relayCountBonus=attackEffect.match(/this attack does ([0-9]+) damage for each time your pok[eé]mon used sweets relay during this game/i);
        if(relayCountBonus)conditionalBonus+=Number(relayCountBonus[1])*(player.sweetsRelayUses||0);
        const priorKoBonus=attackEffect.match(/if any of your (?:\[D\] )?pok[eé]mon were knocked out by damage from an attack during your opponent's last turn, this attack does ([0-9]+) more damage/i);
        if(priorKoBonus&&player.knockedOutByAttackLastTurn)conditionalBonus+=Number(priorKoBonus[1]);
        const movedBonus=attackEffect.match(/if this pok[eé]mon moved from your bench to the active spot this turn, this attack does ([0-9]+) more damage/i);
        if(movedBonus&&player.activeMovedFromBenchTurn===match.turn)conditionalBonus+=Number(movedBonus[1]);
        const coinEnergyAttach=attackEffect.match(/flip ([1-4]) coins?\. take an amount of \[([A-Z])\] energy from your energy zone equal to the number of heads and attach it to your benched/i);
        if(coinEnergyAttach&&player.energyZone?.available!==null&&player.energyZone?.available!==undefined){let heads=0;for(let n=0;n<Number(coinEnergyAttach[1]);n++)if(Math.random()<0.5)heads++;const type=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無"})[coinEnergyAttach[2]];let count=0;for(let n=0;n<heads&&player.energyZone.available===type&&player.bench.length;n++){const targetIndex=n%player.bench.length;player.benchEnergy[targetIndex].push(type);count++;}if(count){player.energyZone.available=null;match.log.push("ワザ効果：コイントスのオモテ"+heads+"回分、ベンチにエネルギーを"+count+"個つけました。");}}
        const nextLock=/during your opponent's next turn, they can't play any item cards from their hand/i.test(attackEffect);
        if(nextLock)opponent.cannotPlayItemTurn=match.turn+1;
        if(/your opponent can't use any supporter cards from their hand during their next turn/i.test(attackEffect))opponent.cannotPlaySupporterTurn=match.turn+1;
        if(/during your opponent's next turn, they can't take any energy from their energy zone to attach to their active pok[eé]mon/i.test(attackEffect))opponent.cannotAttachActiveEnergyTurn=match.turn+1;
        const attackLockCoin=attackEffect.match(/flip a coin\. if heads, the defending pok[eé]mon can't attack during your opponent's next turn/i);
        if(attackLockCoin&&Math.random()<0.5)opponent.opponentAttackFailsTurn=match.turn+1;
        const retaliation=attackEffect.match(/during your opponent's next turn, if this pok[eé]mon is damaged by an attack, do ([0-9]+) damage to the attacking pok[eé]mon/i);
        if(retaliation){player.retaliationTurn=match.turn+1;player.retaliationDamage=Number(retaliation[1]);}
        const coinRetreatLock=attackEffect.match(/flip a coin\. if heads, during your opponent's next turn, prevent all damage from[—-]and effects of[—-]attacks done to this pok[eé]mon/i);
        if(coinRetreatLock&&Math.random()<0.5)player.preventAttackDamageTurn=match.turn+1;
        if(/during your next turn, this pok[eé]mon can't use sacred sword/i.test(attackEffect))player.cannotUseSacredSwordTurn=match.turn+2;
        const attackCostLock=attackEffect.match(/during your opponent's next turn, attacks used by the defending pok[eé]mon cost ([0-9]+) \[C\] more/i);
        if(attackCostLock){opponent.attackCostIncreaseTurn=match.turn+1;opponent.attackCostIncrease=Number(attackCostLock[1]);}
        // 相手のワザをコピーする効果。CPUは相手の使用可能なワザから最も高い基礎ダメージを選ぶ。
        if(/choose 1 of your opponent's active pok[eé]mon's attacks and use it as this attack/i.test(attackEffect)){
          const copied=(opponentActive?.attacks||[]).slice().sort((a,b)=>Number.parseInt(String(b.damage||"").match(/\d+/)?.[0]||"0",10)-Number.parseInt(String(a.damage||"").match(/\d+/)?.[0]||"0",10))[0];
          if(copied){conditionalBonus+=Math.max(0,Number.parseInt(String(copied.damage||"").match(/\d+/)?.[0]||"0",10)-rawDamage);match.log.push("ワザ効果：相手の「"+copied.name+"」をコピーしました（基礎ダメージを参照）。");}
        }
        // さらにカードデータ内で確認されたワザ効果を処理する。
        if(!attackFailed){
          if(/^draw 1 card\.?$/i.test(attackEffect)){drawOne(player);}
          const discardAllTyped=attackEffect.match(/discard all \[([A-Z])\] energy from this pok[eé]mon/i);
          if(discardAllTyped){const type=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無"})[discardAllTyped[1]],removed=[];for(let i=player.activeEnergy.length-1;i>=0;i--)if(player.activeEnergy[i]===type)removed.push(...player.activeEnergy.splice(i,1));player.discard.push(...removed.map(x=>"エネルギー:"+x));}
          const randomTwo= /discard 2 random energy from this pok[eé]mon/i.test(attackEffect);
          if(randomTwo){for(let n=0;n<2&&player.activeEnergy.length;n++){const at=Math.floor(Math.random()*player.activeEnergy.length),energy=player.activeEnergy.splice(at,1)[0];player.discard.push("エネルギー:"+energy);}}
          const opponentSpecific=attackEffect.match(/discard a \[([A-Z])\] energy from your opponent's active pok[eé]mon/i);
          if(opponentSpecific){const type=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無"})[opponentSpecific[1]],at=opponent.activeEnergy.indexOf(type);if(at>=0){const removed=opponent.activeEnergy.splice(at,1)[0];opponent.discard.push("エネルギー:"+removed);}}
          const topThreeOpponent=/discard the top 3 cards of your opponent's deck/i.test(attackEffect);
          const topThreeSelf=/discard the top 3 cards of your deck/i.test(attackEffect);
          if(topThreeOpponent){opponent.discard.push(...opponent.deck.splice(0,3));match.log.push("ワザ効果：相手の山札の上から3枚をトラッシュしました。");}
          if(topThreeSelf){player.discard.push(...player.deck.splice(0,3));match.log.push("ワザ効果：自分の山札の上から3枚をトラッシュしました。");}
          if(/draw cards until you have the same number of cards in your hand as your opponent/i.test(attackEffect)){let count=0;while(player.hand.length<opponent.hand.length&&player.deck.length){drawOne(player);count++;}match.log.push("ワザ効果："+count+"枚引きました。");}
          if(/your opponent reveals their hand/i.test(attackEffect))match.log.push("ワザ効果：相手の手札を確認しました（"+opponent.hand.map(cardLabel).join("、")+"）。");
          const ownEnergyScale=attackEffect.match(/this attack does ([0-9]+) more damage for each energy attached to this pok[eé]mon/i);
          if(ownEnergyScale)conditionalBonus+=Number(ownEnergyScale[1])*(player.activeEnergy||[]).length;
          const typedEnergyScale=attackEffect.match(/this attack does ([0-9]+) more damage for each \[([A-Z])\] energy attached to this pok[eé]mon/i);
          if(typedEnergyScale){const type=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無"})[typedEnergyScale[2]];conditionalBonus+=Number(typedEnergyScale[1])*(player.activeEnergy||[]).filter(x=>x===type).length;}
          const pointScale=attackEffect.match(/this attack does ([0-9]+) more damage for each point you have gotten/i);
          if(pointScale)conditionalBonus+=Number(pointScale[1])*(player.points||0);
          const opponentRetreatScale=attackEffect.match(/this attack does ([0-9]+) more damage for each energy in your opponent's active pok[eé]mon's retreat cost/i);
          if(opponentRetreatScale)conditionalBonus+=Number(opponentRetreatScale[1])*Number(opponentActive?.retreatCost??opponentActive?.retreat??0);
          const discardItemScale=attackEffect.match(/this attack does ([0-9]+) more damage for each item card in your discard pile/i);
          if(discardItemScale)conditionalBonus+=Number(discardItemScale[1])*player.discard.filter(id=>allCards.find(c=>c.id===id)?.category==="グッズ").length;
          const discardPokemonScale=attackEffect.match(/this attack does ([0-9]+) more damage for each pok[eé]mon in your discard pile/i);
          if(discardPokemonScale)conditionalBonus+=Number(discardPokemonScale[1])*player.discard.filter(id=>allCards.find(c=>c.id===id)?.category==="ポケモン").length;
          const supporterDiscardScale=attackEffect.match(/this attack does ([0-9]+) more damage for each supporter card in your discard pile/i);
          if(supporterDiscardScale)conditionalBonus+=Number(supporterDiscardScale[1])*player.discard.filter(id=>allCards.find(c=>c.id===id)?.category==="サポート").length;
          const opponentPokemonEnergyScale=attackEffect.match(/this attack does ([0-9]+) damage for each energy attached to all of your opponent's pok[eé]mon/i);
          if(opponentPokemonEnergyScale)conditionalBonus+=Number(opponentPokemonEnergyScale[1])*((opponent.activeEnergy||[]).length+(opponent.benchEnergy||[]).reduce((n,x)=>n+x.length,0));
          const ownBenchTyped=attackEffect.match(/this attack does ([0-9]+) damage for each of your benched \[([A-Z])\] pok[eé]mon/i);
          if(ownBenchTyped){const type=({G:"草",R:"炎",W:"水",L:"雷",P:"超",F:"闘",D:"悪",M:"鋼",C:"無"})[ownBenchTyped[2]];conditionalBonus+=Number(ownBenchTyped[1])*(player.bench||[]).filter(id=>allCards.find(c=>c.id===id)?.element===type).length;}
          const evolutionBench=attackEffect.match(/this attack does ([0-9]+) more damage for each evolution pok[eé]mon on your bench/i);
          if(evolutionBench)conditionalBonus+=Number(evolutionBench[1])*(player.bench||[]).filter(id=>{const c=allCards.find(x=>x.id===id);return c&&/1進化|2進化|stage 1|stage 2/i.test(String(c.stage||""));}).length;
          const remainingHpEqual=/this attack does damage to your opponent's active pok[eé]mon equal to this pok[eé]mon's remaining hp/i.test(attackEffect);
          if(remainingHpEqual){const hp=Number(activeCard?.health??activeCard?.hp??0);conditionalBonus=Math.max(0,hp-(Number(player.activeDamage)||0)-rawDamage);}
          const damagedEqual=/this attack does damage to your opponent's active pok[eé]mon equal to the damage this pok[eé]mon has on it/i.test(attackEffect);
          if(damagedEqual)conditionalBonus=Math.max(0,(Number(player.activeDamage)||0)-rawDamage);
          const halving=/halve your opponent's active pok[eé]mon's remaining hp, rounded down/i.test(attackEffect);
          if(halving){const hp=Number(opponentActive?.health??opponentActive?.hp??0),remaining=Math.max(0,hp-(opponent.activeDamage||0));conditionalBonus=Math.max(0,Math.floor(remaining/2)-(rawDamage));}
          const energyPerHead=attackEffect.match(/flip a coin for each energy attached to this pok[eé]mon\. this attack does ([0-9]+) damage for each heads/i);
          if(energyPerHead){let heads=0;for(let n=0;n<(player.activeEnergy||[]).length;n++)if(Math.random()<0.5)heads++;forcedDamage=heads*Number(energyPerHead[1]);match.log.push("ワザ効果：エネルギーごとのコイントスでオモテ"+heads+"回。");}
          const twoHeads=attackEffect.match(/flip 2 coins\. if both of them are heads, this attack does ([0-9]+) more damage/i);
          if(twoHeads){const heads=(Math.random()<0.5?1:0)+(Math.random()<0.5?1:0);if(heads===2)conditionalBonus+=Number(twoHeads[1]);}
          const bothConfused=/both active pok[eé]mon are now confused/i.test(attackEffect);
          const bothAsleep=/both active pok[eé]mon are now asleep/i.test(attackEffect);
          if(bothConfused||bothAsleep){const key=bothConfused?"confused":"asleep";ensureConditions(player)[key]=true;ensureConditions(opponent)[key]=true;match.log.push("ワザ効果：両方のバトルポケモンに状態異常を与えました。");}
          const bothActiveStatus=attackEffect.match(/both active pok[eé]mon are now (confused|asleep)/i);
          if(bothActiveStatus){const key=bothActiveStatus[1].toLowerCase();ensureConditions(player)[key]=true;ensureConditions(opponent)[key]=true;}
          if(/this attack's damage isn't affected by weakness/i.test(attackEffect))player.ignoreWeaknessThisAttack=true;
          const nextNamedBonus=attackEffect.match(/during your next turn, this pok[eé]mon's ([^']+) attack does \+([0-9]+) damage/i);
          if(nextNamedBonus){player.nextAttackBonuses=player.nextAttackBonuses||{};player.nextAttackBonuses[nextNamedBonus[1].toLowerCase()]=Number(nextNamedBonus[2]);}
          const nextNoAttack=attackEffect.match(/during your next turn, this pok[eé]mon can't use ([^.]+)\.?/i);
          if(nextNoAttack){player.cannotUseAttackNameTurn=match.turn+2;player.cannotUseAttackName=nextNoAttack[1].toLowerCase();}
          const preventAll=attackEffect.match(/during your opponent's next turn, prevent all damage done to this pok[eé]mon by attacks/i);
          if(preventAll)player.preventAttackDamageTurn=match.turn+1;
          const preventSmall=attackEffect.match(/during your opponent's next turn, prevent all damage done to this pok[eé]mon by attacks if that damage is ([0-9]+) or less/i);
          if(preventSmall){player.preventAttackDamageTurn=match.turn+1;player.preventAttackDamageMax=Number(preventSmall[1]);}
          const noWeakness=attackEffect.match(/during your opponent's next turn, this pok[eé]mon has no weakness/i);
          if(noWeakness)player.noWeaknessTurn=match.turn+1;
          const loseAbility=/the defending pok[eé]mon loses all abilities\. this effect lasts until the defending pok[eé]mon leaves the active spot/i.test(attackEffect);
          if(loseAbility)opponent.abilitiesSuppressed=true;
          const attackSwitchCoin=/flip a coin\. if heads, your opponent shuffles their active pok[eé]mon back into their deck/i.test(attackEffect);
          if(attackSwitchCoin&&Math.random()<0.5&&opponent.bench.length){const old=opponent.active;opponent.deck.push(old);opponent.active=opponent.bench.shift();opponent.activeEnergy=opponent.benchEnergy.shift()||[];opponent.activeDamage=opponent.benchDamage.shift()||0;opponent.activeStack=opponent.benchStacks.shift()||[];opponent.activeConditions=emptyConditions();match.log.push("ワザ効果：相手のバトルポケモンを山札に戻しました。");}
          const flipHand=/flip a coin\. if heads, put your opponent's active pok[eé]mon into their hand/i.test(attackEffect);
          if(flipHand&&Math.random()<0.5&&opponent.bench.length){opponent.hand.push(opponent.active,...(opponent.activeStack||[]));opponent.active=opponent.bench.shift();opponent.activeEnergy=opponent.benchEnergy.shift()||[];opponent.activeDamage=opponent.benchDamage.shift()||0;opponent.activeStack=opponent.benchStacks.shift()||[];opponent.activeConditions=emptyConditions();}
          const flipKnockout=/flip 2 coins\. if both of them are heads, your opponent's active pok[eé]mon is knocked out/i.test(attackEffect);
          if(flipKnockout&&(Math.random()<0.25)&&opponent.active){const hp=Number(opponentActive?.health??opponentActive?.hp??0);opponent.activeDamage=Math.max(opponent.activeDamage||0,hp);}
          const opponentRemainingTen=/flip a coin\. if heads, your opponent's active pok[eé]mon's remaining hp is now 10/i.test(attackEffect);
          if(opponentRemainingTen&&Math.random()<0.5){const hp=Number(opponentActive?.health??opponentActive?.hp??0);opponent.activeDamage=Math.max(0,hp-10);}
          const opponentHandItem=/discard a random item card from your opponent's hand/i.test(attackEffect);
          if(opponentHandItem){const candidates=opponent.hand.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>x.card?.category==="グッズ");if(candidates.length){const x=candidates[Math.floor(Math.random()*candidates.length)];opponent.hand.splice(x.index,1);opponent.discard.push(x.id);}}
          const topRandomEvolution=attackEffect.match(/put a random card that evolves from ([^ ]+) from your deck into your hand/i);
          if(topRandomEvolution){const baseName=topRandomEvolution[1].toLowerCase(),candidates=player.deck.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>x.card?.evolves_from&&String(x.card.evolves_from).toLowerCase()===baseName);if(candidates.length){const chosen=candidates[Math.floor(Math.random()*candidates.length)];player.deck.splice(chosen.index,1);player.hand.push(chosen.id);match.log.push("ワザ効果：進化カード「"+cardLabel(chosen.id)+"」を手札に加えました。");}}
        }
        // 追加の複合・特殊条件ワザ。
        if(!attackFailed){
          const coinAttackLock=/during your opponent's next turn, if the defending pok[eé]mon tries to use an attack, your opponent flips a coin\. if tails, that attack doesn't happen/i.test(attackEffect);
          if(coinAttackLock)opponent.opponentAttackFailsTurn=match.turn+1;
          if(/during your opponent's next turn, the defending pok[eé]mon can't attack/i.test(attackEffect))opponent.cannotAttackTurn=match.turn+1;
          const coinPerOwn=/flip a coin for each pok[eé]mon you have in play\. this attack does ([0-9]+) damage for each heads/i.test(attackEffect);
          if(coinPerOwn){let heads=0;for(let n=0;n<1+(player.bench||[]).length;n++)if(Math.random()<0.5)heads++;forcedDamage=heads*Number(coinPerOwn[1]);}
          const coinPerMetal=/flip a coin for each \[M\] energy attached to this pok[eé]mon\. this attack does ([0-9]+) damage for each heads/i.test(attackEffect);
          if(coinPerMetal){let heads=0;for(const e of player.activeEnergy||[])if(e==="鋼"&&Math.random()<0.5)heads++;forcedDamage=heads*Number(coinPerMetal[1]);}
          const distinctEnergy=/this attack does ([0-9]+) more damage for each type of energy attached to this pok[eé]mon/i.test(attackEffect);
          if(distinctEnergy)conditionalBonus+=Number(distinctEnergy[1])*new Set(player.activeEnergy||[]).size;
          const opponentAbilities=/this attack does ([0-9]+) more damage for each of your opponent's pok[eé]mon in play that has an ability/i.test(attackEffect);
          if(opponentAbilities){const count=[opponent.active,...(opponent.bench||[])].filter(id=>allCards.find(c=>c.id===id)?.abilities?.some(a=>a?.name||a?.effect)).length;conditionalBonus+=Number(opponentAbilities[1])*count;}
          const toolScale=attackEffect.match(/this attack does ([0-9]+) damage for each pok[eé]mon tool attached to all of your pok[eé]mon/i);
          if(toolScale){const count=(player.activeTools||[]).length+(player.benchTools||[]).reduce((n,x)=>n+x.length,0);conditionalBonus+=Number(toolScale[1])*count;}
          const damageLessSelf=/this attack's damage is reduced by the amount of damage this pok[eé]mon has on it/i.test(attackEffect);
          if(damageLessSelf)conditionalBonus-=Math.min(rawDamage,Number(player.activeDamage)||0);
          const coinStatusChoice=/choose either poisoned or confused\. your opponent's active pok[eé]mon is now affected by that special condition/i.test(attackEffect);
          if(coinStatusChoice){const key=Math.random()<0.5?"poisoned":"confused";ensureConditions(opponent)[key]=true;match.log.push("ワザ効果：相手に"+(key==="poisoned"?"どく":"こんらん")+"を与えました。");}
          const randomEnergyBoth=/discard a random energy from both active pok[eé]mon/i.test(attackEffect);
          if(randomEnergyBoth){for(const target of [player,opponent])if(target.activeEnergy?.length){const at=Math.floor(Math.random()*target.activeEnergy.length),e=target.activeEnergy.splice(at,1)[0];target.discard.push("エネルギー:"+e);}}
          const randomEnergyTypeChange=/change the type of a random energy attached to your opponent's active pok[eé]mon to 1 of the following at random/i.test(attackEffect);
          if(randomEnergyTypeChange&&opponent.activeEnergy?.length){const types=["草","炎","水","雷","超","闘","悪","鋼"],at=Math.floor(Math.random()*opponent.activeEnergy.length),type=types[Math.floor(Math.random()*types.length)];opponent.activeEnergy[at]=type;match.log.push("ワザ効果：相手のエネルギー1個を"+type+"に変更しました。");}
          const nextEnergyType=/change the type of the next energy that will be generated for your opponent to 1 of the following at random/i.test(attackEffect);
          if(nextEnergyType){const types=["草","炎","水","雷","超","闘","悪","鋼"];opponent.energyZone.next=types[Math.floor(Math.random()*types.length)];match.log.push("ワザ効果：相手の次のエネルギータイプを変更しました。");}
          const attachEnergySleep=/during your opponent's next turn, if they attach energy from their energy zone to the defending pok[eé]mon, that pok[eé]mon will be asleep/i.test(attackEffect);
          if(attachEnergySleep)opponent.asleepIfAttachActiveTurn=match.turn+1;
          const delayedDamage=attackEffect.match(/at the end of your opponent's next turn, do ([0-9]+) damage to the defending pok[eé]mon/i);
          if(delayedDamage)opponent.delayedAttackDamage={turn:match.turn+1,amount:Number(delayedDamage[1])};
          const opponentToolDiscard=/discard a random pok[eé]mon tool card from your opponent's hand/i.test(attackEffect);
          if(opponentToolDiscard){const candidates=opponent.hand.map((id,index)=>({id,index,card:allCards.find(c=>c.id===id)})).filter(x=>x.card?.category==="ポケモンのどうぐ");if(candidates.length){const x=candidates[Math.floor(Math.random()*candidates.length)];opponent.hand.splice(x.index,1);opponent.discard.push(x.id);}}
          const opponentTrainerLock=/during your opponent's next turn, they can't play any trainer cards from their hand/i.test(attackEffect);
          if(opponentTrainerLock)opponent.cannotPlayTrainerTurn=match.turn+1;
          const noAttackFromTurn=/if this is the first time this pok[eé]mon has used an attack after coming into play, during your opponent's next turn, they can't use any trainer cards from their hand/i.test(attackEffect);
          if(noAttackFromTurn&&!player.attackUsedThisTurn)opponent.cannotPlayTrainerTurn=match.turn+1;
          const opponentEnergyDamage=attackEffect.match(/this attack does ([0-9]+) damage for each energy attached to your opponent's active pok[eé]mon/i);
          if(opponentEnergyDamage)forcedDamage=Number(opponentEnergyDamage[1])*(opponent.activeEnergy||[]).length;
          const opponentRetreatEnergyBonus=attackEffect.match(/this attack does ([0-9]+) more damage for each energy in your opponent's active pok[eé]mon's retreat cost/i);
          if(opponentRetreatEnergyBonus)conditionalBonus+=Number(opponentRetreatEnergyBonus[1])*Number(opponentActive?.retreat??0);
        }
        // ポケポケには抵抗力がないため計算しない。弱点が一致した場合のみ+20。
        const weakness=defenderCard?.weakness||"";
        const attackerType=activeCard?.element||"";
        const stadiumCard=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
        const stadiumEffect=String(stadiumCard?.effect||"").toLowerCase();
        let weaknessBonus=!player.ignoreWeaknessThisAttack&&opponent.noWeaknessTurn!==match.turn&&weakness&&attackerType&&jaType(weakness)===jaType(attackerType)?20:0;
        if(weaknessBonus&&/apply weakness as ×2/i.test(stadiumEffect)&&!activeCard?.mega)weaknessBonus*=2;
        let stadiumBonus=0;
        if(/attacks used by stage 1 pok[eé]mon in play .* do \+10 damage/i.test(stadiumEffect)&&/1進化|stage 1/i.test(String(activeCard?.stage||"")))stadiumBonus+=10;
        if(/attacks used by each \[ f \] pok[eé]mon in play .* do \+20 damage .* active pok[eé]mon ex/i.test(stadiumEffect)&&jaType(activeCard?.element)==="闘"&&isExCard(defenderCard))stadiumBonus+=20;
        let amount=attackFailed?0:(forcedDamage===null?rawDamage:forcedDamage)+conditionalBonus+weaknessBonus+stadiumBonus;
        if(opponent.preventAttackDamageTurn===match.turn){amount=0;match.log.push("ワザ効果：相手の防御効果によりダメージとワザの効果を防ぎました。");}
        else if(opponent.damageReductionTurn===match.turn&&amount>0){const reduced=Math.min(amount,Number(opponent.damageReduction)||0);amount-=reduced;match.log.push("ワザ効果：受けるダメージを"+reduced+"軽減しました。");}
        if(player.damageOutputReductionTurn===match.turn&&amount>0){const reduced=Math.min(amount,Number(player.damageOutputReduction)||0);amount-=reduced;match.log.push("ワザ効果：このポケモンのワザのダメージを"+reduced+"軽減しました。");}
        const conditionEffect=attackEffect.match(/^(your opponent's active pok[eé]mon|this pok[eé]mon|your active pok[eé]mon) is now (poisoned|burned|asleep|paralyzed|confused)(?: and (poisoned|burned|asleep|paralyzed|confused))?\.?$/i);
        if(conditionEffect&&!attackFailed){const target=/^(?:this pok[eé]mon|your active pok[eé]mon)/i.test(conditionEffect[1])?player:opponent;const state=ensureConditions(target);for(const kind of [conditionEffect[2],conditionEffect[3]].filter(Boolean).map(x=>x.toLowerCase())){state[kind]=true;if(["asleep","paralyzed","confused"].includes(kind)){state.asleep=kind==="asleep";state.paralyzed=kind==="paralyzed";state.confused=kind==="confused";}match.log.push(target.deckName+"："+cardLabel(target.active)+"は"+({poisoned:"どく",burned:"やけど",asleep:"ねむり",paralyzed:"マヒ",confused:"こんらん"}[kind])+"になりました。");}}
        // ワザ使用後に自分のバトルポケモンを回復する効果。
        const healSelfAttack=attackEffect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+this[ ]+pok[eé]mon\.?$/i);
        if(healSelfAttack&&!attackFailed){
          const healed=Math.min(Number(healSelfAttack[1]),player.activeDamage||0);
          player.activeDamage=Math.max(0,(player.activeDamage||0)-healed);
          match.log.push("ワザ効果："+cardLabel(player.active)+"のダメージを"+healed+"回復しました。");
        }
        // ワザ効果で自分のポケモン1匹または全員を回復する。
        const healOneAttack=attackEffect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+1[ ]+of[ ]+your[ ]+pok[eé]mon\.?$/i);
        const healEachAttack=attackEffect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+each[ ]+of[ ]+your[ ]+pok[eé]mon\.?$/i);
        const healAllAttack=attackEffect.match(/^heal[ ]+([0-9]+)[ ]+damage[ ]+from[ ]+all[ ]+of[ ]+your[ ]+pok[eé]mon\.?$/i);
        if(!attackFailed&&(healOneAttack||healEachAttack||healAllAttack)){
          const healAmount=Number((healOneAttack||healEachAttack||healAllAttack)[1]);
          const healTargets=[{label:"バトル場の"+cardLabel(player.active),get:()=>player.activeDamage||0,set:value=>{player.activeDamage=value;}}];
          (player.bench||[]).forEach((id,index)=>healTargets.push({label:"ベンチの"+cardLabel(id),get:()=>player.benchDamage?.[index]||0,set:value=>{player.benchDamage=player.benchDamage||player.bench.map(()=>0);player.benchDamage[index]=value;}}));
          const selected=healOneAttack?healTargets.filter(target=>target.get()>0).sort((a,b)=>b.get()-a.get()).slice(0,1):healTargets;
          let totalHealed=0;
          selected.forEach(target=>{const before=target.get(),after=Math.max(0,before-healAmount);target.set(after);totalHealed+=before-after;});
          match.log.push("ワザ効果："+(healOneAttack?"自分のポケモン1匹": "自分のポケモン全員")+"のダメージを合計"+totalHealed+"回復しました。");
        }
        // ワザ使用後に自分のバトルポケモンのエネルギーをすべてトラッシュする効果。
        if(/^discard[ ]+all[ ]+energy[ ]+from[ ]+this[ ]+pok[eé]mon\.?$/i.test(attackEffect)&&!attackFailed){
          const removed=player.activeEnergy.splice(0);
          player.discard.push(...removed.map(type=>"エネルギー:"+type));
          match.log.push("ワザ効果："+cardLabel(player.active)+"のエネルギー"+removed.length+"個をトラッシュしました。");
        }
        // 相手のバトル場とベンチ全員に同時に追加ダメージを与える効果。
        const allOpponentDamage=attackEffect.match(/^(?:this attack[ ]+)?(?:also[ ]+)?does[ ]+([0-9]+)[ ]+damage[ ]+to[ ]+each of your opponent's pok[eé]mon\.?$/i);
        // 相手のバトル場とベンチ1匹に同じ追加ダメージを与える効果。
        const activeAndBenchDamage=attackEffect.match(/^(?:this attack[ ]+)?(?:also[ ]+)?does[ ]+([0-9]+)[ ]+damage[ ]+to your opponent's active pok[eé]mon and 1 of their benched pok[eé]mon\.?$/i);
        if(!attackFailed&&allOpponentDamage){
          const extra=Number(allOpponentDamage[1]);
          amount+=extra;
          applyDamageToOpponentBench(playerIndex,extra,"all",attack.name);
          match.log.push("ワザ効果：相手のバトル場とベンチ全員にそれぞれ"+extra+"ダメージ。");
        }else if(!attackFailed&&activeAndBenchDamage){
          const extra=Number(activeAndBenchDamage[1]);
          amount+=extra;
          applyDamageToOpponentBench(playerIndex,extra,"one",attack.name);
          match.log.push("ワザ効果：相手のバトル場とベンチ1匹にそれぞれ"+extra+"ダメージ。");
        }
        const ownBenchDamage=attackEffect.match(/this attack also does ([0-9]+) damage to each of your benched pok[eé]mon/i);
        if(ownBenchDamage&&!attackFailed)applyDamageToOwnBench(playerIndex,Number(ownBenchDamage[1]),attack.name);
        const opponentBenchCoinDamage=attackEffect.match(/flip ([0-9]+) coins?\. this attack also does ([0-9]+) damage for each heads to each of your opponent's benched pok[eé]mon/i);
        if(opponentBenchCoinDamage&&!attackFailed){let heads=0;for(let n=0;n<Number(opponentBenchCoinDamage[1]);n++)if(Math.random()<0.5)heads++;const damage=heads*Number(opponentBenchCoinDamage[2]);if(damage)applyDamageToOpponentBench(playerIndex,damage,"all",attack.name);match.log.push("ワザ効果：ベンチへのコイントスはオモテ"+heads+"回。各ベンチに"+damage+"ダメージ。");}
        // ベンチへの追加ダメージ。ベンチへのダメージには弱点を加算しない。
        const benchDamageEffect=attackEffect.match(/^(?:this attack[ ]+)?(?:also[ ]+)?does[ ]+([0-9]+)[ ]+damage[ ]+to[ ]+(1 of your opponent's benched pok[eé]mon|each of your opponent's benched pok[eé]mon|all of your opponent's benched pok[eé]mon)\.?$/i);
        if(benchDamageEffect&&!attackFailed){
          const targetMode=/^1 of /i.test(benchDamageEffect[2])?"one":"all";
          applyDamageToOpponentBench(playerIndex,Number(benchDamageEffect[1]),targetMode,attack.name);
        }
        opponent.activeDamage=(opponent.activeDamage||0)+amount;
        if(amount>0&&opponent.retaliationTurn===match.turn){player.activeDamage=(player.activeDamage||0)+(Number(opponent.retaliationDamage)||0);match.log.push("ワザ効果：反撃により自分のバトルポケモンに"+opponent.retaliationDamage+"ダメージ。");}
        player.attackUsedThisTurn=true;
        if(/sweets relay/i.test(attack.name||"")){player.sweetsRelayUses=(player.sweetsRelayUses||0)+1;player.sweetsRelayUsedThisTurn=true;}
        match.log.push(player.deckName+"："+cardLabel(player.active)+"の「"+attack.name+"」を使用。"+amount+"ダメージ"+(conditionalBonus?"（条件追加 "+conditionalBonus+"）":"")+(weaknessBonus?"（弱点 "+weaknessBonus+" 追加）":"")+"を与えました。");
        const defenderHp=Number(defenderCard?.health??defenderCard?.hp??0);
        if(defenderHp>0&&opponent.activeDamage>=defenderHp){
          const knockedOutId=opponent.active;
          const knockedOutName=String(defenderCard?.name||"");
          const isMegaEx=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(knockedOutName);
          const prize=isMegaEx?3:(/\bex\b|ＥＸ/i.test(knockedOutName)?2:1);
          player.points+=prize;
          opponent.knockedOutByAttackThisTurn=true;
          opponent.discard.push(...(opponent.activeStack||[]),knockedOutId);
          opponent.activeStack=[];
          opponent.discard.push(...(opponent.activeEnergy||[]).map(type=>"エネルギー:"+type));
          match.log.push(opponent.deckName+"："+cardLabel(knockedOutId)+"がきぜつ。CPU "+(playerIndex+1)+"が"+prize+"ポイント獲得しました。");
          opponent.activeEnergy=[];
          opponent.activeDamage=0;
          opponent.activeConditions=emptyConditions();
          if(opponent.bench.length){
            opponent.active=opponent.bench.shift();
            opponent.activeEnergy=opponent.benchEnergy.shift()||[];
            opponent.activeDamage=(opponent.benchDamage||[]).shift()||0;
            opponent.activeStack=(opponent.benchStacks||[]).shift()||[];
            opponent.evolvedThisTurn=(opponent.benchEvolvedThisTurn||[]).shift()||false;
            opponent.activeAbilityUsedThisTurn=(opponent.benchAbilityUsedThisTurn||[]).shift()||false;
            opponent.benchPlayedThisTurn=(opponent.benchPlayedThisTurn||[]).slice(1);
            opponent.benchEnergy=opponent.benchEnergy||[];
            match.log.push(opponent.deckName+"："+cardLabel(opponent.active)+"をバトル場に出しました。");
          }else{
            match.status="finished";
            match.winner=playerIndex;
            match.log.push("ベンチポケモンがいないため、CPU "+(playerIndex+1)+"の勝利です。");
          }
          if(player.points>=3){
            match.status="finished";
            match.winner=playerIndex;
            match.log.push("3ポイントに到達したため、CPU "+(playerIndex+1)+"の勝利です。");
          }
        }
        const attackerNow=allCards.find(card=>card.id===player.active),attackerHp=Number(attackerNow?.health??attackerNow?.hp??0);
        if(match.status!=="finished"&&attackerHp>0&&(player.activeDamage||0)>=attackerHp){
          const fallenId=player.active,name=String(attackerNow?.name||""),prize=/(?:mega|メガ).*ex|メガ.*ＥＸ/i.test(name)?3:(/\\bex\\b|ＥＸ/i.test(name)?2:1);
          opponent.points+=prize;player.discard.push(...(player.activeStack||[]),fallenId,...(player.activeEnergy||[]).map(type=>"エネルギー:"+type));player.activeStack=[];player.activeEnergy=[];player.activeDamage=0;player.activeConditions=emptyConditions();
          match.log.push("ワザの反動で"+cardLabel(fallenId)+"がきぜつ。相手が"+prize+"ポイント獲得しました。");
          if(player.bench.length){player.active=player.bench.shift();player.activeEnergy=player.benchEnergy.shift()||[];player.activeDamage=player.benchDamage.shift()||0;player.activeStack=player.benchStacks.shift()||[];player.activeConditions=emptyConditions();player.activeMovedFromBenchTurn=match.turn;}
          else{match.status="finished";match.winner=1-playerIndex;}
          if(opponent.points>=3){match.status="finished";match.winner=1-playerIndex;}
        }
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-energy-target]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex];
        if(playerIndex!==match.currentPlayer||player.attachedThisTurn||player.energyZone.available===null)return;
        const energy=player.energyZone.available;
        if(button.dataset.energyTarget==="active"){player.activeEnergy.push(energy);match.log.push(player.deckName+"："+energy+"エネルギーをバトル場につけました。");}
        else{const benchIndex=Number(button.dataset.benchIndex);if(!Number.isInteger(benchIndex)||!player.benchEnergy[benchIndex])return;player.benchEnergy[benchIndex].push(energy);match.log.push(player.deckName+"："+energy+"エネルギーをベンチの"+cardLabel(player.bench[benchIndex])+"につけました。");}
        player.energyZone.available=null;player.attachedThisTurn=true;
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-evolve-target]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex];
        const handIndex=Number(button.dataset.handIndex),evolutionId=player.hand[handIndex],evolution=allCards.find(card=>card.id===evolutionId);
        if(playerIndex!==match.currentPlayer||player.turnsTaken<2||!evolution||!evolution.evolves_from)return;
        const target=button.dataset.evolveTarget,benchIndex=Number(button.dataset.benchIndex);
        const baseId=target==="active"?player.active:player.bench[benchIndex],base=allCards.find(card=>card.id===baseId);
        if(!base||String(evolution.evolves_from).toLocaleLowerCase("ja")!==String(base.name||"").toLocaleLowerCase("ja"))return;
        if(target==="active"&&player.evolvedThisTurn)return;
        if(target==="bench"&&(!Number.isInteger(benchIndex)||!player.bench[benchIndex]||player.benchEvolvedThisTurn?.[benchIndex]))return;
        player.hand.splice(handIndex,1);
        if(target==="active"){player.activeStack=player.activeStack||[];player.activeStack.push(player.active);player.active=evolutionId;player.evolvedThisTurn=true;player.activeAbilityUsedThisTurn=false;const hadConditions=Object.values(ensureConditions(player)).some(Boolean);player.activeConditions=emptyConditions();if(hadConditions)match.log.push("進化したため、バトル場の状態異常がすべて回復しました。");}
        else{player.benchStacks=player.benchStacks||player.bench.map(()=>[]);player.benchStacks[benchIndex]=player.benchStacks[benchIndex]||[];player.benchStacks[benchIndex].push(player.bench[benchIndex]);player.bench[benchIndex]=evolutionId;player.benchEvolvedThisTurn[benchIndex]=true;player.benchAbilityUsedThisTurn=player.benchAbilityUsedThisTurn||player.bench.map(()=>false);player.benchAbilityUsedThisTurn[benchIndex]=false;}
        match.log.push(player.deckName+"："+base.name+"が"+evolution.name+"に進化しました。");
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-rare-candy-target]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex];
        const candyIndex=Number(button.dataset.candyIndex),evolutionIndex=Number(button.dataset.evolutionIndex);
        const candyId=player.hand[candyIndex],evolutionId=player.hand[evolutionIndex];
        const candy=allCards.find(card=>card.id===candyId),evolution=allCards.find(card=>card.id===evolutionId);
        const target=button.dataset.rareCandyTarget,benchIndex=Number(button.dataset.benchIndex);
        if(playerIndex!==match.currentPlayer||player.turnsTaken<2||!candy||!/^(ふしぎなアメ|rare candy)$/i.test(String(candy.name||"").trim())||!evolution||!isEvolutionStage(evolution,2)||candyIndex===evolutionIndex)return;
        const baseId=target==="active"?player.active:player.bench[benchIndex],base=allCards.find(card=>card.id===baseId);
        if(!base||base.category!=="ポケモン"||!(/たね|basic/i.test(String(base.stage||""))||String(base.stage||"").toLocaleLowerCase("ja")==="basic"))return;
        if(target==="active"&&player.evolvedThisTurn)return;
        if(target==="bench"&&(!Number.isInteger(benchIndex)||!player.bench[benchIndex]||player.benchEvolvedThisTurn?.[benchIndex]))return;
        const stage1=allCards.find(card=>card.category==="ポケモン"&&isEvolutionStage(card,1)&&sameCardName(card.name,evolution.evolves_from));
        const validEvolution=sameCardName(evolution.evolves_from,base.name)||(stage1&&sameCardName(stage1.evolves_from,base.name));
        if(!validEvolution)return;
        player.hand.splice(Math.max(candyIndex,evolutionIndex),1);
        player.hand.splice(Math.min(candyIndex,evolutionIndex),1);
        if(target==="active"){player.activeStack=player.activeStack||[];player.activeStack.push(player.active);player.active=evolutionId;player.evolvedThisTurn=true;player.activeAbilityUsedThisTurn=false;const hadConditions=Object.values(ensureConditions(player)).some(Boolean);player.activeConditions=emptyConditions();if(hadConditions)match.log.push("進化したため、バトル場の状態異常がすべて回復しました。");}
        else{player.benchStacks=player.benchStacks||player.bench.map(()=>[]);player.benchStacks[benchIndex]=player.benchStacks[benchIndex]||[];player.benchStacks[benchIndex].push(player.bench[benchIndex]);player.bench[benchIndex]=evolutionId;player.benchEvolvedThisTurn[benchIndex]=true;}
        match.log.push(player.deckName+"：ふしぎなアメを使い、"+base.name+"を1進化を飛ばして"+evolution.name+"に進化させました。");
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelectorAll("[data-retreat-index]").forEach(button=>button.addEventListener("click",()=>{
        const playerIndex=Number(button.dataset.playerIndex),player=match.players[playerIndex];
        const benchIndex=Number(button.dataset.retreatIndex);
        if(playerIndex!==match.currentPlayer||player.retreatUsedThisTurn||!Number.isInteger(benchIndex)||!player.bench[benchIndex])return;
        const activeCard=allCards.find(card=>card.id===player.active);
        const currentStadium=match.stadium?allCards.find(c=>c.id===match.stadium.id):null;
        const reducePsychicRetreat=/retreat cost of each \[ p \] pok[eé]mon in play \(both yours and your opponent's\) is 2 less/i.test(String(currentStadium?.effect||""));
        const cost=Math.max(0,(Number(activeCard?.retreatCost??activeCard?.retreat??0)||0)-(reducePsychicRetreat&&jaType(activeCard?.element)==="超"?2:0));
        if((player.activeEnergy||[]).length<cost)return;
        const discarded=player.activeEnergy.splice(0,cost);
        player.discard.push(...discarded.map(type=>"エネルギー:"+type));const hadConditions=Object.values(ensureConditions(player)).some(Boolean);player.activeConditions=emptyConditions();if(hadConditions)match.log.push(player.deckName+"："+cardLabel(player.active)+"はにげて状態異常が回復しました。");
        const nextActive=player.bench.splice(benchIndex,1)[0];
        const nextEnergy=player.benchEnergy.splice(benchIndex,1)[0]||[];
        const nextDamage=(player.benchDamage||[]).splice(benchIndex,1)[0]||0;
        const nextStack=(player.benchStacks||[]).splice(benchIndex,1)[0]||[];
        const nextEvolved=(player.benchEvolvedThisTurn||[]).splice(benchIndex,1)[0]||false;
        const nextPlayed=(player.benchPlayedThisTurn||[]).splice(benchIndex,1)[0]||false;
        player.benchAbilityUsedThisTurn=player.benchAbilityUsedThisTurn||player.bench.map(()=>false);
        const nextAbilityUsed=player.benchAbilityUsedThisTurn.splice(benchIndex,1)[0]||false;
        player.bench.push(player.active);
        player.benchEnergy.push(player.activeEnergy);
        player.benchDamage.push(player.activeDamage||0);
        player.benchStacks.push(player.activeStack||[]);
        player.benchEvolvedThisTurn.push(player.evolvedThisTurn||false);
        player.benchPlayedThisTurn.push(player.activePlayedThisTurn||false);
        player.benchAbilityUsedThisTurn.push(player.activeAbilityUsedThisTurn||false);
        player.activeAbilityUsedThisTurn=nextAbilityUsed;
        player.active=nextActive;
        player.activeEnergy=nextEnergy;
        player.activeDamage=nextDamage;
        player.activeStack=nextStack;
        player.evolvedThisTurn=nextEvolved;
        player.benchPlayedThisTurn=player.benchPlayedThisTurn||[];
        player.activePlayedThisTurn=nextPlayed;
        player.retreatUsedThisTurn=true;
        match.log.push(player.deckName+"："+cardLabel(player.bench[player.bench.length-1])+"がにげる。エネルギー"+cost+"個をトラッシュし、"+cardLabel(player.active)+"と交代しました。");
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      }));
      board.querySelector("#battle-auto-turn").addEventListener("click",async()=>{
        if(autoTurnRunning||match.status==="finished")return;
        autoTurnRunning=true;
        const pause=()=>new Promise(resolve=>setTimeout(resolve,35));
        const runActions=async(selector,limit=4)=>{
          for(let i=0;i<limit&&match.status!=="finished";i++){
            const action=board.querySelector(selector);
            if(!action||action.disabled)break;
            action.click();
            await pause();
          }
        };
        try{
          await runActions("button[data-use-stadium]",1);
          await runActions("button[data-play-basic-index]",3);
          await runActions("button[data-evolve-target]",4);
          await runActions("button[data-rare-candy-target]",1);
          await runActions("button[data-use-ability]",1);
          await runActions("button[data-use-bench-ability]",3);
          const energyAction=board.querySelector('button[data-energy-target="active"]')||board.querySelector('button[data-energy-target="bench"]');
          if(energyAction){energyAction.click();await pause();}
          await runActions("button[data-play-trainer-index]",10);
          await runActions('button[data-attack-index]:not([disabled])',1);
          if(match.status!=="finished"){
            const endButton=board.querySelector("#battle-next-turn");
            if(endButton)endButton.click();
          }
        }finally{
          autoTurnRunning=false;
          const refreshed=board.querySelector("#battle-auto-turn");
          if(refreshed&&match.status!=="finished")refreshed.disabled=false;
        }
      });
      board.querySelector("#battle-next-turn").addEventListener("click",()=>{
        if(match.status==="finished")return;
        const endingPlayer=match.currentPlayer;processBetweenTurns(endingPlayer);if(match.status==="finished"){try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{}renderBoard();return;}match.currentPlayer=1-match.currentPlayer;match.turn++;
        drawOne(match.players[match.currentPlayer]);beginEnergyTurn(match.players[match.currentPlayer],match.currentPlayer);
        try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}catch{status.textContent="対戦状態を保存できませんでした。";}
        renderBoard();
      });
    };
    try{localStorage.setItem("pokemon-pocket-simulator-current-match-v1",JSON.stringify(match));}
    catch{status.textContent="対戦データを保存できませんでした。ブラウザの保存設定を確認してください。";return;}
    renderBoard();
  });
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    const page = button.dataset.page;
    if (page === "home") { location.reload(); return; }
    if (page === "cards") { renderCards(); return; }
    if (page === "decks") { renderDecks(); return; }
    if (page === "battle") { renderBattle(); return; }
    const [title, description] = pageInfo[page];
    content.innerHTML = `<div class="welcome-card"><p class="eyebrow">UNDER DEVELOPMENT</p><h1>${title}</h1><p class="muted">${description}</p><div class="status-row"><span class="status-dot"></span> 開発予定</div></div>`;
  });
});
