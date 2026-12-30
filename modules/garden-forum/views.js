(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderAnnouncements(el, app, opts) {
    const isEmbed = Boolean(opts && opts.embedded);
    const list = app.getVisibleLists ? app.getVisibleLists().announcements : (app.data.announcements || []);
    if (!list.length) {
      el.innerHTML = isEmbed
        ? '<div class="gf-empty is-flush">暂无公告，点击右上「获取最新公告」拉取。</div>'
        : '<div class="gf-empty">尚未获取总部公告，点击上方「↻ 刷新」生成最新四板块内容。</div>';
      return;
    }
    const expMap = app.annExpanded || (app.annExpanded = {});
    el.innerHTML = '<div class="gf-ann-list">' + list.map((a, idx) => {
      const urgent = a.tag === '紧急';
      const isOpen = Boolean(expMap[idx]);
      const content = a.content || a.detail || a.summary || '暂无公告内容。';
      return '<div class="gf-ann-row-wrap' + (isOpen ? ' is-open' : '') + '">' +
        '<button type="button" class="gf-ann-row" data-ann-toggle="' + idx + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
          '<span class="gf-ann-type' + (urgent ? ' is-urgent' : '') + '">' + esc(a.tag || '通知') + '</span>' +
          '<span class="gf-ann-row-title">' + esc(a.title || a) + '</span>' +
        '</button>' +
        (isOpen ? '<div class="gf-ann-detail">' + esc(content) + '</div>' : '') +
      '</div>';
    }).join('') + '</div>';
    el.querySelectorAll('[data-ann-toggle]').forEach((btn) => {
      btn.onclick = () => {
        const idx = btn.getAttribute('data-ann-toggle');
        expMap[idx] = !expMap[idx];
        renderAnnouncements(el, app, opts);
      };
    });
  }

  function buildTagTreeHtml(app) {
    const tree = window.LPGardenForumData.POST_TAG_TREE;
    const out = [];
    const node = (lv, name, desc, checked, key, exp, expKey) => {
      out.push(
        '<div class="gf-tnode lv-' + lv + (expKey ? ' is-exp' : '') + '"' + (expKey ? ' data-texp="' + expKey + '"' : '') + '>' +
        '<input type="checkbox" data-tchk="' + key + '"' + (checked ? ' checked' : '') + '>' +
        '<span style="font-weight:' + (lv < 2 ? '800' : '600') + ';white-space:nowrap">' + esc(name) + '</span>' +
        '<span class="gf-tdesc">' + esc(desc) + '</span>' +
        (expKey ? '<span class="gf-texp" aria-hidden="true">' + (exp ? '▴' : '▾') + '</span>' : '') +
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

  function renderPosts(el, app, opts) {
    const isEmbed = Boolean(opts && opts.embedded);
    const d = app.data;
    const selCount = (d.selectedTags || []).length;
    const todayRec = app.getTodayRecommendTag();
    const list = app.getVisibleLists ? app.getVisibleLists().posts : (d.posts || []);
    const dis = app.busy ? ' disabled' : '';
    const refLbl = app.busy ? '加载中...' : '获取最新帖子';

    const bar = '<div class="gf-search-bar">' +
      '<button type="button" class="gf-chip-btn' + (app.tagFilterOpen ? ' is-on' : '') + '" id="gf-tg-toggle">🏷️ 筛选(' + selCount + ')</button>' +
      '<input class="gf-search-in" id="gf-q" value="' + esc(d.searchQuery || '') + '" placeholder="搜索帖子关键词...">' +
      '<button type="button" class="gf-chip-btn is-on" id="gf-q-go" ' + (app.busy ? 'disabled' : '') + '>🔍 搜索</button></div>';

    const settingsBox = app.tagSettingsOpen
      ? '<div class="gf-filter-settings">' +
        '<div class="gf-filter-set-item"><span style="font-size:12px;color:var(--gf-text-light)">帖子数:</span>' +
        '<button type="button" class="gf-cnt-btn" id="gf-cnt-dec">-</button><strong style="font-size:13px;min-width:18px;text-align:center">' + (d.postCount || 4) + '</strong><button type="button" class="gf-cnt-btn" id="gf-cnt-inc">+</button></div>' +
        '<button type="button" class="gf-chip-btn' + (d.strictTagMode ? ' is-on' : '') + '" id="gf-strict">🎯 只看所选tag</button>' +
        '<button type="button" class="gf-chip-btn' + (d.userPostsMode ? ' is-on' : '') + '" id="gf-user">👤 User相关</button>' +
        '</div>'
      : '';

    const panel = app.tagFilterOpen
      ? '<div class="gf-filter-panel">' +
        '<div class="gf-filter-row">' +
        '<button type="button" class="gf-chip-btn is-rec" id="gf-rec" title="点击一键选中该tag">★ 今日推荐: ' + esc(todayRec) + '</button>' +
        '<div class="gf-filter-right">' +
        '<button type="button" class="gf-chip-btn is-danger" id="gf-tg-clr">清空</button>' +
        '<button type="button" class="gf-chip-btn' + (app.tagSettingsOpen ? ' is-on' : '') + '" id="gf-tg-set" title="筛选设置">⚙️ 设置</button>' +
        '</div></div>' +
        settingsBox +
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
    }).join('') + '</div>' : (isEmbed
      ? '<div class="gf-empty"><button type="button" class="gf-inline-ref-btn" data-gf-ref="1"' + dis + '>' + refLbl + '</button></div>'
      : '<div class="gf-empty">内网暂无帖子，点击上方「↻ 刷新」或输入关键词搜索。</div>');

    const topRef = (isEmbed && list.length)
      ? '<div class="gf-embed-inline-bar"><button type="button" class="gf-inline-ref-btn is-compact" data-gf-ref="1"' + dis + '>↻ ' + refLbl + '</button></div>'
      : '';
    el.innerHTML = bar + panel + topRef + postsHtml;

    el.querySelector('#gf-tg-toggle').onclick = () => { app.tagFilterOpen = !app.tagFilterOpen; app.rerender(); };
    const doSearch = () => { d.searchQuery = el.querySelector('#gf-q').value.trim(); app.save(); app.refreshAll(); };
    el.querySelector('#gf-q-go').onclick = doSearch;
    el.querySelector('#gf-q').onkeydown = (e) => { if (e.key === 'Enter') doSearch(); };

    if (app.tagFilterOpen) {
      const treeEl = el.querySelector('#gf-tree');
      if (treeEl && app.lastTreeScroll) treeEl.scrollTop = app.lastTreeScroll;
      el.querySelector('#gf-rec').onclick = () => app.selectRecommendedTag();
      el.querySelector('#gf-tg-clr').onclick = () => { d.selectedTags = []; app.save(); app.rerender(); };
      el.querySelector('#gf-tg-set').onclick = () => { app.tagSettingsOpen = !app.tagSettingsOpen; app.rerender(); };
      if (app.tagSettingsOpen) {
        const decBtn = el.querySelector('#gf-cnt-dec');
        const incBtn = el.querySelector('#gf-cnt-inc');
        const strictBtn = el.querySelector('#gf-strict');
        const userBtn = el.querySelector('#gf-user');
        if (decBtn) decBtn.onclick = () => { d.postCount = Math.max(1, (d.postCount || 4) - 1); app.save(); app.rerender(); };
        if (incBtn) incBtn.onclick = () => { d.postCount = Math.min(10, (d.postCount || 4) + 1); app.save(); app.rerender(); };
        if (strictBtn) strictBtn.onclick = () => { d.strictTagMode = !d.strictTagMode; app.save(); app.rerender(); };
        if (userBtn) userBtn.onclick = () => { d.userPostsMode = !d.userPostsMode; app.save(); app.rerender(); };
      }
      el.querySelectorAll('.gf-tnode[data-texp]').forEach((row) => {
        row.onclick = (ev) => {
          if (ev.target && ev.target.closest('input[type="checkbox"]')) return;
          if (treeEl) app.lastTreeScroll = treeEl.scrollTop;
          const k = row.getAttribute('data-texp');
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

  function renderTasks(el, app, opts) {
    const isEmbed = Boolean(opts && opts.embedded);
    const list = app.getVisibleLists ? app.getVisibleLists().tasks : (app.data.tasks || []);
    if (!list.length) {
      el.innerHTML = isEmbed
        ? '<div class="gf-empty is-flush">暂无委托，点击右上「获取最新任务」拉取。</div>'
        : '<div class="gf-empty">目前外勤局暂无新委托，点击「↻ 刷新」拉取。</div>';
      return;
    }
    el.innerHTML = '<div class="gf-task-list">' + list.map((t, i) => {
      const grade = t.难度 || t.grade || '无';
      const rawTitle = String(t.title || '未知任务').replace(/^[【\[][SABCD]级?[】\]]\s*/, '').trim() || '未知任务';
      const brief = t.目标 || t.简述 || t.brief || t.details || '无详细描述';
      const deadline = t.期限 || t.deadline || '无';
      const reward = t.报酬 || t.reward || '无';
      const status = t._claimed ? '进行中' : (t.状态 || t.status || '未接取');
      const isActive = Boolean(t._claimed || status === '进行中');
      return '<div class="gf-task-archive">' +
        '<div class="gf-task-arch-top">' +
          '<span class="gf-task-dot' + (isActive ? ' is-active' : '') + '" aria-hidden="true"></span>' +
          '<div class="gf-task-arch-head">' +
            '<div class="gf-task-arch-title-row">' +
              '<strong class="gf-task-arch-title">' + esc(rawTitle) + '</strong>' +
              '<span class="gf-task-badge' + (isActive ? ' is-active' : '') + '">' + esc(status) + '</span>' +
            '</div>' +
            '<div class="gf-task-arch-dl">期限: ' + esc(deadline) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="gf-task-arch-box">' +
          '<div class="gf-task-kv"><span>推荐等级:</span><strong class="gf-task-grade">' + esc(grade) + '</strong></div>' +
          '<div class="gf-task-kv"><span>奖励:</span><strong>' + esc(reward) + '</strong></div>' +
          '<div class="gf-task-brief-hdr">📄 简报</div>' +
          '<div class="gf-task-brief-body">' + esc(brief) + '</div>' +
          '<div class="gf-task-arch-foot">' +
            '<button type="button" class="gf-claim-btn" data-claim="' + i + '"' + (t._claimed ? ' disabled' : '') + '>' + (t._claimed ? '✓ 已接取' : '接取委托') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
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
      const showSamples = app.isSamplePostsEnabled ? app.isSamplePostsEnabled() : (app.data.showSamplePosts !== false);
      el.innerHTML = '<div class="gf-modal-mask"><div class="gf-modal"><div class="gf-modal-hdr"><span>⚙️ 论坛设置</span><button type="button" class="gf-chip-btn" id="gf-m-x">关闭</button></div>' +
        '<div class="gf-filter-row">' +
        '<button type="button" class="gf-chip-btn' + (showSamples ? ' is-on' : '') + '" id="gf-sample-toggle">' + (showSamples ? '示例帖子：已开启' : '示例帖子：已关闭') + '</button></div>' +
        '<div class="gf-filter-row">' +
        '<button type="button" class="gf-chip-btn' + (allOn ? ' is-on' : '') + '" id="gf-se-all">全部开关</button>' +
        '<button type="button" class="gf-chip-btn' + (e.country ? ' is-on' : '') + '" data-se="country">国家特色</button>' +
        '<button type="button" class="gf-chip-btn' + (e.tagGuide ? ' is-on' : '') + '" data-se="tagGuide">tag指导</button>' +
        '<button type="button" class="gf-chip-btn' + (e.prompt ? ' is-on' : '') + '" data-se="prompt">构建提示词</button></div></div></div>';
      el.querySelector('#gf-m-x').onclick = () => { app.modal = null; app.rerender(); };
      el.querySelector('#gf-sample-toggle').onclick = () => { app.data.showSamplePosts = !showSamples; app.save(); app.rerender(); };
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

  function renderFilterSettingsHtml(app) {
    if (!app.tagSettingsOpen) return '';
    const d = app.data;
    return '<div class="gf-filter-settings">' +
      '<div class="gf-filter-set-item"><span style="font-size:12px;color:var(--gf-text-light)">帖子数:</span>' +
      '<button type="button" class="gf-cnt-btn" id="gf-cnt-dec">-</button><strong style="font-size:13px;min-width:18px;text-align:center">' + (d.postCount || 4) + '</strong><button type="button" class="gf-cnt-btn" id="gf-cnt-inc">+</button></div>' +
      '<button type="button" class="gf-chip-btn' + (d.strictTagMode ? ' is-on' : '') + '" id="gf-strict">🎯 只看所选tag</button>' +
      '<button type="button" class="gf-chip-btn' + (d.userPostsMode ? ' is-on' : '') + '" id="gf-user">👤 User相关</button>' +
      '</div>';
  }

  function bindFilterSettings(root, app) {
    if (!app.tagSettingsOpen) return;
    const d = app.data;
    const decBtn = root.querySelector('#gf-cnt-dec');
    const incBtn = root.querySelector('#gf-cnt-inc');
    const strictBtn = root.querySelector('#gf-strict');
    const userBtn = root.querySelector('#gf-user');
    if (decBtn) decBtn.onclick = () => { d.postCount = Math.max(1, (d.postCount || 4) - 1); app.save(); app.rerender(); };
    if (incBtn) incBtn.onclick = () => { d.postCount = Math.min(10, (d.postCount || 4) + 1); app.save(); app.rerender(); };
    if (strictBtn) strictBtn.onclick = () => { d.strictTagMode = !d.strictTagMode; app.save(); app.rerender(); };
    if (userBtn) userBtn.onclick = () => { d.userPostsMode = !d.userPostsMode; app.save(); app.rerender(); };
  }

  function bindTreeEvents(root, app) {
    const treeEl = root.querySelector('#gf-tree');
    if (treeEl && app.lastTreeScroll) treeEl.scrollTop = app.lastTreeScroll;
    root.querySelectorAll('.gf-tnode[data-texp]').forEach((row) => {
      row.onclick = (ev) => {
        if (ev.target && ev.target.closest('input[type="checkbox"]')) return;
        if (treeEl) app.lastTreeScroll = treeEl.scrollTop;
        const k = row.getAttribute('data-texp');
        app.tagExpanded[k] = !app.tagExpanded[k];
        app.rerender();
      };
    });
    root.querySelectorAll('[data-tchk]').forEach((inp) => {
      inp.onchange = () => {
        if (treeEl) app.lastTreeScroll = treeEl.scrollTop;
        const parts = inp.getAttribute('data-tchk').split(',').map((x) => (x === '' ? null : parseInt(x, 10)));
        app.toggleTagSelect(parts[0], parts[1], parts[2], parts[3]);
      };
    });
  }

  function renderTagSidebar(el, app) {
    const tree = window.LPGardenForumData.POST_TAG_TREE || [];
    if (!app._sidebarSeeded) {
      app._sidebarSeeded = true;
      for (let i = 0; i < tree.length; i++) app.tagExpanded['b' + i] = true;
    }
    const d = app.data;
    const selCount = (d.selectedTags || []).length;
    const todayRec = app.getTodayRecommendTag();
    el.innerHTML =
      '<div class="gf-lay-c-thdr">' +
        '<span class="gf-lay-c-ttitle">🏷️ 标签目录' + (selCount ? ' <span class="gf-embed-cnt">' + selCount + '</span>' : '') + '</span>' +
        '<div class="gf-filter-right">' +
          '<button type="button" class="gf-chip-btn is-danger" id="gf-tg-clr">清空</button>' +
          '<button type="button" class="gf-chip-btn' + (app.tagSettingsOpen ? ' is-on' : '') + '" id="gf-tg-set">⚙️</button>' +
        '</div>' +
      '</div>' +
      '<div class="gf-lay-c-rec"><button type="button" class="gf-chip-btn is-rec" id="gf-rec" style="width:100%;text-align:left">★ 今日推荐: ' + esc(todayRec) + '</button></div>' +
      renderFilterSettingsHtml(app) +
      '<div class="gf-tree is-sidebar" id="gf-tree">' + buildTagTreeHtml(app) + '</div>';

    el.querySelector('#gf-rec').onclick = () => app.selectRecommendedTag();
    el.querySelector('#gf-tg-clr').onclick = () => { d.selectedTags = []; app.save(); app.rerender(); };
    el.querySelector('#gf-tg-set').onclick = () => { app.tagSettingsOpen = !app.tagSettingsOpen; app.rerender(); };
    bindFilterSettings(el, app);
    bindTreeEvents(el, app);
  }

  function renderPostsLayout(el, app) {
    const d = app.data;
    const tree = window.LPGardenForumData.POST_TAG_TREE || [];
    const selTags = Array.isArray(d.selectedTags) ? d.selectedTags : [];
    const todayRec = String(app.getTodayRecommendTag() || '').trim();
    const list = app.getVisibleLists ? app.getVisibleLists().posts : (d.posts || []);
    const dis = app.busy ? ' disabled' : '';
    const refLbl = app.busy ? '加载中...' : '获取最新帖子';

    const path = Array.isArray(app.tagPath) ? app.tagPath.slice() : [];
    let curList = tree;
    const crumbs = [{ lbl: '全部标签', depth: 0 }];
    const validPath = [];
    for (let i = 0; i < path.length; i++) {
      const idx = path[i];
      const node = curList && curList[idx];
      if (!node || !Array.isArray(node.children) || !node.children.length) break;
      validPath.push(idx);
      crumbs.push({ lbl: node.name, depth: validPath.length });
      curList = node.children;
    }
    app.tagPath = validPath;

    const bar = '<div class="gf-search-bar">' +
      '<input class="gf-search-in" id="gf-q" value="' + esc(d.searchQuery || '') + '" placeholder="搜索帖子关键词...">' +
      '<button type="button" class="gf-chip-btn is-on" id="gf-q-go"' + dis + '>🔍 搜索</button>' +
    '</div>';

    const crumbsHtml = crumbs.map((c, idx) => {
      const isLast = idx === crumbs.length - 1;
      return (idx ? '<span class="gf-bc-sep">›</span>' : '') +
        '<button type="button" class="gf-bc-crumb' + (isLast ? ' is-cur' : '') + '" data-bc-depth="' + c.depth + '">' + esc(c.lbl) + '</button>';
    }).join('');

    const pillsHtml = (curList || []).map((node, idx) => {
      const keyArr = [null, null, null, null];
      for (let i = 0; i < validPath.length; i++) keyArr[i] = validPath[i];
      keyArr[validPath.length] = idx;
      const keyStr = keyArr.map((x) => (x === null ? '' : String(x))).join(',');
      const isOn = app.isSelected(keyArr[0], keyArr[1], keyArr[2], keyArr[3]);
      const hasKids = Array.isArray(node.children) && node.children.length > 0;
      const isRec = Boolean(todayRec && (node.name === todayRec || (validPath.length >= 2 && todayRec.indexOf(node.name) >= 0)));
      return '<div class="gf-bc-pill' + (isOn ? ' is-on' : '') + (isRec ? ' is-rec' : '') + '">' +
        '<button type="button" class="gf-bc-chk" data-bc-chk="' + keyStr + '" title="选中/取消该标签" aria-label="选中 ' + esc(node.name) + '">' + (isOn ? '✓' : '') + '</button>' +
        '<button type="button" class="gf-bc-lbl" ' + (hasKids ? ('data-bc-into="' + idx + '"') : ('data-bc-chk="' + keyStr + '"')) + ' title="' + esc(node.desc || node.name) + '">' +
          '<span>' + esc(node.name) + '</span>' +
          (isRec ? '<span class="gf-bc-rec">★ 推荐</span>' : '') +
          (hasKids ? '<span class="gf-bc-arr">›</span>' : '') +
        '</button>' +
      '</div>';
    }).join('');

    const formatSelTag = (t) => {
      if (typeof t === 'string') return t;
      if (t && typeof t === 'object') return t.fourth || t.third || t.small || t.big || '';
      return '';
    };
    const formatSelTitle = (t) => {
      if (t && typeof t === 'object') return [t.big, t.small, t.third, t.fourth].filter(Boolean).join(' › ');
      return formatSelTag(t);
    };
    const selectedHtml = selTags.length
      ? '<div class="gf-bc-selected">' +
          '<span class="gf-bc-sel-lbl">已选:</span>' +
          selTags.map((t, i) => '<button type="button" class="gf-bc-chip" data-bc-rm="' + i + '" title="' + esc(formatSelTitle(t)) + '">' + esc(formatSelTag(t)) + ' ×</button>').join('') +
        '</div>'
      : '';

    const breadcrumbBox =
      '<div class="gf-bc-box">' +
        '<div class="gf-bc-bar">' +
          '<div class="gf-bc-crumbs">' + crumbsHtml + '</div>' +
          '<div class="gf-filter-right">' +
            '<button type="button" class="gf-chip-btn is-danger" id="gf-tg-clr">清空' + (selTags.length ? '(' + selTags.length + ')' : '') + '</button>' +
            '<button type="button" class="gf-chip-btn' + (app.tagSettingsOpen ? ' is-on' : '') + '" id="gf-tg-set">⚙️ 设置</button>' +
          '</div>' +
        '</div>' +
        renderFilterSettingsHtml(app) +
        '<div class="gf-bc-pills">' + pillsHtml + '</div>' +
        selectedHtml +
      '</div>';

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
    }).join('') + '</div>' : '<div class="gf-empty"><button type="button" class="gf-inline-ref-btn" data-gf-ref="1"' + dis + '>' + refLbl + '</button></div>';

    const topRef = list.length
      ? '<div class="gf-embed-inline-bar"><button type="button" class="gf-inline-ref-btn is-compact" data-gf-ref="1"' + dis + '>↻ ' + refLbl + '</button></div>'
      : '';

    el.innerHTML = bar + breadcrumbBox + topRef + postsHtml;

    const doSearch = () => { d.searchQuery = el.querySelector('#gf-q').value.trim(); app.save(); app.refreshAll(); };
    el.querySelector('#gf-q-go').onclick = doSearch;
    el.querySelector('#gf-q').onkeydown = (e) => { if (e.key === 'Enter') doSearch(); };
    el.querySelector('#gf-tg-clr').onclick = () => { d.selectedTags = []; app.save(); app.rerender(); };
    el.querySelector('#gf-tg-set').onclick = () => { app.tagSettingsOpen = !app.tagSettingsOpen; app.rerender(); };
    bindFilterSettings(el, app);

    el.querySelectorAll('[data-bc-depth]').forEach((b) => {
      b.onclick = () => {
        const depth = parseInt(b.getAttribute('data-bc-depth'), 10) || 0;
        app.tagPath = validPath.slice(0, depth);
        app.rerender();
      };
    });
    el.querySelectorAll('[data-bc-into]').forEach((b) => {
      b.onclick = () => {
        const idx = parseInt(b.getAttribute('data-bc-into'), 10);
        app.tagPath = validPath.concat([idx]);
        app.rerender();
      };
    });
    el.querySelectorAll('[data-bc-chk]').forEach((b) => {
      b.onclick = () => {
        const parts = b.getAttribute('data-bc-chk').split(',').map((x) => (x === '' ? null : parseInt(x, 10)));
        app.toggleTagSelect(parts[0], parts[1], parts[2], parts[3]);
      };
    });
    el.querySelectorAll('[data-bc-rm]').forEach((b) => {
      b.onclick = () => {
        const idx = parseInt(b.getAttribute('data-bc-rm'), 10);
        if (Array.isArray(d.selectedTags)) {
          d.selectedTags.splice(idx, 1);
          app.save();
          app.rerender();
        }
      };
    });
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

  window.LPGardenForumViews = { renderAnnouncements, renderPosts, renderPostsLayout, renderTagSidebar, renderTasks, renderFortune, renderModal };
})();
