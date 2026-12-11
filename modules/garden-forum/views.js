(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderAnnouncements(el, app) {
    const list = app.data.announcements || [];
    if (!list.length) {
      el.innerHTML = '<div class="gf-empty">尚未获取总部公告，点击上方「↻ 刷新」生成最新四板块内容。</div>';
      return;
    }
    el.innerHTML = '<div class="gf-cards-grid is-multi">' + list.map((a) => {
      const urgent = a.tag === '紧急';
      return '<div class="gf-card">' +
        '<div><span class="gf-tag-pill' + (urgent ? ' is-urgent' : '') + '">' + esc(a.tag || '通知') + '</span><strong style="font-size:14px">' + esc(a.title || a) + '</strong></div>' +
        (a.summary ? '<div class="gf-post-txt" style="margin-top:6px;font-size:12.5px">' + esc(a.summary) + '</div>' : '') +
        '</div>';
    }).join('') + '</div>';
  }

  function buildTagTreeHtml(app) {
    const tree = window.LPGardenForumData.POST_TAG_TREE;
    const out = [];
    const node = (lv, name, desc, checked, key, exp, expKey) => {
      out.push(
        '<div class="gf-tnode lv-' + lv + '">' +
        '<input type="checkbox" data-tchk="' + key + '"' + (checked ? ' checked' : '') + '>' +
        '<span style="font-weight:' + (lv < 2 ? '800' : '600') + ';white-space:nowrap">' + esc(name) + '</span>' +
        '<span class="gf-tdesc">' + esc(desc) + '</span>' +
        (expKey ? '<button type="button" class="gf-texp" data-texp="' + expKey + '">' + (exp ? '▴' : '▾') + '</button>' : '') +
        '</div>'
      );
    };
    for (let b = 0; b < tree.length; b++) {
      const big = tree[b];
      const bExp = Boolean(app.tagExpanded['b' + b]);
      node(0, big.name, big.desc, app.isSelected(b), b + ',,,', bExp, 'b' + b);
      if (!bExp) continue;
      for (let s = 0; s < big.children.length; s++) {
        const sm = big.children[s];
        const sKey = 'b' + b + '_s' + s;
        const sExp = Boolean(app.tagExpanded[sKey]);
        node(1, sm.name, sm.desc, app.isSelected(b, s), b + ',' + s + ',,', sExp, sKey);
        if (!sExp) continue;
        for (let t = 0; t < sm.children.length; t++) {
          const th = sm.children[t];
          const tKey = sKey + '_t' + t;
          const tExp = Boolean(app.tagExpanded[tKey]);
          node(2, th.name, th.desc, app.isSelected(b, s, t), b + ',' + s + ',' + t + ',', tExp, tKey);
          if (!tExp) continue;
          for (let f = 0; f < th.children.length; f++) {
            const fth = th.children[f];
            node(3, fth.name, fth.desc, app.isSelected(b, s, t, f), b + ',' + s + ',' + t + ',' + f, false, '');
          }
        }
      }
    }
    return out.join('');
  }

  function renderPosts(el, app) {
    const d = app.data;
    const selCount = (d.selectedTags || []).length;
    const todayRec = app.getTodayRecommendTag();
    const list = d.posts || [];

    const bar = '<div class="gf-search-bar">' +
      '<button type="button" class="gf-chip-btn' + (app.tagFilterOpen ? ' is-on' : '') + '" id="gf-tg-toggle">🏷️ 筛选(' + selCount + ')</button>' +
      '<input class="gf-search-in" id="gf-q" value="' + esc(d.searchQuery || '') + '" placeholder="搜索帖子关键词...">' +
      '<button type="button" class="gf-chip-btn is-on" id="gf-q-go" ' + (app.busy ? 'disabled' : '') + '>🔍 搜索</button></div>';

    const panel = app.tagFilterOpen
      ? '<div class="gf-filter-panel">' +
        '<div class="gf-filter-row">' +
        '<span style="font-size:12px;color:#5a6a7a">帖子数:</span>' +
        '<button type="button" class="gf-cnt-btn" id="gf-cnt-dec">-</button><strong style="font-size:13px;min-width:18px;text-align:center">' + (d.postCount || 4) + '</strong><button type="button" class="gf-cnt-btn" id="gf-cnt-inc">+</button>' +
        '<button type="button" class="gf-chip-btn' + (d.strictTagMode ? ' is-on' : '') + '" id="gf-strict">🎯 只看所选tag</button>' +
        '<button type="button" class="gf-chip-btn' + (d.userPostsMode ? ' is-on' : '') + '" id="gf-user">👤 User相关</button>' +
        '<button type="button" class="gf-chip-btn is-rec" id="gf-rec" title="点击一键选中该tag">★ 今日推荐: ' + esc(todayRec) + '</button>' +
        '<button type="button" class="gf-chip-btn is-danger" id="gf-tg-clr">清空</button></div>' +
        '<div class="gf-tree" id="gf-tree">' + buildTagTreeHtml(app) + '</div></div>'
      : '';

    const postsHtml = list.length ? '<div class="gf-cards-grid is-multi">' + list.map((p, idx) => {
      const tags = Array.isArray(p.tags) ? p.tags : [];
      const cmts = Array.isArray(p.comments) ? p.comments : [];
      const postIp = p.ip || (app.getPostFallbackIp ? app.getPostFallbackIp(idx) : '');
      return '<div class="gf-card">' +
        '<div class="gf-post-hdr"><span class="gf-post-who"><strong>' + esc(p.author || '匿名巡防官') + '</strong>' +
        (postIp ? '<span class="gf-ip-pill">IP: ' + esc(postIp) + '</span>' : '') +
        '</span><span>' + esc(p.time || '') + '</span></div>' +
        '<div class="gf-post-title">' + esc(p.title || '') + '</div>' +
        (tags.length ? '<div style="margin-bottom:6px">' + tags.map((t) => '<span class="gf-tag-pill">' + esc(t) + '</span>').join('') + '</div>' : '') +
        '<div class="gf-post-txt">' + esc(p.content || '') + '</div>' +
        '<div class="gf-post-foot">' +
        '<button type="button" class="gf-link-btn" data-cmts="' + idx + '">查看评论 (' + cmts.length + ')</button>' +
        '<button type="button" class="gf-link-btn" data-immerse="' + idx + '">🎭 代入体验</button></div>' +
        '<div class="gf-comments" id="gf-cmts-' + idx + '">' +
        cmts.map((c, cIdx) => {
          const cIp = c.ip || (app.getPostFallbackIp ? app.getPostFallbackIp(idx + cIdx + 1) : '');
          return '<div class="gf-cmt"><strong>' + esc(c.author || '匿名') + '</strong>' +
            (cIp ? ' <span class="gf-ip-pill is-sub">' + esc(cIp) + '</span>' : '') +
            '：' + esc(c.content || '') + '</div>';
        }).join('') +
        '</div></div>';
    }).join('') + '</div>' : '<div class="gf-empty">内网暂无帖子，点击上方「↻ 刷新」或输入关键词搜索。</div>';

    el.innerHTML = bar + panel + postsHtml;

    el.querySelector('#gf-tg-toggle').onclick = () => { app.tagFilterOpen = !app.tagFilterOpen; app.rerender(); };
    const doSearch = () => { d.searchQuery = el.querySelector('#gf-q').value.trim(); app.save(); app.refreshAll(); };
    el.querySelector('#gf-q-go').onclick = doSearch;
    el.querySelector('#gf-q').onkeydown = (e) => { if (e.key === 'Enter') doSearch(); };

    if (app.tagFilterOpen) {
      const treeEl = el.querySelector('#gf-tree');
      if (treeEl && app.lastTreeScroll) treeEl.scrollTop = app.lastTreeScroll;
      el.querySelector('#gf-cnt-dec').onclick = () => { d.postCount = Math.max(1, (d.postCount || 4) - 1); app.save(); app.rerender(); };
      el.querySelector('#gf-cnt-inc').onclick = () => { d.postCount = Math.min(10, (d.postCount || 4) + 1); app.save(); app.rerender(); };
      el.querySelector('#gf-strict').onclick = () => { d.strictTagMode = !d.strictTagMode; app.save(); app.rerender(); };
      el.querySelector('#gf-user').onclick = () => { d.userPostsMode = !d.userPostsMode; app.save(); app.rerender(); };
      el.querySelector('#gf-rec').onclick = () => app.selectRecommendedTag();
      el.querySelector('#gf-tg-clr').onclick = () => { d.selectedTags = []; app.save(); app.rerender(); };
      el.querySelectorAll('[data-texp]').forEach((b) => {
        b.onclick = () => {
          if (treeEl) app.lastTreeScroll = treeEl.scrollTop;
          const k = b.getAttribute('data-texp');
          app.tagExpanded[k] = !app.tagExpanded[k];
          app.rerender();
        };
      });
      el.querySelectorAll('[data-tchk]').forEach((inp) => {
        inp.onchange = () => {
          if (treeEl) app.lastTreeScroll = treeEl.scrollTop;
          const parts = inp.getAttribute('data-tchk').split(',').map((x) => (x === '' ? null : parseInt(x, 10)));
          app.toggleTagSelect(parts[0], parts[1], parts[2], parts[3]);
        };
      });
    }

    el.querySelectorAll('[data-cmts]').forEach((b) => {
      b.onclick = () => {
        const box = el.querySelector('#gf-cmts-' + b.getAttribute('data-cmts'));
        if (box) box.classList.toggle('is-open');
      };
    });
    el.querySelectorAll('[data-immerse]').forEach((b) => {
      b.onclick = () => app.openImmerseModal(parseInt(b.getAttribute('data-immerse'), 10));
    });
  }

  function renderTasks(el, app) {
    const list = app.data.tasks || [];
    if (!list.length) {
      el.innerHTML = '<div class="gf-empty">目前外勤局暂无新委托，点击「↻ 刷新」拉取。</div>';
      return;
    }
    el.innerHTML = '<div class="gf-cards-grid is-multi">' + list.map((t, i) =>
      '<div class="gf-card">' +
      '<div class="gf-post-title">' + esc(t.title || '未知任务') + '</div>' +
      '<div class="gf-post-txt">' + esc(t.details || '') + '</div>' +
      '<div class="gf-task-foot"><span class="gf-tag-pill">奖励: ' + esc(t.reward || '-') + '</span>' +
      '<button type="button" class="gf-claim-btn" data-claim="' + i + '"' + (t._claimed ? ' disabled' : '') + '>' + (t._claimed ? '✓ 已接取' : '接取委托') + '</button></div></div>'
    ).join('') + '</div>';
    el.querySelectorAll('[data-claim]').forEach((btn) => {
      btn.onclick = () => app.claimTask(parseInt(btn.getAttribute('data-claim'), 10));
    });
  }

  function renderFortune(el, app) {
    const d = app.data;
    const icon = d.fortuneLevel === '大吉' ? '✨' : ((d.fortuneLevel === '大凶' || d.fortuneLevel === '凶') ? '💀' : '🔮');
    el.innerHTML = '<div class="gf-fortune">' +
      '<div class="gf-fortune-ico">' + icon + '</div>' +
      (d.fortuneLevel ? '<span class="gf-fortune-lv">测算结果：' + esc(d.fortuneLevel) + '</span>' : '') +
      '<div class="gf-post-txt" style="max-width:420px;font-size:14.5px">' + esc(d.fortune || '点击上方「↻ 刷新」测算今日运势…') + '</div>' +
      (d.fortuneAdvice ? '<div style="font-size:12.5px;color:#5a6a7a;max-width:420px">' + esc(d.fortuneAdvice) + '</div>' : '') +
      '</div>';
  }

  function renderModal(el, app) {
    const m = app.modal;
    if (!m) { el.innerHTML = ''; return; }
    if (m.type === 'immerse') {
      const step2 = Boolean(m.person);
      el.innerHTML = '<div class="gf-modal-mask"><div class="gf-modal"><div class="gf-modal-hdr"><span>🎭 代入体验 · ' + (step2 ? '选择时间点' : '选择人称') + '</span><button type="button" class="gf-chip-btn" id="gf-m-x">取消</button></div>' +
        '<div class="gf-filter-row" style="justify-content:center">' + (step2
          ? ['刚刚开始', '正在发生', '事后回忆'].map((k) => '<button type="button" class="gf-claim-btn" data-im-t="' + k + '">' + k + '</button>').join('')
          : ['第一人称', '第二人称', '第三人称'].map((k) => '<button type="button" class="gf-claim-btn" data-im-p="' + k + '">' + k + '</button>').join('')) +
        '</div></div></div>';
      el.querySelector('#gf-m-x').onclick = () => { app.modal = null; app.rerender(); };
      el.querySelectorAll('[data-im-p]').forEach((b) => { b.onclick = () => { m.person = b.getAttribute('data-im-p'); app.rerender(); }; });
      el.querySelectorAll('[data-im-t]').forEach((b) => { b.onclick = () => app.confirmImmerse(b.getAttribute('data-im-t')); });
      return;
    }
    if (m.type === 'settings') {
      const e = app.data.sendEditEnabled || {};
      const allOn = Boolean(e.country && e.tagGuide && e.prompt);
      el.innerHTML = '<div class="gf-modal-mask"><div class="gf-modal"><div class="gf-modal-hdr"><span>⚙️ 发送前编辑设置</span><button type="button" class="gf-chip-btn" id="gf-m-x">关闭</button></div>' +
        '<div class="gf-filter-row">' +
        '<button type="button" class="gf-chip-btn' + (allOn ? ' is-on' : '') + '" id="gf-se-all">全部开关</button>' +
        '<button type="button" class="gf-chip-btn' + (e.country ? ' is-on' : '') + '" data-se="country">国家特色</button>' +
        '<button type="button" class="gf-chip-btn' + (e.tagGuide ? ' is-on' : '') + '" data-se="tagGuide">tag指导</button>' +
        '<button type="button" class="gf-chip-btn' + (e.prompt ? ' is-on' : '') + '" data-se="prompt">构建提示词</button></div></div></div>';
      el.querySelector('#gf-m-x').onclick = () => { app.modal = null; app.rerender(); };
      el.querySelector('#gf-se-all').onclick = () => { const nxt = !allOn; e.country = nxt; e.tagGuide = nxt; e.prompt = nxt; app.save(); app.rerender(); };
      el.querySelectorAll('[data-se]').forEach((b) => { b.onclick = () => { const k = b.getAttribute('data-se'); e[k] = !e[k]; app.save(); app.rerender(); }; });
      return;
    }
    if (m.type === 'send-edit') {
      const e = app.data.sendEditEnabled || {};
      el.innerHTML = '<div class="gf-modal-mask"><div class="gf-modal"><div class="gf-modal-hdr"><span>✏️ 发送内容修改</span><button type="button" class="gf-chip-btn" id="gf-m-x">取消</button></div>' +
        (e.country ? '<div style="font-size:12px;font-weight:700">国家特色</div><textarea id="gf-ed-c">' + esc(m.countryText || '') + '</textarea>' : '') +
        (e.tagGuide ? '<div style="font-size:12px;font-weight:700">tag 指导</div><textarea id="gf-ed-g">' + esc(m.tagGuideText || '') + '</textarea>' : '') +
        (e.prompt ? '<div style="font-size:12px;font-weight:700">构建提示词</div><textarea id="gf-ed-p">' + esc(m.userPrompt || '') + '</textarea>' : '') +
        '<button type="button" class="gf-claim-btn" id="gf-ed-go">✓ 确认并刷新</button></div></div>';
      el.querySelector('#gf-m-x').onclick = () => { app.modal = null; app.rerender(); };
      el.querySelector('#gf-ed-go').onclick = () => {
        const ov = {};
        if (e.country) ov.country = el.querySelector('#gf-ed-c').value;
        if (e.tagGuide) ov.tagGuide = el.querySelector('#gf-ed-g').value;
        if (e.prompt) ov.userPrompt = el.querySelector('#gf-ed-p').value;
        app.modal = null;
        app.refreshAll(ov);
      };
    }
  }

  window.LPGardenForumViews = { renderAnnouncements, renderPosts, renderTasks, renderFortune, renderModal };
})();
