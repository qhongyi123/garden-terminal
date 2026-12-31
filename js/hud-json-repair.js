(function () {
  'use strict';

  const STRIP_BLOCK_RE = /<(?:think|thinking|thought|reasoning|analysis|konatan_planning~|plan|scratchpad|UpdateVariable|status_current_variable|summary|options|choices)\b[^>]*>[\s\S]*?<\/(?:think|thinking|thought|reasoning|analysis|konatan_planning~|plan|scratchpad|UpdateVariable|status_current_variable|summary|options|choices)>/gi;

  function stripNonJsonWrappers(raw) {
    let s = String(raw == null ? '' : raw).replace(/^\uFEFF/, '');
    s = s.replace(STRIP_BLOCK_RE, '');
    // 处理未闭合的思考标签前缀（如输出了 <think>... 但忘写 </think> 直接跟了 JSON）
    s = s.replace(/<(?:think|thinking|thought|reasoning)\b[^>]*>[\s\S]*?(?=\{\s*"(?:posts|announcements|tasks|videos|topics|profiles|reply|script|moments|people|results|terminalId)")/gi, '');
    return s.trim();
  }

  function decodeHtmlEntities(s) {
    return String(s || '')
      .replace(/&quot;/g, '"')
      .replace(/&#34;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  function repairJsonStrings(str) {
    let out = '';
    let inStr = false;
    let esc = false;
    const len = str.length;
    for (let i = 0; i < len; i++) {
      const ch = str[i];
      if (inStr) {
        if (esc) {
          out += ch;
          esc = false;
          continue;
        }
        if (ch === '\\') {
          out += ch;
          esc = true;
          continue;
        }
        if (ch === '"') {
          // 启发式判断：若引号后面紧跟非空白字符不是 , : } ] 或结尾，则很可能是正文里未转义的半角引号
          let j = i + 1;
          while (j < len && (str[j] === ' ' || str[j] === '\t' || str[j] === '\r' || str[j] === '\n')) j++;
          const next = j < len ? str[j] : '';
          if (next === '' || next === ',' || next === ':' || next === '}' || next === ']') {
            out += '"';
            inStr = false;
          } else {
            out += '\\"';
          }
          continue;
        }
        if (ch === '\n') { out += '\\n'; continue; }
        if (ch === '\r') { out += '\\r'; continue; }
        if (ch === '\t') { out += '\\t'; continue; }
        if (ch.charCodeAt(0) < 0x20) continue;
        out += ch;
      } else {
        // 跳过字符串外的 // 和 /* */ 注释
        if (ch === '/' && i + 1 < len && str[i + 1] === '/') {
          while (i < len && str[i] !== '\n') i++;
          continue;
        }
        if (ch === '/' && i + 1 < len && str[i + 1] === '*') {
          i += 2;
          while (i + 1 < len && !(str[i] === '*' && str[i + 1] === '/')) i++;
          i++;
          continue;
        }
        if (ch === '"') inStr = true;
        out += ch;
      }
    }
    return out.replace(/,\s*([}\]])/g, '$1');
  }

  function closeTruncatedJson(str) {
    let s = repairJsonStrings(String(str || '').trim());
    if (!s) return '';
    let inStr = false;
    let esc = false;
    const stack = [];
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '{') stack.push('}');
      else if (ch === '[') stack.push(']');
      else if ((ch === '}' || ch === ']') && stack.length && stack[stack.length - 1] === ch) {
        stack.pop();
      }
    }
    if (inStr) s += '"';
    s = s.replace(/,\s*$/, '');
    while (stack.length) s += stack.pop();
    return s.replace(/,\s*([}\]])/g, '$1');
  }

  function tryParseOne(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    try {
      const v = JSON.parse(s);
      if (v && typeof v === 'object') return v;
    } catch (_) {}
    try {
      const v = JSON.parse(repairJsonStrings(s));
      if (v && typeof v === 'object') return v;
    } catch (_) {}
    try {
      const v = JSON.parse(closeTruncatedJson(s));
      if (v && typeof v === 'object') return v;
    } catch (_) {}
    return null;
  }

  function extractAllBalancedCandidates(text) {
    const candidates = [];
    const s = String(text || '');
    const len = s.length;
    for (let start = 0; start < len; start++) {
      const openCh = s[start];
      if (openCh !== '{' && openCh !== '[') continue;
      const closeCh = openCh === '{' ? '}' : ']';
      let depth = 0;
      let inStr = false;
      let esc = false;
      let end = -1;
      for (let i = start; i < len; i++) {
        const ch = s[i];
        if (inStr) {
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (ch === '"') inStr = false;
          continue;
        }
        if (ch === '"') inStr = true;
        else if (ch === openCh) depth++;
        else if (ch === closeCh) {
          depth--;
          if (depth === 0) {
            end = i;
            break;
          }
        }
      }
      if (end > start) {
        candidates.push(s.slice(start, end + 1));
        start = end; // 跳过已提取的完整块
      } else if (openCh === '{') {
        // 可能是截断的 JSON 对象，保留到末尾供自动闭合修复
        candidates.push(s.slice(start));
        break;
      }
    }
    return candidates;
  }

  function scoreParsed(obj, preferredKeys) {
    if (!obj || typeof obj !== 'object') return -1;
    let score = Array.isArray(obj) ? 1 : 5;
    if (Array.isArray(preferredKeys) && !Array.isArray(obj)) {
      for (let i = 0; i < preferredKeys.length; i++) {
        if (Object.prototype.hasOwnProperty.call(obj, preferredKeys[i])) score += 20;
      }
    }
    score += Math.min(10, Object.keys(obj).length);
    return score;
  }

  function parseFromText(text, preferredKeys) {
    const cleaned = stripNonJsonWrappers(text);
    if (!cleaned) return null;

    // 1. 直接解析（最常见且最快）
    const direct = tryParseOne(cleaned);
    if (direct && (!preferredKeys || scoreParsed(direct, preferredKeys) >= 20)) return direct;

    const results = [];
    if (direct) results.push(direct);

    // 2. 提取所有 Markdown 代码块 ```json ... ```
    const fenceRe = /```(?:json)?\s*([\s\S]*?)```/gi;
    let m;
    while ((m = fenceRe.exec(cleaned)) !== null) {
      const parsed = tryParseOne(m[1]);
      if (parsed) results.push(parsed);
    }

    // 3. 扫描所有顶层平衡 {...} / [...] 候选（绝不因前缀 [思考] 或 {占位} 提前放弃）
    const candidates = extractAllBalancedCandidates(cleaned);
    for (let i = 0; i < candidates.length; i++) {
      const parsed = tryParseOne(candidates[i]);
      if (parsed) results.push(parsed);
    }

    if (!results.length) return null;
    results.sort((a, b) => scoreParsed(b, preferredKeys) - scoreParsed(a, preferredKeys));
    return results[0];
  }

  function parse(raw, preferredKeys) {
    if (raw && typeof raw === 'object') return raw;
    const text = String(raw == null ? '' : raw);
    if (!text.trim()) return null;
    const first = parseFromText(text, preferredKeys);
    if (first) return first;
    if (/&(?:quot|amp|lt|gt|#34);/i.test(text)) {
      return parseFromText(decodeHtmlEntities(text), preferredKeys);
    }
    return null;
  }

  window.LPHudJsonRepair = {
    stripNonJsonWrappers,
    repairJsonStrings,
    closeTruncatedJson,
    parse
  };
})();
