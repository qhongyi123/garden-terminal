(function () {
  'use strict';

  let modalEl = null;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function closeEditor() {
    if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
    modalEl = null;
  }

  function openEditor(preset, ctx, onSaved) {
    const D = window.LPHudPresetData;
    if (!D || !preset || typeof document === 'undefined' || !document.body) return;
    closeEditor();

    let editingName = String(preset.name || '未命名预设');
    const editingData = D.cloneData(preset.data || {});
    if (!Array.isArray(editingData.prompts)) editingData.prompts = [];
    let samplerOpen = false;

    modalEl = document.createElement('div');
    modalEl.className = 'ps-modal-mask';
    modalEl.addEventListener('click', (e) => { if (e.target === modalEl) closeEditor(); });
    document.body.appendChild(modalEl);

    function flushForm() {
      const nameIn = modalEl.querySelector('#ps-ed-name');
      if (nameIn) editingName = nameIn.value.trim() || editingName;
      D.SAMPLER_FIELDS.forEach((f) => {
        const el = modalEl.querySelector('#ps-sam-' + f.key);
        if (el) {
          const n = parseFloat(el.value);
          editingData[f.key] = isNaN(n) ? f.def : n;
        }
      });
      editingData.prompts.forEach((p, idx) => {
        const nm = modalEl.querySelector('#ps-en-' + idx);
        const rl = modalEl.querySelector('#ps-er-' + idx);
        const ct = modalEl.querySelector('#ps-ec-' + idx);
        if (nm) p.name = nm.value;
        if (rl) p.role = rl.value;
        if (ct) p.content = ct.value;
      });
    }

    function paint() {
      const prevScroll = (modalEl.querySelector('#ps-ed-body') || {}).scrollTop || 0;
      const samHtml = D.SAMPLER_FIELDS.map((f) => {
        const val = (editingData[f.key] !== undefined && editingData[f.key] !== null) ? editingData[f.key] : f.def;
        return '<label class="ps-sam-item"><span>' + esc(f.label) + '</span>' +
          '<input type="number" step="' + f.step + '" id="ps-sam-' + f.key + '" value="' + esc(val) + '"></label>';
      }).join('');

      const entriesHtml = editingData.prompts.map((p, idx) => {
        const on = p.enabled !== false;
        const cnt = D.entryCounts(p.content || '');
        const roles = D.ROLE_OPTIONS.map((r) => '<option value="' + r + '"' + ((p.role || 'system') === r ? ' selected' : '') + '>' + r + '</option>').join('');
        return '<div class="ps-entry">' +
          '<div class="ps-entry-head">' +
            '<button type="button" class="ps-sw' + (on ? ' is-on' : '') + '" data-tog="' + idx + '" title="开关条目"></button>' +
            '<input class="ps-entry-name-in" id="ps-en-' + idx + '" value="' + esc(p.name || '(未命名)') + '">' +
            '<select class="ps-role-sel" id="ps-er-' + idx + '">' + roles + '</select>' +
            '<span class="ps-cnt">' + cnt.han + '字/' + cnt.tokens + 'tok</span>' +
            '<button type="button" class="ps-mini" data-up="' + idx + '" title="上移">↑</button>' +
            '<button type="button" class="ps-mini" data-dn="' + idx + '" title="下移">↓</button>' +
            '<button type="button" class="ps-mini is-del" data-rm="' + idx + '" title="删除">×</button>' +
          '</div>' +
          '<textarea class="ps-ta" id="ps-ec-' + idx + '" placeholder="提示词内容">' + esc(p.content || '') + '</textarea>' +
        '</div>';
      }).join('');

      modalEl.innerHTML =
        '<div class="ps-modal-card ps-editor-card">' +
          '<div class="ps-hdr">' +
            '<button type="button" class="ps-hdr-btn" id="ps-ed-close">‹ 返回</button>' +
            '<div class="ps-hdr-title"><input class="ps-hdr-input" id="ps-ed-name" value="' + esc(editingName) + '"></div>' +
            '<button type="button" class="ps-hdr-btn" id="ps-ed-top" title="顶部">↑</button>' +
            '<button type="button" class="ps-hdr-btn" id="ps-ed-bot" title="底部">↓</button>' +
            '<button type="button" class="ps-hdr-btn is-save" id="ps-ed-save">✓ 保存</button>' +
          '</div>' +
          '<div class="ps-body" id="ps-ed-body">' +
            '<div class="ps-box">' +
              '<div class="ps-collapse-hdr" id="ps-sam-tog"><span>采样参数（' + D.SAMPLER_FIELDS.length + ' 项）</span><span>' + (samplerOpen ? '▾ 收起' : '▸ 展开') + '</span></div>' +
              (samplerOpen ? '<div class="ps-sam-grid">' + samHtml + '</div>' : '') +
            '</div>' +
            '<div style="font-size:12.5px;font-weight:800;color:#2e7d4f;padding:2px 4px">提示词条目（' + editingData.prompts.length + '）</div>' +
            entriesHtml +
            '<button type="button" class="ps-btn ps-btn-pri" id="ps-ed-add">＋ 添加条目</button>' +
          '</div>' +
        '</div>';

      const bodyEl = modalEl.querySelector('#ps-ed-body');
      bodyEl.scrollTop = prevScroll;
      modalEl.querySelector('#ps-ed-close').onclick = closeEditor;
      modalEl.querySelector('#ps-ed-top').onclick = () => { bodyEl.scrollTop = 0; };
      modalEl.querySelector('#ps-ed-bot').onclick = () => { bodyEl.scrollTop = bodyEl.scrollHeight; };
      modalEl.querySelector('#ps-sam-tog').onclick = () => { flushForm(); samplerOpen = !samplerOpen; paint(); };
      modalEl.querySelector('#ps-ed-add').onclick = () => {
        flushForm();
        editingData.prompts.push({ identifier: D.genId('e'), name: '新条目', enabled: true, role: 'system', content: '' });
        paint();
        bodyEl.scrollTop = bodyEl.scrollHeight;
      };
      modalEl.querySelector('#ps-ed-save').onclick = async () => {
        flushForm();
        closeEditor();
        if (typeof onSaved === 'function') await onSaved({ id: preset.id, name: editingName, data: editingData });
      };
      modalEl.querySelectorAll('[data-tog]').forEach((b) => {
        b.onclick = () => { flushForm(); const p = editingData.prompts[Number(b.dataset.tog)]; if (p) p.enabled = (p.enabled === false); paint(); };
      });
      modalEl.querySelectorAll('[data-up]').forEach((b) => {
        b.onclick = () => {
          flushForm();
          const i = Number(b.dataset.up);
          if (i > 0) { const t = editingData.prompts[i - 1]; editingData.prompts[i - 1] = editingData.prompts[i]; editingData.prompts[i] = t; paint(); }
        };
      });
      modalEl.querySelectorAll('[data-dn]').forEach((b) => {
        b.onclick = () => {
          flushForm();
          const i = Number(b.dataset.dn);
          if (i < editingData.prompts.length - 1) { const t = editingData.prompts[i + 1]; editingData.prompts[i + 1] = editingData.prompts[i]; editingData.prompts[i] = t; paint(); }
        };
      });
      modalEl.querySelectorAll('[data-rm]').forEach((b) => {
        b.onclick = () => { flushForm(); editingData.prompts.splice(Number(b.dataset.rm), 1); paint(); };
      });
    }

    paint();
  }

  window.LPHudPresetEditor = { openEditor, closeEditor };
})();
