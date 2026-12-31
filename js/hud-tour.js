(function () {
  'use strict';

  // 独立于聊天存档。存档切换、清档与导入都不应覆盖「不再出现」。
  const KEY = 'garden_mod_hud_tour_v1';
  const GATE = 'eg:open';
  const steps = [
    {
      section: 'mode', title: 'Mode · 世界书',
      text: '欢迎报到，巡防官！点高亮的 Mode，能调整世界书的主题、文风和变量开关。设置好或想沿用默认值，就点「下一步」。',
      detail: '选项会同步到《花园巡防官》世界书。保留默认设置也可以，准备好就点「下一步」。'
    },
    {
      section: 'preset', title: 'Preset · 预设',
      text: '预设会影响回复的写法。点开 Preset，可以沿用酒馆预设，也可以给小手机单独选一套。',
      detail: '想沿用原来的设置，就选「跟随酒馆」。选「独立预设」后，可以在下方导入、编辑和启用预设。'
    },
    {
      section: 'prompts', title: 'Prompts · 提示词',
      text: '想知道小手机发给模型的内容？点开 Prompts，可以查看请求、回复和运行日志。',
      detail: '展开一条请求就能查看详情。还没发送过请求时，列表可能是空的，稍后再来看就好。'
    },
    {
      section: 'system', title: 'System · API 配置',
      text: '点开 System，选择跟随酒馆的 API 或使用独立 API。主题和存档也在这里管理。',
      detail: '可以直接选「跟随酒馆」。使用独立 API 时，填好配置后请点「保存设置」。'
    },
    { id: 'apps', title: '应用区' },
    {
      id: 'gate', title: '进入花园',
      text: '点亮起的「进入花园」，我带你认一认开局和对话的两个入口。'
    },
    { id: 'opening', title: '选择开局' },
    { id: 'chat', title: '继续对话' }
  ];

  const gateIndex = steps.findIndex(step => step.id === 'gate');

  // 宿主的 openingFingerprint 也会随地点、任务变化。优先用稳定的开场预览，
  // 只保留区分开局的标记，不把正文或提示词写入引导记录。
  function openingId(snapshot) {
    const preview = String(snapshot.openingPreview || '').trim();
    let mark = snapshot.openingFingerprint || '';
    if (preview) {
      let code = 0;
      for (const ch of preview) code = (Math.imul(code, 31) + ch.codePointAt(0)) >>> 0;
      mark = 'intro-' + code.toString(36);
    }
    return JSON.stringify([snapshot.chatId, mark]);
  }

  function createProgress(bridge, showToast) {
    const completed = new Set();
    let muted = false;
    let reading;
    let writing = Promise.resolve();
    function merge(raw) {
      if (!raw) return;
      try {
        const data = JSON.parse(raw);
        if (data.muted === true) muted = true;
        if (Array.isArray(data.completed)) data.completed.forEach(id => completed.add(id));
      } catch (_) {}
    }
    async function load() {
      try { merge(localStorage.getItem(KEY)); } catch (_) {}
      try { merge((await bridge.request('storage:get', { key: KEY }))?.value); } catch (_) {}
    }
    return {
      async shouldStart(id) {
        if (!reading) reading = load();
        await reading;
        return !muted && !completed.has(id);
      },
      finish(id, never) {
        if (never) muted = true;
        if (id) completed.add(id);
        const value = JSON.stringify({ muted, completed: [...completed] });
        let local = false;
        try { localStorage.setItem(KEY, value); local = true; } catch (_) {}
        writing = writing.then(async () => {
          try {
            const result = await bridge.request('storage:set', { key: KEY, value });
            if (result?.ok) return;
          } catch (_) {}
          if (!local) showToast('无法保存引导偏好，本次打开期间仍然有效。');
        });
        return writing;
      }
    };
  }

  const markup =
    '<div class="et-shield"></div><div class="et-target"></div>' +
    '<svg class="et-link" aria-hidden="true"><path/><circle r="3"/></svg>' +
    '<section class="et-card" role="dialog" aria-labelledby="et-title" aria-describedby="et-copy">' +
      '<header class="et-head">' +
        '<svg class="et-flower" viewBox="0 0 36 36" aria-hidden="true">' +
          '<path d="M18 17C5 12 12 3 18 1c6 2 13 11 0 16ZM19 18C24 5 33 12 35 18c-2 6-11 13-16 0ZM18 19C31 24 24 33 18 35c-6-2-13-11 0-16ZM17 18C12 31 3 24 1 18c2-6 11-13 16 0Z"/>' +
          '<path class="et-star" d="M18 10l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>' +
        '</svg><strong>圣母小助手</strong><span class="et-count"></span>' +
        '<button type="button" data-tour="skip">跳过引导</button>' +
      '</header>' +
      '<div class="et-progress" aria-hidden="true">' + '<i></i>'.repeat(steps.length) + '</div>' +
      '<div class="et-content" aria-live="polite" aria-atomic="true"><h2 id="et-title"></h2><p id="et-copy"></p></div>' +
      '<footer class="et-actions">' +
        '<button type="button" data-tour="back">上一步</button>' +
        '<button type="button" data-tour="never" title="以后切换新开局也不再自动提示">不再出现新手引导</button>' +
        '<button type="button" data-tour="next"></button>' +
      '</footer>' +
    '</section>';

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const $ = s => document.querySelector(s);

  // 横屏轮盘有三份循环副本，只标记可见的那一份。
  function gardenTile() {
    const wheel = $('#ef-right-wheel');
    const frame = wheel.getBoundingClientRect();
    const tiles = Array.from(wheel.querySelectorAll('[data-app="' + GATE + '"]'));
    const visible = tiles.find(tile => {
      const r = tile.getBoundingClientRect();
      return r.top >= frame.top - 3 && r.bottom <= frame.bottom + 3;
    });
    if (visible) return visible;
    if (!tiles.length) {
      // 竖屏停在后续分页时，先回到含「进入花园」的第一页。
      wheel.parentElement.querySelector('#ef-wheel-prev:not(:disabled)')?.click();
      return wheel;
    }
    const tile = tiles[Math.floor(tiles.length / 2)];
    if (wheel.dataset.loopHeight) wheel.scrollTop = Number(wheel.dataset.loopHeight);
    return tile;
  }

  function place(root, card, rect, step, inPanel) {
    const vw = innerWidth, vh = innerHeight;
    const gap = Math.min(24, vw * .032);
    const pad = step.id === 'opening' || step.id === 'chat' ? 1 : 5;
    const left = Math.max(2, rect.left - pad), top = Math.max(2, rect.top - pad);
    const right = Math.min(vw - 2, rect.right + pad), bottom = Math.min(vh - 2, rect.bottom + pad);
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    const style = root.style;
    style.setProperty('--et-l', left + 'px');
    style.setProperty('--et-t', top + 'px');
    style.setProperty('--et-r', right + 'px');
    style.setProperty('--et-b', bottom + 'px');

    // 对话框放在高亮区域的空闲一侧。配置时给整个面板让位。
    const sideRoom = Math.max(left, vw - right);
    const across = vw >= vh && sideRoom >= Math.min(260, vw * .32);
    const before = across ? cx > vw / 2 : cy > vh / 2;
    const room = across ? sideRoom : Math.max(top, vh - bottom);
    const w = Math.min(372, (across ? room - gap : vw) - 18);
    const maxH = (across ? vh : room - gap) - 18;
    card.classList.toggle('is-small', w < 312 || maxH < 246 || vh < 440);
    card.style.width = w + 'px';
    card.style.maxHeight = Math.max(86, maxH) + 'px';
    const h = card.offsetHeight;
    let x = (vw - w) / 2, y = (vh - h) / 2;
    if (across) {
      x = before ? Math.min(x, left - gap - w) : Math.max(x, right + gap);
      y += (cy - vh / 2) * (inPanel ? 0 : .62);
    } else {
      y = before ? Math.min(y, top - h - gap) : Math.max(y, bottom + gap);
    }
    x = clamp(x, 8, vw - w - 8);
    y = clamp(y, 8, vh - h - 8);
    card.style.left = Math.round(x) + 'px';
    card.style.top = Math.round(y) + 'px';

    const x1 = across ? (before ? left : right) : cx;
    const y1 = across ? cy : (before ? top : bottom);
    const x2 = across ? (before ? x + w : x) : clamp(x1, x + 22, x + w - 22);
    const y2 = across ? clamp(y1, y + 22, y + h - 22) : (before ? y + h : y);
    root.querySelector('.et-link path').setAttribute('d', 'M' + x1 + ',' + y1 + 'L' + x2 + ',' + y2);
    const dot = root.querySelector('.et-link circle');
    dot.setAttribute('cx', x1);
    dot.setAttribute('cy', y1);
  }

  function create({ bridge, openSection, getSection, showToast }) {
    const progress = createProgress(bridge, showToast);
    let opening = '', index = -1, paused = false, pending = false;
    let root, card, target, frame, settleUntil = 0, lastRect = '', lastText = '';

    function showStep() {
      if (!root) return;
      const step = steps[index];
      const inPanel = step.section && (getSection() === step.section ||
        (step.section === 'prompts' && getSection() === 'logs'));
      const hub = step.id === 'opening' || step.id === 'chat';
      const portrait = innerWidth < innerHeight;
      const gardenVertical = $('#eg-app-portal .eg-win')?.dataset.orientation === 'portrait';
      if (inPanel) target = $('.ef-center-panel');
      else if (step.section) target = $('#ef-left-arc-nav [data-sec="' + step.section + '"]');
      else if (step.id === 'apps') target = $('#ef-right-wheel');
      else if (hub) target = $(step.id === 'opening' ? '#eg-go-opening' : '#eg-go-chat');
      else target = gardenTile();

      let text = inPanel ? step.detail : step.text;
      if (step.id === 'apps') text = (portrait ? '下方' : '右侧') + '是应用区。已开放的 APP 可以自由探索，我先带你去「进入花园」。';
      if (step.id === 'opening') text = (gardenVertical ? '上方' : '左侧') + '的「选择开局」用来开始新故事。你可以挑选现成的开局，也可以定制自己的开局。';
      if (step.id === 'chat') text = (gardenVertical ? '下方' : '右侧') + '的「继续对话」与酒馆同步，发送和重刷消息的操作也很熟悉。不同的是，战斗有独立界面，结算后你能编辑战报，再决定要不要发送。';
      if (lastText !== text) {
        lastText = text;
        lastRect = '';
        const last = index === steps.length - 1;
        root.dataset.step = step.id || step.section;
        root.classList.toggle('is-panel', !!inPanel);
        root.classList.toggle('is-hub', hub);
        card.querySelector('.et-count').textContent = '0' + (index + 1) + ' / 0' + steps.length;
        card.querySelectorAll('.et-progress i').forEach((el, i) => el.classList.toggle('lit', i <= index));
        card.querySelector('#et-title').textContent = step.title;
        card.querySelector('#et-copy').textContent = text;
        card.querySelector('[data-tour="skip"]').hidden = last;
        card.querySelector('[data-tour="back"]').hidden = index === 0;
        card.querySelector('[data-tour="never"]').hidden = !last;
        const next = card.querySelector('[data-tour="next"]');
        next.textContent = last ? '完成' : step.id === 'gate' ? '进入花园' : '下一步';
        next.title = last ? '完成当前开局的引导' : '';
        card.querySelector('.et-content').scrollTop = 0;
      }
      const r = target?.getBoundingClientRect();
      if (!r?.width || !r.height) return;
      const key = [r.x, r.y, r.width, r.height, innerWidth, innerHeight].map(Math.round).join('/');
      if (lastRect !== key) {
        lastRect = key;
        root.hidden = false;
        place(root, card, r, step, inPanel);
      }
    }

    // 菜单、轮盘和花园窗口都有入场动画，只在动画或尺寸变化时跟踪位置。
    function tick() {
      frame = null;
      showStep();
      if (root && performance.now() < settleUntil) frame = requestAnimationFrame(tick);
    }
    function schedule() {
      if (!root) return;
      settleUntil = performance.now() + 650;
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function change(next) {
      index = next;
      if (index <= gateIndex && getSection() !== 'home') openSection('home');
      schedule();
    }

    function dismiss(never) {
      progress.finish(opening, never);
      index = -1;
      unmount();
      if (never) showToast('已关闭自动引导，可在「设置」中重看。');
    }

    function onClick(event) {
      const action = event.target.closest('[data-tour]')?.dataset.tour;
      if (action === 'skip') dismiss(false);
      if (action === 'never') dismiss(true);
      if (action === 'back') change(index - 1);
      if (action === 'next') {
        if (index === steps.length - 1) dismiss(false);
        else if (steps[index].id === 'gate') openSection(GATE);
        else change(index + 1);
      }
    }

    function onTab(event) {
      if (event.key !== 'Tab' || $('dialog[open], .ps-modal-mask, .pv-wide-mask, .sm-mask, .bp-mask')) return;
      const items = [];
      if (target && !root.classList.contains('is-hub')) {
        if (target.matches('button')) items.push(target);
        else if (root.classList.contains('is-panel')) {
          items.push(...target.querySelectorAll('button,input,textarea,select,summary,[tabindex="0"]'));
        }
      }
      items.push(...card.querySelectorAll('button'));
      const available = items.filter(el => !el.disabled && el.getClientRects().length);
      if (!available.length) return;
      event.preventDefault();
      const pos = available.indexOf(document.activeElement);
      const step = event.shiftKey ? -1 : 1;
      available[(pos + step + available.length) % available.length].focus();
    }

    function mount() {
      if (root || paused || index < 0) return;
      root = document.createElement('div');
      root.id = 'ef-tour';
      root.hidden = true;
      root.innerHTML = markup;
      card = root.querySelector('.et-card');
      root.addEventListener('click', onClick);
      document.body.appendChild(root);
      document.body.classList.add('has-hud-tour');
      window.addEventListener('resize', schedule);
      window.addEventListener('garden-hud-layout-changed', schedule);
      document.addEventListener('scroll', schedule, true);
      document.addEventListener('keydown', onTab);
      schedule();
    }
    function unmount() {
      if (!root) return;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('garden-hud-layout-changed', schedule);
      document.removeEventListener('scroll', schedule, true);
      document.removeEventListener('keydown', onTab);
      document.body.classList.remove('has-hud-tour');
      root.remove();
      root = card = target = frame = null;
      lastText = lastRect = '';
    }

    function startIfReady() {
      if (!pending || paused || getSection() !== 'home') return;
      pending = false;
      index = 0;
      mount();
    }

    return {
      async check(snapshot) {
        if (!snapshot.chatId) return;
        const id = openingId(snapshot);
        if (opening === id) return;
        unmount();
        index = -1;
        pending = false;
        opening = id;
        const start = await progress.shouldStart(id);
        if (opening !== id || !start || index >= 0) return;
        pending = true;
        startIfReady();
      },
      onSection(section) {
        if (section === 'home') startIfReady();
        if (index < 0) return;
        if (section === GATE && index <= gateIndex) index = gateIndex + 1;
        if (section === 'home' && index > gateIndex) index = gateIndex;
        if (section !== 'home' && section !== GATE && section !== steps[index].section &&
            !(section === 'logs' && steps[index].section === 'prompts')) {
          unmount();
          return;
        }
        mount();
        schedule();
      },
      pause() { paused = true; unmount(); },
      resume() {
        paused = false;
        startIfReady();
        if (index >= 0) this.onSection(getSection());
      },
      replay() {
        pending = true;
        openSection('home');
      },
      isActive: () => Boolean(root)
    };
  }

  window.LPHudTour = { create };
})();
