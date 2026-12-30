(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function safeJson(val) {
    try { return JSON.stringify(val, null, 2) || 'null'; } catch (_) { return String(val); }
  }

  const extraAppReminders = [];
  function registerAppReminders(spec) {
    if (!spec || !spec.id) return false;
    const idx = extraAppReminders.findIndex((x) => x.id === spec.id);
    if (idx >= 0) extraAppReminders[idx] = spec;
    else extraAppReminders.push(spec);
    return true;
  }

  const BUILTIN_CATALOG = [
    {
      id: 'sys-hud', group: '系统与宿主', name: 'HUD 与 API 提醒', icon: '⚙️',
      file: 'web-hud/js/hud-app.js + hud-views.js + hud-preset-ui.js',
      items: [
        { id: 'api-reply', kind: 'app', trigger: '任意 APP 完成 API 请求（inspector-updated）', title: 'APP 返回 · <模型名>', text: '<AI 响应前 180 字预览>', via: 'LPMadonnaInbox.push' },
        { id: 'api-err', kind: 'error', trigger: '任意 APP 请求 API 失败或超时', title: 'API 报错 · <模型名/渠道>', text: '<具体错误信息（最多 260 字）>', via: 'LPMadonnaInbox.push' },
        { id: 'run-err', kind: 'error', trigger: '控制台捕获到 error 级运行报错', title: '运行报错', text: '<控制台错误堆栈摘要（最多 240 字）>', via: 'LPMadonnaInbox.push' },
        { id: 'sys-cfg', kind: 'app', trigger: '切换 API 路由 / 拉取模型 / 保存设置 / 切预设 / 切加载源', title: 'APP 提示', text: 'SYSTEM // 已切换为：跟随酒馆当前 API ｜ MODELS // 已拉取 N 个模型 ｜ SETTINGS // 开发者模式：已开启', via: 'ctx.showToast' },
        { id: 'sys-clock', kind: 'app', trigger: '点击表盘时钟翻转 / 画面旋转失败 / 共享变量读取异常', title: 'APP 提示 / 系统报错', text: 'CLOCK // 花园世界时间 ⇄ 现实时间 ｜ 共享变量保存失败，本次修改暂存于内存', via: 'ctx.showToast' }
      ]
    },
    {
      id: 'enter-garden', group: '核心 APP', name: '进入花园', icon: '🌿',
      file: 'web-hud/modules/enter-garden/main.js + combat-ui.js',
      items: [
        { id: 'eg-open', kind: 'app', trigger: '发送开局卡片至酒馆', title: 'APP 提示', text: '开局已发送至酒馆，正在同步对话…', via: 'ctx.showToast' },
        { id: 'eg-rewrite', kind: 'app', trigger: '原地优化楼层完成（自动隔离 MVU）', title: 'APP 提示', text: '优化完成（原稿已保留，可随时秒切 · MVU 已隔离）', via: 'ctx.showToast' },
        { id: 'eg-reroll', kind: 'app', trigger: '重刷最新回复 / 跳过战斗界面', title: 'APP 提示', text: '已舍弃旧回复，正在重新生成… ｜ 已跳过战斗界面，恢复纯文字对话', via: 'ctx.showToast' },
        { id: 'eg-err', kind: 'error', trigger: '发送正文、战报、重刷、优化或切换版本失败', title: '系统报错', text: '发送失败 / 发送战报失败 / 优化失败 / 重刷失败：<具体原因>', via: 'ctx.showToast' }
      ]
    },
    {
      id: 'garden-terminal', group: '社交 APP', name: '花园终端', icon: '💬',
      file: 'web-hud/modules/garden-terminal/chat.js + studio.js + social.js',
      items: [
        { id: 'gt-quiet', kind: 'app', trigger: '目标角色当前不在活跃时段（70% 衰减触发）', title: 'APP 提示', text: '<角色名> 当前不在活跃时间（<活跃时段>），暂时未回复', via: 'ctx.showToast' },
        { id: 'gt-wb', kind: 'app', trigger: '私聊/群聊手动或自动归档至当前聊天世界书', title: 'APP 提示', text: '已归档至世界书 ｜ 群聊已归档至世界书 ｜ 暂无聊天记录可归档', via: 'ctx.showToast' },
        { id: 'gt-img', kind: 'app', trigger: '发送表情/图片未填内容与含义时拦截', title: 'APP 提示', text: '请同时填写「图片内容」与「图片含义」', via: 'ctx.showToast' },
        { id: 'gt-vital', kind: 'app', trigger: '确认正文人物存活并加入免误杀白名单 / 恢复存活', title: 'APP 提示', text: 'LISTENER // 已确认存活并加入免误杀白名单：<角色名> ｜ 已恢复存活状态：<角色名>', via: 'ctx.showToast' },
        { id: 'gt-act', kind: 'app', trigger: '建群、移除联络、载入剧场、导出长图、AI 接续回复或报错', title: 'APP 提示 / 系统报错', text: '群聊已创建 ｜ 已导出长图 PNG ｜ <角色名> 已接续回复 ｜ AI 回复失败：<原因>', via: 'ctx.showToast' }
      ]
    },
    {
      id: 'flower-net', group: '社交 APP', name: '花之网 & 论坛', icon: '🌷',
      file: 'web-hud/modules/flower-net/main.js + garden-forum/main.js',
      items: [
        { id: 'fn-refresh', kind: 'app', trigger: '花潮点击「🔄 刷新动态」（按双条件顺带刷新热搜）', title: 'APP 提示', text: '花潮 // 已为「<花区>」刷新 N 条新动态（并同步更新实时热搜）', via: 'ctx.showToast' },
        { id: 'fn-refresh-err', kind: 'error', trigger: '花潮刷帖 API 请求或 JSON 解析失败', title: '系统报错', text: '花潮 // 刷新动态失败：<具体原因>', via: 'ctx.showToast' },
        { id: 'fn-post', kind: 'app', trigger: '花潮快捷发帖 / 完整发布图文或视频', title: 'APP 提示', text: '发布成功！粉丝 +18，收到两条新评论 ｜ 发布成功！粉丝 +25', via: 'ctx.showToast' },
        { id: 'fn-social', kind: 'app', trigger: '点赞快拍 / 转发 / 引用转发 / 收藏 / 置顶 / 存草稿', title: 'APP 提示', text: '已转发到你的主页与时间线 ｜ 已引用转发到广场 ｜ 已存入草稿箱', via: 'ctx.showToast' },
        { id: 'gf-task', kind: 'app', trigger: '花园论坛任务大厅点击「接取任务」', title: 'APP 提示', text: 'TASK // 任务已接取并同步状态栏', via: 'ctx.showToast' },
        { id: 'gf-immerse', kind: 'app', trigger: '论坛帖子点击「🎭 代入体验」发送开场指令', title: 'APP 提示', text: 'IMMERSE // 已进入代入体验，开场白生成中...', via: 'ctx.showToast' },
        { id: 'gf-err', kind: 'error', trigger: '接取任务或代入体验发送失败', title: '系统报错', text: 'TASK // 发送失败 ｜ IMMERSE // 指令发送失败', via: 'ctx.showToast' }
      ]
    },
    {
      id: 'miel-go', group: '生活 APP', name: '蜜露速递', icon: '🍱',
      file: 'web-hud/modules/miel-go/main.js',
      items: [
        { id: 'mg-book', kind: 'app', trigger: '提交蜜露之馆三楼专属服务预约', title: 'APP 提示', text: '已提交三楼预约并同步至终端变量：<服务名>', via: 'ctx.showToast' },
        { id: 'mg-cancel', kind: 'app', trigger: '取消已提交的三楼预约', title: 'APP 提示', text: '已取消该条三楼预约', via: 'ctx.showToast' },
        { id: 'mg-addr', kind: 'app', trigger: '保存收货地址时三级选址未填完整', title: 'APP 提示', text: '请依次完成花园基地内的地址选择', via: 'ctx.showToast' }
      ]
    },
    {
      id: 'pollen-date', group: '社交 APP', name: '花粉', icon: '🌸',
      file: 'web-hud/modules/pollen-date/main.js',
      items: [
        { id: 'pd-sig', kind: 'app', trigger: '发布或撤回「此刻大厅」今晚邀约信号', title: 'APP 提示', text: '今晚邀约信号已置顶！收到 1 位同频巡防官主动打招呼 ｜ 已撤回你的今晚邀约信号', via: 'ctx.showToast' },
        { id: 'pd-inv', kind: 'app', trigger: '发出私密约见卡 & 约 0.55 秒后对方确认赴约', title: 'APP 提示', text: '私密约见卡已发出 → 对方已确认约见并同步至终端变量！', via: 'ctx.showToast' },
        { id: 'pd-act', kind: 'app', trigger: '互相揭面 / 加好友 / 取消约见 / 撤回卡片 / 复制剧情指令', title: 'APP 提示', text: '互相揭面成功：<真名> ｜ 已取消该次乐园约见 ｜ 已复制约见剧情指令', via: 'ctx.showToast' }
      ]
    },
    {
      id: 'baoju-net', group: '娱乐 APP', name: '爆菊网', icon: '🎬',
      file: 'web-hud/modules/baoju-net/main.js',
      items: [
        { id: 'bj-vip', kind: 'app', trigger: '一次性支付 1000 花园币解锁会员制影厅', title: 'APP 提示', text: '爆菊网 // 已支付 1000 花园币，永久解锁「会员制影厅」（余额 <X>）', via: 'ctx.showToast' },
        { id: 'bj-ref', kind: 'app', trigger: '普通厅/会员厅点击「刷新影片」或论坛点击「刷新帖子」', title: 'APP 提示', text: '爆菊网 // 已为「<频道>」刷新 N 部影片 ｜ 爆菊论坛已刷新 N 篇讨论帖', via: 'ctx.showToast' },
        { id: 'bj-dl', kind: 'app', trigger: '点击影片下载链接完成完整正片生成', title: 'APP 提示', text: '爆菊网 // 正片下载完成：「<影片标题>」', via: 'ctx.showToast' },
        { id: 'bj-err', kind: 'error', trigger: '花园币不足 / 刷片或下载正片 API 失败', title: '系统报错', text: '爆菊网 // 花园币不足 ｜ 刷新影片失败 ｜ 正片下载失败：<原因>', via: 'ctx.showToast' }
      ]
    },
    {
      id: 'world-map', group: '工具 APP', name: '世界地图 & 其他', icon: '🗺️',
      file: 'web-hud/modules/world-map/main.js + personal-id/ui.js',
      items: [
        { id: 'wm-ip', kind: 'app', trigger: '手动切换花区 IP 属地 / 定位角色位置', title: 'APP 提示', text: 'IP 已切换至 <花区属地> ｜ MAP // 已定位角色位置：<地点>', via: 'ctx.showToast' },
        { id: 'wm-block', kind: 'app', trigger: '点击五大总部以外的未开放区域', title: 'APP 提示', text: 'MAP // 未开放花区：<地名>（默认仅限花园五大总部区）', via: 'ctx.showToast' },
        { id: 'pid-sync', kind: 'app', trigger: '个人名片更新头像/背景/同步酒馆账号与 MVU 身份', title: 'APP 提示', text: 'PROFILE // 头像已更新 ｜ PROFILE // MVU 身份信息已同步', via: 'ctx.showToast' }
      ]
    }
  ];

  function open(ctx) {
    if (typeof document === 'undefined' || !document.body) return;
    const prev = document.getElementById('ef-dyn-modal');
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

    let activeNav = 'inbox-live';
    let liveFilter = 'all';
    let closed = false;
    const disabledItems = new Set();

    const draft = {
      kind: 'app',
      title: '新 APP 动态提醒',
      text: '已收到来自新 APP 的一条动态提醒，请前往查看。'
    };

    const mask = document.createElement('div');
    mask.id = 'ef-dyn-modal';
    mask.className = 'bp-mask';
    document.body.appendChild(mask);

    const inbox = window.LPMadonnaInbox || null;
    const unsubInbox = (inbox && typeof inbox.subscribe === 'function')
      ? inbox.subscribe(() => { if (!closed) paint(false); })
      : () => {};

    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const close = () => {
      closed = true;
      window.removeEventListener('keydown', onKey);
      unsubInbox();
      if (mask.parentNode) mask.parentNode.removeChild(mask);
    };
    window.addEventListener('keydown', onKey);
    mask.addEventListener('click', (e) => { if (e.target === mask) close(); });

    function copyText(txt, msg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(String(txt || '')).then(
          () => ctx && ctx.showToast && ctx.showToast(msg || 'COPIED // 已复制'),
          () => ctx && ctx.showToast && ctx.showToast('复制失败，请手动框选复制')
        );
      } else if (ctx && ctx.showToast) {
        ctx.showToast('请直接框选内容复制');
      }
    }

    function getAllCatalog() {
      return BUILTIN_CATALOG.concat(extraAppReminders);
    }

    function getNavList() {
      const mailList = inbox ? inbox.getAll() : [];
      const unread = inbox ? inbox.getUnreadCount() : 0;
      const head = [
        { id: 'inbox-live', icon: '✉', name: '小信箱实时队列', group: unread ? ('未读 ' + unread + ' / 共 ' + mailList.length) : ('共 ' + mailList.length + ' 条') },
        { id: 'inbox-composer', icon: '🧪', name: '实时推送与调试', group: '新 APP 接入' }
      ];
      return head.concat(getAllCatalog().map((c) => ({ id: c.id, icon: c.icon, name: c.name, group: c.group })));
    }

    function buildRightPreview() {
      const mailList = inbox ? inbox.getAll() : [];
      if (activeNav === 'inbox-live') {
        const filtered = mailList.filter((m) => {
          if (liveFilter === 'unread') return !m.read;
          if (liveFilter === 'error') return m.kind === 'error';
          if (liveFilter === 'app') return m.kind !== 'error';
          return true;
        });
        return {
          topTitle: '当前小信箱消息导出（JSON）',
          topText: safeJson(filtered),
          codeText: "// 读取或订阅圣母小信箱：\nconst all = window.LPMadonnaInbox.getAll();\nconst unread = window.LPMadonnaInbox.getUnreadCount();\nconst unsub = window.LPMadonnaInbox.subscribe((latest) => { ... });"
        };
      }
      if (activeNav === 'inbox-composer') {
        const payload = { kind: draft.kind, title: draft.title, text: draft.text };
        return {
          topTitle: '将要写入圣母小信箱的载荷',
          topText: safeJson(payload),
          codeText: "// 方式 1：精准指定类型与标题写入小信箱\nwindow.LPMadonnaInbox.push(" + safeJson(payload) + ");\n\n// 方式 2：APP 内快捷提醒（自动识别报错关键词）\nctx.showToast(" + JSON.stringify(draft.text) + ");"
        };
      }
      const cat = getAllCatalog().find((c) => c.id === activeNav);
      const picked = (cat ? cat.items : []).filter((it) => !disabledItems.has(activeNav + ':' + it.id));
      const summary = picked.map((it, i) => (
        (i + 1) + '. [' + it.kind.toUpperCase() + '] ' + it.trigger + '\n   标题：' + it.title + '（' + it.via + '）\n   文案：' + it.text
      )).join('\n\n') || '(未勾选任何提醒条目)';
      return {
        topTitle: (cat ? cat.name : '') + ' · 写入小信箱提醒清单',
        topText: summary,
        codeText: "// 后续开发新 APP 注册小信箱动态清单：\nwindow.LPHudDynamicViewer.registerAppReminders({\n  id: 'my-app', group: '新 APP', name: '新应用名', icon: '✨',\n  file: 'web-hud/modules/my-app/main.js',\n  items: [{ id: 'done', kind: 'app', trigger: '...', title: 'APP 提示', text: '...', via: 'ctx.showToast' }]\n});"
      };
    }

    function updateComposerPreviewOnly() {
      const p = buildRightPreview();
      const t1 = mask.querySelector('#dv-prev-top');
      const t2 = mask.querySelector('#dv-prev-code');
      if (t1) t1.textContent = p.topText;
      if (t2) t2.textContent = p.codeText;
    }

    function renderMiddle() {
      const mailList = inbox ? inbox.getAll() : [];
      const unreadCnt = inbox ? inbox.getUnreadCount() : 0;

      if (activeNav === 'inbox-live') {
        const filtered = mailList.filter((m) => {
          if (liveFilter === 'unread') return !m.read;
          if (liveFilter === 'error') return m.kind === 'error';
          if (liveFilter === 'app') return m.kind !== 'error';
          return true;
        });
        const chips = [['all', '全部 (' + mailList.length + ')'], ['unread', '未读 (' + unreadCnt + ')'], ['app', 'APP 提示'], ['error', '报错']].map(([k, lbl]) => (
          '<button type="button" class="bp-opt-chip' + (liveFilter === k ? ' is-on' : '') + '" data-dv-flt="' + k + '">' + lbl + '</button>'
        )).join('');
        const cards = filtered.length ? filtered.map((m) => (
          '<section class="bp-part-card' + (m.read ? ' is-off' : '') + '">' +
            '<div class="bp-part-hdr">' +
              '<div class="bp-part-l">' +
                '<span class="bp-role-tag ' + (m.kind === 'error' ? 'is-usr' : 'is-sys') + '">' + esc(m.kind === 'error' ? 'ERROR' : (m.read ? '已读' : '未读')) + '</span>' +
                '<strong>' + esc(m.title || '新消息') + '</strong>' +
              '</div>' +
              '<div style="display:inline-flex;align-items:center;gap:6px">' +
                '<span class="bp-req-tag">' + esc(m.time || '') + '</span>' +
                (!m.read ? '<button type="button" class="bp-copy-btn" data-dv-read="' + m.id + '">标为已读</button>' : '') +
              '</div>' +
            '</div>' +
            '<div class="dv-card-body"><div class="dv-sub-txt">' + esc(m.text) + '</div></div>' +
          '</section>'
        )).join('') : '<div class="dv-empty">当前筛选条件下圣母小信箱为空。可在左侧切至任意 APP 分类点击「测试推送进小信箱」，或切至「实时推送与调试」发送测试提醒。</div>';

        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">INBOX</span><strong>圣母小信箱实时队列（最多保留 60 条）</strong></div>' +
            '<div style="display:inline-flex;gap:6px"><button type="button" class="bp-copy-btn" id="dv-read-all">一键已读</button><button type="button" class="bp-copy-btn" id="dv-clear-all">一键清空</button></div></div>' +
          '<div class="bp-opt-row" style="padding-bottom:10px">' + chips + '</div>' +
        '</section>' + cards;
      }

      if (activeNav === 'inbox-composer') {
        return '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-sys">RULE</span><strong>圣母小信箱写入规则（window.LPMadonnaInbox）</strong></div></div>' +
          '<div class="dv-card-body"><div class="dv-kv-grid">' +
            '<div class="dv-kv-row"><span class="dv-kv-k">统一入口</span><span class="dv-kv-v">APP 调用 <b>ctx.showToast(text)</b> 或 <b>window.LPMadonnaInbox.push({ kind, title, text })</b></span></div>' +
            '<div class="dv-kv-row"><span class="dv-kv-k">自动分级</span><span class="dv-kv-v">文案含「失败/错误/异常/无法/超时/拒绝」自动归类为 <b>error（系统报错）</b>，其余为 <b>app（APP 提示）</b></span></div>' +
            '<div class="dv-kv-row"><span class="dv-kv-k">主界面联动</span><span class="dv-kv-v">小信箱有消息时自动在中央圣母圆盘亮起 ✉ 徽标与未读计数，清空后自动隐藏</span></div>' +
          '</div></div>' +
        '</section>' +
        '<section class="bp-part-card">' +
          '<div class="bp-part-hdr"><div class="bp-part-l"><span class="bp-role-tag is-usr">COMPOSER</span><strong>实时模拟推送至圣母小信箱</strong></div></div>' +
          '<div class="vw-form">' +
            '<label><span>消息级别 (kind)</span><select data-dv-cmp="kind">' +
              '<option value="app"' + (draft.kind === 'app' ? ' selected' : '') + '>app（APP 动态提醒）</option>' +
              '<option value="error"' + (draft.kind === 'error' ? ' selected' : '') + '>error（红色报错提醒）</option>' +
              '<option value="info"' + (draft.kind === 'info' ? ' selected' : '') + '>info（普通通知）</option>' +
            '</select></label>' +
            '<label><span>消息标题 (title)</span><input data-dv-cmp="title" value="' + esc(draft.title) + '"></label>' +
            '<label class="is-full"><span>提醒正文 (text)</span><textarea rows="3" data-dv-cmp="text">' + esc(draft.text) + '</textarea></label>' +
          '</div>' +
          '<div class="vw-acts"><button type="button" class="bp-tab is-on" id="dv-push-test">✉ 立即写入圣母小信箱</button></div>' +
        '</section>';
      }

      const cat = getAllCatalog().find((c) => c.id === activeNav);
      if (!cat) return '<div class="dv-empty">未找到该分类。</div>';
      return (cat.items || []).map((it) => {
        const key = activeNav + ':' + it.id;
        const on = !disabledItems.has(key);
        return '<section class="bp-part-card' + (!on ? ' is-off' : '') + '">' +
          '<div class="bp-part-hdr">' +
            '<div class="bp-part-l"><span class="bp-role-tag ' + (it.kind === 'error' ? 'is-usr' : 'is-sys') + '">' + esc(it.kind.toUpperCase()) + '</span><strong>' + esc(it.trigger) + '</strong></div>' +
            '<div style="display:inline-flex;align-items:center;gap:8px">' +
              '<button type="button" class="bp-copy-btn" data-dv-fire="' + esc(it.id) + '">✉ 测试写入</button>' +
              '<label class="bp-chk-lbl"><input type="checkbox" data-dv-tog="' + esc(key) + '"' + (on ? ' checked' : '') + '><span>纳入清单</span></label>' +
            '</div>' +
          '</div>' +
          '<div class="dv-card-body">' +
            '<div class="dv-sub-meta">写入方式：<b>' + esc(it.via) + '</b> ｜ 标题：<b>' + esc(it.title) + '</b></div>' +
            '<pre class="bp-part-pre">' + esc(it.text) + '</pre>' +
          '</div>' +
        '</section>';
      }).join('');
    }

    function paint(resetScroll) {
      if (closed) return;
      const prevNavTop = mask.querySelector('.bp-nav')?.scrollTop || 0;
      const prevMidTop = resetScroll ? 0 : (mask.querySelector('.bp-builder-list')?.scrollTop || 0);
      const prevRightTop = resetScroll ? 0 : (mask.querySelector('.bp-prev-scroll')?.scrollTop || 0);

      const navList = getNavList();
      const curNav = navList.find((n) => n.id === activeNav) || navList[0];
      const curCat = getAllCatalog().find((c) => c.id === activeNav);
      const rightInfo = buildRightPreview();
      const mailList = inbox ? inbox.getAll() : [];
      const unreadCnt = inbox ? inbox.getUnreadCount() : 0;
      const liveSummary = mailList.length
        ? mailList.slice(0, 10).map((m) => '[' + (m.time || '--:--') + '] ' + (m.read ? '✓ ' : '● ') + '[' + (m.title || m.kind) + '] ' + m.text).join('\n')
        : '（圣母小信箱当前为空）';

      const navHtml = navList.map((n) => (
        '<button type="button" class="bp-nav-item' + (n.id === activeNav ? ' is-on' : '') + '" data-dv-nav="' + esc(n.id) + '">' +
          '<span class="bp-nav-ico">' + n.icon + '</span>' +
          '<span class="bp-nav-txt"><b>' + esc(n.name) + '</b><small>' + esc(n.group) + '</small></span>' +
        '</button>'
      )).join('');

      mask.innerHTML =
        '<div class="bp-dlg" role="dialog" aria-label="动态信息查看器（圣母小信箱提醒）">' +
          '<header class="bp-hdr">' +
            '<div class="bp-hdr-l"><strong>✉ 动态信息查看器（小信箱提醒）</strong><span class="bp-hdr-sub">查看各 APP 写入圣母小信箱的提醒文案、实时观测小信箱队列并支持模拟推送调试</span></div>' +
            '<div class="bp-hdr-tabs">' +
              '<button type="button" class="bp-tab is-on" id="dv-copy-top">📋 复制当前提醒清单</button>' +
              '<button type="button" class="bp-close" id="dv-close">✕ 关闭</button>' +
            '</div>' +
          '</header>' +
          '<div class="bp-body is-3col">' +
            '<aside class="bp-nav">' + navHtml + '</aside>' +
            '<section class="bp-builder">' +
              '<div class="bp-col-hdr"><strong>' + curNav.icon + ' ' + esc(curNav.group + ' · ' + curNav.name) + '</strong><small>' + esc((curCat && curCat.file) || 'window.LPMadonnaInbox') + '</small></div>' +
              '<div class="bp-builder-list">' + renderMiddle() + '</div>' +
            '</section>' +
            '<section class="bp-preview">' +
              '<div class="bp-col-hdr">' +
                '<strong>📤 实时小信箱状态与调用预览</strong>' +
                '<div class="bp-prev-acts"><button type="button" class="bp-copy-btn" id="dv-copy-code">复制接入代码</button></div>' +
              '</div>' +
              '<div class="bp-prev-scroll">' +
                '<div class="bp-prev-blk is-sys"><div class="bp-prev-lbl">' + esc(rightInfo.topTitle) + '</div><pre class="bp-var-pre" id="dv-prev-top">' + esc(rightInfo.topText) + '</pre></div>' +
                '<div class="bp-prev-blk is-usr"><div class="bp-prev-lbl">✉ 当前圣母小信箱（未读 ' + unreadCnt + ' / 共 ' + mailList.length + ' 条 · 实时联动）</div><pre class="bp-var-pre">' + esc(liveSummary) + '</pre></div>' +
                '<div class="bp-prev-blk is-sys"><div class="bp-prev-lbl">APP 接入小信箱代码示例</div><pre class="bp-var-pre" id="dv-prev-code">' + esc(rightInfo.codeText) + '</pre></div>' +
              '</div>' +
            '</section>' +
          '</div>' +
        '</div>';

      const n1 = mask.querySelector('.bp-nav');
      const n2 = mask.querySelector('.bp-builder-list');
      const n3 = mask.querySelector('.bp-prev-scroll');
      if (n1) n1.scrollTop = prevNavTop;
      if (n2) n2.scrollTop = prevMidTop;
      if (n3) n3.scrollTop = prevRightTop;

      mask.querySelector('#dv-close').onclick = close;
      mask.querySelector('#dv-copy-top').onclick = () => copyText(buildRightPreview().topText, '已复制小信箱提醒内容');
      mask.querySelector('#dv-copy-code').onclick = () => copyText(buildRightPreview().codeText, '已复制小信箱接入代码');

      mask.querySelectorAll('[data-dv-nav]').forEach((b) => {
        b.onclick = () => { activeNav = b.getAttribute('data-dv-nav'); paint(true); };
      });
      mask.querySelectorAll('[data-dv-flt]').forEach((b) => {
        b.onclick = () => { liveFilter = b.getAttribute('data-dv-flt') || 'all'; paint(false); };
      });
      mask.querySelectorAll('[data-dv-read]').forEach((b) => {
        b.onclick = () => { inbox?.markRead?.(Number(b.getAttribute('data-dv-read'))); };
      });
      const rAll = mask.querySelector('#dv-read-all');
      if (rAll) rAll.onclick = () => { inbox?.markAllRead?.(); };
      const cAll = mask.querySelector('#dv-clear-all');
      if (cAll) cAll.onclick = () => { inbox?.clearAll?.(); };

      mask.querySelectorAll('[data-dv-tog]').forEach((inp) => {
        inp.onchange = () => {
          const k = inp.getAttribute('data-dv-tog');
          if (inp.checked) disabledItems.delete(k);
          else disabledItems.add(k);
          paint(false);
        };
      });
      mask.querySelectorAll('[data-dv-fire]').forEach((b) => {
        b.onclick = () => {
          const itemId = b.getAttribute('data-dv-fire');
          const hit = curCat && (curCat.items || []).find((x) => x.id === itemId);
          if (!hit) return;
          if (inbox && typeof inbox.push === 'function') {
            inbox.push({ kind: hit.kind, title: hit.title, text: '【测试】' + hit.text });
          } else if (ctx && ctx.showToast) {
            ctx.showToast('【测试】' + hit.text);
          }
        };
      });

      mask.querySelectorAll('[data-dv-cmp]').forEach((el) => {
        const key = el.getAttribute('data-dv-cmp');
        const onChange = () => { draft[key] = el.value; updateComposerPreviewOnly(); };
        el.oninput = onChange;
        el.onchange = onChange;
      });
      const pushBtn = mask.querySelector('#dv-push-test');
      if (pushBtn) {
        pushBtn.onclick = () => {
          const txt = String(draft.text || '').trim();
          if (!txt) return;
          if (inbox && typeof inbox.push === 'function') {
            inbox.push({ kind: draft.kind, title: draft.title || 'APP 提示', text: txt });
          } else if (ctx && ctx.showToast) {
            ctx.showToast(txt);
          }
        };
      }
    }

    paint(true);
  }

  window.LPHudDynamicViewer = { open, registerAppReminders };
})();
