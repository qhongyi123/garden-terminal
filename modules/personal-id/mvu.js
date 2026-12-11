(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function liveUser(snapshot) {
    const m = snapshot && snapshot.mvuStatus;
    return (m && m.linked && m.user) ? m.user : null;
  }

  function effectiveLevel(p, user) {
    const store = window.LPProfileStore;
    const auto = (user && user.identity) ? store.inferOrgAndAuthority(user.identity) : null;
    const orgId = (!p.authorityOverride && auto) ? auto.orgId : (p.orgId || 'garden');
    const org = store.ORG_AUTHORITY_SYSTEMS[orgId] || store.ORG_AUTHORITY_SYSTEMS.garden;
    const effLv = (!p.authorityOverride && auto) ? auto.lv : p.permissionLevel;
    const tier = org.tiers.find((t) => t.lv === effLv) || org.tiers[0];
    return { auto, orgId: org.id, effLv: tier.lv, org, tier };
  }

  function formatHours(sec) {
    const h = (Number(sec) || 0) / 3600;
    return h < 0.1 ? Math.round((Number(sec) || 0) / 60) + ' min' : h.toFixed(1) + ' h';
  }

  function renderAuthorityCard(p, snapshot) {
    const store = window.LPProfileStore;
    const user = liveUser(snapshot);
    const lv = effectiveLevel(p, user);
    const orgOpts = Object.values(store.ORG_AUTHORITY_SYSTEMS)
      .map((o) => '<option value="' + o.id + '"' + (o.id === lv.orgId ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('');
    const tierOpts = lv.org.tiers
      .map((t) => '<option value="' + t.lv + '"' + (t.lv === lv.effLv ? ' selected' : '') + '>' + (t.lv === 0 ? '预备 ' : 'Lv.' + t.lv + ' ') + esc(t.title) + '</option>').join('');
    const autoBtn = lv.auto
      ? '<button type="button" class="gt-mini-btn" id="pid-lv-auto" title="按 MVU 身份自动推断 / 手动指定">' + (p.authorityOverride ? '手动' : '自动') + '</button>'
      : '';

    let rankChip = '前往引欲状态监控 →';
    if (user && user.doc && user.doc.status) {
      const gm = store.getDesireGradeMeta(user.doc.level, user.doc.type, user.identity);
      rankChip = gm.grade + ' · ' + gm.epithet + ' · 查看引欲监控 →';
    }

    return '<div class="pid-levels">' +
      '<div class="pid-lv-box">' +
      '<div class="pid-lv-top"><span>权限等级 // AUTHORITY</span><select class="pid-lv-sel" id="pid-f-org" style="max-width:96px">' + orgOpts + '</select></div>' +
      '<div style="margin-top:4px"><select class="pid-lv-sel" id="pid-f-plv" style="width:100%;max-width:none">' + tierOpts + '</select></div>' +
      '<div class="pid-lv-bar"><div class="pid-lv-fill" style="width:' + Math.round(lv.effLv / 6 * 100) + '%"></div></div>' +
      '<div class="pid-lv-sub"><span>' + esc(lv.tier.badge) + '</span>' + autoBtn + '</div>' +
      '</div>' +
      '<button type="button" class="pid-mon-link" data-open-monitor="1">' +
      '<span>📊 引欲状态监控</span><strong>' + esc(rankChip) + '</strong>' +
      '</button>' +
      '</div>';
  }

  function bind(bodyEl, ctx, rerender) {
    const refresh = bodyEl.querySelector('#pid-mvu-refresh');
    if (refresh) {
      refresh.onclick = async () => {
        try {
          const st = await ctx.bridge.request('mvu:getStatus', {});
          if (st) ctx.snapshot.mvuStatus = st;
          ctx.showToast(st && st.linked ? 'PROFILE // MVU 身份信息已同步' : 'PROFILE // 未检测到 MVU 变量，使用本地名片');
        } catch (err) {
          ctx.showToast((err && err.message) || '刷新失败');
        }
        rerender();
      };
    }
    const monBtn = bodyEl.querySelector('[data-open-monitor]');
    if (monBtn) {
      monBtn.onclick = () => {
        if (window.LPHudModules && window.LPHudModules.get('lust-monitor') && typeof ctx.openSection === 'function') {
          ctx.openSection('lust-monitor');
        } else if (ctx.showToast) {
          ctx.showToast('未安装「引欲状态监控」独立模块脚本');
        }
      };
    }
  }

  window.LPProfileMvu = { esc, liveUser, effectiveLevel, formatHours, renderAuthorityCard, bind };
})();
