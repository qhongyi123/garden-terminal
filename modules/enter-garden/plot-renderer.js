(function () {
  'use strict';

  const STORAGE_KEY = 'garden_eg_plot_ui_v2';
  const DEFAULTS = {
    theme: 'sprout',
    width: 700,
    fontSize: 16,
    fontFamily: "'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', sans-serif",
    textEffect: 'none',
    highlightNames: true,
    highlightQuotes: true
  };

  const TEXT_EFFECTS = {
    none: 'none',
    shadow: '2px 2px 4px rgba(109, 93, 110, 0.28)',
    outline: '-1px -1px 0 #fff, 1px -1px 0 #fff, -1px 1px 0 #fff, 1px 1px 0 #fff, 2px 2px 3px rgba(0,0,0,0.12)',
    glow: '0 0 6px rgba(255, 133, 162, 0.55)',
    letterpress: '1px 1px 1px #fff, -1px -1px 1px rgba(0,0,0,0.12)'
  };

  const NAME_COLOR_MAP = {
    '彩花': 'h-lgreen', '白雪': 'h-lblue', '星宫葵': 'h-lblue', '葵': 'h-lblue',
    '社沫爱': 'h-lpink', '星宫琉璃': 'h-lpink', '琉璃': 'h-lpink', '星宫杏': 'h-lpink',
    '杏': 'h-lpink', '千奈': 'h-purple', '夜樱优香': 'h-purple', '优香': 'h-purple',
    '夜央悠': 'h-purple', '夜央伶': 'h-purple', '星宫茜': 'h-purple', '茜': 'h-purple',
    '桔梗': 'h-lgrey', '焰': 'h-red', '黑蔷薇': 'h-black', '星宫绫香': 'h-black',
    '绫香': 'h-black', '圣母系统': 'h-white', '玛利亚': 'h-white'
  };

  const NAMES_PATTERN = Object.keys(NAME_COLOR_MAP).sort((a, b) => b.length - a.length).join('|');
  const NAME_RE = new RegExp('(' + NAMES_PATTERN + ')', 'g');
  const QY_STRUCT_RE = /(?:<qy>)?[\s\n]*(?:日期[:：]([^\n\r]*?)[\s\n]*)?地点[:：]([^\n\r]*?)[\s\n]*(?:日期[:：]([^\n\r]*?)[\s\n]*)?时间[:：]([^\n\r]*?)[\s\n]*天气[:：]([^\n\r]*?)[\s\n]+(?:正文[:：]\s*)?([\s\S]*?)(?:[\s\n]*<\/qy>|$)/i;

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Object.assign({}, DEFAULTS, JSON.parse(raw));
    } catch (_) {}
    return Object.assign({}, DEFAULTS);
  }

  function saveSettings(next) {
    const merged = Object.assign({}, DEFAULTS, next || {});
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); } catch (_) {}
    return merged;
  }

  function resetSettings() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    return Object.assign({}, DEFAULTS);
  }

  function highlightNames(text) {
    return text.replace(NAME_RE, (m) => '<span class="' + NAME_COLOR_MAP[m] + '">' + m + '</span>');
  }

  function parseMarkdown(text, opts) {
    if (!text) return '';
    const cfg = opts || loadSettings();
    let html = String(text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/~~(.*?)~~/g, '<del>$1</del>')
      .replace(/`(.*?)`/g, '<code>$1</code>');

    const quotePlaceholders = [];

    if (cfg.highlightQuotes) {
      const qRe = /(“[\s\S]*?”)|("[\s\S]*?")/g;
      html = html.replace(qRe, (match) => {
        let inner = match.slice(1, -1);
        if (cfg.highlightNames) inner = highlightNames(inner);
        const wrapped = '<span class="quote-highlight">' + match.charAt(0) + inner + match.charAt(match.length - 1) + '</span>';
        quotePlaceholders.push(wrapped);
        return '__QUOTE_PH_' + (quotePlaceholders.length - 1) + '__';
      });
    }

    if (cfg.highlightNames) html = highlightNames(html);

    if (quotePlaceholders.length) {
      html = html.replace(/__QUOTE_PH_(\d+)__/g, (_, idx) => quotePlaceholders[Number(idx)] || '');
    }
    return html;
  }

  function extractPlotParts(rawText) {
    let src = String(rawText || '').trim();
    const qyExact = src.match(/<qy\b[^>]*>([\s\S]*?)<\/qy>/i);
    if (qyExact) {
      src = qyExact[1].trim();
    } else {
      // Defensive cleanup in case an older host shell stripped <qy> tags
      src = src
        .replace(/\n*\s*(?:【时空与在场】|【本轮事件链】|【当前状态快照】|【定格与伏笔】|CAT\s*ORACLE|请选择回应喵|小猫之神的悄悄话|剧情小总结)[\s\S]*$/i, '')
        .replace(/\n*\s*(?:01|1[\.、])\s*[😈🥰🥵🌸✨][\s\S]*$/i, '')
        .trim();
    }
    const m = src.match(QY_STRUCT_RE);
    if (m) {
      return {
        isStructured: true,
        date: (m[1] || m[3] || '').trim(),
        location: (m[2] || '').trim(),
        time: (m[4] || '').trim(),
        weather: (m[5] || '').trim(),
        body: (m[6] || '').trim()
      };
    }
    const stripped = src.replace(/^<qy\b[^>]*>|<\/qy>$/gi, '').trim();
    return { isStructured: false, date: '', location: '', time: '', weather: '', body: stripped };
  }

  function renderAiMessageHtml(rawText, settings) {
    const cfg = settings || loadSettings();
    const parts = extractPlotParts(rawText);
    const bodyHtml = parseMarkdown(parts.body, cfg);
    if (!parts.isStructured) {
      return '<div class="eg-plot-card"><div class="eg-plot-inner"><div class="eg-plot-text">' + bodyHtml + '</div></div></div>';
    }
    return '<div class="eg-plot-card"><div class="eg-plot-inner">' +
      '<div class="eg-plot-hdr">' +
        (parts.date ? '<div class="eg-plot-meta"><span class="label">📅 日期:</span><span class="value">' + esc(parts.date) + '</span></div>' : '') +
        '<div class="eg-plot-meta"><span class="label">📍 地点:</span><span class="value">' + esc(parts.location) + '</span></div>' +
        '<div class="eg-plot-meta"><span class="label">🕒 时间:</span><span class="value">' + esc(parts.time) + '</span></div>' +
        '<div class="eg-plot-meta"><span class="label">☁️ 天气:</span><span class="value">' + esc(parts.weather) + '</span></div>' +
      '</div>' +
      '<div class="eg-plot-text">' + bodyHtml + '</div>' +
    '</div></div>';
  }

  function ensureWebFontsLoaded() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('eg-plot-webfonts')) return;
    const link = document.createElement('link');
    link.id = 'eg-plot-webfonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@300;400;500&family=Noto+Serif+SC:wght@400&family=Dancing+Script:wght@400;700&family=ZCOOL+KuaiLe&family=Ma+Shan+Zheng&family=Mochiy+Pop+One&family=Press+Start+2P&family=Permanent+Marker&display=swap';
    document.head.appendChild(link);
  }

  function applySettingsToShell(shellEl, settings, portalEl) {
    ensureWebFontsLoaded();
    const cfg = settings || loadSettings();
    const theme = (cfg.theme === 'scrapbook' || cfg.theme === 'minimal' || cfg.theme === 'dreamy') ? cfg.theme : 'sprout';
    const shadow = TEXT_EFFECTS[cfg.textEffect] || 'none';
    if (shellEl) {
      shellEl.setAttribute('data-plot-theme', theme);
      shellEl.style.setProperty('--plot-max-width', cfg.width + 'px');
      shellEl.style.setProperty('--plot-font-size-base', cfg.fontSize + 'px');
      shellEl.style.setProperty('--plot-font-family', cfg.fontFamily);
      shellEl.style.setProperty('--plot-text-shadow', shadow);
    }
    if (portalEl) {
      portalEl.setAttribute('data-plot-theme', theme);
    }
  }

  window.LPGardenPlotRenderer = {
    DEFAULTS,
    loadSettings,
    saveSettings,
    resetSettings,
    extractPlotParts,
    parseMarkdown,
    renderAiMessageHtml,
    applySettingsToShell
  };
})();
