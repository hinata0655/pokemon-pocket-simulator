const content = document.querySelector("#content");
const pages = {
  home: null,
  decks: { title: "デッキ管理", description: "デッキの作成・編集機能をここに実装します。", next: "カードデータの登録機能ができた後に追加します。" },
  battle: { title: "対戦", description: "対戦画面とターン進行をここに実装します。", next: "デッキ管理の完成後に追加します。" },
  cards: { title: "カード一覧", description: "カード名で検索し、カードの情報を確認できるようにします。", next: "次の開発ステップです。" },
  history: { title: "対戦履歴", description: "対戦結果や対戦内容を保存・確認できるようにします。", next: "対戦機能と連動させます。" }
};
document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    const page = pages[button.dataset.page];
    if (!page) {
      location.reload();
      return;
    }
    content.innerHTML = `<div class="welcome-card"><p class="eyebrow">UNDER DEVELOPMENT</p><h1>${page.title}</h1><p class="muted">${page.description}</p><div class="status-row"><span class="status-dot"></span> 開発予定</div></div><div class="step-card"><span class="step-number">i</span><div><h3>この機能について</h3><p>${page.next}</p></div></div>`;
  });
});