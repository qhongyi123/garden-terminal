(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const cState = {
    combat: { status: '未交战', allies: {}, enemies: {} },
    user: null,
    phase: 'idle', // 'idle' | 'loading' | 'events' | 'result' | 'error'
    selectedAttitude: '稳重周全',
    customAttitude: '',
    selectedCommand: '统筹协同',
    customCommand: '',
    battle: null,
    stepIdx: 0,
    chosenIndices: [],
    chosenLogs: [],
    lastFeedback: '',
    resultObj: null,
    reportDraft: '',
    errorMsg: '',
    sendingReport: false
  };

  let modalEl = null;
  let callbacks = null;

  function getEng() {
    return window.LPGardenCombatEngine || null;
  }

  function isPendingCombat() {
    return Boolean(cState.combat && cState.combat.status === '即将交战');
  }

  function getEffectiveAttitude() {
    return String(cState.customAttitude || '').trim() || cState.selectedAttitude || '稳重周全';
  }

  function getEffectiveCommand() {
    return String(cState.customCommand || '').trim() || cState.selectedCommand || '统筹协同';
  }

  function renderTeamChips(teamObj, cls) {
    const entries = Object.entries(teamObj || {});
    if (!entries.length) return '<span class="eg-cb-empty">待定</span>';
    return entries.map(([name, lv]) =>
      '<span class="eg-cb-chip ' + cls + '">' + esc(name) + '<span class="eg-cb-lv">' + esc(lv || '无') + '</span></span>'
    ).join('');
  }

  function renderPreBattleCardHtml() {
    const eng = getEng();
    if (!eng || !isPendingCombat()) return '';
    const gap = eng.evaluatePowerGap(cState.combat.allies, cState.combat.enemies, cState.user);
    const attBtns = eng.COMBAT_ATTITUDES.map((a) => {
      const on = !cState.customAttitude.trim() && cState.selectedAttitude === a.label;
      return '<button type="button" class="eg-cb-att is-' + a.tone + (on ? ' is-on' : '') + '" data-cb-att="' + esc(a.label) + '" title="' + esc(a.desc) + '">' + esc(a.label) + '</button>';
    }).join('');
    const cmdHtml = gap.isMultiAlly
      ? '<div class="eg-cb-group">' +
          '<div class="eg-cb-lbl">指挥态度（多人队伍）</div>' +
          '<div class="eg-cb-pills">' +
            eng.COMMAND_ATTITUDES.map((c) => {
              const on = !cState.customCommand.trim() && cState.selectedCommand === c.label;
              return '<button type="button" class="eg-cb-att is-cmd' + (on ? ' is-on' : '') + '" data-cb-cmd="' + esc(c.label) + '" title="' + esc(c.desc) + '">' + esc(c.label) + '</button>';
            }).join('') +
          '</div>' +
          '<input type="text" class="eg-cb-in" id="eg-cb-custom-cmd" placeholder="或自定义指挥态度…" value="' + esc(cState.customCommand) + '">' +
        '</div>'
      : '';

    return (
      '<section class="eg-cb-prep" id="eg-cb-prep">' +
        '<div class="eg-cb-prep-hdr">' +
          '<div class="eg-cb-prep-title">⚔️ 即将交战 · 迎战面板 <span class="eg-cb-tier">' + esc(gap.tier) + '</span></div>' +
          '<button type="button" class="eg-cb-skip" id="eg-cb-skip">跳过战斗</button>' +
        '</div>' +
        '<div class="eg-cb-teams">' +
          '<div class="eg-cb-team-row"><span class="eg-cb-side is-ally">我方</span>' + renderTeamChips(cState.combat.allies, 'is-ally') + '</div>' +
          '<div class="eg-cb-team-row"><span class="eg-cb-side is-enemy">敌方</span>' + renderTeamChips(cState.combat.enemies, 'is-enemy') + '</div>' +
        '</div>' +
        '<div class="eg-cb-group">' +
          '<div class="eg-cb-lbl">战斗态度</div>' +
          '<div class="eg-cb-pills">' + attBtns + '</div>' +
          '<input type="text" class="eg-cb-in" id="eg-cb-custom-att" placeholder="或自定义战斗态度（如：假装不敌诱敌深入）…" value="' + esc(cState.customAttitude) + '">' +
        '</div>' +
        cmdHtml +
        '<div class="eg-cb-prep-ftr">' +
          '<button type="button" class="eg-send-btn eg-cb-start-btn" id="eg-cb-start">⚔️ 开始战斗</button>' +
        '</div>' +
      '</section>'
    );
  }

  function bindPreBattleEvents(container) {
    if (!container) return;
    const prep = container.querySelector('#eg-cb-prep');
    if (!prep) return;
    prep.querySelectorAll('[data-cb-att]').forEach((btn) => {
      btn.onclick = () => {
        cState.selectedAttitude = btn.getAttribute('data-cb-att') || '稳重周全';
        cState.customAttitude = '';
        const inp = prep.querySelector('#eg-cb-custom-att');
        if (inp) inp.value = '';
        prep.querySelectorAll('[data-cb-att]').forEach((b) => b.classList.toggle('is-on', b === btn));
      };
    });
    const attIn = prep.querySelector('#eg-cb-custom-att');
    if (attIn) {
      attIn.oninput = () => {
        cState.customAttitude = attIn.value;
        const hasCustom = Boolean(attIn.value.trim());
        prep.querySelectorAll('[data-cb-att]').forEach((b) => b.classList.toggle('is-on', !hasCustom && b.getAttribute('data-cb-att') === cState.selectedAttitude));
      };
    }
    prep.querySelectorAll('[data-cb-cmd]').forEach((btn) => {
      btn.onclick = () => {
        cState.selectedCommand = btn.getAttribute('data-cb-cmd') || '统筹协同';
        cState.customCommand = '';
        const inp = prep.querySelector('#eg-cb-custom-cmd');
        if (inp) inp.value = '';
        prep.querySelectorAll('[data-cb-cmd]').forEach((b) => b.classList.toggle('is-on', b === btn));
      };
    });
    const cmdIn = prep.querySelector('#eg-cb-custom-cmd');
    if (cmdIn) {
      cmdIn.oninput = () => {
        cState.customCommand = cmdIn.value;
        const hasCustom = Boolean(cmdIn.value.trim());
        prep.querySelectorAll('[data-cb-cmd]').forEach((b) => b.classList.toggle('is-on', !hasCustom && b.getAttribute('data-cb-cmd') === cState.selectedCommand));
      };
    }
    const skipBtn = prep.querySelector('#eg-cb-skip');
    if (skipBtn) skipBtn.onclick = skipBattle;
    const startBtn = prep.querySelector('#eg-cb-start');
    if (startBtn) startBtn.onclick = startBattle;
  }

  function ensureModal(hostEl) {
    if (!hostEl) return null;
    modalEl = hostEl.querySelector('#eg-combat-modal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'eg-combat-modal';
      modalEl.className = 'eg-cb-modal';
      modalEl.style.display = 'none';
      hostEl.appendChild(modalEl);
    }
    return modalEl;
  }

  function renderModal() {
    if (!callbacks || !callbacks.getHost) return;
    const host = callbacks.getHost();
    const modal = ensureModal(host);
    if (!modal) return;
    if (cState.phase === 'idle') {
      modal.style.display = 'none';
      modal.innerHTML = '';
      return;
    }
    modal.style.display = 'flex';
    const eng = getEng();

    if (cState.phase === 'loading') {
      modal.innerHTML =
        '<div class="eg-cb-box is-center">' +
          '<div class="eg-cb-spinner" aria-hidden="true">⚔️</div>' +
          '<div class="eg-cb-load-title">正在推演战局链条与结局…</div>' +
          '<div class="eg-cb-load-sub">战斗态度：' + esc(getEffectiveAttitude()) + '</div>' +
        '</div>';
      return;
    }

    if (cState.phase === 'error') {
      modal.innerHTML =
        '<div class="eg-cb-box">' +
          '<div class="eg-cb-hdr"><span class="eg-cb-title">▲ 战局推演失败</span></div>' +
          '<div class="eg-cb-err">' + esc(cState.errorMsg || '内置 API 返回异常，请检查 System API 配置') + '</div>' +
          '<div class="eg-cb-ftr">' +
            '<button type="button" class="eg-expand-sec-btn" id="eg-cb-back-prep">返回迎战面板</button>' +
            '<button type="button" class="eg-send-btn eg-cb-act-btn" id="eg-cb-retry-gen">↻ 重新推演</button>' +
          '</div>' +
        '</div>';
      modal.querySelector('#eg-cb-back-prep').onclick = () => { cState.phase = 'idle'; renderModal(); };
      modal.querySelector('#eg-cb-retry-gen').onclick = startBattle;
      return;
    }

    if (cState.phase === 'events' && cState.battle) {
      const ev = cState.battle.events[cState.stepIdx];
      const total = cState.battle.events.length;
      const introBlock = cState.stepIdx === 0 && cState.battle.opening
        ? '<div class="eg-cb-feedback">' + esc(cState.battle.opening) + '</div>'
        : (cState.lastFeedback ? '<div class="eg-cb-feedback">▸ ' + esc(cState.lastFeedback) + '</div>' : '');

      modal.innerHTML =
        '<div class="eg-cb-box">' +
          '<div class="eg-cb-hdr">' +
            '<span class="eg-cb-title">⚔️ ' + esc(cState.battle.sceneTitle) + '</span>' +
            '<span class="eg-cb-step">第 ' + (cState.stepIdx + 1) + ' / ' + total + ' 环</span>' +
          '</div>' +
          introBlock +
          '<div class="eg-cb-ev-card">' +
            '<div class="eg-cb-ev-title">' + esc(ev.title) + '</div>' +
            '<div class="eg-cb-ev-desc">' + esc(ev.desc) + '</div>' +
          '</div>' +
          '<div class="eg-cb-choices">' +
            ev.choices.map((ch, idx) =>
              '<button type="button" class="eg-cb-choice" data-cb-pick="' + idx + '">' +
                '<div class="eg-cb-choice-lbl">' + esc(ch.label) + '</div>' +
                '<div class="eg-cb-choice-desc">' + esc(ch.desc) + '</div>' +
              '</button>'
            ).join('') +
          '</div>' +
        '</div>';

      modal.querySelectorAll('[data-cb-pick]').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-cb-pick'));
          const picked = ev.choices[idx];
          if (!picked) return;
          cState.chosenIndices.push(idx);
          cState.chosenLogs.push({ eventTitle: ev.title, choiceLabel: picked.label, feedback: picked.feedback });
          cState.lastFeedback = picked.feedback;
          if (cState.stepIdx + 1 < total) {
            cState.stepIdx += 1;
            renderModal();
          } else {
            const gap = eng.evaluatePowerGap(cState.combat.allies, cState.combat.enemies, cState.user);
            cState.resultObj = eng.resolveOutcome(cState.battle, cState.chosenIndices);
            cState.reportDraft = eng.buildEditableReport({
              battle: cState.battle,
              chosenLogs: cState.chosenLogs,
              outcome: cState.resultObj.outcome,
              combatAttitude: getEffectiveAttitude(),
              commandAttitude: gap.isMultiAlly ? getEffectiveCommand() : ''
            });
            cState.phase = 'result';
            renderModal();
          }
        };
      });
      return;
    }

    if (cState.phase === 'result' && cState.resultObj) {
      const out = cState.resultObj.outcome;
      const top3Tags = (cState.resultObj.top3 || []).map(([k]) => '<span class="eg-cb-kw">' + esc(k) + '</span>').join('');
      modal.innerHTML =
        '<div class="eg-cb-box is-result">' +
          '<div class="eg-cb-hdr">' +
            '<span class="eg-cb-title">🏁 战斗结算 · ' + esc(out.title) + '</span>' +
            '<div class="eg-cb-kws">' + top3Tags + '</div>' +
          '</div>' +
          '<div class="eg-cb-summary">' + esc(out.summary) + '</div>' +
          '<div class="eg-cb-edit-lbl">战报正文（你可自由修改，确认后以用户身份发送至剧情）：</div>' +
          '<textarea class="eg-cb-report" id="eg-cb-report" rows="6">' + esc(cState.reportDraft) + '</textarea>' +
          '<div class="eg-cb-ftr">' +
            '<button type="button" class="eg-expand-sec-btn" id="eg-cb-just-close"' + (cState.sendingReport ? ' disabled' : '') + '>仅结束并重置状态</button>' +
            '<button type="button" class="eg-send-btn eg-cb-act-btn" id="eg-cb-send-report"' + (cState.sendingReport ? ' disabled' : '') + '>' + (cState.sendingReport ? '发送中…' : '✓ 以用户身份发送') + '</button>' +
          '</div>' +
        '</div>';

      const ta = modal.querySelector('#eg-cb-report');
      if (ta) ta.oninput = () => { cState.reportDraft = ta.value; };
      modal.querySelector('#eg-cb-just-close').onclick = async () => {
        await resetCombatOnHost();
        cState.phase = 'idle';
        renderModal();
        if (callbacks && callbacks.onRefresh) callbacks.onRefresh();
      };
      modal.querySelector('#eg-cb-send-report').onclick = async () => {
        if (cState.sendingReport) return;
        const text = String((ta ? ta.value : cState.reportDraft) || '').trim();
        if (!text) return;
        cState.sendingReport = true;
        renderModal();
        try {
          await resetCombatOnHost();
          cState.phase = 'idle';
          cState.sendingReport = false;
          renderModal();
          if (callbacks && callbacks.onSendReport) await callbacks.onSendReport(text);
        } catch (err) {
          cState.sendingReport = false;
          renderModal();
          if (callbacks && callbacks.showToast) callbacks.showToast('发送战报失败：' + ((err && err.message) || ''));
        }
      };
    }
  }

  async function resetCombatOnHost() {
    cState.combat = { status: '未交战', allies: {}, enemies: {} };
    if (callbacks && callbacks.getBridge) {
      const bridge = callbacks.getBridge();
      if (bridge) {
        try { await bridge.request('mvu:resetCombat', {}); } catch (_) {}
      }
    }
  }

  async function skipBattle() {
    await resetCombatOnHost();
    cState.phase = 'idle';
    renderModal();
    if (callbacks && callbacks.showToast) callbacks.showToast('已跳过战斗界面，恢复纯文字对话');
    if (callbacks && callbacks.onRefresh) callbacks.onRefresh();
  }

  async function startBattle() {
    const eng = getEng();
    const bridge = callbacks && callbacks.getBridge ? callbacks.getBridge() : null;
    if (!eng || !bridge) return;
    cState.phase = 'loading';
    cState.errorMsg = '';
    cState.battle = null;
    cState.stepIdx = 0;
    cState.chosenIndices = [];
    cState.chosenLogs = [];
    cState.lastFeedback = '';
    cState.resultObj = null;
    renderModal();

    try {
      const recentPlot = callbacks && callbacks.getRecentPlot ? callbacks.getRecentPlot() : '';
      const gap = eng.evaluatePowerGap(cState.combat.allies, cState.combat.enemies, cState.user);
      const req = eng.buildPreGenMessages({
        combat: cState.combat,
        user: cState.user,
        recentPlot,
        combatAttitude: getEffectiveAttitude(),
        commandAttitude: gap.isMultiAlly ? getEffectiveCommand() : ''
      });
      const res = await bridge.request('api:call', {
        messages: req.messages,
        options: { tier: 'main', useActivePreset: false }
      });
      const text = res && typeof res.text === 'string' ? res.text : '';
      cState.battle = eng.normalizeBattleData(text);
      cState.phase = 'events';
      renderModal();
    } catch (err) {
      cState.phase = 'error';
      cState.errorMsg = (err && err.message) || '推演战局失败';
      renderModal();
    }
  }

  function syncFromMvu(mvuStatus) {
    if (!mvuStatus || typeof mvuStatus !== 'object') return false;
    cState.user = mvuStatus.user || cState.user;
    const nextCombat = (mvuStatus.combat && typeof mvuStatus.combat === 'object')
      ? mvuStatus.combat
      : { status: '未交战', allies: {}, enemies: {} };
    const prevKey = JSON.stringify(cState.combat);
    const nextKey = JSON.stringify(nextCombat);
    cState.combat = nextCombat;
    return prevKey !== nextKey;
  }

  function init(cbs) {
    callbacks = cbs || null;
  }

  function teardown() {
    cState.phase = 'idle';
    modalEl = null;
  }

  window.LPGardenCombatUI = {
    init,
    teardown,
    syncFromMvu,
    isPendingCombat,
    renderPreBattleCardHtml,
    bindPreBattleEvents,
    renderModal
  };
})();
