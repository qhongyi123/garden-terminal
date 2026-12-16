(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const MODEL_CACHE_KEY = 'garden_hud_fetched_models_v1';

  function loadCachedModels(provider, apiUrl) {
    try {
      const all = JSON.parse(localStorage.getItem(MODEL_CACHE_KEY) || '{}');
      const key = String(provider || '') + '|' + String(apiUrl || '').trim();
      const arr = all && Array.isArray(all[key]) ? all[key] : [];
      return arr.filter((m) => typeof m === 'string' && m.trim());
    } catch (_) {
      return [];
    }
  }

  function saveCachedModels(provider, apiUrl, list) {
    try {
      const all = JSON.parse(localStorage.getItem(MODEL_CACHE_KEY) || '{}') || {};
      const key = String(provider || '') + '|' + String(apiUrl || '').trim();
      all[key] = list.slice(0, 300);
      localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function renderSystem(body, ctx) {
    const s = ctx.snapshot.settings || {};
    const cfg = s.apiConfig || {};
    const routing = s.apiRouting || { mode: 'custom', lightModel: '' };
    let routeMode = routing.mode === 'follow-st' ? 'follow-st' : 'custom';
    let hostInfo = null;
    let hostErr = '';

    const draft = {
      provider: cfg.provider || 'openai',
      apiUrl: cfg.apiUrl || '',
      apiKey: cfg.apiKey || '',
      model: cfg.model || '',
      lightModel: routing.lightModel || ''
    };
    let fetchedModels = loadCachedModels(draft.provider, draft.apiUrl);
    let manualMainModel = fetchedModels.length === 0;
    let manualLightModel = fetchedModels.length === 0;

    const byId = (id) => document.getElementById(id);

    function syncDraftFromDom() {
      if (byId('v-prov')) draft.provider = byId('v-prov').value;
      if (byId('v-url')) draft.apiUrl = byId('v-url').value.trim();
      if (byId('v-key')) draft.apiKey = byId('v-key').value.trim();
      if (byId('v-model-sel')) draft.model = byId('v-model-sel').value.trim();
      else if (byId('v-model')) draft.model = byId('v-model').value.trim();
      if (byId('v-light-model-sel')) draft.lightModel = byId('v-light-model-sel').value.trim();
      else if (byId('v-light-model')) draft.lightModel = byId('v-light-model').value.trim();
    }

    function buildModelOptions(list, currentVal, allowEmpty) {
      const opts = [];
      if (allowEmpty) {
        opts.push('<option value=""' + (!currentVal ? ' selected' : '') + '>留空（共用主力）</option>');
      }
      if (currentVal && list.indexOf(currentVal) === -1) {
        opts.push('<option value="' + esc(currentVal) + '" selected>' + esc(currentVal) + '（当前）</option>');
      }
      list.forEach((m) => {
        opts.push('<option value="' + esc(m) + '"' + (m === currentVal ? ' selected' : '') + '>' + esc(m) + '</option>');
      });
      return opts.join('');
    }

    async function loadHostStatus(repaint) {
      hostErr = '';
      try {
        hostInfo = await ctx.bridge.request('host:getFollowStatus', {});
      } catch (err) {
        hostInfo = { ok: false, connected: false };
        const msg = (err && err.message) || '';
        hostErr = /未知 RPC/.test(msg) ? '请更新酒馆里的远程HUD壳脚本' : (msg || '读取酒馆状态失败');
      }
      if (repaint) paint();
    }

    function paint() {
      const isFollow = routeMode === 'follow-st';
      const stSource = hostErr
        ? hostErr
        : ((hostInfo && hostInfo.connected) ? (hostInfo.source || '默认渠道') : (hostInfo ? '离线预览模式' : '正在读取酒馆 API…'));
      const stModel = hostErr
        ? '—'
        : ((hostInfo && hostInfo.connected) ? (hostInfo.model || '当前酒馆默认模型') : '—');
      const stReadyHtml = hostErr
        ? '<span style="color:#e05a3a;margin-right:5px">▲</span>宿主脚本版本过旧'
        : ((hostInfo && hostInfo.connected)
          ? (hostInfo.hasGenerateRaw
            ? '<span style="color:#16a34a;margin-right:5px;text-shadow:0 0 6px rgba(22,163,74,0.45)">●</span><span style="color:#15803d;font-weight:700">已就绪</span>'
            : '<span style="color:#e05a3a;margin-right:5px">▲</span>未检测到生成接口')
          : (hostInfo
            ? '<span style="color:#8a9690;margin-right:5px">○</span>离线预览模式'
            : '<span style="color:#8a9690;margin-right:5px">○</span>检测中…'));

      const followRows = [
        '<div class="ef-bar-row" data-tag="ST-01"><span class="ef-bar-lbl">酒馆 API 渠道</span><span class="ef-bar-lbl" style="opacity:0.9">' + esc(stSource) + '</span></div>',
        '<div class="ef-bar-row" data-tag="ST-02"><span class="ef-bar-lbl">酒馆当前模型</span><span class="ef-bar-lbl" style="opacity:0.9;max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(stModel) + '</span></div>',
        '<div class="ef-bar-row" data-tag="ST-03"><span class="ef-bar-lbl">连接状态</span><span style="font-size:12px;display:inline-flex;align-items:center">' + stReadyHtml + '</span></div>'
      ];

      const hasFetched = fetchedModels.length > 0;
      const mainModelCtrl = (hasFetched && !manualMainModel)
        ? ('<select class="ef-dark-sel" id="v-model-sel" style="min-width:112px;max-width:144px">' + buildModelOptions(fetchedModels, draft.model, false) + '</select>' +
           '<button type="button" class="ef-act-btn" id="v-model-mode" title="切换手动输入" style="padding:4px 7px">✎</button>')
        : ('<input class="ef-dark-in" id="v-model" style="min-width:106px;max-width:132px" value="' + esc(draft.model) + '">' +
           (hasFetched ? '<button type="button" class="ef-act-btn" id="v-model-mode" title="从已拉取模型中选择" style="padding:4px 7px">▾</button>' : ''));

      const lightModelCtrl = (hasFetched && !manualLightModel)
        ? ('<div style="display:flex;gap:5px;align-items:center"><select class="ef-dark-sel" id="v-light-model-sel" style="min-width:122px;max-width:166px">' + buildModelOptions(fetchedModels, draft.lightModel, true) + '</select>' +
           '<button type="button" class="ef-act-btn" id="v-light-mode" title="切换手动输入" style="padding:4px 7px">✎</button></div>')
        : ('<div style="display:flex;gap:5px;align-items:center"><input class="ef-dark-in" id="v-light-model" placeholder="留空则共用主力" style="' + (hasFetched ? 'min-width:116px;max-width:160px' : '') + '" value="' + esc(draft.lightModel) + '">' +
           (hasFetched ? '<button type="button" class="ef-act-btn" id="v-light-mode" title="从已拉取模型中选择" style="padding:4px 7px">▾</button>' : '') + '</div>');

      const customRows = [
        '<div class="ef-bar-row" data-tag="SYS-01"><span class="ef-bar-lbl">服务商 Provider</span><select class="ef-dark-sel" id="v-prov">' +
          ['openai', 'deepseek', 'gemini', 'claude', 'custom'].map((p) => '<option value="' + p + '"' + (draft.provider === p ? ' selected' : '') + '>' + p + '</option>').join('') +
        '</select></div>',
        '<div class="ef-bar-row" data-tag="SYS-02"><span class="ef-bar-lbl">接口地址 URL</span><input class="ef-dark-in" id="v-url" value="' + esc(draft.apiUrl) + '"></div>',
        '<div class="ef-bar-row" data-tag="SYS-03"><span class="ef-bar-lbl">密钥（经酒馆助手发送）</span><input class="ef-dark-in" id="v-key" type="password" value="' + esc(draft.apiKey) + '"></div>',
        '<div class="ef-bar-row" data-tag="SYS-04"><span class="ef-bar-lbl">主力模型 Model</span><div style="display:flex;gap:4px;align-items:center">' + mainModelCtrl + '<button type="button" class="ef-act-btn" id="v-fetch">↻ 拉取</button></div></div>',
        '<div class="ef-bar-row" data-tag="SYS-05"><span class="ef-bar-lbl">轻量副模型（论坛/终端）</span>' + lightModelCtrl + '</div>'
      ];

      body.innerHTML = [
        '<div class="ef-bar-row" data-tag="SYS-00"><span class="ef-bar-lbl">API 路由</span><div class="ef-toggle"><button type="button" id="v-rt-follow" class="' + (isFollow ? 'is-on' : '') + '">跟随酒馆</button><button type="button" id="v-rt-custom" class="' + (!isFollow ? 'is-on' : '') + '">独立 API</button></div></div>',
        ...(isFollow ? followRows : customRows),
        '<div class="ef-bar-row" data-tag="SYS-06"><span class="ef-bar-lbl">应用配置 Save</span><button type="button" class="ef-act-btn" id="v-save">✓ 保存设置</button></div>'
      ].join('');

      byId('v-rt-follow').onclick = async () => {
        syncDraftFromDom();
        const wasFollow = routeMode === 'follow-st';
        routeMode = 'follow-st';
        hostInfo = null;
        paint();
        await loadHostStatus(true);
        if (!wasFollow) {
          await ctx.bridge.request('settings:save', { apiRouting: { mode: 'follow-st', lightModel: draft.lightModel || '' } });
          ctx.showToast('SYSTEM // 已切换为：跟随酒馆当前 API');
          await ctx.refreshSnapshot();
        }
      };
      byId('v-rt-custom').onclick = async () => {
        if (routeMode === 'custom') return;
        routeMode = 'custom';
        paint();
        await ctx.bridge.request('settings:save', { apiRouting: { mode: 'custom', lightModel: draft.lightModel || '' } });
        ctx.showToast('SYSTEM // 已切换为：终端独立 API');
        await ctx.refreshSnapshot();
      };

      if (byId('v-prov')) byId('v-prov').onchange = () => { syncDraftFromDom(); };
      if (byId('v-url')) byId('v-url').oninput = () => { syncDraftFromDom(); };
      if (byId('v-key')) byId('v-key').oninput = () => { syncDraftFromDom(); };
      if (byId('v-model-sel')) byId('v-model-sel').onchange = () => { syncDraftFromDom(); };
      if (byId('v-model')) byId('v-model').oninput = () => { syncDraftFromDom(); };
      if (byId('v-light-model-sel')) byId('v-light-model-sel').onchange = () => { syncDraftFromDom(); };
      if (byId('v-light-model')) byId('v-light-model').oninput = () => { syncDraftFromDom(); };

      if (byId('v-model-mode')) {
        byId('v-model-mode').onclick = () => {
          syncDraftFromDom();
          manualMainModel = !manualMainModel;
          paint();
        };
      }
      if (byId('v-light-mode')) {
        byId('v-light-mode').onclick = () => {
          syncDraftFromDom();
          manualLightModel = !manualLightModel;
          paint();
        };
      }

      const fetchBtn = byId('v-fetch');
      if (fetchBtn) {
        fetchBtn.onclick = async () => {
          syncDraftFromDom();
          ctx.showToast('MODELS // 正在拉取模型...');
          try {
            const res = await ctx.bridge.request('api:fetchModels', {
              provider: draft.provider,
              apiUrl: draft.apiUrl,
              apiKey: draft.apiKey
            });
            const rawList = (res && Array.isArray(res.models)) ? res.models : [];
            const seen = new Set();
            const list = [];
            rawList.forEach((item) => {
              const id = typeof item === 'string' ? item.trim() : (item && item.id ? String(item.id).trim() : '');
              if (id && !seen.has(id)) { seen.add(id); list.push(id); }
            });
            if (list.length) {
              fetchedModels = list;
              saveCachedModels(draft.provider, draft.apiUrl, list);
              if (!draft.model) draft.model = list[0];
              manualMainModel = false;
              manualLightModel = false;
              paint();
              ctx.showToast('MODELS // 已拉取 ' + list.length + ' 个模型，请在下拉框选择');
            } else {
              ctx.showToast('MODELS // 未拉取到可用模型');
            }
          } catch (err) {
            ctx.showToast((err && err.message) || '拉取失败');
          }
        };
      }

      byId('v-save').onclick = async () => {
        syncDraftFromDom();
        try {
          const patch = {
            apiRouting: { mode: routeMode, lightModel: draft.lightModel }
          };
          if (routeMode === 'custom') {
            patch.apiConfig = {
              provider: draft.provider,
              apiUrl: draft.apiUrl,
              apiKey: draft.apiKey,
              model: draft.model
            };
          }
          await ctx.bridge.request('settings:save', patch);
          ctx.showToast('SYSTEM // 设置已保存');
          await ctx.refreshSnapshot();
        } catch (err) {
          ctx.showToast((err && err.message) || '保存失败');
        }
      };
    }

    paint();
    if (routeMode === 'follow-st') loadHostStatus(true);
  }

  function compressOrbIconFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || typeof FileReader === 'undefined') {
        reject(new Error('当前环境不支持读取本地图片'));
        return;
      }
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('读取图片失败'));
      fr.onload = () => {
        const rawUrl = String(fr.result || '');
        if (file.type === 'image/svg+xml' && rawUrl.length <= 65000) {
          resolve(rawUrl);
          return;
        }
        const img = new Image();
        img.onerror = () => reject(new Error('图片格式无效或无法解码'));
        img.onload = () => {
          try {
            const side = 256;
            const canvas = document.createElement('canvas');
            canvas.width = side;
            canvas.height = side;
            const c = canvas.getContext('2d');
            const sw = img.naturalWidth || img.width || side;
            const sh = img.naturalHeight || img.height || side;
            const crop = Math.min(sw, sh);
            const sx = Math.floor((sw - crop) / 2);
            const sy = Math.floor((sh - crop) / 2);
            c.clearRect(0, 0, side, side);
            c.drawImage(img, sx, sy, crop, crop, 0, 0, side, side);
            let out = canvas.toDataURL('image/webp', 0.9);
            if (!out || out.indexOf('data:image/webp') !== 0) {
              out = canvas.toDataURL('image/png');
            }
            resolve(out);
          } catch (err) {
            reject(err);
          }
        };
        img.src = rawUrl;
      };
      fr.readAsDataURL(file);
    });
  }

  function renderDisplay(body, ctx) {
    const acc = ctx.uiPrefs.accent;
    const orbIcon = (ctx.snapshot && ctx.snapshot.orbIcon) || '';
    const emblemSvg = (window.LPHudSvg && window.LPHudSvg.ICONS && window.LPHudSvg.ICONS.emblem) || '◆';
    body.innerHTML = [
      '<div class="ef-bar-row" data-tag="DSP-01"><span class="ef-bar-lbl">强调色 Accent</span><select class="ef-dark-sel" id="d-acc">',
      '<option value="ef-yellow"' + (acc === 'ef-yellow' ? ' selected' : '') + '>经典警示黄 (#FFFA00)</option>',
      '<option value="garden-emerald"' + (acc === 'garden-emerald' ? ' selected' : '') + '>花园生态翡翠 (#10E08F)</option>',
      '<option value="ef-cyan"' + (acc === 'ef-cyan' ? ' selected' : '') + '>冷库冰蓝 (#22A6F2)</option>',
      '</select></div>',
      '<div class="ef-bar-row" data-tag="DSP-02"><span class="ef-bar-lbl">3D 视差 Parallax</span><div class="ef-toggle"><button type="button" id="d-px-off" class="' + (!ctx.uiPrefs.parallax ? 'is-on' : '') + '">OFF</button><button type="button" id="d-px-on" class="' + (ctx.uiPrefs.parallax ? 'is-on' : '') + '">ON</button></div></div>',
      '<div class="ef-bar-row" data-tag="DSP-03"><span class="ef-bar-lbl">工业斜切 Slant</span><div class="ef-toggle"><button type="button" id="d-sl-off" class="' + (!ctx.uiPrefs.slant ? 'is-on' : '') + '">OFF</button><button type="button" id="d-sl-on" class="' + (ctx.uiPrefs.slant ? 'is-on' : '') + '">ON</button></div></div>',
      '<div class="ef-bar-row" data-tag="DSP-04"><span class="ef-bar-lbl">背景壁纸 URL</span><div style="display:flex;gap:5px"><input class="ef-dark-in" id="d-wp" style="min-width:112px;max-width:132px" placeholder="https://..."><button type="button" class="ef-act-btn" id="d-wp-ok">应用</button></div></div>',
      '<div class="ef-bar-row" data-tag="DSP-05"><span class="ef-bar-lbl">本地上传壁纸</span><input class="ef-dark-in" id="d-file" type="file" accept="image/*" style="max-width:184px"></div>',
      '<div class="ef-bar-row" data-tag="DSP-06"><span class="ef-bar-lbl">恢复默认壁纸</span><button type="button" class="ef-act-btn" id="d-reset">↻ RESTORE</button></div>',
      '<div class="ef-bar-row" data-tag="DSP-07"><span class="ef-bar-lbl">悬浮窗图标 Orb</span><div style="display:flex;align-items:center;gap:6px"><span class="ef-orb-preview" id="d-orb-prev">' + (orbIcon ? '' : emblemSvg) + '</span><input type="file" id="d-orb-file" accept="image/*" style="display:none"><button type="button" class="ef-act-btn" id="d-orb-pick">上传</button><button type="button" class="ef-act-btn" id="d-orb-reset">默认</button></div></div>'
    ].join('');

    const byId = (id) => document.getElementById(id);
    if (orbIcon) {
      const prevEl = byId('d-orb-prev');
      if (prevEl) {
        const img = document.createElement('img');
        img.src = orbIcon;
        img.alt = '';
        prevEl.appendChild(img);
      }
    }
    const notifyPreview = (label, undo) => {
      if (typeof ctx.onDisplayPreview === 'function') {
        ctx.onDisplayPreview({ label, undo });
      }
    };
    const captureWallpaper = () => {
      const wp = (ctx.snapshot && ctx.snapshot.settings && ctx.snapshot.settings.wallpaper)
        ? Object.assign({}, ctx.snapshot.settings.wallpaper)
        : { type: 'preset', presetId: 'default', value: '' };
      const css = (ctx.snapshot && ctx.snapshot.wallpaperCss) || '';
      return { wp, css };
    };
    const restoreWallpaper = async (snap) => {
      if (snap && snap.wp && snap.wp.value) {
        const r = await ctx.bridge.request('wallpaper:setCustom', { value: snap.wp.value, type: snap.wp.type || 'url' });
        ctx.applyWallpaper((r && r.wallpaperCss) || snap.css || '');
        if (ctx.snapshot) {
          ctx.snapshot.wallpaperCss = (r && r.wallpaperCss) || snap.css || '';
          if (ctx.snapshot.settings) ctx.snapshot.settings.wallpaper = Object.assign({}, snap.wp);
        }
      } else {
        await ctx.bridge.request('wallpaper:reset', {});
        ctx.applyWallpaper('');
        if (ctx.snapshot) {
          ctx.snapshot.wallpaperCss = '';
          if (ctx.snapshot.settings) ctx.snapshot.settings.wallpaper = { type: 'preset', presetId: 'default', value: '' };
        }
      }
    };

    byId('d-acc').onchange = (e) => {
      const prev = ctx.uiPrefs.accent;
      const next = e.target.value;
      if (next === prev) return;
      ctx.setAccent(next);
      notifyPreview('强调色', () => ctx.setAccent(prev));
    };
    byId('d-px-off').onclick = () => {
      if (!ctx.uiPrefs.parallax) return;
      ctx.setParallax(false);
      renderDisplay(body, ctx);
      notifyPreview('3D 视差：OFF', () => ctx.setParallax(true));
    };
    byId('d-px-on').onclick = () => {
      if (ctx.uiPrefs.parallax) return;
      ctx.setParallax(true);
      renderDisplay(body, ctx);
      notifyPreview('3D 视差：ON', () => ctx.setParallax(false));
    };
    byId('d-sl-off').onclick = () => {
      if (!ctx.uiPrefs.slant) return;
      ctx.setSlant(false);
      renderDisplay(body, ctx);
      notifyPreview('工业斜切：OFF', () => ctx.setSlant(true));
    };
    byId('d-sl-on').onclick = () => {
      if (ctx.uiPrefs.slant) return;
      ctx.setSlant(true);
      renderDisplay(body, ctx);
      notifyPreview('工业斜切：ON', () => ctx.setSlant(false));
    };
    byId('d-wp-ok').onclick = async () => {
      const prevWp = captureWallpaper();
      const val = byId('d-wp').value.trim();
      const r = await ctx.bridge.request('wallpaper:setCustom', { value: val, type: 'url' });
      if (r && r.ok) {
        const css = r.wallpaperCss || '';
        ctx.applyWallpaper(css);
        if (ctx.snapshot) {
          ctx.snapshot.wallpaperCss = css;
          if (ctx.snapshot.settings) ctx.snapshot.settings.wallpaper = { type: 'url', presetId: null, value: val };
        }
        notifyPreview('背景壁纸', () => restoreWallpaper(prevWp));
      } else {
        ctx.showToast((r && r.error) || '应用失败');
      }
    };
    byId('d-file').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f || typeof FileReader === 'undefined') return;
      const prevWp = captureWallpaper();
      const fr = new FileReader();
      fr.onload = async () => {
        const dataVal = String(fr.result || '');
        const r = await ctx.bridge.request('wallpaper:setCustom', { value: dataVal, type: 'upload' });
        if (r && r.ok) {
          const css = r.wallpaperCss || '';
          ctx.applyWallpaper(css);
          if (ctx.snapshot) {
            ctx.snapshot.wallpaperCss = css;
            if (ctx.snapshot.settings) ctx.snapshot.settings.wallpaper = { type: 'upload', presetId: null, value: dataVal };
          }
          notifyPreview('本地壁纸', () => restoreWallpaper(prevWp));
        } else {
          ctx.showToast((r && r.error) || '上传失败');
        }
      };
      fr.readAsDataURL(f);
    };
    byId('d-reset').onclick = async () => {
      const prevWp = captureWallpaper();
      await ctx.bridge.request('wallpaper:reset', {});
      ctx.applyWallpaper('');
      if (ctx.snapshot) {
        ctx.snapshot.wallpaperCss = '';
        if (ctx.snapshot.settings) ctx.snapshot.settings.wallpaper = { type: 'preset', presetId: 'default', value: '' };
      }
      notifyPreview('恢复默认壁纸', () => restoreWallpaper(prevWp));
    };
    byId('d-orb-pick').onclick = () => { const inp = byId('d-orb-file'); if (inp) inp.click(); };
    byId('d-orb-file').onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const prevOrb = (ctx.snapshot && ctx.snapshot.orbIcon) || '';
      try {
        const dataUrl = await compressOrbIconFile(f);
        const r = await ctx.bridge.request('launcher:setIcon', { value: dataUrl });
        if (r && r.ok) {
          ctx.snapshot.orbIcon = r.icon || dataUrl;
          renderDisplay(body, ctx);
          notifyPreview('悬浮窗图标', async () => {
            await ctx.bridge.request('launcher:setIcon', { value: prevOrb });
            ctx.snapshot.orbIcon = prevOrb;
          });
        } else {
          ctx.showToast((r && r.error) || '更新悬浮窗图标失败');
        }
      } catch (err) {
        ctx.showToast((err && err.message) || '图标处理失败');
      }
    };
    byId('d-orb-reset').onclick = async () => {
      const prevOrb = (ctx.snapshot && ctx.snapshot.orbIcon) || '';
      const r = await ctx.bridge.request('launcher:setIcon', { value: '' });
      if (r && r.ok) {
        ctx.snapshot.orbIcon = '';
        renderDisplay(body, ctx);
        notifyPreview('恢复默认悬浮球', async () => {
          await ctx.bridge.request('launcher:setIcon', { value: prevOrb });
          ctx.snapshot.orbIcon = prevOrb;
        });
      } else {
        ctx.showToast((r && r.error) || '恢复默认失败');
      }
    };
  }

  function renderPrompts(body, ctx, mode) {
    const snap = ctx.snapshot.inspector || { apiCalls: [], filteredLogs: [], apiCount: 0 };
    const isLogs = mode === 'logs';
    const openKeys = new Set();
    const prevScrollTop = ctx.preserveScroll ? body.scrollTop : 0;
    if (ctx.preserveScroll) {
      body.querySelectorAll('details[open][data-dkey]').forEach((el) => {
        openKeys.add(el.getAttribute('data-dkey'));
      });
    }

    const logs = (snap.filteredLogs || []).slice(0, 30);
    const traces = (snap.apiCalls || []).slice(0, 15);
    const topBar = '<div class="ef-bar-row" data-tag="INS-00"><span class="ef-bar-lbl">' +
      (isLogs ? 'HUD API 日志 (' + (snap.filteredLogs || []).length + ')' : '提示词追踪 (' + (snap.apiCount || 0) + ')') +
      '</span><div style="display:flex;gap:5px"><button type="button" class="ef-act-btn" id="p-switch">' +
      (isLogs ? '看提示词' : '看日志') + '</button><button type="button" class="ef-act-btn" id="p-clr">清空</button></div></div>';

    const rows = isLogs
      ? logs.map((l, i) => {
          const t = String(l.type || 'info').toLowerCase();
          const badge = t === 'error' ? ['ERR', 'is-error'] : (t === 'warn' ? ['WARN', 'is-warn'] : (t === 'info' ? ['REQ', 'is-info'] : ['OK', 'is-ok']));
          const rawMsg = String(l.message || '');
          const firstLine = (rawMsg.split('\n').find((line) => line.trim()) || rawMsg || '(空日志)').trim();
          const dkey = 'log-' + (l.id != null ? l.id : (String(l.time || '') + '-' + i));
          return '<div class="ef-bar-row" data-tag="LOG-' + String(i + 1).padStart(2, '0') + '" style="flex-direction:column;align-items:stretch">' +
            '<details class="ef-log-details" data-dkey="' + esc(dkey) + '">' +
            '<summary class="ef-log-summary"><span class="ef-log-badge ' + badge[1] + '">' + badge[0] + '</span>' +
            '<span class="ef-log-preview">' + esc(firstLine) + '</span>' +
            '<span class="ef-log-time">' + esc(l.time || '') + '</span><span class="ef-log-chev">▾</span></summary>' +
            '<div class="ef-trace-detail">' + esc(rawMsg) + '</div>' +
            '<div class="ef-log-foot"><button type="button" class="ef-act-btn" data-copy-idx="' + i + '">复制详情</button></div>' +
            '</details></div>';
        }).join('')
      : traces.map((t, i) => {
          const msgs = (t.messages || []).map((m) => '[' + m.role + '] ' + m.content).join('\n');
          const out = t.error ? ('ERROR: ' + t.error) : (t.response || '(等待响应)');
          const dkey = 'api-' + (t.id != null ? t.id : i);
          return '<div class="ef-bar-row" data-tag="API-' + String(i + 1).padStart(2, '0') + '" style="flex-direction:column;align-items:stretch">' +
            '<div style="display:flex;justify-content:space-between;width:100%"><span class="ef-bar-lbl">' + esc(t.model) + '</span><span class="ef-act-btn" style="pointer-events:none">' + esc(t.duration) + 'ms</span></div>' +
            '<details class="ef-log-details" data-dkey="' + esc(dkey) + '" style="margin-top:4px">' +
            '<summary class="ef-log-summary"><span class="ef-log-preview">' + esc(t.provider) + ' · ' + esc(t.time) + ' · 展开详情</span><span class="ef-log-chev">▾</span></summary>' +
            '<div class="ef-trace-detail">' + esc(msgs + '\n---\n' + out) + '</div></details></div>';
        }).join('');

    const emptyText = isLogs ? '暂无 HUD API 日志' : '暂无提示词追踪';
    body.innerHTML = topBar + (rows || '<div class="ef-bar-row" data-tag="EMPTY"><span class="ef-bar-lbl">' + emptyText + '</span><button type="button" class="ef-act-btn" id="p-sim">模拟一条</button></div>');

    if (ctx.preserveScroll) {
      if (openKeys.size > 0) {
        body.querySelectorAll('details[data-dkey]').forEach((el) => {
          if (openKeys.has(el.getAttribute('data-dkey'))) el.open = true;
        });
      }
      body.scrollTop = prevScrollTop;
    }

    document.getElementById('p-switch').onclick = () => ctx.openSection(isLogs ? 'prompts' : 'logs');
    document.getElementById('p-clr').onclick = async () => {
      const nextIns = await ctx.bridge.request('inspector:clear', { target: isLogs ? 'logs' : 'traces' });
      if (nextIns) {
        ctx.snapshot.inspector = nextIns;
        if (ctx.syncHudMeta) ctx.syncHudMeta();
        renderPrompts(body, ctx, mode);
      }
      ctx.showToast('CLEARED // 已清空');
    };
    const sim = document.getElementById('p-sim');
    if (sim) {
      sim.onclick = async () => {
        const nextIns = await ctx.bridge.request('demo:simulateTrace', {});
        if (nextIns) {
          ctx.snapshot.inspector = nextIns;
          if (ctx.syncHudMeta) ctx.syncHudMeta();
          renderPrompts(body, ctx, mode);
        }
        ctx.showToast('TRACE +1');
      };
    }
    body.querySelectorAll('[data-copy-idx]').forEach((btn) => {
      btn.onclick = () => {
        const item = logs[Number(btn.getAttribute('data-copy-idx'))];
        const text = item ? String(item.message || '') : '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            () => ctx.showToast('COPIED // 日志已复制'),
            () => ctx.showToast('复制失败，请手动框选复制')
          );
        } else {
          ctx.showToast('请直接框选上方黑框内文字复制');
        }
      };
    });
  }

  const MODE_STORAGE_KEY = 'ef_hud_worldbook_mode_v1';

  const ORC_MODES = [
    { id: 'none', label: '无', enable: ['世界总览', '社会设定'] },
    { id: 'slave', label: '兽人为奴', enable: ['世界总览-兽人', '社会设定-兽人为奴', '稀缺性-兽人俯身为奴', '民众共识-兽人俯身为奴', '链式反应-兽人俯身为奴', '学生共识-兽人俯身为奴', '引欲人共识-兽人相关', '日常生态-兽人俯身为奴', '<---兽人细节--->', '地点-兽人俯身为奴', '人物-兽人俯身为奴'] },
    { id: 'equal', label: '种族平等', enable: ['世界总览-兽人', '社会设定-种族平等', '链式反应-兽人种族平等', '引欲人共识-兽人相关', '叙事偏好-兽人种族平等', '日常生态-兽人种族平等', '<---兽人细节--->'] },
    { id: 'rule', label: '兽人主宰', enable: ['世界总览-兽人', '社会设定-兽人主宰', '稀缺性-兽人主宰', '民众共识-兽人主宰', '链式反应-兽人主宰', '学生共识-兽人主宰', '巡防官共识-兽人主宰', '引欲人共识-兽人相关', '日常生态-兽人主宰', '<---兽人细节--->', '地点-兽人主宰', '人物-兽人主宰'] }
  ];

  const STAGE_MODES = [
    { id: 'garden', label: '花园主题', enable: ['花园标准模式（头）', '花园标准模式（尾）', '地点-花园标准', '第五步·事件（花园标准）'] },
    { id: 'academy', label: '学院主题', enable: ['学院模式（头）', '学院模式（尾）', '地点-学院模式', '第五步·事件（学院模式）'] }
  ];

  const STYLE_GROUPS = {
    garden: [
      { id: '', label: '不限' },
      { id: '花园风格-轻松日常', label: '轻松日常' },
      { id: '花园风格-写实正剧', label: '写实正剧' },
      { id: '花园风格-暗黑压抑', label: '暗黑压抑' },
      { id: '花园风格-纯爱甜宠', label: '纯爱甜宠' },
      { id: '花园风格-高涩纵欲', label: '高涩纵欲' }
    ],
    academy: [
      { id: '', label: '不限' },
      { id: '学院风格-青春日常', label: '青春日常' },
      { id: '学院风格-校园轻喜剧', label: '校园轻喜剧' },
      { id: '学院风格-阶层暗流', label: '阶层暗流' },
      { id: '学院风格-纯爱甜宠', label: '纯爱甜宠' },
      { id: '学院风格-放纵校园', label: '放纵校园' }
    ]
  };

  const VAR_MODES = [
    { id: 'on', label: '开启变量', enable: ['变量模式联动', '输出格式（变量版）', '变量更新规则', '变量输出格式', '变量列表', '[initvar]', '变量检查', '<---变量输出要求--->', '指导-变量指导'] },
    { id: 'off', label: '关闭变量', enable: ['输出格式'] }
  ];

  const DEFAULT_MODE_STATE = { orcMode: 'none', stageMode: 'garden', styleEntry: '花园风格-轻松日常', varMode: 'on' };

  function loadModeState() {
    const def = Object.assign({}, DEFAULT_MODE_STATE);
    try {
      const raw = localStorage.getItem(MODE_STORAGE_KEY);
      if (raw) return Object.assign(def, JSON.parse(raw));
    } catch (_) {}
    return def;
  }

  function saveModeState(st) {
    try { localStorage.setItem(MODE_STORAGE_KEY, JSON.stringify(st)); } catch (_) {}
  }

  function buildModeDiff(st) {
    const allManaged = new Set();
    ORC_MODES.forEach((m) => m.enable.forEach((n) => allManaged.add(n)));
    STAGE_MODES.forEach((m) => m.enable.forEach((n) => allManaged.add(n)));
    VAR_MODES.forEach((m) => m.enable.forEach((n) => allManaged.add(n)));
    Object.values(STYLE_GROUPS).forEach((arr) => arr.forEach((s) => { if (s.id) allManaged.add(s.id); }));

    const enableSet = new Set();
    const orc = ORC_MODES.find((m) => m.id === st.orcMode) || ORC_MODES[0];
    const stage = STAGE_MODES.find((m) => m.id === st.stageMode) || STAGE_MODES[0];
    const vMode = VAR_MODES.find((m) => m.id === st.varMode) || VAR_MODES[0];
    orc.enable.forEach((n) => enableSet.add(n));
    stage.enable.forEach((n) => enableSet.add(n));
    vMode.enable.forEach((n) => enableSet.add(n));
    if (st.styleEntry && allManaged.has(st.styleEntry)) enableSet.add(st.styleEntry);

    const disableNames = Array.from(allManaged).filter((n) => !enableSet.has(n));
    return { enableNames: Array.from(enableSet), disableNames };
  }

  function renderMode(body, ctx) {
    const st = loadModeState();
    const styles = STYLE_GROUPS[st.stageMode] || STYLE_GROUPS.garden;
    if (st.styleEntry && !styles.some((s) => s.id === st.styleEntry)) {
      st.styleEntry = styles[1] ? styles[1].id : '';
      saveModeState(st);
    }

    const chipStyle = (on) => on
      ? 'background:var(--ef-accent);color:var(--ef-accent-ink);border-color:var(--ef-accent);font-weight:800'
      : '';

    body.innerHTML = [
      '<div class="ef-bar-row" data-tag="MOD-01" style="flex-direction:column;align-items:stretch;gap:6px">' +
        '<span class="ef-bar-lbl">兽人模式</span>' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px">' +
          ORC_MODES.map((m) => '<button type="button" class="ef-act-btn" data-m-orc="' + m.id + '" style="' + chipStyle(st.orcMode === m.id) + '">' + m.label + '</button>').join('') +
        '</div></div>',
      '<div class="ef-bar-row" data-tag="MOD-02" style="flex-direction:column;align-items:stretch;gap:6px">' +
        '<span class="ef-bar-lbl">主题切换</span>' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px">' +
          STAGE_MODES.map((m) => '<button type="button" class="ef-act-btn" data-m-stage="' + m.id + '" style="' + chipStyle(st.stageMode === m.id) + '">' + m.label + '</button>').join('') +
        '</div></div>',
      '<div class="ef-bar-row" data-tag="MOD-03" style="flex-direction:column;align-items:stretch;gap:6px">' +
        '<span class="ef-bar-lbl">风格指导 · ' + (st.stageMode === 'academy' ? '学院风格' : '花园风格') + '</span>' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px">' +
          styles.map((s) => '<button type="button" class="ef-act-btn" data-m-style="' + esc(s.id) + '" style="' + chipStyle(st.styleEntry === s.id) + '">' + s.label + '</button>').join('') +
        '</div></div>',
      '<div class="ef-bar-row" data-tag="MOD-04" style="flex-direction:column;align-items:stretch;gap:6px">' +
        '<span class="ef-bar-lbl">变量开关' + (st.varMode === 'off' ? ' · 已关闭（纯文本模式）' : '') + '</span>' +
        '<div style="display:flex;flex-wrap:wrap;gap:5px">' +
          VAR_MODES.map((v) => '<button type="button" class="ef-act-btn" data-m-var="' + v.id + '" style="' + chipStyle(st.varMode === v.id) + '">' + v.label + '</button>').join('') +
        '</div></div>',
      '<div class="ef-bar-row" data-tag="MOD-05"><span class="ef-bar-lbl">世界书 · 花园巡防官</span><button type="button" class="ef-act-btn" id="m-reset-def">↺ 恢复默认</button></div>'
    ].join('');

    async function applyAndToast(label) {
      saveModeState(st);
      renderMode(body, ctx);
      const diff = Object.assign({ bookName: '花园巡防官' }, buildModeDiff(st));
      const hostMode = Boolean(ctx.bridge && ctx.bridge.isHostMode && ctx.bridge.isHostMode());
      const framed = Boolean(ctx.bridge && ctx.bridge.isFramed && ctx.bridge.isFramed());
      console.log('[GardenMode][HUD] click -> ' + label + ' | ' + JSON.stringify({ hostMode, framed, bookName: diff.bookName, enableCount: diff.enableNames.length, disableCount: diff.disableNames.length }));
      try {
        const res = await ctx.bridge.request('worldbook:applyModePreset', diff);
        console.log('[GardenMode][HUD] rpc response <- ' + JSON.stringify(res));
        if (res && res.ok) {
          const bk = (res.books && res.books[0]) ? ('[' + res.books[0] + '] ') : '';
          ctx.showToast('MODE // ' + bk + label + '（改动 ' + (res.updatedCount || 0) + ' 条）');
        } else {
          console.warn('[GardenMode][HUD] apply failed:', res);
          ctx.showToast('MODE 失败 // ' + ((res && res.error) || '未写入世界书'));
        }
      } catch (err) {
        console.error('[GardenMode][HUD] rpc error:', err);
        ctx.showToast('MODE 失败 // ' + ((err && err.message) || '世界书同步失败'));
      }
    }

    body.querySelectorAll('[data-m-orc]').forEach((b) => {
      b.onclick = () => { st.orcMode = b.getAttribute('data-m-orc'); applyAndToast('兽人模式：' + b.textContent); };
    });
    body.querySelectorAll('[data-m-stage]').forEach((b) => {
      b.onclick = () => {
        const nextStage = b.getAttribute('data-m-stage');
        st.stageMode = nextStage;
        const nextStyles = STYLE_GROUPS[nextStage] || [];
        st.styleEntry = nextStyles[1] ? nextStyles[1].id : '';
        applyAndToast('主题切换：' + b.textContent);
      };
    });
    body.querySelectorAll('[data-m-style]').forEach((b) => {
      b.onclick = () => { st.styleEntry = b.getAttribute('data-m-style') || ''; applyAndToast('风格指导：' + b.textContent); };
    });
    body.querySelectorAll('[data-m-var]').forEach((b) => {
      b.onclick = () => { st.varMode = b.getAttribute('data-m-var') || 'on'; applyAndToast('变量开关：' + b.textContent); };
    });
    const resetBtn = body.querySelector('#m-reset-def');
    if (resetBtn) {
      resetBtn.onclick = () => {
        Object.assign(st, DEFAULT_MODE_STATE);
        applyAndToast('已恢复默认（无兽人 · 花园主题 · 轻松日常 · 开启变量）');
      };
    }
  }

  function renderPreset(body, ctx) {
    if (window.LPHudPresetUI && typeof window.LPHudPresetUI.renderPresetPanel === 'function') {
      window.LPHudPresetUI.renderPresetPanel(body, ctx);
      return;
    }
    body.innerHTML = '<div class="ef-bar-row" data-tag="PRS-01"><span class="ef-bar-lbl">预设模块加载中...</span></div>';
  }

  const QUICK_SETTINGS_KEY = 'garden_hud_quick_settings_v1';

  function loadQuickSettings() {
    const def = { backdropExit: false, developerMode: false };
    try {
      const raw = localStorage.getItem(QUICK_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.backdropExit === 'boolean') def.backdropExit = parsed.backdropExit;
        if (parsed && typeof parsed.developerMode === 'boolean') def.developerMode = parsed.developerMode;
      }
    } catch (_) {}
    return def;
  }

  function saveQuickSettings(st) {
    try {
      localStorage.setItem(QUICK_SETTINGS_KEY, JSON.stringify({
        backdropExit: Boolean(st.backdropExit),
        developerMode: Boolean(st.developerMode)
      }));
    } catch (_) {}
  }

  function syncFooterHint() {
    const el = typeof document !== 'undefined' && document.getElementById('ef-footer-hint');
    if (!el) return;
    const on = loadQuickSettings().backdropExit;
    el.textContent = on ? 'ESC / CTRL + ` / CLICK OUTSIDE TO CLOSE' : 'ESC / CTRL + ` / USE BUTTONS TO CLOSE';
  }

  function isBackdropExitEnabled() {
    return loadQuickSettings().backdropExit;
  }

  function setBackdropExitEnabled(enabled) {
    const cur = loadQuickSettings();
    cur.backdropExit = Boolean(enabled);
    saveQuickSettings(cur);
    syncFooterHint();
    return cur.backdropExit;
  }

  function isDeveloperModeEnabled() {
    return loadQuickSettings().developerMode;
  }

  function setDeveloperModeEnabled(enabled) {
    const cur = loadQuickSettings();
    cur.developerMode = Boolean(enabled);
    saveQuickSettings(cur);
    return cur.developerMode;
  }

  function isAppAllowedInCurrentMode(modId, route) {
    if (isDeveloperModeEnabled()) return true;
    const id = String(modId || '').trim();
    const r = String(route || '').trim();
    return id === 'enter-garden' || r.indexOf('eg:') === 0;
  }

  let activeWipCloser = null;

  function showWipModal(appName) {
    if (typeof document === 'undefined' || !document.body) return;
    if (activeWipCloser) activeWipCloser();
    const old = document.getElementById('ef-wip-modal');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const label = String(appName || '该应用').split('\n')[0].trim() || '该应用';
    const wrap = document.createElement('dialog');
    wrap.id = 'ef-wip-modal';
    wrap.className = 'ef-wip-modal';
    wrap.innerHTML =
      '<div class="ef-wip-card" role="dialog" aria-modal="true" aria-label="功能开发中">' +
        '<div class="ef-wip-kicker">UNDER DEVELOPMENT</div>' +
        '<div class="ef-wip-title">🚧 「' + esc(label) + '」还在开发中</div>' +
        '<div class="ef-wip-desc">该应用暂未开放进入，目前仅 <strong>「进入花园」</strong> APP 可正常使用。<br>如需体验开发中功能，可前往主界面左下角 <strong>设置 → 开发者模式</strong> 开启。</div>' +
        '<button type="button" class="ef-wip-btn" id="ef-wip-close">知道了</button>' +
      '</div>';
    const close = () => {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      document.removeEventListener('keydown', onKey);
      if (activeWipCloser === close) activeWipCloser = null;
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    };
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    wrap.querySelector('#ef-wip-close').onclick = close;
    wrap.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    activeWipCloser = close;
    if (typeof wrap.showModal === 'function') wrap.showModal();
    else { wrap.classList.add('is-fallback'); wrap.setAttribute('open', ''); }
    wrap.querySelector('#ef-wip-close').focus?.({ preventScroll: true });
  }

  window.LPHudBehavior = {
    isBackdropExitEnabled,
    setBackdropExitEnabled,
    isDeveloperModeEnabled,
    setDeveloperModeEnabled,
    isAppAllowedInCurrentMode,
    showWipModal,
    syncFooterHint
  };

  function renderSettings(body, ctx) {
    const initialHref = (typeof window !== 'undefined' && window.location && window.location.href) || '';
    const sourceState = {
      mode: /^http:\/\/(127\.0\.0\.1|localhost)\b/i.test(initialHref) ? 'local' : 'remote',
      url: initialHref,
      supported: true,
      switching: false
    };

    function paint() {
      const enabled = isBackdropExitEnabled();
      const devOn = isDeveloperModeEnabled();
      const isRemote = sourceState.mode !== 'local';
      body.innerHTML = [
        '<div class="ef-bar-row" data-tag="SET-01">' +
          '<span class="ef-bar-lbl">点按空白退出</span>' +
          '<div class="ef-toggle">' +
            '<button type="button" id="v-bg-exit-on" class="' + (enabled ? 'is-on' : '') + '">开启</button>' +
            '<button type="button" id="v-bg-exit-off" class="' + (!enabled ? 'is-on' : '') + '">关闭</button>' +
          '</div>' +
        '</div>',
        '<div class="ef-bar-row" data-tag="SET-02">' +
          '<span class="ef-bar-lbl">开发者模式</span>' +
          '<div class="ef-toggle">' +
            '<button type="button" id="v-dev-mode-on" class="' + (devOn ? 'is-on' : '') + '">开启</button>' +
            '<button type="button" id="v-dev-mode-off" class="' + (!devOn ? 'is-on' : '') + '">关闭</button>' +
          '</div>' +
        '</div>',
        '<div class="ef-bar-row" data-tag="SET-03">' +
          '<span class="ef-bar-lbl">加载源</span>' +
          '<div class="ef-toggle">' +
            '<button type="button" id="v-src-remote" class="' + (isRemote ? 'is-on' : '') + '"' + (sourceState.switching ? ' disabled' : '') + '>远程</button>' +
            '<button type="button" id="v-src-local" class="' + (!isRemote ? 'is-on' : '') + '"' + (sourceState.switching ? ' disabled' : '') + '>本地</button>' +
          '</div>' +
        '</div>',
        '<div class="ef-bar-row" data-tag="SET-04" style="flex-direction:column;align-items:flex-start;gap:4px">' +
          '<span class="ef-bar-lbl">当前状态说明</span>' +
          '<span style="font-size:11px;line-height:1.5;color:#2b302d;font-weight:600;word-break:break-all">' +
            '加载源：' + (isRemote ? '远程' : '本地') + (sourceState.url ? '（' + esc(sourceState.url) + '）' : '') + '<br>' +
            (devOn
              ? '开发者模式已开启：所有侧栏与对话内 APP 均可直接进入调试。'
              : '开发者模式已关闭（默认）：仅「进入花园」APP 可用，其余 APP 点击将提示还在开发中。') +
          '</span>' +
        '</div>'
      ].join('');

      const onBtn = document.getElementById('v-bg-exit-on');
      const offBtn = document.getElementById('v-bg-exit-off');
      if (onBtn) {
        onBtn.onclick = () => {
          if (isBackdropExitEnabled()) return;
          setBackdropExitEnabled(true);
          paint();
          if (ctx && ctx.showToast) ctx.showToast('SETTINGS // 点按空白退出：已开启');
        };
      }
      if (offBtn) {
        offBtn.onclick = () => {
          if (!isBackdropExitEnabled()) return;
          setBackdropExitEnabled(false);
          paint();
          if (ctx && ctx.showToast) ctx.showToast('SETTINGS // 点按空白退出：已关闭');
        };
      }
      const devOnBtn = document.getElementById('v-dev-mode-on');
      const devOffBtn = document.getElementById('v-dev-mode-off');
      if (devOnBtn) {
        devOnBtn.onclick = () => {
          if (isDeveloperModeEnabled()) return;
          setDeveloperModeEnabled(true);
          paint();
          if (ctx && ctx.showToast) ctx.showToast('SETTINGS // 开发者模式：已开启');
        };
      }
      if (devOffBtn) {
        devOffBtn.onclick = () => {
          if (!isDeveloperModeEnabled()) return;
          setDeveloperModeEnabled(false);
          paint();
          if (ctx && ctx.showToast) ctx.showToast('SETTINGS // 开发者模式：已关闭');
        };
      }

      async function switchSource(targetMode) {
        if (sourceState.switching) return;
        if (sourceState.mode === targetMode) {
          if (ctx && ctx.showToast) ctx.showToast('SETTINGS // 当前已是' + (targetMode === 'local' ? '本地' : '远程') + '加载源');
          return;
        }
        if (!ctx || !ctx.bridge || typeof ctx.bridge.request !== 'function') {
          if (ctx && ctx.showToast) ctx.showToast('SETTINGS // 桥接未就绪，无法切换加载源');
          return;
        }
        sourceState.switching = true;
        paint();
        try {
          const res = await ctx.bridge.request('shell:setSource', { mode: targetMode });
          if (res && res.ok) {
            sourceState.mode = res.mode || targetMode;
            sourceState.url = res.url || sourceState.url;
            if (ctx.showToast) ctx.showToast('SETTINGS // 正在切换至' + (sourceState.mode === 'local' ? '本地' : '远程') + '加载源…');
          } else {
            sourceState.switching = false;
            paint();
            if (ctx.showToast) ctx.showToast('SETTINGS // ' + ((res && res.error) || '当前远程壳不支持切换加载源，请更新远程壳脚本'));
          }
        } catch (err) {
          sourceState.switching = false;
          paint();
          if (ctx.showToast) ctx.showToast('SETTINGS // 切换失败：' + (err && err.message ? err.message : '请更新远程壳脚本'));
        }
      }

      const remoteBtn = document.getElementById('v-src-remote');
      const localBtn = document.getElementById('v-src-local');
      if (remoteBtn) remoteBtn.onclick = () => switchSource('remote');
      if (localBtn) localBtn.onclick = () => switchSource('local');
    }

    paint();
    if (ctx && ctx.bridge && typeof ctx.bridge.request === 'function') {
      ctx.bridge.request('shell:getSource', {}).then((res) => {
        if (!res || !res.ok) return;
        sourceState.mode = res.mode === 'local' ? 'local' : 'remote';
        if (res.url) sourceState.url = res.url;
        sourceState.supported = res.supported !== false;
        if (document.getElementById('v-src-remote')) paint();
      }).catch(() => {});
    }
  }

  window.LPHudViews = { renderMode, renderPreset, renderSystem, renderDisplay, renderPrompts, renderSettings, getModeState: loadModeState, esc };
})();
