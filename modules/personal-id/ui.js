(function () {
  'use strict';

  const SWATCHES = ['', '#FFFA00', '#10E08F', '#22A6F2', '#C9A2FF', '#FF5A5F'];
  let activePopover = null; // null | 'more' | 'theme'
  let artOnly = false;
  let isOpen = false;

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function syncDialBg(p) {
    const el = document.getElementById('ef-profile-bg');
    if (!el) return;
    if (p && p.bgData) {
      el.innerHTML = '<img alt="">';
      const img = el.firstChild;
      img.src = p.bgData;
      img.style.transform = window.LPProfileStore.imgTransform(p.bgZoom, p.bgOffsetX, p.bgOffsetY);
      el.classList.add('is-show');
    } else {
      el.innerHTML = '';
      el.classList.remove('is-show');
    }
  }

  function clearDialBg() {
    activePopover = null;
    artOnly = false;
    const el = document.getElementById('ef-profile-bg');
    if (el) { el.classList.remove('is-show'); el.innerHTML = ''; }
  }

  function renderPopoverHtml(p) {
    if (activePopover === 'more') {
      return '<div class="pid-popover">' +
        '<div class="gt-toolbar"><strong style="font-size:11px">头像与账号信息</strong><button type="button" class="gt-mini-btn" id="pid-pop-close">×</button></div>' +
        '<div class="gt-btn-row">' +
        '<label class="gt-mini-btn" style="cursor:pointer">上传头像<input type="file" id="pid-av-file" accept="image/*" style="display:none"></label>' +
        '<button type="button" class="gt-mini-btn" id="pid-use-st">使用酒馆账号信息</button>' +
        '<button type="button" class="gt-mini-btn" id="pid-av-reset">恢复默认徽标</button></div>' +
        '<div class="gt-composer"><input class="ef-dark-in" id="pid-av-url" placeholder="或粘贴头像 URL..." value="' + esc(p.avatarData && !p.avatarData.startsWith('data:') ? p.avatarData : '') + '"><button type="button" class="gt-mini-btn" id="pid-av-url-ok">应用</button></div>' +
        '<div class="pid-slider-row"><span>缩放 ' + p.avatarZoom.toFixed(1) + '×</span><input type="range" id="pid-av-z" min="1" max="20" step="0.1" value="' + p.avatarZoom + '"></div>' +
        '<div class="pid-slider-row"><span>头像 X</span><input type="range" id="pid-av-x" min="-1" max="1" step="0.02" value="' + p.avatarOffsetX + '"></div>' +
        '<div class="pid-slider-row"><span>头像 Y</span><input type="range" id="pid-av-y" min="-1" max="1" step="0.02" value="' + p.avatarOffsetY + '"></div></div>';
    }
    if (activePopover === 'theme') {
      return '<div class="pid-popover">' +
        '<div class="gt-toolbar"><strong style="font-size:11px">名片主题与背景图</strong><button type="button" class="gt-mini-btn" id="pid-pop-close">×</button></div>' +
        '<div class="pid-swatch-row"><span style="font-size:10px">主题色:</span>' +
        SWATCHES.map((hex) => '<button type="button" class="pid-swatch" data-hex="' + hex + '" title="' + (hex || '跟随全局') + '" style="background:' + (hex || 'conic-gradient(#fffa00,#10e08f,#22a6f2,#fffa00)') + '"></button>').join('') +
        '<input type="color" id="pid-color-pick" value="' + esc(p.themeColorHex || '#FFFA00') + '" style="width:22px;height:20px;border:0;background:none;cursor:pointer"></div>' +
        '<div class="gt-btn-row">' +
        '<label class="gt-mini-btn" style="cursor:pointer">上传背景图<input type="file" id="pid-bg-file" accept="image/*" style="display:none"></label>' +
        '<button type="button" class="gt-mini-btn" id="pid-bg-reset">恢复默认背景</button></div>' +
        '<div class="gt-composer"><input class="ef-dark-in" id="pid-bg-url" placeholder="或粘贴背景图 URL..." value="' + esc(p.bgData && !p.bgData.startsWith('data:') ? p.bgData : '') + '"><button type="button" class="gt-mini-btn" id="pid-bg-url-ok">应用</button></div>' +
        '<div class="pid-slider-row"><span>背景缩放</span><input type="range" id="pid-bg-z" min="1" max="20" step="0.1" value="' + p.bgZoom + '"></div>' +
        '<div class="pid-slider-row"><span>背景 X/Y</span><input type="range" id="pid-bg-x" min="-1" max="1" step="0.02" value="' + p.bgOffsetX + '"><input type="range" id="pid-bg-y" min="-1" max="1" step="0.02" value="' + p.bgOffsetY + '"></div>' +
        '<div class="pid-slider-row"><span>缩略卡缩放</span><input type="range" id="pid-th-z" min="1" max="20" step="0.1" value="' + p.thumbZoom + '"></div>' +
        '<div class="pid-slider-row"><span>缩略卡 X/Y</span><input type="range" id="pid-th-x" min="-1" max="1" step="0.02" value="' + p.thumbOffsetX + '"><input type="range" id="pid-th-y" min="-1" max="1" step="0.02" value="' + p.thumbOffsetY + '"></div></div>';
    }
    return '';
  }

  function render(bodyEl, ctx) {
    const store = window.LPProfileStore;
    const M = window.LPProfileMvu;
    const p = store.getProfile();
    const user = M.liveUser(ctx.snapshot);
    syncDialBg(p);
    store.syncLowerLeftCard(ctx.snapshot);

    const dial = document.getElementById('ef-core-dial');
    const isExp = Boolean(dial && dial.classList.contains('is-gt-expanded'));
    const displayName = (user && user.name) || p.name || (ctx.snapshot && (ctx.snapshot.userName || ctx.snapshot.characterName)) || 'Garden Operator';
    const bdayStr = String(p.birthdayMonth).padStart(2, '0') + '-' + String(p.birthdayDay).padStart(2, '0');
    const avHtml = p.avatarData
      ? '<img src="' + esc(p.avatarData) + '" style="transform:' + store.imgTransform(p.avatarZoom, p.avatarOffsetX, p.avatarOffsetY) + '" alt="">'
      : ((window.LPHudSvg && window.LPHudSvg.ICONS && window.LPHudSvg.ICONS.emblem) || '');

    let tagsHtml = '';
    if (user) {
      const fakePart = (user.fakeIdentity && user.fakeIdentity !== '无') ? '<span class="pid-fake-tag">(' + esc(user.fakeIdentity) + ')</span>' : '';
      if (user.identity || fakePart) {
        tagsHtml = '<div class="pid-tags-wrap">' +
          (user.identity ? '<span class="pid-id-tag">' + esc(user.identity) + '</span>' : '') +
          fakePart +
          '</div>';
      }
    }

    bodyEl.innerHTML = '<div class="pid-wrap" style="' + (p.themeColorHex ? '--pid-accent:' + p.themeColorHex : '') + '">' +
      '<div class="pid-top-acts">' +
      '<span class="pid-mvu-pill' + (user ? ' is-live' : '') + '">' + (user ? '● MVU LIVE' : '○ 本地数据') + '</span>' +
      '<button type="button" class="gt-mini-btn" id="pid-mvu-refresh" title="同步 MVU 身份信息">↻ 刷新</button>' +
      '<button type="button" class="pid-theme-btn" id="pid-btn-theme">名片主题 ▣</button>' +
      '<button type="button" class="pid-eye-btn" id="pid-btn-eye" title="纯背景欣赏模式（隐藏/显示文字）">' + (artOnly ? '◎' : '◉') + '</button>' +
      '<button type="button" class="gt-exp-btn" id="pid-btn-exp">' + (isExp ? '↙ 归盘' : '⛶ 扩屏') + '</button></div>' +
      renderPopoverHtml(p) +
      '<div class="pid-card' + (artOnly ? ' is-art-only' : '') + '">' +
      '<div class="pid-head-grid">' +
      '<div class="pid-portrait-col"><div class="pid-avatar-box">' + avHtml + '</div><button type="button" class="pid-more-btn" id="pid-btn-more" title="头像缩放、位置与账号同步">···</button></div>' +
      '<div class="pid-info-col">' +
      '<div class="pid-name-line"><input class="pid-inline is-name" id="pid-f-name" maxlength="20" value="' + esc(displayName) + '" title="点击修改名称（最多20字）">' +
      '<span style="opacity:0.6;font-family:var(--font-mono)">#</span><input class="pid-inline is-tag" id="pid-f-tag" maxlength="10" value="' + esc(p.tag) + '" title="编号（最多10字）"></div>' +
      '<div class="pid-chip-row"><span style="font-family:var(--font-mono);font-size:10px;opacity:0.7">UID</span>' +
      '<input class="pid-inline" id="pid-f-uid" style="font-family:var(--font-mono);font-size:10px;width:110px" value="' + esc(p.redactedUid ? '[ REDACTED ]' : p.uid) + '" ' + (p.redactedUid ? 'readonly' : '') + '>' +
      '<button type="button" class="gt-mini-btn" id="pid-redact">' + (p.redactedUid ? '显示UID' : '打码') + '</button></div>' +
      '<div class="pid-chip-row"><button type="button" class="pid-chip-lbl" id="pid-date-mode" title="点击切换入职日 / 生日">' + (p.showsBirthday ? 'BIRTHDAY 生日 ⇄' : 'ENLISTED 入职日 ⇄') + '</button>' +
      (p.showsBirthday
        ? '<input class="pid-inline" id="pid-f-bday" style="font-family:var(--font-mono);font-size:10px;width:62px" value="' + esc(bdayStr) + '" placeholder="MM-DD">'
        : '<input class="pid-inline" id="pid-f-awake" type="date" style="font-family:var(--font-mono);font-size:10px;width:116px" value="' + esc(p.awakeningDate) + '">') +
      '</div>' + tagsHtml + '</div></div>' +
      M.renderAuthorityCard(p, ctx.snapshot) +
      '<div class="pid-work-bar"><span>GARDEN DUTY // WORK MODE</span><strong>' + esc(M.formatHours(p.accumulatedWorkSeconds)) + '</strong></div>' +
      '<div class="pid-quote"><textarea class="pid-intro" id="pid-f-intro" maxlength="150" placeholder="写一句个人介绍（最多150字）...">' + esc(p.introduction) + '</textarea>' +
      '<div style="text-align:right;font-family:var(--font-mono);font-size:8px;opacity:0.55" id="pid-intro-cnt">' + p.introduction.length + ' / 150</div></div>' +
      '</div></div>';

    const byId = (id) => bodyEl.querySelector('#' + id);
    const commit = async (patch, redraw) => {
      const next = await store.save(patch);
      syncDialBg(next);
      store.syncLowerLeftCard(ctx.snapshot);
      if (redraw) render(bodyEl, ctx);
    };

    byId('pid-btn-theme').onclick = () => { activePopover = activePopover === 'theme' ? null : 'theme'; render(bodyEl, ctx); };
    byId('pid-btn-more').onclick = () => { activePopover = activePopover === 'more' ? null : 'more'; render(bodyEl, ctx); };
    byId('pid-btn-eye').onclick = () => { artOnly = !artOnly; if (artOnly) activePopover = null; render(bodyEl, ctx); };
    byId('pid-btn-exp').onclick = () => {
      if (dial) dial.classList.toggle('is-gt-expanded');
      render(bodyEl, ctx);
    };

    byId('pid-f-name').onchange = (e) => commit({ name: e.target.value }, false);
    byId('pid-f-tag').onchange = (e) => commit({ tag: e.target.value }, false);
    byId('pid-f-uid').onchange = (e) => { if (!p.redactedUid) commit({ uid: e.target.value }, false); };
    byId('pid-redact').onclick = () => commit({ redactedUid: !p.redactedUid }, true);
    byId('pid-date-mode').onclick = () => commit({ showsBirthday: !p.showsBirthday }, true);
    if (byId('pid-f-awake')) byId('pid-f-awake').onchange = (e) => commit({ awakeningDate: e.target.value }, false);
    if (byId('pid-f-bday')) byId('pid-f-bday').onchange = (e) => {
      const m = String(e.target.value || '').match(/(\d{1,2})\D+(\d{1,2})/);
      if (m) commit({ birthdayMonth: parseInt(m[1], 10), birthdayDay: parseInt(m[2], 10) }, true);
    };
    if (byId('pid-f-org')) byId('pid-f-org').onchange = (e) => commit({ orgId: e.target.value, authorityOverride: true }, true);
    if (byId('pid-f-plv')) byId('pid-f-plv').onchange = (e) => commit({ permissionLevel: Number(e.target.value), authorityOverride: true }, true);
    if (byId('pid-lv-auto')) byId('pid-lv-auto').onclick = () => commit({ authorityOverride: !p.authorityOverride }, true);
    if (byId('pid-f-intro')) {
      byId('pid-f-intro').oninput = (e) => {
        const cnt = byId('pid-intro-cnt');
        if (cnt) cnt.textContent = e.target.value.length + ' / 150';
      };
      byId('pid-f-intro').onchange = (e) => commit({ introduction: e.target.value }, false);
    }
    M.bind(bodyEl, ctx, () => render(bodyEl, ctx));

    if (byId('pid-pop-close')) byId('pid-pop-close').onclick = () => { activePopover = null; render(bodyEl, ctx); };
    if (activePopover === 'more') {
      byId('pid-av-file').onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try { const data = await store.compressImageFile(f, 512); await commit({ avatarData: data }, true); ctx.showToast('PROFILE // 头像已更新'); }
        catch (err) { ctx.showToast((err && err.message) || '头像读取失败'); }
      };
      byId('pid-av-url-ok').onclick = () => commit({ avatarData: byId('pid-av-url').value.trim() }, true);
      byId('pid-av-reset').onclick = () => { commit({ avatarData: '', avatarZoom: 1, avatarOffsetX: 0, avatarOffsetY: 0 }, true); ctx.showToast('PROFILE // 已恢复默认徽标'); };
      byId('pid-use-st').onclick = () => {
        const s = ctx.snapshot || {};
        commit({ name: s.userName || s.characterName || '', introduction: (s.persona && s.persona.description) ? s.persona.description.slice(0, 150) : p.introduction }, true);
        ctx.showToast('PROFILE // 已同步酒馆账号信息');
      };
      const bindAvSlider = (id, key) => { byId(id).oninput = (e) => commit({ [key]: parseFloat(e.target.value) }, false); };
      bindAvSlider('pid-av-z', 'avatarZoom'); bindAvSlider('pid-av-x', 'avatarOffsetX'); bindAvSlider('pid-av-y', 'avatarOffsetY');
      ['pid-av-z', 'pid-av-x', 'pid-av-y'].forEach((id) => { byId(id).onchange = () => render(bodyEl, ctx); });
    }
    if (activePopover === 'theme') {
      bodyEl.querySelectorAll('.pid-swatch').forEach((b) => { b.onclick = () => commit({ themeColorHex: b.getAttribute('data-hex') || '' }, true); });
      byId('pid-color-pick').onchange = (e) => commit({ themeColorHex: e.target.value }, true);
      byId('pid-bg-file').onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try { const data = await store.compressImageFile(f, 960); await commit({ bgData: data }, true); ctx.showToast('PROFILE // 名片背景已更新'); }
        catch (err) { ctx.showToast((err && err.message) || '背景读取失败'); }
      };
      byId('pid-bg-url-ok').onclick = () => commit({ bgData: byId('pid-bg-url').value.trim() }, true);
      byId('pid-bg-reset').onclick = () => { commit({ bgData: '', bgZoom: 1, bgOffsetX: 0, bgOffsetY: 0, thumbZoom: 1, thumbOffsetX: 0, thumbOffsetY: 0 }, true); ctx.showToast('PROFILE // 已恢复默认背景'); };
      const bindBg = (id, key) => { byId(id).oninput = (e) => commit({ [key]: parseFloat(e.target.value) }, false); };
      bindBg('pid-bg-z', 'bgZoom'); bindBg('pid-bg-x', 'bgOffsetX'); bindBg('pid-bg-y', 'bgOffsetY');
      bindBg('pid-th-z', 'thumbZoom'); bindBg('pid-th-x', 'thumbOffsetX'); bindBg('pid-th-y', 'thumbOffsetY');
    }
  }

  window.LPPersonalProfile = { render, clearDialBg };

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'personal-id',
      name: '个人名片 MVU',
      exactRoute: 'profile',
      supportsExpand: true,
      cardClick: true,
      wheel: { id: 'profile', name: '个人名片\nProfile', icon: 'profile', order: 70, highlight: false },
      getMeta() { return { kicker: 'GHUD / PERSONAL ID', title: 'PERSONAL ID', code: 'PID-01' }; },
      async init(ctx) {
        if (window.LPProfileStore) await window.LPProfileStore.init(ctx.bridge, ctx.snapshot);
      },
      render(bodyEl, ctx) { isOpen = true; return render(bodyEl, ctx); },
      onLeave() {
        isOpen = false;
        clearDialBg();
        const d = document.getElementById('ef-core-dial');
        if (d) d.classList.remove('is-gt-expanded');
      },
      onEvent(ev, _payload, ctx) {
        if ((ev === 'snapshot-updated' || ev === 'mvu-updated') && window.LPProfileStore) {
          window.LPProfileStore.syncLowerLeftCard(ctx.snapshot);
        }
        if (ev === 'mvu-updated' && isOpen && ctx.activeSection === 'profile' && ctx.bodyEl) {
          render(ctx.bodyEl, ctx);
        }
      },
      destroy() { isOpen = false; clearDialBg(); }
    });
  }
})();
