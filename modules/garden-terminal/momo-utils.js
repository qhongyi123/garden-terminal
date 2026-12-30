(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isImageContent(str) {
    return /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);/i.test(String(str || '').trim());
  }

  const SAFE_COLOR_RE = /^(?:#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\)|red|blue|green|yellow|orange|purple|pink|cyan|white|black|gray|grey|gold|coral|teal|lime|crimson|skyblue|tomato|violet|emerald)$/i;
  const SAFE_SIZE_RE = /^\d{1,2}(?:\.\d{1,2})?(?:px|em|rem|%)$/i;

  function sanitizeInlineStyle(rawStyle) {
    const parts = String(rawStyle || '').split(';');
    const out = [];
    for (let i = 0; i < parts.length; i++) {
      const pair = parts[i].trim();
      if (!pair) continue;
      const sep = pair.indexOf(':');
      if (sep <= 0) continue;
      const prop = pair.slice(0, sep).trim().toLowerCase();
      const val = pair.slice(sep + 1).trim();
      if ((prop === 'color' || prop === 'background-color') && SAFE_COLOR_RE.test(val)) {
        out.push(prop + ':' + val);
      } else if (prop === 'font-size' && SAFE_SIZE_RE.test(val)) {
        out.push('font-size:' + val);
      } else if (prop === 'font-weight' && /^(?:bold|bolder|normal|[1-9]00)$/i.test(val)) {
        out.push('font-weight:' + val);
      } else if (prop === 'font-style' && /^(?:italic|normal)$/i.test(val)) {
        out.push('font-style:' + val);
      } else if (prop === 'text-decoration' && /^(?:underline|line-through|none)$/i.test(val)) {
        out.push('text-decoration:' + val);
      }
    }
    return out.join(';');
  }

  function renderMomoRichText(raw) {
    const src = String(raw == null ? '' : raw);
    if (!src) return '';
    const tokens = [];
    const hold = (ch) => {
      const idx = tokens.length;
      tokens.push(ch);
      return '\u0000ESC' + idx + '\u0000';
    };
    let s = src
      .replace(/\\#/g, () => hold('#'))
      .replace(/\\\*/g, () => hold('*'))
      .replace(/\\~/g, () => hold('~'));

    s = esc(s);

    // Line-level headings (# .. ######)
    s = s
      .replace(/^######\s+(.+)$/gm, '<span class="mt-h mt-h6">$1</span>')
      .replace(/^#####\s+(.+)$/gm, '<span class="mt-h mt-h5">$1</span>')
      .replace(/^####\s+(.+)$/gm, '<span class="mt-h mt-h4">$1</span>')
      .replace(/^###\s+(.+)$/gm, '<span class="mt-h mt-h3">$1</span>')
      .replace(/^##\s+(.+)$/gm, '<span class="mt-h mt-h2">$1</span>')
      .replace(/^#\s+(.+)$/gm, '<span class="mt-h mt-h1">$1</span>');

    // Inline markdown styles
    s = s
      .replace(/\*\*\*([^*\n]+?)\*\*\*/g, '<strong class="mt-bi">$1</strong>')
      .replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
      .replace(/~~([^~\n]+?)~~/g, '<del>$1</del>')
      .replace(/\|\|(.+?)\|\|/g, '<span class="gt-spoiler" data-spoiler="1" title="点击显示/隐藏">$1</span>');

    // Safe whitelisted MomoTalk [color:...;font-size:...](text)
    s = s.replace(/\[([^\]]{1,80})\]\(([^)\n]{1,300})\)/g, (_m, styleExpr, innerText) => {
      const safeCss = sanitizeInlineStyle(styleExpr);
      if (!safeCss) return innerText;
      return '<span style="' + esc(safeCss) + '">' + innerText + '</span>';
    });

    s = s.replace(/\n/g, '<br>');
    for (let i = 0; i < tokens.length; i++) {
      s = s.split('\u0000ESC' + i + '\u0000').join(esc(tokens[i]));
    }
    return s;
  }

  function makeStickerSvg(label, kaomoji, bg, accent) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">' +
      '<rect x="6" y="6" width="132" height="132" rx="22" fill="' + bg + '" stroke="' + accent + '" stroke-width="4"/>' +
      '<rect x="14" y="14" width="116" height="116" rx="16" fill="none" stroke="' + accent + '" stroke-opacity="0.28" stroke-dasharray="6 4" stroke-width="2"/>' +
      '<text x="72" y="70" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="800" fill="' + accent + '">' + esc(kaomoji) + '</text>' +
      '<rect x="26" y="92" width="92" height="26" rx="13" fill="' + accent + '"/>' +
      '<text x="72" y="110" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="800" fill="#121619">' + esc(label) + '</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  const BUILTIN_STICKERS = [
    { id: 'stk-happy', label: '开心', caption: '写着“开心”与(≧▽≦)笑脸的贴图', meaning: '表达非常开心、愉快或赞同', src: makeStickerSvg('开心', '(≧▽≦)', '#1b2421', '#10e08f') },
    { id: 'stk-ok', label: '收到', caption: '写着“收到！”与握拳颜文字的贴图', meaning: '表示明白、收到指令或立刻去办', src: makeStickerSvg('收到！', '(•̀ᴗ•́)و', '#1a2229', '#4cc9f0') },
    { id: 'stk-slack', label: '摸鱼', caption: '写着“摸鱼中”与闭眼放松表情的贴图', meaning: '表示正在偷懒休息、放空摸鱼', src: makeStickerSvg('摸鱼中', '(˘ω˘)', '#22211a', '#ffea00') },
    { id: 'stk-salute', label: '敬礼', caption: '写着“执勤敬礼”与敬礼颜文字的贴图', meaning: '表示认真履职、向对方致意或服从安排', src: makeStickerSvg('执勤敬礼', '(｀･ω･´)ゞ', '#182420', '#2ee6a6') },
    { id: 'stk-huh', label: '疑惑', caption: '写着“嗯？？”与歪头问号表情的贴图', meaning: '表示疑惑、不解或对对方的话感到意外', src: makeStickerSvg('嗯？？', '(・_・?)', '#231e28', '#c77dff') },
    { id: 'stk-shock', label: '惊吓', caption: '写着“震撼！”与目瞪口呆表情的贴图', meaning: '表示大吃一惊、震惊或难以置信', src: makeStickerSvg('震撼！', 'Σ(°△°|||)', '#2a1a1d', '#ff6b81') },
    { id: 'stk-heart', label: '比心', caption: '写着“贴贴”与张开双臂求抱表情的贴图', meaning: '表达亲近、撒娇、喜欢或想贴贴', src: makeStickerSvg('贴贴', '(づ￣3￣)づ', '#2b1b24', '#fb91a3') },
    { id: 'stk-sleepy', label: '困倦', caption: '写着“好困…”与打盹zzZ表情的贴图', meaning: '表示很困、疲惫或准备睡觉了', src: makeStickerSvg('好困…', '(－_－)zzZ', '#1b2029', '#8ecae6') },
    { id: 'stk-angry', label: '生气', caption: '写着“哼！”与鼓气皱眉表情的贴图', meaning: '表示生气、不满或赌气抗议', src: makeStickerSvg('哼！', '(╬ಠ益ಠ)', '#2b1818', '#ff4d6d') },
    { id: 'stk-good', label: '点赞', caption: '写着“太强了”与竖起大拇指的贴图', meaning: '表示夸奖、佩服或给对方点赞', src: makeStickerSvg('太强了', '(bﾟ▽ﾟ)b', '#1b271e', '#80ed99') },
    { id: 'stk-cry', label: '哭哭', caption: '写着“呜呜”与流泪表情(T_T)的贴图', meaning: '表示委屈、难过或装可怜求安慰', src: makeStickerSvg('呜呜', '(T_T)', '#1a222b', '#72efdd') },
    { id: 'stk-melon', label: '吃瓜', caption: '写着“吃瓜”与看热闹表情的贴图', meaning: '表示围观吃瓜、八卦好奇', src: makeStickerSvg('吃瓜', '(・∀・)ノ', '#262418', '#ffd166') },
    { id: 'stk-alert', label: '警告', caption: '写着“注意！”与警示三角标志的贴图', meaning: '提醒对方注意安全、提高警惕或事态紧急', src: makeStickerSvg('注意！', '▲(!)▲', '#2c1719', '#ff595e') },
    { id: 'stk-checkin', label: '打卡', caption: '写着“打卡 ✓ DONE”的完成贴图', meaning: '表示任务已完成、顺利打卡报备', src: makeStickerSvg('打卡', '✓ DONE', '#162520', '#06d6a0') },
    { id: 'stk-cheers', label: '干杯', caption: '写着“干杯~”与欢呼表情的贴图', meaning: '表示庆祝、邀约小酌或愉快道贺', src: makeStickerSvg('干杯~', '(*^▽^*)', '#29201a', '#ffb703') },
    { id: 'stk-pat', label: '摸头', caption: '写着“乖乖”与温柔微笑表情的贴图', meaning: '表示安抚、夸奖对方乖巧或宠溺摸头', src: makeStickerSvg('乖乖', '(｡•̀ᴗ-)✧', '#281d25', '#ff99ac') }
  ];

  function compressImageDataUrl(rawUrl, maxSize, quality) {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const cap = Math.max(64, Number(maxSize) || 512);
          let w = img.naturalWidth || img.width || cap;
          let h = img.naturalHeight || img.height || cap;
          if (w > cap || h > cap) {
            if (w >= h) { h = Math.max(1, Math.round(h * (cap / w))); w = cap; }
            else { w = Math.max(1, Math.round(w * (cap / h))); h = cap; }
          }
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          const ctx = cv.getContext('2d');
          if (!ctx) { resolve(rawUrl); return; }
          ctx.drawImage(img, 0, 0, w, h);
          const out = cv.toDataURL('image/webp', quality || 0.82);
          resolve(out && out.length < rawUrl.length ? out : rawUrl);
        } catch (_) {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  function pickLocalImage(opts) {
    const cfg = opts || {};
    const maxSize = Number(cfg.maxSize) || 512;
    const maxBytes = Number(cfg.maxBytes) || 1048576;
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = () => {
        const file = input.files && input.files[0];
        if (!file) { resolve(null); return; }
        if (file.size > maxBytes * 4) {
          reject(new Error('图片过大（请控制在 4MB 以内）'));
          return;
        }
        const reader = new FileReader();
        reader.onload = async () => {
          const raw = String(reader.result || '');
          if (!raw) { resolve(null); return; }
          const compressed = await compressImageDataUrl(raw, maxSize, cfg.quality || 0.82);
          resolve(compressed);
        };
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }

  // --- MomoTalk Talk-Flow State Helpers ---
  function isSameChar(a, b) {
    if (!a || !b) return false;
    if (a.type !== b.type) return false;
    return a.Name === b.Name && a.Avatar === b.Avatar;
  }

  function recalcAllFlags(list) {
    const arr = Array.isArray(list) ? list : [];
    for (let i = 0; i < arr.length; i++) {
      const cur = arr[i];
      if (!cur || cur.type > 1) continue;
      if (i === 0 || !isSameChar(arr[i - 1], cur)) {
        cur.flag = 2;
      } else if (cur.flag === 2) {
        cur.flag = 0;
      }
    }
    return arr;
  }

  function pushTalk(list, talk) {
    const arr = Array.isArray(list) ? list : [];
    const last = arr.length ? arr[arr.length - 1] : null;
    const item = Object.assign({}, talk);
    if (item.type <= 1) {
      if (!last || !isSameChar(last, item)) item.flag = 2;
      else if (item.flag === 2 || item.flag == null) item.flag = 0;
    } else {
      item.flag = 2;
    }
    arr.push(item);
    return arr;
  }

  function insertTalkAfterId(list, afterId, talk) {
    const arr = Array.isArray(list) ? list : [];
    const idx = arr.findIndex((t) => t && t.Id === afterId);
    if (idx < 0) return pushTalk(arr, talk);
    const item = Object.assign({}, talk);
    arr.splice(idx + 1, 0, item);
    recalcAllFlags(arr);
    return arr;
  }

  function deleteTalkById(list, id) {
    const arr = Array.isArray(list) ? list : [];
    const idx = arr.findIndex((t) => t && t.Id === id);
    if (idx >= 0) {
      arr.splice(idx, 1);
      recalcAllFlags(arr);
    }
    return arr;
  }

  function moveTalkIndex(list, fromIdx, toIdx) {
    const arr = Array.isArray(list) ? list : [];
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= arr.length || toIdx >= arr.length || fromIdx === toIdx) return arr;
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    recalcAllFlags(arr);
    return arr;
  }

  function toggleSplitFlag(list, id) {
    const arr = Array.isArray(list) ? list : [];
    const idx = arr.findIndex((t) => t && t.Id === id);
    if (idx <= 0) return arr;
    const cur = arr[idx];
    if (cur && cur.type <= 1 && isSameChar(arr[idx - 1], cur)) {
      cur.flag = cur.flag === 0 ? 1 : 0;
    }
    return arr;
  }

  function createHistoryStack(maxLen) {
    const cap = Math.max(10, Number(maxLen) || 50);
    let stack = [];
    let cursor = -1;
    const clone = (v) => JSON.parse(JSON.stringify(v || []));
    return {
      reset(initial) {
        stack = [clone(initial)];
        cursor = 0;
      },
      push(state) {
        const snap = JSON.stringify(state || []);
        if (cursor >= 0 && JSON.stringify(stack[cursor]) === snap) return;
        stack = stack.slice(0, cursor + 1);
        stack.push(JSON.parse(snap));
        if (stack.length > cap) stack.shift();
        cursor = stack.length - 1;
      },
      canUndo: () => cursor > 0,
      canRedo: () => cursor >= 0 && cursor < stack.length - 1,
      undo() {
        if (cursor <= 0) return null;
        cursor -= 1;
        return clone(stack[cursor]);
      },
      redo() {
        if (cursor < 0 || cursor >= stack.length - 1) return null;
        cursor += 1;
        return clone(stack[cursor]);
      }
    };
  }

  // --- Share Card PNG Payload Codec ---
  const SHARE_MARKER = '\nGardenStudio.json';

  function encodeShareCardPayload(pngBytes, talks) {
    const base = pngBytes instanceof Uint8Array ? pngBytes : new Uint8Array(pngBytes || []);
    const payloadBytes = new TextEncoder().encode(SHARE_MARKER + JSON.stringify(Array.isArray(talks) ? talks : []));
    const combined = new Uint8Array(base.byteLength + payloadBytes.byteLength);
    combined.set(base, 0);
    combined.set(payloadBytes, base.byteLength);
    return combined;
  }

  function decodeShareCardPayload(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer || []);
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    for (const marker of ['GardenStudio.json', 'Momotalk.json']) {
      const markerIdx = text.lastIndexOf(marker);
      if (markerIdx >= 0) {
        const jsonStr = text.slice(markerIdx + marker.length).trim();
        const parsed = JSON.parse(jsonStr);
        if (Array.isArray(parsed)) return parsed;
      }
    }
    const trimmed = text.trim();
    if (trimmed.startsWith('[')) {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
    }
    if (trimmed.startsWith('{')) {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed.talkHistory)) return parsed.talkHistory;
      if (Array.isArray(parsed.talks)) return parsed.talks;
    }
    throw new Error('无效的 Garden 分享卡或对话文件');
  }

  // --- Pure Canvas Long-Image & Share-Card PNG Exporters ---
  function stripMdForCanvas(text) {
    return String(text || '')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/~~([^~]+)~~/g, '$1')
      .replace(/\[[^\]]+\]\(([^)]+)\)/g, '$1')
      .replace(/\|\|(.+?)\|\|/g, '[$1]');
  }

  function wrapCanvasLines(ctx, text, maxW) {
    const lines = [];
    const paras = String(text || '').split('\n');
    for (let p = 0; p < paras.length; p++) {
      const raw = paras[p];
      if (!raw) { lines.push(''); continue; }
      let cur = '';
      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        const test = cur + ch;
        if (ctx.measureText(test).width > maxW && cur) {
          lines.push(cur);
          cur = ch;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
    }
    return lines.length ? lines : [''];
  }

  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src || typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  async function exportTalksToPng(talks, opts) {
    const cfg = opts || {};
    const theme = cfg.theme || 'garden';
    const title = cfg.title || 'GARDEN STUDIO';
    const list = Array.isArray(talks) ? talks : [];
    const palette = theme === 'yuzutalk'
      ? { bg: '#fff7e1', header: '#fb91a3', headerText: '#ffffff', peerBg: '#4d5a68', peerTxt: '#ffffff', userBg: '#4a8ac6', userTxt: '#ffffff', nameTxt: '#4c5b70', sysBg: '#e2e6ea', sysTxt: '#4c5b70', storyBg: '#ffedf0', storyBorder: '#ff8da1', storyBtn: '#fb91a3', choiceBg: '#f3f7fa', choiceBorder: '#cde0ee', choiceBtn: '#ffffff', choiceTxt: '#3a4654' }
      : (theme === 'garden'
        ? { bg: '#101417', header: '#16211d', headerText: '#10e08f', peerBg: '#22282d', peerTxt: '#eef2ef', userBg: '#12382b', userTxt: '#e9fff6', nameTxt: '#9fb4aa', sysBg: '#1b2024', sysTxt: '#9fb4aa', storyBg: '#1c2422', storyBorder: '#10e08f', storyBtn: '#10e08f', choiceBg: '#171d21', choiceBorder: '#2a3c35', choiceBtn: '#212a30', choiceTxt: '#eef2ef' }
        : { bg: '#ffffff', header: '#fb91a3', headerText: '#ffffff', peerBg: '#4d5a68', peerTxt: '#ffffff', userBg: '#4a8ac6', userTxt: '#ffffff', nameTxt: '#4c5b70', sysBg: '#dce5ec', sysTxt: '#4c5b70', storyBg: '#ffedf0', storyBorder: '#ffb6c1', storyBtn: '#fb91a3', choiceBg: '#f3f7fa', choiceBorder: '#d7e3ec', choiceBtn: '#ffffff', choiceTxt: '#3a4654' });

    const W = 520;
    const dpr = 2;
    const measureCv = document.createElement('canvas');
    const mctx = measureCv.getContext('2d');
    mctx.font = '14px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';

    const imgCache = new Map();
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.Avatar && !imgCache.has(t.Avatar)) imgCache.set(t.Avatar, await loadImg(t.Avatar));
      if (isImageContent(t.content) && !imgCache.has(t.content)) imgCache.set(t.content, await loadImg(t.content));
    }

    const blocks = [];
    let totalH = 56 + 20;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      const showHead = t.type === 0 && (t.flag > 0 || i === 0);
      if (t.type === 4) {
        const lines = wrapCanvasLines(mctx, stripMdForCanvas(t.content), W - 90);
        const h = lines.length * 18 + 16;
        blocks.push({ t, kind: 'sys', lines, h, y: totalH });
        totalH += h + 10;
      } else if (t.type === 2) {
        const lines = wrapCanvasLines(mctx, stripMdForCanvas(t.content), W - 120);
        const h = 34 + lines.length * 20 + 24;
        blocks.push({ t, kind: 'story', lines, h, y: totalH });
        totalH += h + 12;
      } else if (t.type === 3) {
        const choices = String(t.content || '').split('\n').filter((x) => x.trim());
        const h = 34 + Math.max(1, choices.length) * 34 + 14;
        blocks.push({ t, kind: 'choice', choices: choices.length ? choices : ['...'], h, y: totalH });
        totalH += h + 12;
      } else if (isImageContent(t.content)) {
        const img = imgCache.get(t.content);
        let iw = 160;
        let ih = 120;
        if (img && img.width && img.height) {
          const r = Math.min(200 / img.width, 180 / img.height, 1);
          iw = Math.max(48, Math.round(img.width * r));
          ih = Math.max(48, Math.round(img.height * r));
        }
        const h = (showHead ? 20 : 0) + ih + 8;
        blocks.push({ t, kind: 'img', img, iw, ih, showHead, h, y: totalH });
        totalH += h + 8;
      } else {
        const lines = wrapCanvasLines(mctx, stripMdForCanvas(t.content), 310);
        const maxLineW = lines.reduce((acc, ln) => Math.max(acc, mctx.measureText(ln).width), 28);
        const bw = Math.min(334, Math.ceil(maxLineW) + 24);
        const bh = lines.length * 20 + 16;
        const h = (showHead ? 20 : 0) + bh;
        blocks.push({ t, kind: 'text', lines, bw, bh, showHead, h, y: totalH });
        totalH += h + 8;
      }
    }
    totalH = Math.max(180, totalH + 16);

    const cv = document.createElement('canvas');
    cv.width = W * dpr;
    cv.height = totalH * dpr;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W, totalH);

    // Header
    ctx.fillStyle = palette.header;
    ctx.fillRect(0, 0, W, 44);
    ctx.fillStyle = palette.headerText;
    ctx.font = 'bold 15px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(title, 16, 27);
    ctx.font = '11px monospace';
    ctx.fillText(list.length + ' MSGS', W - 76, 26);

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const t = b.t;
      if (b.kind === 'sys') {
        roundRectPath(ctx, 40, b.y, W - 80, b.h, 8);
        ctx.fillStyle = palette.sysBg;
        ctx.fill();
        ctx.fillStyle = palette.sysTxt;
        ctx.font = '12px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        b.lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, b.y + 18 + idx * 18));
        ctx.textAlign = 'left';
      } else if (b.kind === 'story') {
        roundRectPath(ctx, 46, b.y, W - 92, b.h, 10);
        ctx.fillStyle = palette.storyBg;
        ctx.fill();
        ctx.strokeStyle = palette.storyBorder;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = palette.storyBtn;
        ctx.font = 'bold 12px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText('♥ ' + (t.Name || '羁绊剧情'), 60, b.y + 22);
        roundRectPath(ctx, 60, b.y + 32, W - 120, b.h - 44, 7);
        ctx.fillStyle = palette.storyBtn;
        ctx.fill();
        ctx.fillStyle = theme === 'garden' ? '#101417' : '#ffffff';
        ctx.font = 'bold 13px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
        b.lines.forEach((ln, idx) => ctx.fillText(ln, 72, b.y + 52 + idx * 20));
      } else if (b.kind === 'choice') {
        roundRectPath(ctx, 46, b.y, W - 92, b.h, 10);
        ctx.fillStyle = palette.choiceBg;
        ctx.fill();
        ctx.strokeStyle = palette.choiceBorder;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = palette.nameTxt;
        ctx.font = 'bold 12px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
        ctx.fillText('☰ ' + (t.Name || '回复'), 60, b.y + 22);
        b.choices.forEach((ch, idx) => {
          const cy = b.y + 32 + idx * 34;
          roundRectPath(ctx, 60, cy, W - 120, 28, 6);
          ctx.fillStyle = palette.choiceBtn;
          ctx.fill();
          ctx.strokeStyle = palette.choiceBorder;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = palette.choiceTxt;
          ctx.font = '13px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
          ctx.fillText(ch.slice(0, 42), 72, cy + 19);
        });
      } else {
        const isUser = t.type === 1;
        let topY = b.y;
        if (!isUser && b.showHead) {
          const avImg = imgCache.get(t.Avatar);
          ctx.save();
          roundRectPath(ctx, 16, b.y, 40, 40, 20);
          ctx.clip();
          if (avImg) {
            ctx.drawImage(avImg, 16, b.y, 40, 40);
          } else {
            ctx.fillStyle = '#2a333c';
            ctx.fillRect(16, b.y, 40, 40);
          }
          ctx.restore();
          ctx.fillStyle = palette.nameTxt;
          ctx.font = 'bold 12px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
          ctx.fillText(t.Name || '角色', 66, b.y + 14);
          topY += 20;
        }
        if (b.kind === 'img') {
          const ix = isUser ? (W - 16 - b.iw) : 66;
          if (b.img) {
            ctx.save();
            roundRectPath(ctx, ix, topY, b.iw, b.ih, 8);
            ctx.clip();
            ctx.drawImage(b.img, ix, topY, b.iw, b.ih);
            ctx.restore();
          }
        } else {
          const bx = isUser ? (W - 16 - b.bw) : 66;
          roundRectPath(ctx, bx, topY, b.bw, b.bh, 9);
          ctx.fillStyle = isUser ? palette.userBg : palette.peerBg;
          ctx.fill();
          ctx.fillStyle = isUser ? palette.userTxt : palette.peerTxt;
          ctx.font = '14px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
          b.lines.forEach((ln, idx) => ctx.fillText(ln, bx + 12, topY + 21 + idx * 20));
        }
      }
    }

    const url = cv.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = (cfg.filename || ('GardenStudio-' + Date.now())) + '.png';
    a.click();
    return url;
  }

  async function exportShareCardPng(talks, opts) {
    const cfg = opts || {};
    const list = Array.isArray(talks) ? talks : [];
    const cv = document.createElement('canvas');
    cv.width = 420;
    cv.height = 220;
    const ctx = cv.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 420, 220);
    grad.addColorStop(0, '#141a1d');
    grad.addColorStop(1, '#1c2b26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 420, 220);
    ctx.strokeStyle = '#10e08f';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 400, 200);
    ctx.fillStyle = '#fb91a3';
    ctx.fillRect(24, 26, 6, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Segoe UI","PingFang SC",sans-serif';
    ctx.fillText(cfg.title || 'GARDEN STUDIO SHARE CARD', 40, 46);
    ctx.fillStyle = '#10e08f';
    ctx.font = '12px monospace';
    ctx.fillText('PLAYABLE STORY CARD // ' + list.length + ' MESSAGES', 40, 66);
    const preview = list.slice(0, 3).map((t) => (t.Name || '角色') + ': ' + (isImageContent(t.content) ? '[图片]' : stripMdForCanvas(t.content).slice(0, 24)));
    ctx.fillStyle = '#d4e2dc';
    ctx.font = '13px "Segoe UI","PingFang SC",sans-serif';
    preview.forEach((ln, idx) => ctx.fillText(ln, 30, 106 + idx * 24));
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '11px monospace';
    ctx.fillText('导入此 PNG 至花园终端剧场即可动画回放', 30, 194);

    const blob = await new Promise((resolve) => cv.toBlob(resolve, 'image/png'));
    const buf = await blob.arrayBuffer();
    const combined = encodeShareCardPayload(new Uint8Array(buf), list);
    const outBlob = new Blob([combined], { type: 'image/png' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(outBlob);
    a.download = 'Garden-shared-card-' + Date.now() + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    return combined;
  }

  function importShareCardFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) { reject(new Error('未选择文件')); return; }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const talks = decodeShareCardPayload(reader.result);
          resolve(talks);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('读取文件失败'));
      reader.readAsArrayBuffer(file);
    });
  }

  window.LPMomoUtils = {
    esc,
    isImageContent,
    sanitizeInlineStyle,
    renderMomoRichText,
    BUILTIN_STICKERS,
    pickLocalImage,
    isSameChar,
    recalcAllFlags,
    pushTalk,
    insertTalkAfterId,
    deleteTalkById,
    moveTalkIndex,
    toggleSplitFlag,
    createHistoryStack,
    encodeShareCardPayload,
    decodeShareCardPayload,
    exportTalksToPng,
    exportShareCardPng,
    importShareCardFile
  };
})();
