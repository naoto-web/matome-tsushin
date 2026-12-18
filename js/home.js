// home.js — ホーム（ジャンル絞り込み＋タイムライン）と、カードの操作（タップ・スワイプ・👍👎🔖）
var Cards = (function () {
  // 記事を開く：新着＝元のサイト／⭐🐟🎁＝アプリ内で中身。開いたら既読
  function open(it, onRead) {
    if (UI.isCrocoCard(it)) {
      Sheets.detail(it, onRead);
    } else {
      if (it.url) window.open(it.url, '_blank', 'noopener');
      if (onRead) onRead();
    }
    API.call('open', { id: it.id }).catch(function () {});
  }

  // container の中のカードにタップ・ボタン・（opt.swipe なら）スワイプを付ける
  function bind(container, lookup, opt) {
    opt = opt || {};
    container.addEventListener('click', function (e) {
      var card = e.target.closest('.card');
      if (!card || card.dataset.swiped) return;
      var it = lookup(card.dataset.id);
      if (!it) return;
      var btn = e.target.closest('button[data-act]');
      if (!btn) { open(it, function () { if (opt.onRead) opt.onRead(it, card); }); return; }
      var act = btn.dataset.act;
      if (act === 'good') Sheets.feedback(it, true);
      if (act === 'bad') Sheets.feedback(it, false);
      if (act === 'memo') Nokosu.open(Nokosu.fromCard(it));
      if (act === 'later') {
        it.later = !it.later;
        btn.classList.toggle('on', it.later);
        Main.bumpLater(it.later ? 1 : -1);
        UI.toast(it.later ? '🔖 あとで見るに入れました' : 'あとで見るから外しました');
        API.call('later', { id: it.id, on: it.later }).catch(function (err) { UI.toast('保存できませんでした：' + err.message); });
        if (opt.onLaterOff && !it.later) opt.onLaterOff(it, card);
      }
    });
    if (opt.swipe) bindSwipe(container, lookup, opt.onSwipe);
  }

  // 横スワイプ＝見なくていい（開かずにアーカイブへ・学習には使わない）
  function bindSwipe(container, lookup, onSwipe) {
    var sx, sy, card, dx, locked;
    container.addEventListener('touchstart', function (e) {
      card = e.target.closest('.card');
      if (!card) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; locked = null;
      card.style.transition = 'none';
    }, { passive: true });
    container.addEventListener('touchmove', function (e) {
      if (!card) return;
      var mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
      if (locked === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (locked !== 'x') return;
      dx = mx;
      card.style.transform = 'translateX(' + dx + 'px)';
      card.style.opacity = String(Math.max(.3, 1 - Math.abs(dx) / 300));
    }, { passive: true });
    container.addEventListener('touchend', function () {
      if (!card) return;
      var c = card;
      card = null;
      c.style.transition = '';
      if (locked === 'x') {
        c.dataset.swiped = '1';
        setTimeout(function () { delete c.dataset.swiped; }, 350);
      }
      if (locked === 'x' && Math.abs(dx) > 90) {
        c.style.transform = 'translateX(' + (dx > 0 ? 120 : -120) + '%)';
        c.style.opacity = '0';
        var it = lookup(c.dataset.id);
        setTimeout(function () { onSwipe(it, c); }, 200);
        API.call('skip', { id: it.id }).catch(function (err) { UI.toast('保存できませんでした：' + err.message); });
      } else {
        c.style.transform = '';
        c.style.opacity = '';
      }
    });
  }

  return { bind: bind, open: open };
})();

var Home = (function () {
  var items = [];
  var filter = 'all';
  var el = document.getElementById('timeline');
  var chipsEl = document.getElementById('chips');

  // 🎁はホームに出さない（12/7 Naoto・残り続けてしまうため）。GASが「まだ押していない作品がある」として返す🎁は
  // ここで控えておき、アーカイブのタブの数字にする（作品ごとに押すと osusume.js がここの done を書きかえて減る）。見る場所＝アーカイブの「🎁 おすすめ」
  var ippon = [];

  // 読み直しても、このアプリを開いている間に読んだ記事は残す（戻ってきてから👍👎を押せるように）
  function setItems(list) {
    ippon = list.filter(function (it) { return it.kind === '🎁'; });
    list = list.filter(function (it) { return it.kind !== '🎁'; });
    var ids = {};
    list.forEach(function (it) { ids[it.id] = true; });
    var kept = items.filter(function (it) { return it.read && !ids[it.id]; });
    // 全部古い順＝届いた順に上から読む（12/7 Naoto）
    items = list.concat(kept).sort(function (a, b) {
      return String(a.added).localeCompare(String(b.added));
    });
    render();
  }

  // 12/19〜 まだ押していない作品の数（1枚に本命＋控えで3本・osusume.js）
  function ipponCount() {
    return ippon.reduce(function (n, it) { return n + Osusume.unpressed(it); }, 0);
  }

  function markRead(it, card) {
    if (!it) return;
    it.read = true;
    if (card) card.outerHTML = UI.cardHtml(it);
    renderChips();
  }

  function lookup(id) {
    var all = items.concat(ippon);
    for (var i = 0; i < all.length; i++) if (String(all[i].id) === String(id)) return all[i];
    return null;
  }

  function remove(it, card) {
    if (it && it.kind === '🎁') {
      ippon = ippon.filter(function (x) { return x !== it; });
      Main.showIppon();
      return;
    }
    items = items.filter(function (x) { return x !== it; });
    if (card) {
      card.classList.add('gone');
      setTimeout(render, 200);
    } else {
      render();
    }
  }

  function visible() {
    return items.filter(function (it) {
      if (filter === 'all') return true;
      return it.genre === filter;
    });
  }

  function renderChips() {
    var unread = items.filter(function (it) { return !it.read; });
    // ホームはクロコの記事だけ（11/10）＝ジャンルのチップだけ出す
    var counts = { all: unread.length };
    unread.forEach(function (it) {
      if (it.genre) counts[it.genre] = (counts[it.genre] || 0) + 1;
    });
    var chips = [{ key: 'all', label: '全部' }];
    UI.state.genres.forEach(function (g) {
      if (g.on && counts[g.key]) chips.push({ key: g.key, label: g.emoji + ' ' + g.name });
    });
    if (!chips.some(function (c) { return c.key === filter; })) filter = 'all';
    chipsEl.innerHTML = chips.map(function (c) {
      return '<button class="chip' + (c.key === filter ? ' on' : '') + '" data-key="' + UI.esc(c.key) + '">' +
        UI.esc(c.label) + '<small>' + (counts[c.key] || 0) + '</small></button>';
    }).join('');
  }

  function render() {
    renderChips();
    var list = visible();
    if (!list.length) {
      el.innerHTML = '<div class="empty"><b>全部見た 🎉</b>' + (items.length ? 'このジャンルの記事はもうありません' : '次のクロコの記事は6時・12時・18時に届きます') + '</div>';
      return;
    }
    el.innerHTML = list.map(function (it) { return UI.cardHtml(it); }).join('');
  }

  chipsEl.addEventListener('click', function (e) {
    var b = e.target.closest('.chip');
    if (!b) return;
    filter = b.dataset.key;
    render();
    window.scrollTo(0, 0);
  });

  Cards.bind(el, lookup, { swipe: true, onRead: markRead, onSwipe: remove });

  return { setItems: setItems, remove: remove, markRead: markRead, lookup: lookup, ipponCount: ipponCount };
})();
