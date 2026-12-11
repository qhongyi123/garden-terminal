(function () {
  'use strict';

  const KEYWORDS = ['制胜', '战败', '破局', '羁绊', '激怒', '情欲', '屈从', '脱身', '失控'];

  const COMBAT_ATTITUDES = [
    { id: 'steady', label: '稳重周全', tone: 'green', desc: '观察破绽、控场消耗、求稳保命' },
    { id: 'bold', label: '激进冒险', tone: 'red', desc: '高风险高回报，主动抢攻压迫' },
    { id: 'allout', label: '全力死战', tone: 'red', desc: '不计能耗倾尽底牌，强硬拼杀' },
    { id: 'tease', label: '戏谑调戏', tone: 'pink', desc: '轻佻挑逗、言语拿捏扰乱心智' },
    { id: 'seduce', label: '色诱迷惑', tone: 'pink', desc: '以魅惑与欲念牵制诱导对方' },
    { id: 'flee', label: '伺机逃跑', tone: 'gray', desc: '制造混乱拉扯距离，寻找退路' },
    { id: 'beg', label: '求饶示弱', tone: 'gray', desc: '放低姿态求饶妥协，暂避锋芒' },
    { id: 'submit', label: '顺从屈服', tone: 'gray', desc: '放弃抵抗、主动屈从任其拿捏' }
  ];

  const COMMAND_ATTITUDES = [
    { id: 'coord', label: '统筹协同', desc: '统一调度阵型与技能衔接，打出配合' },
    { id: 'vanguard', label: '身先士卒', desc: '亲自顶在最前吸引火力，为队友创造机会' },
    { id: 'cover', label: '掩护策应', desc: '重点保护队友与后排，稳守反击' },
    { id: 'free', label: '自由发挥', desc: '各自凭临场直觉作战，灵活分散牵制' }
  ];

  const LEVEL_POWER = { '无': 1, 'D': 3, 'C': 8, 'B': 20, 'A': 50, 'S': 120 };

  function evaluatePowerGap(alliesObj, enemiesObj, user) {
    const allies = Object.entries(alliesObj || {});
    const enemies = Object.entries(enemiesObj || {});
    let allyPower = 0;
    let enemyPower = 0;
    allies.forEach(([name, lv]) => {
      let base = LEVEL_POWER[String(lv || '无').trim()] || 1;
      if (user && user.name && name === user.name && typeof user.powerPercent === 'number') {
        base *= (0.85 + 0.3 * Math.max(0, Math.min(100, user.powerPercent)) / 100);
      }
      allyPower += base;
    });
    enemies.forEach(([, lv]) => {
      enemyPower += LEVEL_POWER[String(lv || '无').trim()] || 1;
    });
    const ratio = allyPower / Math.max(1, enemyPower);
    let tier = '势均力敌';
    let chainLength = 4;
    if (ratio >= 2.2) { tier = '绝对碾压'; chainLength = 3; }
    else if (ratio >= 1.25) { tier = '我方占优'; chainLength = 3; }
    else if (ratio >= 0.8) { tier = '势均力敌'; chainLength = 4; }
    else if (ratio >= 0.45) { tier = '敌强我弱'; chainLength = 4; }
    else { tier = '绝对劣势'; chainLength = 3; }
    return {
      allyPower: Math.round(allyPower * 10) / 10,
      enemyPower: Math.round(enemyPower * 10) / 10,
      ratio: Math.round(ratio * 100) / 100,
      tier,
      chainLength,
      isMultiAlly: allies.length >= 2
    };
  }

  function buildPreGenMessages(opts) {
    const combat = opts.combat || { allies: {}, enemies: {} };
    const user = opts.user || {};
    const gap = evaluatePowerGap(combat.allies, combat.enemies, user);
    const activeKws = gap.isMultiAlly ? KEYWORDS : KEYWORDS.filter((k) => k !== '羁绊');
    const allyList = Object.entries(combat.allies || {}).map(([n, lv]) => n + '(' + lv + '级)').join('、') || '主角';
    const enemyList = Object.entries(combat.enemies || {}).map(([n, lv]) => n + '(' + lv + '级)').join('、') || '未知强敌';
    const invKeys = Object.keys((user && user.inventory) || {}).slice(0, 12).join('、') || '无';
    const doNames = ((user && user.doc && user.doc.doList) || []).map((d) => d.name + ':' + (d.value || '').slice(0, 36)).join('；') || '无';

    const sys = [
      '你是《花园巡防官》小手机内置的战局预生成引擎。你必须只输出一个合法 JSON 对象，严禁输出 markdown 围栏以外的多余解释。',
      '核心机制：一次性预生成整场战斗的事件链条（' + gap.chainLength + ' 环）与 4~5 个预置结局。',
      '隐秘剧情方向关键词池（严格只允许使用这些词）：' + activeKws.join('、') + '。',
      '规则：',
      '1. 每环事件提供 3 个抉择卡牌，卡牌内容须贴合玩家选定的战斗态度' + (gap.isMultiAlly ? '与指挥态度' : '') + '，并提供不同剧情倾向。',
      '2. 每张抉择卡牌必须绑定 1~3 个关键词及整数分值（1~4 分），放在 weights 对象中。',
      '3. 结局池须符合当前局势档位（' + gap.tier + '）：若战力绝对碾压，结局可全部为不同方式的胜利（区别在于赢法、损耗、敌方心态或意外插曲）；若绝对劣势，结局偏向战败、屈从、脱身或意外转机。',
      '4. 每个结局的 requirements 绑定 1~2 个关键词及 [下限, 上限] 闭区间（如 {"制胜":[4,8],"情欲":[2,6]}），未达下限或超过上限均不解锁；请确保各结局区间覆盖合理且互有区分。',
      '输出 JSON 结构：',
      '{"sceneTitle":"战局标题","opening":"50~90字临战切入","events":[{"title":"事件名","desc":"60~110字战局描述","choices":[{"label":"4~10字卡名","desc":"20~45字行动说明","feedback":"30~60字选中后即时战况","weights":{"制胜":3,"激怒":1}}]}],"outcomes":[{"id":"o1","title":"结局名","tone":"win|lose|escape|special","summary":"90~160字战斗结果简报","requirements":{"制胜":[4,9],"激怒":[2,6]}}]}'
    ].join('\n');

    const usr = [
      '【局势评估】' + gap.tier + '（我方战力分 ' + gap.allyPower + ' vs 敌方战力分 ' + gap.enemyPower + '，建议链条长度 ' + gap.chainLength + ' 环）',
      '【我方队伍】' + allyList,
      '【敌方队伍】' + enemyList,
      '【主角状态】身体：' + (user.bodyState || '正常') + '；能量余量：' + (user.doc ? (user.doc.energyRemain ?? 100) : 0) + '%；渴求值：' + (user.cravingVal || 0) + '%；欲望体：' + doNames + '；物品栏：' + invKeys,
      '【玩家战前态度】战斗态度：' + (opts.combatAttitude || '稳重周全') + (gap.isMultiAlly ? ('；指挥态度：' + (opts.commandAttitude || '统筹协同')) : ''),
      '【近期剧情语境】\n' + String(opts.recentPlot || '刚遭遇敌对目标，冲突一触即发。').slice(0, 1200)
    ].join('\n');

    return {
      gap,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: usr }
      ]
    };
  }

  function extractJsonObject(rawText) {
    const str = String(rawText || '').trim();
    const fence = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const body = fence ? fence[1].trim() : str;
    const first = body.indexOf('{');
    const last = body.lastIndexOf('}');
    if (first < 0 || last <= first) throw new Error('模型未返回有效战斗 JSON');
    return JSON.parse(body.slice(first, last + 1));
  }

  function normalizeBattleData(raw) {
    const obj = typeof raw === 'string' ? extractJsonObject(raw) : raw;
    if (!obj || !Array.isArray(obj.events) || !obj.events.length) {
      throw new Error('战斗事件链为空');
    }
    const kwSet = new Set(KEYWORDS);
    const events = obj.events.slice(0, 6).map((ev, i) => ({
      title: String(ev.title || ('战局节点 ' + (i + 1))),
      desc: String(ev.desc || ''),
      choices: (Array.isArray(ev.choices) ? ev.choices : []).slice(0, 4).map((c, j) => {
        const w = {};
        if (c && c.weights && typeof c.weights === 'object') {
          Object.entries(c.weights).forEach(([k, v]) => {
            if (kwSet.has(k)) {
              const num = Math.max(1, Math.min(6, Math.round(Number(v) || 0)));
              if (num > 0) w[k] = num;
            }
          });
        }
        return {
          label: String((c && c.label) || ('抉择 ' + (j + 1))),
          desc: String((c && c.desc) || ''),
          feedback: String((c && c.feedback) || '战局随之推进。'),
          weights: w
        };
      }).filter((c) => c.label)
    })).filter((ev) => ev.choices.length > 0);

    const outcomes = (Array.isArray(obj.outcomes) ? obj.outcomes : []).slice(0, 6).map((o, i) => {
      const reqs = {};
      if (o && o.requirements && typeof o.requirements === 'object') {
        Object.entries(o.requirements).forEach(([k, range]) => {
          if (!kwSet.has(k)) return;
          if (Array.isArray(range) && range.length >= 2) {
            const lo = Math.max(0, Number(range[0]) || 0);
            const hi = Math.max(lo, Number(range[1]) || lo);
            reqs[k] = [lo, hi];
          } else if (typeof range === 'number') {
            reqs[k] = [Math.max(0, range), 99];
          }
        });
      }
      return {
        id: String((o && o.id) || ('o' + (i + 1))),
        title: String((o && o.title) || ('战斗结果 ' + (i + 1))),
        tone: String((o && o.tone) || 'special'),
        summary: String((o && o.summary) || '战斗告一段落。'),
        requirements: reqs
      };
    });

    if (!events.length || !outcomes.length) {
      throw new Error('预生成的事件或结局不完整');
    }
    return {
      sceneTitle: String(obj.sceneTitle || '遭遇战'),
      opening: String(obj.opening || ''),
      events,
      outcomes
    };
  }

  function resolveOutcome(battle, chosenIndices) {
    const totals = Object.create(null);
    (battle.events || []).forEach((ev, idx) => {
      const cIdx = chosenIndices[idx];
      const choice = ev.choices && ev.choices[cIdx];
      if (!choice || !choice.weights) return;
      Object.entries(choice.weights).forEach(([k, v]) => {
        totals[k] = (totals[k] || 0) + (Number(v) || 0);
      });
    });

    const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    const top3 = sorted.slice(0, 3);
    const top3Map = Object.create(null);
    top3.forEach(([k, v]) => { top3Map[k] = v; });

    const strictMatches = [];
    (battle.outcomes || []).forEach((out) => {
      const reqEntries = Object.entries(out.requirements || {});
      if (!reqEntries.length) return;
      let ok = true;
      let scoreSum = 0;
      for (let i = 0; i < reqEntries.length; i++) {
        const kw = reqEntries[i][0];
        const min = reqEntries[i][1][0];
        const max = reqEntries[i][1][1];
        if (!Object.prototype.hasOwnProperty.call(top3Map, kw)) { ok = false; break; }
        const val = top3Map[kw];
        if (val < min || val > max) { ok = false; break; }
        scoreSum += val;
      }
      if (ok) strictMatches.push({ out, reqCount: reqEntries.length, scoreSum });
    });

    if (strictMatches.length) {
      strictMatches.sort((a, b) => (b.reqCount - a.reqCount) || (b.scoreSum - a.scoreSum));
      return { outcome: strictMatches[0].out, top3, totals, strict: true };
    }

    let best = battle.outcomes[0];
    let bestDist = Infinity;
    (battle.outcomes || []).forEach((out) => {
      const reqEntries = Object.entries(out.requirements || {});
      if (!reqEntries.length) return;
      let dist = 0;
      reqEntries.forEach(([kw, range]) => {
        const val = Object.prototype.hasOwnProperty.call(top3Map, kw) ? top3Map[kw] : (totals[kw] || 0);
        const inTop3Penalty = Object.prototype.hasOwnProperty.call(top3Map, kw) ? 0 : 2.5;
        if (val < range[0]) dist += (range[0] - val) + inTop3Penalty;
        else if (val > range[1]) dist += (val - range[1]) + inTop3Penalty;
        else dist += inTop3Penalty;
      });
      if (dist < bestDist) { bestDist = dist; best = out; }
    });
    return { outcome: best, top3, totals, strict: false };
  }

  function buildEditableReport(opts) {
    const lines = [];
    lines.push('【战斗结算：' + (opts.outcome.title || '战斗结束') + '】');
    lines.push('战斗态度：' + (opts.combatAttitude || '稳重周全') + (opts.commandAttitude ? (' / 指挥态度：' + opts.commandAttitude) : ''));
    if (Array.isArray(opts.chosenLogs) && opts.chosenLogs.length) {
      lines.push('交战经过：' + opts.chosenLogs.map((l, i) => (i + 1) + '. ' + l.choiceLabel + '（' + l.feedback + '）').join(' '));
    }
    lines.push('最终结果：' + (opts.outcome.summary || ''));
    lines.push('（请顺着以上战斗结果继续推进后续剧情与状态变化）');
    return lines.join('\n');
  }

  window.LPGardenCombatEngine = {
    KEYWORDS,
    COMBAT_ATTITUDES,
    COMMAND_ATTITUDES,
    evaluatePowerGap,
    buildPreGenMessages,
    normalizeBattleData,
    resolveOutcome,
    buildEditableReport
  };
})();
