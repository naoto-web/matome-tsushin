// nagara.js — 🎧ながら聴きの棚（11/29・要件定義§13）
//   下のタブ「🎧 ながら」。🚶ウォーキング／🏋️筋トレ の棚に5本ずつ。PCのタスク「ながら棚」が毎晩（6:30・21:00）補充する
//   ボタン＝👍良かった／😐普通／👎合わない（好みの材料）／👀見たことある（二度と出さない）／⏭替えて（気分じゃない）／🙅このチャンネルは出さない（12/19）
//   押したら棚から外れて「🗂 これまで」に入る（↩で棚に戻せる）。サムネ・題名を押すと YouTube で開く
//   保存はしない（毎回 GAS から読む・端末の保存場所を使わない＝開発/CLAUDE.md の保存の決まり）
var Nagara = (function () {
  var esc = UI.esc;
  var SHELVES = [['ウォーキング', '🚶 ウォーキング'], ['筋トレ', '🏋️ 筋トレ']];
  var BTNS = [['良かった', '👍'], ['普通', '😐'], ['合わない', '👎'], ['見たことある', '👀'], ['替えて', '⏭']];
  // 🙅チャンネルごと出さない（12/19）＝知ってるものにチャンネルが入り、次の補充からそのチャンネルをよける。↩棚に戻すで取り消し（GAS が知ってるものからも消す）
  var BLOCK = 'チャンネルごと出さない';
  var MARKS = BTNS.concat([[BLOCK, '🙅']]);
  var HINT = { 'ウォーキング': '画面を見ずに聴けるトーク・40〜70分くらい', '筋トレ': '画面を見ながらでOKの動画・30分くらい' };
  var data = null;
  var view = 'ウォーキング';
  var histFilter = '';
  var el = document.getElementById('nagaraBody');
  var queue = Promise.resolve();

  function load() {
    if (!data) el.innerHTML = '<div class="empty">読み込み中…</div>';
    return API.call('nagara').then(function (res) { data = res; render(); });
  }

  function min(sec) { return Math.round((Number(sec) || 0) / 60) + '分'; }
  function ytUrl(vid) { return 'https://www.youtube.com/watch?v=' + encodeURIComponent(vid); }
  function thumb(vid) { return 'https://i.ytimg.com/vi/' + encodeURIComponent(vid) + '/mqdefault.jpg'; }

  function chips() {
    var h = SHELVES.map(function (s) {
      var n = (data.shelves[s[0]] || []).length;
      return '<button class="chip' + (view === s[0] ? ' on' : '') + '" data-ng-view="' + s[0] + '">' + s[1] + '<small>' + n + '</small></button>';
    }).join('');
    return '<div class="chips">' + h + '<button class="chip' + (view === 'hist' ? ' on' : '') + '" data-ng-view="hist">🗂 これまで<small>' + data.history.length + '</small></button></div>';
  }

  function itemHead(it) {
    return '<a class="ng-thumb" href="' + ytUrl(it.vid) + '" target="_blank" rel="noopener"><img src="' + thumb(it.vid) + '" alt="" loading="lazy"><span>' + min(it.sec) + '</span></a>' +
      '<div class="ng-main"><div class="ng-meta">' + (it.isNew ? '<span class="tag">🆕 新しいチャンネル</span>' : '') + esc(it.channel) + '</div>' +
      '<a class="ng-title" href="' + ytUrl(it.vid) + '" target="_blank" rel="noopener">' + esc(it.title) + '</a></div>';
  }

  function render() {
    if (!data) return;
    var h = chips();
    if (view === 'hist') {
      h += renderHist();
    } else {
      var list = data.shelves[view] || [];
      h += '<div class="info">' + esc(HINT[view]) + '。聴いたら👍😐👎、見たことあれば👀、気分じゃなければ⏭（翌朝か夜に別の1本が入ります）</div>';
      h += list.length ? '<div class="list">' + list.map(function (it) {
        return '<article class="card ng" data-vid="' + esc(it.vid) + '"><div class="ng-row">' + itemHead(it) + '</div>' +
          (it.reason ? '<div class="lead">' + esc(it.reason) + '</div>' : '') +
          '<div class="ng-btns">' + BTNS.map(function (b) {
            return '<button data-ng-press="' + b[0] + '">' + b[1] + '<small>' + b[0] + '</small></button>';
          }).join('') + '</div><div class="ng-sub"><button class="ng-memo" data-ng-memo>📝 まとめノートに残す</button>' +
          '<button class="ng-memo" data-ng-block>🙅 このチャンネルは出さない</button></div></article>';
      }).join('') + '</div>' : '<div class="empty"><b>棚が空です</b>毎日 6:30 と 21:00 に、PCのタスクが5本まで補充します</div>';
    }
    el.innerHTML = h;
  }

  function renderHist() {
    var mark = {};
    MARKS.forEach(function (b) { mark[b[0]] = b[1]; });
    var list = data.history.filter(function (it) { return !histFilter || it.state === histFilter; });
    var h = '<div class="chips"><button class="chip' + (!histFilter ? ' on' : '') + '" data-ng-filter="">全部</button>' +
      MARKS.map(function (b) { return '<button class="chip' + (histFilter === b[0] ? ' on' : '') + '" data-ng-filter="' + b[0] + '">' + b[1] + ' ' + (b[0] === BLOCK ? '出さない' : b[0]) + '</button>'; }).join('') + '</div>';
    if (!list.length) return h + '<div class="empty">まだありません</div>';
    return h + '<div class="list">' + list.map(function (it) {
      return '<article class="card ng done" data-vid="' + esc(it.vid) + '"><div class="ng-row">' + itemHead(it) + '</div>' +
        '<div class="ng-hist"><span>' + (mark[it.state] || '') + ' ' + esc(it.state === BLOCK ? 'チャンネルごと出さない（↩で取り消し）' : it.state) + '・' + (it.shelf === '筋トレ' ? '🏋️' : '🚶') + ' ' + esc(it.pressed.substring(5, 16).replace('-', '/')) + '</span>' +
        '<span><button data-ng-memo>📝 残す</button> <button data-ng-undo>↩ 棚に戻す</button></span></div></article>';
    }).join('') + '</div>';
  }

  function find(vid, from) {
    for (var i = 0; i < from.length; i++) if (from[i].vid === vid) return i;
    return -1;
  }

  // 押す（result が空＝棚に戻す）。先に画面を変えて、失敗したら元に戻す
  function press(vid, result) {
    var before = JSON.stringify(data);
    var it, msg;
    if (result) {
      var lst = data.shelves[view] || [];
      var i = find(vid, lst);
      if (i < 0) return;
      it = lst.splice(i, 1)[0];
      it.state = result;
      it.pressed = nowStr();
      data.history.unshift(it);
    } else {
      var j = find(vid, data.history);
      if (j < 0) return;
      it = data.history.splice(j, 1)[0];
      msg = it.state === BLOCK ? '棚に戻しました（' + it.channel + ' をまた出すようにしました）' : '棚に戻しました';
      it.state = '';
      it.pressed = '';
      (data.shelves[it.shelf] = data.shelves[it.shelf] || []).push(it);
    }
    render();
    UI.toast(msg || (result === '替えて' ? '⏭ 次の補充で別の1本が入ります' : result === '見たことある' ? '👀 もう出しません' :
      result === BLOCK ? '🙅 ' + it.channel + ' はもう出しません（取り消しは「これまで」の↩）' : '記録しました：' + result));
    var p = queue.then(function () { return API.call('nagaraPress', { vid: vid, result: result }); });
    queue = p.catch(function () {});
    p.catch(function (err) {
      data = JSON.parse(before);
      render();
      UI.toast('保存できませんでした：' + err.message);
    });
  }

  function nowStr() {
    var d = new Date(Date.now() + 9 * 3600000);
    return d.toISOString().replace('T', ' ').substring(0, 19);
  }

  el.addEventListener('click', function (e) {
    var v = e.target.closest('[data-ng-view]');
    if (v) { view = v.dataset.ngView; render(); window.scrollTo(0, 0); return; }
    var f = e.target.closest('[data-ng-filter]');
    if (f) { histFilter = f.dataset.ngFilter; render(); return; }
    var b = e.target.closest('[data-ng-press]');
    if (b) { press(b.closest('[data-vid]').dataset.vid, b.dataset.ngPress); return; }
    var bl = e.target.closest('[data-ng-block]');
    if (bl) { press(bl.closest('[data-vid]').dataset.vid, BLOCK); return; }
    // 📝まとめノートに残す（nokosu.js・11/30）＝棚にあるものも、押したあとの「これまで」からも
    var m = e.target.closest('[data-ng-memo]');
    if (m) {
      var vid = m.closest('[data-vid]').dataset.vid;
      var all = data.history.concat(data.shelves['ウォーキング'] || [], data.shelves['筋トレ'] || []);
      var i = find(vid, all);
      if (i >= 0) Nokosu.open({ title: all[i].title, url: ytUrl(vid), zairyo: 'チャンネル：' + all[i].channel, from: 'ながら棚' });
      return;
    }
    var u = e.target.closest('[data-ng-undo]');
    if (u) press(u.closest('[data-vid]').dataset.vid, '');
  });

  return { load: load };
})();
