// osusume.js — 🎁おすすめを「作品の一覧」で見る（12/19・バックログ#22・要件定義§6.6）
//   1枚のカード＝本命1＋控え2 だったのを、アーカイブでは作品ごとに1行にばらして並べる（本命・控えの区別は出さない）
//   作品ごとのボタン＝👍良かった／😐普通／👎合わない／💡見たことある／🙅興味なし／📌見たいリスト。同じボタンをもう一度押すと取り消し
//   記録＝GAS の ippon {id, w, result, title}（ボタンの記録・理由の列に 本命／控えN：作品名）。💡は知ってる.gs の rate（💗🙂👎を選ぶ）
//   並び＝まだ何も押していない作品が上（届いた古い順）→押した作品（新しい順）。押した瞬間は動かさない（指の下で行がずれないように）
//   アーカイブのタブのピンクの数字＝まだ押していない作品の数（home.js の ipponCount がここの unpressed を使う）
var Osusume = (function () {
  var esc = UI.esc;
  var BTNS = [['良かった', '👍', '良かった'], ['普通', '😐', '普通'], ['合わない', '👎', '合わない'],
    ['知ってた', '💡', '見たことある'], ['興味なし', '🙅', '興味なし'], ['見たい', '📌', '見たい']];
  // 前の画面の値（見た・やめた）も読む
  var STATE = { 良かった: '👍 良かった', 普通: '😐 普通', 合わない: '👎 合わない', 知ってた: '💡 見たことある',
    興味なし: '🙅 興味なし', 見たい: '📌 見たいリストに入れた', 見た: '✅ 見た（感想を押せます）', やめた: '🙅 興味なし' };
  var KIND_EMOJI = { 映画: '🎬', ドラマ: '📺', 漫画: '📚', YouTube: '▶️', デート: '💑', 曲: '🎵', その他: '🎮' };
  var order = [];

  function lines(v) {
    if (Array.isArray(v)) return v;
    return String(v || '').split('\n').filter(function (s) { return s.trim(); });
  }

  // 種類＝GAS の ipponKind_ と同じ見分け方
  function kindOf(it) {
    var w = UI.ipponWaku(it);
    if (w === 'デート' || w === '曲') return w;
    var s = String((it.body || {}).shurui || '');
    if (/^🎮/.test(it.title || '')) return 'その他';
    if (/ドラマ/.test(s)) return 'ドラマ';
    if (/漫画|マンガ/.test(s)) return '漫画';
    if (/youtube|ユーチューブ/i.test(s)) return 'YouTube';
    if (/映画/.test(s)) return '映画';
    return 'その他';
  }

  // カード1枚 → 作品の配列（w＝'0' 本命・'1' '2' 控え）
  function works(it) {
    var b = it.body || {};
    var list = [{ it: it, w: '0', title: it.title, label: '', naiyou: lines(b.naiyou), naze: b.naze, ippo: b.ippo, doko: b.doko,
      url: it.url, hyoi: b.hyoi, yomikata: b.yomikata, tsuzuki: b.tsuzuki, gohan: b.gohan }];
    [].concat(b.hikae || []).slice(0, 2).forEach(function (h, i) {
      list.push({ it: it, w: String(i + 1), title: h.title || '', label: h.label || '', naiyou: lines(h.naiyou), naze: h.naze, ippo: h.ippo,
        doko: h.doko, url: h.url, tsuzuki: h.tsuzuki, gohan: h.gohan ? { name: h.gohan, url: h.gohanUrl } : null });
    });
    return list;
  }

  function doneOf(x) { return (x.it.done || {})[x.w] || ''; }
  // 💬ひとこと（12/19・バックログ#23）＝作品ごと。GAS が it.comments で返す
  var CMT_MAX = 300;
  function cmtOf(x) { return (x.it.comments || {})[x.w] || ''; }
  function btnOn(x, key) { var d = doneOf(x); return d === key || (key === '興味なし' && d === 'やめた'); }
  function idOf(x) { return x.it.id + '|' + x.w; }

  function unpressed(it) {
    return works(it).filter(function (x) { return !doneOf(x); }).length;
  }

  // 見たことある・見たい の言い換え（💑＝行った／🎵＝聴いた）
  function btnLabel(x, b) {
    var k = kindOf(x.it);
    if (b[0] === '知ってた') return k === 'デート' ? '行ったことある' : k === '曲' ? '聴いたことある' : b[2];
    return b[2];
  }
  function btnList(x) {
    var k = kindOf(x.it);
    return BTNS.filter(function (b) { return b[0] !== '見たい' || (k !== 'デート' && k !== '曲'); });
  }

  function btnsHtml(x) {
    return '<div class="os-btns">' + btnList(x).map(function (b) {
      return '<button class="' + (btnOn(x, b[0]) ? 'on' : '') + '" data-os-press="' + b[0] + '">' + b[1] + '<small>' + esc(btnLabel(x, b)) + '</small></button>';
    }).join('') + '</div>';
  }

  function day(it) { return String(it.added || '').substring(5, 10).replace('-', '/'); }

  function rowHtml(x) {
    var k = kindOf(x.it);
    var d = doneOf(x);
    var lead = x.naiyou[0] || '';
    return '<article class="card ippon os' + (d ? ' pressed' : '') + '" data-os="' + esc(idOf(x)) + '">' +
      '<div class="meta"><span class="kind">' + (KIND_EMOJI[k] || '🎁') + ' ' + esc(k) + '</span>' +
      (x.label ? '<span class="tag">' + esc(x.label) + '</span>' : '') + '<span class="time">' + esc(day(x.it)) + '</span></div>' +
      '<div class="title">' + esc(x.title) + '</div>' +
      (lead ? '<div class="lead">' + esc(lead) + '</div>' : '') +
      (x.doko ? '<div class="os-doko">📍 ' + esc(x.doko) + '</div>' : '') +
      (d ? '<div class="state">' + esc(STATE[d] || d) + '</div>' : '') +
      (cmtOf(x) ? '<div class="os-cmt">💬 ' + esc(cmtOf(x)) + '</div>' : '') +
      btnsHtml(x) + '</article>';
  }

  // items＝アーカイブが GAS から受け取った🎁のカード。resort＝並べ直す（開いたとき・種類を変えたとき）
  function all(items) {
    var out = [];
    items.forEach(function (it) { if (it.kind === '🎁') out = out.concat(works(it)); });
    return out;
  }

  function listHtml(items, kind, resort) {
    var xs = all(items).filter(function (x) { return !kind || kindOf(x.it) === kind; });
    if (resort || order.length !== xs.length) {
      var todo = xs.filter(function (x) { return !doneOf(x); }).sort(function (a, b) {
        return String(a.it.added).localeCompare(String(b.it.added)) || String(a.it.id).localeCompare(String(b.it.id)) || a.w.localeCompare(b.w);
      });
      var done = xs.filter(function (x) { return doneOf(x); }).sort(function (a, b) {
        return String(b.it.added).localeCompare(String(a.it.added)) || String(a.it.id).localeCompare(String(b.it.id)) || a.w.localeCompare(b.w);
      });
      order = todo.concat(done);
    } else {
      // 並びはそのまま・中身だけ新しいものに
      var map = {};
      xs.forEach(function (x) { map[idOf(x)] = x; });
      order = order.map(function (x) { return map[idOf(x)] || x; });
    }
    if (!order.length) return '<div class="empty">見つかりませんでした</div>';
    var n = order.filter(function (x) { return !doneOf(x); }).length;
    return '<div class="note os-note">まだ押していない作品 ' + n + '本が上にあります。見たら👍😐👎、知っていたら💡、気が乗らなければ🙅。押したものは、次に開いたとき下に回ります。作品を押すと、💬ひとことも書けます。</div>' +
      order.map(rowHtml).join('');
  }

  function countKinds(items) {
    var c = {};
    all(items).forEach(function (x) { var k = kindOf(x.it); c[k] = (c[k] || 0) + 1; });
    return c;
  }

  function info(items, kind) {
    var xs = all(items).filter(function (x) { return !kind || kindOf(x.it) === kind; });
    return xs.length + '作品・まだ押していない ' + xs.filter(function (x) { return !doneOf(x); }).length + '本';
  }

  function find(key) {
    for (var i = 0; i < order.length; i++) if (idOf(order[i]) === key) return order[i];
    return null;
  }

  // 作品名から（2012年・Netflix）などを外す＝知ってるもの・見たいもの に入れる名前
  function plainName(title) {
    return String(title || '').replace(/^🎮\s*/, '').replace(/[（(][^（）()]*[）)]\s*$/, '').trim() || String(title || '');
  }

  function refresh(x) {
    document.querySelectorAll('[data-os="' + idOf(x).replace(/"/g, '') + '"]').forEach(function (el) { el.outerHTML = rowHtml(x); });
    var sb = document.querySelector('#sheet [data-os-sheet]');
    if (sb && sb.dataset.osSheet === idOf(x)) sb.innerHTML = btnsHtml(x);
    // ホームが控えている🎁（タブの数字用）にも同じ値を入れる
    var homeIt = Home.lookup(x.it.id);
    if (homeIt && homeIt !== x.it) { homeIt.done = homeIt.done || {}; if (doneOf(x)) homeIt.done[x.w] = doneOf(x); else delete homeIt.done[x.w]; }
    Main.showIppon();
  }

  function setDone(x, v) {
    x.it.done = x.it.done || {};
    if (v) x.it.done[x.w] = v; else delete x.it.done[x.w];
  }

  function setCmt(x, c) {
    x.it.comments = x.it.comments || {};
    if (c) x.it.comments[x.w] = c; else delete x.it.comments[x.w];
  }

  function send(x, result, before) {
    API.call('ippon', { id: x.it.id, w: Number(x.w), result: result, title: x.w === '0' ? '' : x.title }).catch(function (err) {
      setDone(x, before);
      refresh(x);
      UI.toast('保存できませんでした：' + err.message);
    });
  }

  function press(x, key, btn) {
    var before = doneOf(x);
    var k = kindOf(x.it);
    var name = plainName(x.title);
    if (btnOn(x, key)) {
      // 取り消し（💡は知ってるものからも消す・📌は見たいリストには残る）
      setDone(x, '');
      refresh(x);
      send(x, '取り消し', before);
      if (key === '知ってた') Check.send({ shurui: k, name: name, hyoka: '', doko: '🎁カード' }).catch(function () {});
      UI.toast(key === '見たい' ? '取り消しました（見たいリストには残っています）' : '取り消しました');
      return;
    }
    if (key === '知ってた') {
      Check.choose(name, function (hyoka) {
        setDone(x, '知ってた');
        refresh(x);
        UI.toast('💡 ' + name + '＝' + (hyoka === '普通' ? '知ってる' : hyoka) + '、を記録しました');
        Check.send({ shurui: k, name: name, hyoka: hyoka, doko: '🎁カード', id: x.it.id, w: Number(x.w), title: name }).catch(function (err) {
          setDone(x, before);
          refresh(x);
          UI.toast('送れませんでした：' + err.message);
        });
      });
      return;
    }
    if (key === '見たい') Mitai.addFromCard(/^🎮/.test(x.title || '') ? '🎮' : (x.it.body || {}).shurui, x.title, x.doko, null);
    setDone(x, key);
    refresh(x);
    if (key !== '見たい') UI.toast(STATE[key] + '、を記録しました');
    send(x, key, before);
  }

  // 作品1本の中身（下から出るシート）
  function detail(x, onClose) {
    var k = kindOf(x.it);
    var date = k === 'デート', song = k === '曲';
    var g = x.gohan;
    var html = '<div class="kind-line ippon">' + (KIND_EMOJI[k] || '🎁') + ' ' + esc(k) + (x.label ? '　' + esc(x.label) : '') + '　' + esc(day(x.it)) + 'のおすすめ</div>' +
      '<h2>' + esc(x.title) + '</h2>' +
      (x.naiyou.length ? '<h3>' + (date ? '🗺 どんな場所？' : song ? '🎵 どんな曲？' : '🎬 どんな作品？') + '</h3><ul>' + x.naiyou.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '') +
      (x.naze ? '<h3>🎯 なぜNaotoに合いそう？</h3><p>' + esc(x.naze) + '</p>' : '') +
      (x.ippo ? '<h3>🚪 最初の一歩</h3><p>' + esc(x.ippo) + '</p>' : '') +
      (x.doko ? '<h3>' + (date ? '🚃 行き方' : song ? '📍 どこで聴く' : '📍 どこで見る') + '</h3><p>' + esc(x.doko) + '</p>' : '') +
      (x.yomikata ? '<h3>📱 読み方</h3><p>' + esc(x.yomikata) + '</p>' : '') +
      (x.tsuzuki ? '<h3>📖 続きを読みたくなったら</h3><p>' + esc(x.tsuzuki) + '</p>' : '') +
      (g && g.name ? '<h3>🍽 セットのご飯屋さん</h3><p><b>' + esc(g.name) + '</b>' +
        (g.genre || g.yosan ? '（' + esc([g.genre, g.yosan].filter(Boolean).join('・')) + '）' : '') + '</p>' +
        (g.naze ? '<p>' + esc(g.naze) + '</p>' : '') +
        ((g.eigyo || g.url) ? '<p class="note">' + esc(g.eigyo || '') + (g.url ? '　<a href="' + esc(g.url) + '" target="_blank" rel="noopener">お店のページへ</a>' : '') + '</p>' : '') : '') +
      (x.hyoi ? '<h3>👫 ひょいと</h3><p>' + esc(x.hyoi) + '</p>' : '') +
      '<div data-os-sheet="' + esc(idOf(x)) + '">' + btnsHtml(x) + '</div>' +
      '<h3>💬 ひとこと</h3><textarea id="osCmt" maxlength="' + CMT_MAX + '" placeholder="例：前半はだるいけど最後が最高／ひょいは途中で寝た">' + esc(cmtOf(x)) + '</textarea>' +
      '<div class="note">' + CMT_MAX + '文字まで。空にして保存すると消えます。次のおすすめを選ぶ材料になります。</div>' +
      '<div class="row"><button class="btn sub wide" data-os-cmt-save>💬 ひとことを保存</button></div>' +
      '<div class="row">' + (x.url ? '<a class="btn wide" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + (date ? '場所のページへ' : song ? '聴く場所へ' : '見る場所へ') + '</a>' : '') +
      '<button class="btn sub" data-os-nokosu>📝 残す</button></div>' +
      (date ? '' : '<div class="row"><button class="btn sub wide" data-os-suki>💗 好きなものを思い出したら足す</button></div>');
    // シートの入れ物（#sheet）は使い回し＝中の要素にだけ付ける（入れ物に付けると開くたびに重なる）
    var sh = UI.openSheet(html, onClose);
    sh.querySelector('[data-os-sheet]').addEventListener('click', function (e) {
      var b = e.target.closest('[data-os-press]');
      if (b) press(x, b.dataset.osPress, b);
    });
    sh.querySelector('[data-os-cmt-save]').addEventListener('click', function () {
      var before = cmtOf(x);
      var c = sh.querySelector('#osCmt').value.trim().substring(0, CMT_MAX);
      if (c === before) { UI.toast('変更はありません'); return; }
      setCmt(x, c);
      refresh(x);
      UI.toast(c ? '💬 ひとことを保存しました' : '💬 ひとことを消しました');
      API.call('ippon', { id: x.it.id, w: Number(x.w), result: 'コメント', comment: c, title: x.w === '0' ? '' : x.title }).catch(function (err) {
        setCmt(x, before);
        refresh(x);
        UI.toast('保存できませんでした：' + err.message);
      });
    });
    sh.querySelector('[data-os-nokosu]').addEventListener('click', function () {
      UI.closeSheet();
      Nokosu.open({ title: x.title, url: x.url || '', zairyo: [(x.it.body || {}).shurui || '', x.naiyou.join('\n')].join('\n'), from: '🎁おすすめ' });
    });
    var sk = sh.querySelector('[data-os-suki]');
    if (sk) sk.addEventListener('click', function () {
      UI.closeSheet();
      Suki.openAdd(song ? '歌手' : k);
    });
    API.call('open', { id: x.it.id }).catch(function () {});
  }

  // アーカイブの一覧のクリック（ボタン＝押す／それ以外＝中身を開く）
  function bind(container) {
    container.addEventListener('click', function (e) {
      var row = e.target.closest('[data-os]');
      if (!row) return;
      var x = find(row.dataset.os);
      if (!x) return;
      var b = e.target.closest('[data-os-press]');
      if (b) press(x, b.dataset.osPress, b);
      else detail(x);
    });
  }

  return { works: works, unpressed: unpressed, listHtml: listHtml, countKinds: countKinds, info: info, bind: bind, detail: detail };
})();
