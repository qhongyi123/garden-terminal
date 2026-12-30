(function () {
  'use strict';

  const S = () => window.LPGardenStore;
  const M = () => window.LPMomoUtils;
  const P = () => window.LPGardenPrompts;

  const historyStack = M().createHistoryStack(50);
  let historyInitChatId = null;

  const ui = {
    selected: 1, // 1=玩家, 2=羁绊剧情, 3=回复选项, 4=系统通知, or { id, name, avatar }
    insertId: -1,
    draftText: '',
    showStickers: false,
    stickerTab: 1,
    showDrawer: false,
    showCustomForm: false,
    customAvatarTmp: '',
    editingId: null,
    playing: false,
    playAbort: false,
    playItems: [],
    playTyping: false,
    playWaitChoice: null,
    playWaitStory: null,
    dragIdx: -1
  };

  function ensureHistoryInit(app) {
    const cid = app.store.getChatId();
    const st = app.store.getState();
    if (historyInitChatId !== cid) {
      historyInitChatId = cid;
      historyStack.reset(st.momoTalks || []);
    }
  }

  function commitTalks(app, talks) {
    const st = app.store.getState();
    st.momoTalks = talks;
    historyStack.push(st.momoTalks);
    app.store.saveAll();
  }

  function nextTalkId(st) {
    const maxExisting = (st.momoTalks || []).reduce((m, t) => Math.max(m, Number(t && t.Id) || 0), 0);
    st.momoTalkId = Math.max(Number(st.momoTalkId) || 1, maxExisting + 1);
    const id = st.momoTalkId;
    st.momoTalkId += 1;
    return id;
  }

  function buildTalkItem(st, sel, rawText) {
    const id = nextTalkId(st);
    if (typeof sel === 'number') {
      const names = { 1: '玩家', 2: '羁绊剧情', 3: '回复', 4: '系统通知' };
      return { Id: id, Name: names[sel] || '消息', Avatar: '', type: sel, flag: 2, content: String(rawText || '') };
    }
    return {
      Id: id,
      Name: sel.name || sel.Name || '角色',
      Avatar: sel.avatar || sel.Avatar || S().generateAvatar(sel.name || 'G'),
      type: 0,
      flag: 2,
      content: String(rawText || '')
    };
  }

  function addTalkContent(app, content) {
    const txt = String(content || '').trim();
    if (!txt) return;
    ensureHistoryInit(app);
    const st = app.store.getState();
    const talk = buildTalkItem(st, ui.selected, txt);
    const list = (st.momoTalks || []).slice();
    if (ui.insertId !== -1) {
      M().insertTalkAfterId(list, ui.insertId, talk);
      ui.insertId = talk.Id;
    } else {
      M().pushTalk(list, talk);
    }
    commitTalks(app, list);
    ui.draftText = '';
  }

  function undo(app) {
    if (ui.playing) return false;
    ensureHistoryInit(app);
    const prev = historyStack.undo();
    if (!prev) return false;
    app.store.getState().momoTalks = prev;
    app.store.saveAll();
    app.showToast('已撤销');
    app.rerender();
    return true;
  }

  function redo(app) {
    if (ui.playing) return false;
    ensureHistoryInit(app);
    const next = historyStack.redo();
    if (!next) return false;
    app.store.getState().momoTalks = next;
    app.store.saveAll();
    app.showToast('已重做');
    app.rerender();
    return true;
  }

  function selectCandidate(cand) {
    ui.selected = cand;
    ui.stickerTab = 1;
  }

  function stopPlayback(app) {
    ui.playAbort = true;
    ui.playing = false;
    ui.playTyping = false;
    if (ui.playWaitChoice) { const fn = ui.playWaitChoice; ui.playWaitChoice = null; fn(null); }
    if (ui.playWaitStory) { const fn = ui.playWaitStory; ui.playWaitStory = null; fn(); }
    if (app) app.rerender();
  }

  async function startPlayback(app, customItems) {
    const st = app.store.getState();
    const source = Array.isArray(customItems) ? customItems : (st.momoTalks || []);
    if (!source.length) {
      app.showToast('当前剧场没有可播放的消息');
      return;
    }
    ui.playing = true;
    ui.playAbort = false;
    ui.playItems = [];
    ui.playTyping = false;
    ui.showStickers = false;
    ui.showDrawer = false;
    ui.editingId = null;
    app.rerender();

    for (let i = 0; i < source.length; i++) {
      if (ui.playAbort) break;
      const item = Object.assign({}, source[i]);
      if (item.type === 3) {
        ui.playItems.push(item);
        app.rerender();
        const chosen = await new Promise((resolve) => { ui.playWaitChoice = resolve; });
        ui.playWaitChoice = null;
        if (ui.playAbort || chosen === null) break;
        ui.playItems.pop();
        ui.playItems.push({ Id: nextTalkId(st), Name: '玩家', Avatar: '', type: 1, flag: 2, content: chosen });
        app.rerender();
        await S().sleep(800);
        continue;
      }
      if (item.type === 0 || item.type === 1) {
        ui.playTyping = true;
        ui.playItems.push(item);
        app.rerender();
        await S().sleep(420);
        if (ui.playAbort) break;
        ui.playTyping = false;
        app.rerender();
      } else {
        ui.playItems.push(item);
        app.rerender();
      }
      if (item.type === 2) {
        await new Promise((resolve) => { ui.playWaitStory = resolve; });
        ui.playWaitStory = null;
        if (ui.playAbort) break;
      } else {
        await S().sleep(720);
      }
    }

    if (!ui.playAbort) {
      ui.playing = false;
      ui.playTyping = false;
      app.showToast('剧情播放完毕');
      app.rerender();
    }
  }

  function importMessagesToStudio(app, items, candidates) {
    ensureHistoryInit(app);
    const st = app.store.getState();
    const list = [];
    for (let i = 0; i < (items || []).length; i++) {
      const it = items[i];
      if (!it || !it.content) continue;
      M().pushTalk(list, {
        Id: nextTalkId(st),
        Name: it.Name || (it.type === 1 ? '玩家' : '角色'),
        Avatar: it.Avatar || '',
        type: typeof it.type === 'number' ? it.type : 0,
        flag: typeof it.flag === 'number' ? it.flag : 2,
        content: String(it.content)
      });
    }
    if (Array.isArray(candidates)) {
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (!c || !c.id) continue;
        if (!st.momoSelectList.some((x) => x && x.id === c.id)) {
          st.momoSelectList.push({ id: c.id, name: c.name || c.id, avatar: c.avatar || S().generateAvatar(c.name || c.id) });
        }
      }
    }
    commitTalks(app, list);
  }

  function renderTalkItemHtml(t, idx, total, isLast, st) {
    const esc = S().esc;
    const isTypingTarget = ui.playing && ui.playTyping && isLast;
    const draggableAttr = (!ui.playing && st.momoSettings.draggable && ui.editingId !== t.Id) ? ' draggable="true"' : '';
    const cls = ['mt-row'];
    if (t.type === 0) cls.push('is-char');
    else if (t.type === 1) cls.push('is-user');
    else if (t.type === 2) cls.push('is-story');
    else if (t.type === 3) cls.push('is-choice');
    else cls.push('is-sys');
    if (t.type <= 1 && t.flag > 0) cls.push('is-head');

    const actions = ui.playing ? '' : (
      '<span class="mt-actions">' +
      '<button type="button" class="mt-act" data-mt-up="' + idx + '" title="上移"' + (idx === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button type="button" class="mt-act" data-mt-dn="' + idx + '" title="下移"' + (idx === total - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button type="button" class="mt-act' + (ui.insertId === t.Id ? ' is-on' : '') + '" data-mt-ins="' + t.Id + '" title="在此下方插入">↲</button>' +
      '<button type="button" class="mt-act is-del" data-mt-del="' + t.Id + '" title="删除">×</button>' +
      '</span>'
    );
    const insertBar = (!ui.playing && ui.insertId === t.Id)
      ? '<div class="mt-insert-bar">↓ 下一条消息将插入到此位置（再点 ↲ 取消）</div>'
      : '';

    if (t.type === 2) {
      return '<div class="' + cls.join(' ') + '" data-mt-idx="' + idx + '" data-mt-id="' + t.Id + '"' + draggableAttr + '>' +
        '<div class="mt-story-card"><div class="mt-story-hdr" data-mt-edit-name="' + t.Id + '"' + (ui.playing ? '' : ' contenteditable="true"') + '>' + esc(t.Name || '羁绊剧情') + '</div>' +
        '<button type="button" class="mt-story-btn" data-mt-story-go="' + t.Id + '" data-mt-edit-body="' + t.Id + '">' +
        (ui.editingId === t.Id ? '<textarea class="mt-inline-ed" data-mt-ed-id="' + t.Id + '">' + esc(t.content) + '</textarea>' : M().renderMomoRichText(t.content)) +
        '</button></div>' + actions + insertBar + '</div>';
    }
    if (t.type === 3) {
      const choices = String(t.content || '').split('\n').filter((x) => x.trim().length > 0);
      const list = choices.length ? choices : ['选项 1'];
      return '<div class="' + cls.join(' ') + '" data-mt-idx="' + idx + '" data-mt-id="' + t.Id + '"' + draggableAttr + '>' +
        '<div class="mt-choice-card"><div class="mt-choice-hdr" data-mt-edit-name="' + t.Id + '"' + (ui.playing ? '' : ' contenteditable="true"') + '>' + esc(t.Name || '回复') + '</div>' +
        (ui.editingId === t.Id
          ? '<textarea class="mt-inline-ed" data-mt-ed-id="' + t.Id + '" placeholder="每行一个回复选项，回车新增选项">' + esc(t.content) + '</textarea>'
          : '<div class="mt-choice-list" data-mt-edit-body="' + t.Id + '">' + list.map((c) => '<button type="button" class="mt-choice-btn" data-mt-pick="' + esc(c) + '">' + M().renderMomoRichText(c) + '</button>').join('') + '</div>') +
        '</div>' + actions + insertBar + '</div>';
    }
    if (t.type === 4) {
      return '<div class="' + cls.join(' ') + '" data-mt-idx="' + idx + '" data-mt-id="' + t.Id + '"' + draggableAttr + '>' +
        '<div class="mt-sys-pill" data-mt-edit-body="' + t.Id + '">' +
        (ui.editingId === t.Id ? '<textarea class="mt-inline-ed" data-mt-ed-id="' + t.Id + '">' + esc(t.content) + '</textarea>' : M().renderMomoRichText(t.content)) +
        '</div>' + actions + insertBar + '</div>';
    }

    const headPart = t.type === 0
      ? (t.flag > 0
        ? '<img class="mt-av" src="' + esc(t.Avatar || S().generateAvatar(t.Name)) + '" data-mt-split="' + t.Id + '" title="点击切换分段/合并消息流" alt="">'
        : '<div class="mt-split-zone" data-mt-split="' + t.Id + '" title="点击中断消息流（重新显示头像）"></div>')
      : '';
    const namePart = (t.type === 0 && t.flag > 0)
      ? '<div class="mt-name" data-mt-edit-name="' + t.Id + '"' + (ui.playing ? '' : ' contenteditable="true"') + '>' + esc(t.Name || '角色') + '</div>'
      : '';

    let bubbleInner = '';
    if (isTypingTarget) {
      bubbleInner = '<div class="mt-typing-dots"><span></span><span></span><span></span></div>';
    } else if (M().isImageContent(t.content)) {
      bubbleInner = '<img class="mt-img-msg" src="' + esc(t.content) + '" data-mt-reimg="' + t.Id + '" title="点击更换图片" alt="">';
    } else if (ui.editingId === t.Id) {
      bubbleInner = '<textarea class="mt-inline-ed" data-mt-ed-id="' + t.Id + '">' + esc(t.content) + '</textarea>';
    } else {
      bubbleInner = '<div class="mt-bubble-txt" data-mt-edit-body="' + t.Id + '">' + M().renderMomoRichText(t.content) + '</div>';
    }

    return '<div class="' + cls.join(' ') + '" data-mt-idx="' + idx + '" data-mt-id="' + t.Id + '"' + draggableAttr + '>' +
      headPart +
      '<div class="mt-col">' + namePart +
      '<div class="mt-bubble-wrap"><div class="mt-bubble' + (M().isImageContent(t.content) ? ' is-img' : '') + '">' + bubbleInner + '</div>' + actions + '</div>' +
      insertBar + '</div></div>';
  }

  function renderStickerPopoverHtml(st) {
    const esc = S().esc;
    const isChar = typeof ui.selected === 'object' && ui.selected !== null;
    const canSticker = isChar || ui.selected === 1;
    if (!ui.showStickers || !canSticker) return '';
    let itemsHtml = '';
    if (ui.stickerTab === 1) {
      itemsHtml = M().BUILTIN_STICKERS.map((stk) =>
        '<button type="button" class="mt-stk-btn" data-mt-stk="' + esc(stk.src) + '" title="' + esc(stk.label) + '"><img src="' + esc(stk.src) + '" alt="' + esc(stk.label) + '"></button>'
      ).join('');
    } else {
      const extra = [];
      if (isChar) {
        const prof = st.profiles && st.profiles[ui.selected.id];
        const avs = prof ? S().getContactAvatars(prof) : [ui.selected.avatar];
        avs.forEach((src, i) => extra.push({ label: '差分 ' + (i + 1), src }));
      }
      (st.momoStickers || []).forEach((src, i) => extra.push({ label: '自定义 ' + (i + 1), src }));
      itemsHtml = extra.map((it) =>
        '<button type="button" class="mt-stk-btn" data-mt-stk="' + esc(it.src) + '" title="' + esc(it.label) + '"><img src="' + esc(it.src) + '" alt=""></button>'
      ).join('') + '<button type="button" class="mt-stk-add" id="mt-add-stk" title="上传自定义贴图/表情">+</button>';
    }
    return '<div class="mt-sticker-pop">' +
      '<div class="mt-stk-grid">' + itemsHtml + '</div>' +
      '<div class="mt-stk-tabs">' +
      '<button type="button" class="gt-mini-btn' + (ui.stickerTab === 1 ? ' is-accent' : '') + '" id="mt-stk-t1">内置贴图 (16)</button>' +
      '<button type="button" class="gt-mini-btn' + (ui.stickerTab === 2 ? ' is-accent' : '') + '" id="mt-stk-t2">角色差分 / 自定义</button>' +
      '<button type="button" class="gt-mini-btn" id="mt-stk-close">×</button></div></div>';
  }

  function renderStudioView(el, app) {
    ensureHistoryInit(app);
    const st = app.store.getState();
    const esc = S().esc;
    const cfg = st.momoSettings || { theme: 'momotalk', zoom: 1, draggable: true };
    const list = ui.playing ? ui.playItems : (st.momoTalks || []);
    const isChar = typeof ui.selected === 'object' && ui.selected !== null;
    const selLabel = isChar
      ? ui.selected.name
      : ({ 1: '玩家', 2: '羁绊剧情', 3: '回复选项', 4: '系统通知' }[ui.selected] || '玩家');

    const SVG = {
      user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/></svg>',
      heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/></svg>',
      choice: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
      bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg>',
      img: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-5 4 4 3.5-3.5L21 17"/><circle cx="9" cy="9" r="1.3"/></svg>',
      cam: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3.5"/></svg>',
      gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>'
    };

    const toolbarHtml =
      '<div class="mt-toolbar">' +
      '<div class="gt-btn-row">' +
      '<button type="button" class="gt-mini-btn' + (cfg.theme === 'garden' ? ' is-accent' : '') + '" data-mt-theme="garden">薄荷</button>' +
      '<button type="button" class="gt-mini-btn' + (cfg.theme === 'momotalk' ? ' is-accent' : '') + '" data-mt-theme="momotalk">浅白</button>' +
      '<button type="button" class="gt-mini-btn' + (cfg.theme === 'yuzutalk' ? ' is-accent' : '') + '" data-mt-theme="yuzutalk">暖纸</button>' +
      '</div>' +
      '<div class="gt-btn-row">' +
      '<button type="button" class="gt-mini-btn" id="mt-undo" title="撤销 Ctrl+Z"' + (!historyStack.canUndo() || ui.playing ? ' disabled' : '') + '>↶</button>' +
      '<button type="button" class="gt-mini-btn" id="mt-redo" title="重做 Ctrl+Shift+Z"' + (!historyStack.canRedo() || ui.playing ? ' disabled' : '') + '>↷</button>' +
      '<button type="button" class="gt-mini-btn' + (ui.playing ? ' is-danger' : ' is-accent') + '" id="mt-play">' + (ui.playing ? '■ 停止' : '▶ 播放') + '</button>' +
      '<button type="button" class="gt-mini-btn" id="mt-png" title="导出对话长图 PNG">' + SVG.cam + '<span>长图</span></button>' +
      '<button type="button" class="gt-mini-btn' + (ui.showDrawer ? ' is-accent' : '') + '" id="mt-drawer-btn">' + SVG.gear + '<span>设置</span></button>' +
      '</div></div>';

    const drawerHtml = ui.showDrawer ? (
      '<div class="mt-drawer">' +
      '<div class="mt-drawer-row"><span>缩放 (' + Number(cfg.zoom || 1).toFixed(2) + 'x)</span>' +
      '<input type="range" id="mt-zoom" min="0.7" max="1.35" step="0.05" value="' + esc(cfg.zoom || 1) + '">' +
      '<label class="mt-chk"><input type="checkbox" id="mt-drag-on"' + (cfg.draggable ? ' checked' : '') + '> 允许拖拽排序</label></div>' +
      '<div class="gt-btn-row">' +
      '<button type="button" class="gt-mini-btn" id="mt-exp-json">导出 JSON</button>' +
      '<label class="gt-mini-btn" style="cursor:pointer">导入 JSON<input type="file" id="mt-imp-json" accept=".json" style="display:none"></label>' +
      '<button type="button" class="gt-mini-btn is-accent" id="mt-exp-card" title="导出内嵌剧本的 PNG 分享卡">导出分享卡 PNG</button>' +
      '<label class="gt-mini-btn" style="cursor:pointer" title="导入 Garden 分享卡 PNG 并自动回放">导入分享卡回放<input type="file" id="mt-imp-card" accept="image/png,.json" style="display:none"></label>' +
      '<button type="button" class="gt-mini-btn is-danger" id="mt-reset">清空剧场</button>' +
      '</div></div>'
    ) : '';

    const stageHtml =
      '<div class="mt-stage theme-' + esc(cfg.theme || 'garden') + (ui.playing ? ' is-playing' : '') + '" id="mt-stage" style="--mt-zoom:' + esc(cfg.zoom || 1) + '">' +
      (list.length
        ? list.map((t, i) => renderTalkItemHtml(t, i, list.length, i === list.length - 1, st)).join('')
        : '<div class="mt-empty">Garden 剧场已就绪<br>支持富文本（# 标题 / **粗体** / *斜体* / ~~删除线~~ / [color:red](变色) / ||剧透||）、贴图图片、点击编辑、拖拽排序、中断消息流、动画回放与 PNG 分享卡。<br>可从好友档案中将人物加入剧场。</div>') +
      '</div>';

    const selIconHtml = isChar
      ? '<img src="' + esc(ui.selected.avatar || S().generateAvatar(ui.selected.name)) + '" alt="">'
      : ({ 1: SVG.user, 2: SVG.heart, 3: SVG.choice, 4: SVG.bell }[ui.selected] || SVG.user);

    const customFormHtml = ui.showCustomForm ? (
      '<div class="mt-custom-form">' +
      '<input id="mt-custom-name" placeholder="输入自定义角色名称...">' +
      '<button type="button" class="gt-mini-btn" id="mt-custom-av">' + (ui.customAvatarTmp ? '已选头像 ✓' : '上传头像(可选)') + '</button>' +
      '<button type="button" class="ef-act-btn" id="mt-custom-ok">添加</button>' +
      '<button type="button" class="gt-mini-btn" id="mt-custom-cancel">取消</button>' +
      '</div>'
    ) : '';

    const sendBarHtml = ui.playing ? '' : (
      '<div class="mt-footer">' +
      renderStickerPopoverHtml(st) +
      customFormHtml +
      '<div class="mt-input-row">' +
      '<button type="button" class="mt-sel-btn" id="mt-stk-toggle" title="当前身份：' + esc(selLabel) + '（点击打开贴图/差分）">' + selIconHtml + '</button>' +
      '<textarea class="mt-textarea" id="mt-textarea" rows="1" placeholder="以【' + esc(selLabel) + '】发言…">' + esc(ui.draftText) + '</textarea>' +
      '<button type="button" class="gt-mini-btn" id="mt-img-btn" title="发送本地图片"' + ((isChar || ui.selected === 1) ? '' : ' disabled') + '>' + SVG.img + '</button>' +
      (isChar ? '<button type="button" class="gt-mini-btn" id="mt-ai-btn" title="调用 AI 以该角色身份接续回复"' + (app.busy ? ' disabled' : '') + '>' + (app.busy ? '…' : '✦ AI') + '</button>' : '') +
      '<button type="button" class="ef-act-btn" id="mt-send-btn">发送</button>' +
      '</div>' +
      '<div class="mt-cand-bar" id="mt-cand-bar">' +
      '<button type="button" class="mt-cand-chip' + (ui.selected === 1 ? ' is-active' : '') + '" data-mt-role="1" title="玩家 / 老师">玩家</button>' +
      '<button type="button" class="mt-cand-chip' + (ui.selected === 2 ? ' is-active' : '') + '" data-mt-role="2" title="羁绊剧情卡">羁绊</button>' +
      '<button type="button" class="mt-cand-chip' + (ui.selected === 3 ? ' is-active' : '') + '" data-mt-role="3" title="回复选项卡（换行多选项）">回复</button>' +
      '<button type="button" class="mt-cand-chip' + (ui.selected === 4 ? ' is-active' : '') + '" data-mt-role="4" title="系统通知条">系统</button>' +
      (st.momoSelectList || []).map((c) => {
        const active = isChar && ui.selected.id === c.id;
        return '<div class="mt-cand-av' + (active ? ' is-active' : '') + '" data-mt-cand="' + esc(c.id) + '" title="' + esc(c.name) + '">' +
          '<img src="' + esc(c.avatar || S().generateAvatar(c.name)) + '" alt="' + esc(c.name) + '">' +
          '<span class="mt-cand-lbl">' + esc(c.name) + '</span>' +
          '<button type="button" class="mt-cand-x" data-mt-rmcand="' + esc(c.id) + '" title="移出候选栏">×</button></div>';
      }).join('') +
      '<button type="button" class="mt-cand-add" id="mt-add-custom" title="添加自定义角色">+</button>' +
      '</div></div>'
    );

    el.innerHTML = '<div class="mt-wrap">' + toolbarHtml + drawerHtml + stageHtml + sendBarHtml + '</div>';
    bindStudioEvents(el, app);
  }

  function bindStudioEvents(el, app) {
    const st = app.store.getState();
    const cfg = st.momoSettings;
    const stage = el.querySelector('#mt-stage');
    if (stage && !ui.editingId) stage.scrollTop = stage.scrollHeight;

    el.querySelectorAll('[data-mt-theme]').forEach((b) => {
      b.onclick = async () => {
        cfg.theme = b.getAttribute('data-mt-theme');
        await app.store.saveAll();
        app.rerender();
      };
    });
    const undoBtn = el.querySelector('#mt-undo');
    if (undoBtn) undoBtn.onclick = () => undo(app);
    const redoBtn = el.querySelector('#mt-redo');
    if (redoBtn) redoBtn.onclick = () => redo(app);
    const playBtn = el.querySelector('#mt-play');
    if (playBtn) playBtn.onclick = () => (ui.playing ? stopPlayback(app) : startPlayback(app));
    const pngBtn = el.querySelector('#mt-png');
    if (pngBtn) pngBtn.onclick = async () => {
      if (!(st.momoTalks || []).length) { app.showToast('没有消息可导出'); return; }
      try {
        await M().exportTalksToPng(st.momoTalks, { theme: cfg.theme, title: 'GARDEN STUDIO' });
        app.showToast('已导出长图 PNG');
      } catch (err) {
        app.showToast('导出失败：' + ((err && err.message) || '未知错误'));
      }
    };
    const drBtn = el.querySelector('#mt-drawer-btn');
    if (drBtn) drBtn.onclick = () => { ui.showDrawer = !ui.showDrawer; app.rerender(); };

    // Settings drawer bindings
    const zoomIn = el.querySelector('#mt-zoom');
    if (zoomIn) zoomIn.oninput = () => {
      cfg.zoom = Number(zoomIn.value) || 1;
      if (stage) stage.style.setProperty('--mt-zoom', String(cfg.zoom));
    };
    if (zoomIn) zoomIn.onchange = () => app.store.saveAll();
    const dragChk = el.querySelector('#mt-drag-on');
    if (dragChk) dragChk.onchange = async () => { cfg.draggable = Boolean(dragChk.checked); await app.store.saveAll(); app.rerender(); };

    const expJsonBtn = el.querySelector('#mt-exp-json');
    if (expJsonBtn) expJsonBtn.onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(st.momoTalks || [], null, 2)], { type: 'application/json' }));
      a.download = 'Garden-Studio-' + Date.now() + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      app.showToast('已导出 JSON');
    };
    const impJsonIn = el.querySelector('#mt-imp-json');
    if (impJsonIn) impJsonIn.onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const parsed = JSON.parse(String(fr.result || '[]'));
          const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.talkHistory) ? parsed.talkHistory : null);
          if (!arr) throw new Error('格式无效');
          ensureHistoryInit(app);
          commitTalks(app, M().recalcAllFlags(arr));
          ui.showDrawer = false;
          app.showToast('已导入 ' + arr.length + ' 条消息');
          app.rerender();
        } catch (err) {
          app.showToast('导入失败：' + ((err && err.message) || 'JSON 无效'));
        }
      };
      fr.readAsText(f);
    };
    const expCardBtn = el.querySelector('#mt-exp-card');
    if (expCardBtn) expCardBtn.onclick = async () => {
      if (!(st.momoTalks || []).length) { app.showToast('没有消息可导出'); return; }
      try {
        await M().exportShareCardPng(st.momoTalks, { title: 'GARDEN STUDIO' });
        app.showToast('已导出可回放分享卡 PNG');
      } catch (err) {
        app.showToast('分享卡导出失败');
      }
    };
    const impCardIn = el.querySelector('#mt-imp-card');
    if (impCardIn) impCardIn.onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const arr = await M().importShareCardFile(f);
        ensureHistoryInit(app);
        commitTalks(app, M().recalcAllFlags(arr));
        ui.showDrawer = false;
        app.showToast('已读取分享卡，开始动画回放');
        startPlayback(app, arr);
      } catch (err) {
        app.showToast((err && err.message) || '无法识别分享卡');
      }
    };
    const resetBtn = el.querySelector('#mt-reset');
    if (resetBtn) resetBtn.onclick = () => {
      ensureHistoryInit(app);
      commitTalks(app, []);
      ui.insertId = -1;
      ui.editingId = null;
      ui.showDrawer = false;
      app.showToast('剧场已清空');
      app.rerender();
    };

    // Stage interactions
    if (ui.playing) {
      el.querySelectorAll('[data-mt-pick]').forEach((b) => {
        b.onclick = () => { if (ui.playWaitChoice) ui.playWaitChoice(b.getAttribute('data-mt-pick')); };
      });
      el.querySelectorAll('[data-mt-story-go]').forEach((b) => {
        b.onclick = () => { if (ui.playWaitStory) ui.playWaitStory(); };
      });
      return;
    }

    el.querySelectorAll('[data-mt-split]').forEach((node) => {
      node.onclick = () => {
        const id = Number(node.getAttribute('data-mt-split'));
        const list = (st.momoTalks || []).slice();
        M().toggleSplitFlag(list, id);
        commitTalks(app, list);
        app.rerender();
      };
    });
    el.querySelectorAll('[data-mt-edit-name]').forEach((node) => {
      node.onblur = () => {
        const id = Number(node.getAttribute('data-mt-edit-name'));
        const val = (node.textContent || '').trim();
        const list = (st.momoTalks || []).slice();
        const hit = list.find((t) => t && t.Id === id);
        if (hit && val && hit.Name !== val) {
          hit.Name = val;
          M().recalcAllFlags(list);
          commitTalks(app, list);
          app.rerender();
        }
      };
    });
    el.querySelectorAll('[data-mt-edit-body]').forEach((node) => {
      node.onclick = (e) => {
        if (e.target && e.target.closest && e.target.closest('[data-spoiler]')) return;
        const id = Number(node.getAttribute('data-mt-edit-body'));
        if (ui.editingId === id) return;
        ui.editingId = id;
        app.rerender();
        const ed = el.querySelector('[data-mt-ed-id="' + id + '"]');
        if (ed) { ed.focus(); ed.setSelectionRange(ed.value.length, ed.value.length); }
      };
    });
    el.querySelectorAll('[data-mt-ed-id]').forEach((ed) => {
      const saveInline = () => {
        const id = Number(ed.getAttribute('data-mt-ed-id'));
        const list = (st.momoTalks || []).slice();
        const hit = list.find((t) => t && t.Id === id);
        if (hit) {
          hit.content = ed.value;
          commitTalks(app, list);
        }
        ui.editingId = null;
        app.rerender();
      };
      ed.onblur = saveInline;
      ed.onkeydown = (e) => {
        if (e.key === 'Escape') { ui.editingId = null; app.rerender(); }
      };
    });
    el.querySelectorAll('[data-mt-reimg]').forEach((img) => {
      img.onclick = async () => {
        const id = Number(img.getAttribute('data-mt-reimg'));
        try {
          const dataUrl = await M().pickLocalImage({ maxSize: 512 });
          if (!dataUrl) return;
          const list = (st.momoTalks || []).slice();
          const hit = list.find((t) => t && t.Id === id);
          if (hit) { hit.content = dataUrl; commitTalks(app, list); app.rerender(); }
        } catch (err) { app.showToast(err.message || '换图失败'); }
      };
    });
    el.querySelectorAll('[data-mt-del]').forEach((b) => {
      b.onclick = () => {
        const id = Number(b.getAttribute('data-mt-del'));
        const list = (st.momoTalks || []).slice();
        M().deleteTalkById(list, id);
        if (ui.insertId === id) ui.insertId = -1;
        commitTalks(app, list);
        app.rerender();
      };
    });
    el.querySelectorAll('[data-mt-ins]').forEach((b) => {
      b.onclick = () => {
        const id = Number(b.getAttribute('data-mt-ins'));
        ui.insertId = ui.insertId === id ? -1 : id;
        app.rerender();
        const ta = el.querySelector('#mt-textarea');
        if (ta) ta.focus();
      };
    });
    el.querySelectorAll('[data-mt-up]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.getAttribute('data-mt-up'));
        const list = (st.momoTalks || []).slice();
        M().moveTalkIndex(list, idx, idx - 1);
        commitTalks(app, list);
        app.rerender();
      };
    });
    el.querySelectorAll('[data-mt-dn]').forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.getAttribute('data-mt-dn'));
        const list = (st.momoTalks || []).slice();
        M().moveTalkIndex(list, idx, idx + 1);
        commitTalks(app, list);
        app.rerender();
      };
    });

    if (cfg.draggable) {
      el.querySelectorAll('.mt-row[draggable="true"]').forEach((row) => {
        row.ondragstart = () => { ui.dragIdx = Number(row.getAttribute('data-mt-idx')); row.classList.add('is-dragging'); };
        row.ondragend = () => { ui.dragIdx = -1; row.classList.remove('is-dragging'); };
        row.ondragover = (e) => { e.preventDefault(); row.classList.add('is-drop-over'); };
        row.ondragleave = () => { row.classList.remove('is-drop-over'); };
        row.ondrop = (e) => {
          e.preventDefault();
          row.classList.remove('is-drop-over');
          const toIdx = Number(row.getAttribute('data-mt-idx'));
          if (ui.dragIdx >= 0 && ui.dragIdx !== toIdx) {
            const list = (st.momoTalks || []).slice();
            M().moveTalkIndex(list, ui.dragIdx, toIdx);
            commitTalks(app, list);
            app.rerender();
          }
          ui.dragIdx = -1;
        };
      });
    }

    // Composer, stickers & candidate bar
    const ta = el.querySelector('#mt-textarea');
    const doSend = () => {
      if (!ta) return;
      const val = ta.value.trim();
      if (!val) return;
      addTalkContent(app, val);
      app.rerender();
      const nextTa = el.querySelector('#mt-textarea');
      if (nextTa) nextTa.focus();
    };
    if (ta) {
      ta.oninput = () => { ui.draftText = ta.value; };
      ta.onkeydown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); }
      };
    }
    const sendBtn = el.querySelector('#mt-send-btn');
    if (sendBtn) sendBtn.onclick = doSend;
    const stkToggle = el.querySelector('#mt-stk-toggle');
    if (stkToggle) stkToggle.onclick = () => {
      if (typeof ui.selected === 'number' && ui.selected !== 1) return;
      ui.showStickers = !ui.showStickers;
      app.rerender();
    };
    const stkT1 = el.querySelector('#mt-stk-t1');
    if (stkT1) stkT1.onclick = () => { ui.stickerTab = 1; app.rerender(); };
    const stkT2 = el.querySelector('#mt-stk-t2');
    if (stkT2) stkT2.onclick = () => { ui.stickerTab = 2; app.rerender(); };
    const stkCl = el.querySelector('#mt-stk-close');
    if (stkCl) stkCl.onclick = () => { ui.showStickers = false; app.rerender(); };
    el.querySelectorAll('[data-mt-stk]').forEach((b) => {
      b.onclick = () => {
        addTalkContent(app, b.getAttribute('data-mt-stk'));
        ui.showStickers = false;
        app.rerender();
      };
    });
    const addStkBtn = el.querySelector('#mt-add-stk');
    if (addStkBtn) addStkBtn.onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 220 });
        if (!src) return;
        if (!Array.isArray(st.momoStickers)) st.momoStickers = [];
        st.momoStickers.push(src);
        await app.store.saveAll();
        app.showToast('已添加自定义贴图');
        app.rerender();
      } catch (err) { app.showToast(err.message || '上传失败'); }
    };
    const imgBtn = el.querySelector('#mt-img-btn');
    if (imgBtn) imgBtn.onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 512 });
        if (!src) return;
        addTalkContent(app, src);
        app.rerender();
      } catch (err) { app.showToast(err.message || '图片发送失败'); }
    };
    const aiBtn = el.querySelector('#mt-ai-btn');
    if (aiBtn && typeof ui.selected === 'object' && ui.selected) {
      aiBtn.onclick = async () => {
        if (app.busy) return;
        const cand = ui.selected;
        const prof = (st.profiles && st.profiles[cand.id]) || { terminalId: cand.id, nickname: cand.name, identity: '花园角色' };
        const hist = (st.momoTalks || []).slice(-10).map((t) => ({
          sender: t.type === 1 ? 'user' : 'contact',
          content: M().isImageContent(t.content) ? '[图片/贴图]' : t.content
        }));
        const lastUser = (hist.slice().reverse().find((h) => h.sender === 'user') || {}).content || (ui.draftText || '在吗？');
        app.busy = true;
        app.rerender();
        try {
          const gCtx = await app.ensureGardenContext();
          const res = await app.bridge.request('api:call', { messages: P().buildChatPrompt(gCtx, prof, hist, lastUser), options: { maxTokens: 600, temperature: 0.85 } });
          const lines = String((res && res.text) || '').trim().split('\n').map((l) => l.trim()).filter(Boolean);
          for (const ln of (lines.length ? lines : ['…'])) {
            addTalkContent(app, ln);
          }
          app.showToast(cand.name + ' 已接续回复');
        } catch (err) {
          app.showToast('AI 回复失败：' + ((err && err.message) || '接口错误'));
        } finally {
          app.busy = false;
          app.rerender();
        }
      };
    }

    el.querySelectorAll('[data-mt-role]').forEach((b) => {
      b.onclick = () => { selectCandidate(Number(b.getAttribute('data-mt-role'))); ui.showStickers = false; app.rerender(); };
    });
    el.querySelectorAll('[data-mt-cand]').forEach((node) => {
      node.onclick = (e) => {
        if (e.target && e.target.closest && e.target.closest('[data-mt-rmcand]')) return;
        const id = node.getAttribute('data-mt-cand');
        const hit = (st.momoSelectList || []).find((x) => x && x.id === id);
        if (hit) { selectCandidate(hit); ui.showStickers = false; app.rerender(); }
      };
    });
    el.querySelectorAll('[data-mt-rmcand]').forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        const id = b.getAttribute('data-mt-rmcand');
        st.momoSelectList = (st.momoSelectList || []).filter((x) => x && x.id !== id);
        if (typeof ui.selected === 'object' && ui.selected && ui.selected.id === id) ui.selected = 1;
        await app.store.saveAll();
        app.rerender();
      };
    });
    const addCusBtn = el.querySelector('#mt-add-custom');
    if (addCusBtn) addCusBtn.onclick = () => { ui.showCustomForm = !ui.showCustomForm; ui.customAvatarTmp = ''; app.rerender(); };
    const cusAvBtn = el.querySelector('#mt-custom-av');
    if (cusAvBtn) cusAvBtn.onclick = async () => {
      try {
        const src = await M().pickLocalImage({ maxSize: 192 });
        if (src) { ui.customAvatarTmp = src; app.rerender(); }
      } catch (err) { app.showToast(err.message || '头像读取失败'); }
    };
    const cusCancel = el.querySelector('#mt-custom-cancel');
    if (cusCancel) cusCancel.onclick = () => { ui.showCustomForm = false; ui.customAvatarTmp = ''; app.rerender(); };
    const cusOk = el.querySelector('#mt-custom-ok');
    if (cusOk) cusOk.onclick = async () => {
      const nameIn = el.querySelector('#mt-custom-name');
      const name = nameIn ? nameIn.value.trim() : '';
      if (!name) { app.showToast('请输入自定义角色名称'); return; }
      const tid = S().generateUniqueTerminalId({ nickname: name }, Object.keys(st.profiles || {}));
      const av = ui.customAvatarTmp || S().generateAvatar(name);
      st.profiles[tid] = { terminalId: tid, nickname: name, realName: name, identity: '自定义角色', bio: '', avatar: av, avatars: [av], avatarIndex: 0, source: 'custom', aliases: [] };
      st.friends.push({ terminalId: tid, nickname: name, realName: name, avatar: av, source: 'custom', addedAt: new Date().toISOString() });
      const cand = { id: tid, name, avatar: av };
      st.momoSelectList.push(cand);
      selectCandidate(cand);
      ui.showCustomForm = false;
      ui.customAvatarTmp = '';
      await app.store.saveAll();
      app.showToast('已添加自定义角色：' + name);
      app.rerender();
    };
  }

  window.LPMomoStudio = {
    renderStudioView,
    selectCandidate,
    importMessagesToStudio,
    startPlayback,
    stopPlayback,
    undo,
    redo
  };
})();
