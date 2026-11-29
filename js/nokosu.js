// nokosu.js — 📝残す（11/30・まとめノートの要件定義§10）
//   まとめ通信＝入ってくる場所／まとめノート（naoto-web.github.io/shikumi-note/）＝ためて読み返す場所。
//   記事・学長ライブ・ながら棚の動画の「📝」を押す → 一言（なくてOK）→ まとめノートのメモ箱へ送る（題名・URL・要約は自動で付く）
//   その夜、PCのクロコが読める文に整えて、テーマに入れる
//   送り先＝まとめノートのGAS（boxAdd）。鍵は、まとめノートを開いたときに端末が覚えたもの（同じ naoto-web.github.io なので読める）
var Nokosu = (function () {
  var NOTE_GAS = 'https://script.google.com/macros/s/AKfycbzW17bxdK-TrgA9j7cr-yAM_V7cKsBQsQ2EEu_A1nGtg2EQBWKMOiG2UsA-toCDt6PpPw/exec';
  var NOTE_APP = 'https://naoto-web.github.io/shikumi-note/';
  var esc = UI.esc;

  function noteKey() {
    try { return localStorage.getItem('sn_key') || ''; } catch (e) { return ''; }
  }

  function lines(v) {
    return [].concat(v || []).join('\n');
  }

  // 記事カードから、まとめノートへ渡す材料（クロコが補足を書くときに読む）を作る
  function fromCard(it) {
    var b = it.body || {};
    var z = '';
    if (it.kind === '⭐') z = [lines(b.sanko), b.chinami || ''].join('\n');
    else if (it.kind === '🐟') z = lines(b.naze);
    else if (it.kind === '🦁') z = [b.hitokoto || '', lines(b.matome)].join('\n');
    else if (it.kind === '🎁') z = [b.shurui || '', lines(b.naiyou)].join('\n');
    var from = it.kind === '🦁' ? '学長ライブ' : 'まとめ通信';
    return { title: it.title, url: it.url || '', zairyo: z.trim().substring(0, 3500), from: from };
  }

  // src＝{title, url, zairyo, from}
  function open(src) {
    if (!noteKey()) {
      UI.openSheet('<h2>📝 残す</h2><p>この端末で、まだ「まとめノート」を開いていません。先に1回開いてから、もう一度押してください。</p>' +
        '<div class="row"><a class="btn wide" href="' + NOTE_APP + '" target="_blank" rel="noopener">まとめノートを開く</a></div>');
      return;
    }
    var sh = UI.openSheet(
      '<div class="kind-line">📝 まとめノートに残す</div><h2>' + esc(src.title || '') + '</h2>' +
      '<h3>何が刺さった？（一言・雑でOK・なくてもOK）</h3>' +
      '<textarea id="nokosuText" style="min-height:110px" placeholder="例：値上げは客数より単価が先 顧問先に使える"></textarea>' +
      '<div class="note">今夜クロコが読める文に整えて、まとめノートのテーマに入れます。</div>' +
      '<div class="row"><button class="btn wide" id="nokosuSend">残す</button></div>'
    );
    var btn = sh.querySelector('#nokosuSend');
    btn.addEventListener('click', function () {
      var text = sh.querySelector('#nokosuText').value.trim();
      btn.disabled = true;
      btn.textContent = '送っています…';
      var body = { key: noteKey(), action: 'boxAdd', text: text, title: src.title || '', url: src.url || '', zairyo: src.zairyo || '', from: src.from || 'まとめ通信' };
      fetch(NOTE_GAS, { method: 'POST', body: JSON.stringify(body) })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res.ok) throw new Error(res.error || '失敗しました');
          UI.closeSheet();
          UI.toast('📝 まとめノートに残しました');
        })
        .catch(function (err) {
          // 書いた一言は消さない（シートは開いたまま）
          btn.disabled = false;
          btn.textContent = '残す';
          UI.toast('残せませんでした：' + err.message);
        });
    });
  }

  return { open: open, fromCard: fromCard };
})();
