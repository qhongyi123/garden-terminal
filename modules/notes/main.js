(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function render(body) {
    const saved = (function () { try { return localStorage.getItem('lp_hud_quick_memo') || ''; } catch (_) { return ''; } })();
    body.innerHTML = '<div class="ef-bar-row" data-tag="MEMO-01" style="flex-direction:column;align-items:stretch;gap:6px"><span class="ef-bar-lbl">QUICK NOTES // 自动保存</span><textarea id="n-box" class="ef-dark-in" style="max-width:none;width:100%;min-height:175px;resize:vertical" placeholder="随手记下设定、待办或剧情线索...">' + esc(saved) + '</textarea></div>';
    const box = body.querySelector('#n-box');
    if (box) {
      box.oninput = (e) => { try { localStorage.setItem('lp_hud_quick_memo', e.target.value); } catch (_) {} };
    }
  }

  if (window.LPHudModules) {
    window.LPHudModules.register({
      id: 'notes',
      name: '快捷备忘录',
      exactRoute: 'notes',
      wheel: { id: 'notes', name: '备忘录\nNotes', icon: 'notes', order: 30, highlight: false },
      getMeta() { return { kicker: 'GHUD / NOTES', title: 'NOTES', code: 'MEM-01' }; },
      render
    });
  }
})();
