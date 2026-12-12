(function () {
  'use strict';

  const BASE_ORIENTATIONS = ['制胜', '脱身', '失败'];

  const BASE_CODES = {
    '制胜': 'B_WIN',
    '脱身': 'B_ESC',
    '失败': 'B_FAIL'
  };
  const CODE_TO_BASE = {
    'B_WIN': '制胜',
    'B_ESC': '脱身',
    'B_FAIL': '失败'
  };

  const ORIENTATION_POOLS = {
    '制胜': ['破局', '羁绊', '激怒', '情欲', '失控', '制服', '和解'],
    '脱身': ['破局', '羁绊', '情欲', '屈从'],
    '失败': ['激怒', '情欲', '屈从', '失控']
  };
  const ATTITUDE_WEIGHT_KEYS = ['破局', '羁绊', '激怒', '情欲', '失控', '制服', '和解', '屈从'];
  const RESTRICTED_KEYWORDS = ['情欲', '和解'];

  const ALL_KEYWORDS = ['制胜', '战败', '失败', '脱身', '破局', '羁绊', '激怒', '情欲', '屈从', '失控', '制服', '和解'];

  const KEYWORD_GLOSSARY = {
    '制胜': '我方占得上风、掌控主动权或达成己方意图。',
    '脱身': '不恋战，借机拉开距离、摆脱纠缠或抽身离场。',
    '失败': '我方落入下风、计划受挫或被对方牵制压制。',
    '破局': '看穿关键点，以巧思、变招或抓时机打破眼前僵局。',
    '羁绊': '借同伴之间的默契、呼应或彼此掩护影响局势。',
    '激怒': '刺激或挑动对方情绪，令气氛升温或对方心态失衡。',
    '情欲': '借暧昧、撩拨、亲近或欲望氛围牵动局势走向。',
    '失控': '局面、情绪或力量超出原本预期，滑向意料之外的发展。',
    '制服': '以克制、限制或压制手段让对方停手或失去主导。',
    '和解': '借沟通、试探、让步或交换条件缓和冲突、达成共识。',
    '屈从': '在压力、攻势或诱因下放低姿态、妥协顺从或听凭摆布。'
  };

  const LEVEL_POWER = { '无': 0.1, 'D': 0.5, 'C': 1, 'B': 10, 'A': 50, 'S': 500 };

  const COMBAT_ATTITUDES = [
    { id: 'steady', label: '稳重周全', tone: 'green', desc: '观察破绽、控场消耗、求稳保命', weights: { '破局': 2, '制服': 2, '和解': 1 } },
    { id: 'parley', label: '交涉劝和', tone: 'green', desc: '试探对方诉求，谈判、交易或化敌为友', weights: { '和解': 3, '破局': 1, '制服': 1 } },
    { id: 'bold', label: '激进冒险', tone: 'red', desc: '高风险高回报，主动抢攻压迫', weights: { '破局': 2, '激怒': 2, '失控': 1 } },
    { id: 'allout', label: '全力死战', tone: 'red', desc: '不计能耗倾尽底牌，强硬拼杀', weights: { '制服': 2, '激怒': 2, '失控': 2 } },
    { id: 'tease', label: '戏谑调戏', tone: 'pink', desc: '轻佻挑逗、言语拿捏扰乱心智', weights: { '情欲': 2, '激怒': 2, '破局': 1 } },
    { id: 'seduce', label: '色诱迷惑', tone: 'pink', desc: '以魅惑与欲念牵制诱导对方', weights: { '情欲': 3, '屈从': 1, '和解': 1 } },
    { id: 'flee', label: '伺机逃跑', tone: 'gray', desc: '制造混乱拉扯距离，寻找退路', weights: { '破局': 2, '羁绊': 1, '屈从': 1 } },
    { id: 'beg', label: '求饶示弱', tone: 'gray', desc: '放低姿态求饶妥协，暂避锋芒', weights: { '屈从': 3, '和解': 1, '情欲': 1 } },
    { id: 'submit', label: '顺从屈服', tone: 'gray', desc: '放弃抵抗、主动屈从任其拿捏', weights: { '屈从': 3, '情欲': 2 } }
  ];

  const COMMAND_ATTITUDES = [
    { id: 'coord', label: '统筹协同', desc: '统一调度阵型与技能衔接，打出配合' },
    { id: 'vanguard', label: '身先士卒', desc: '亲自顶在最前吸引火力，为队友创造机会' },
    { id: 'cover', label: '掩护策应', desc: '重点保护队友与后排，稳守反击' },
    { id: 'free', label: '自由发挥', desc: '各自凭临场直觉作战，灵活分散牵制' }
  ];

  function getAttitudeWeights(label, customWeights) {
    if (customWeights !== undefined) {
      const entries = Object.entries(customWeights || {});
      if (entries.length < 1 || entries.length > 3 || entries.some(([keyword, weight]) =>
        !ATTITUDE_WEIGHT_KEYS.includes(keyword) || !Number.isSafeInteger(weight) || weight <= 0)) {
        throw new Error('自定义态度须选择一至三个不同关键词，并设置正整数权重');
      }
      return Object.fromEntries(entries);
    }
    const found = COMBAT_ATTITUDES.find((a) => a.label === label || a.id === label);
    return (found && found.weights) ? found.weights : {};
  }

  // 第一、二阶段：战力评估、基础导向权重（总计100，脱身固定10）与最大链条长度（≤4 或 ≤5）
  function evaluatePowerGap(alliesObj, enemiesObj, user) {
    const allies = Object.entries(alliesObj || {});
    const enemies = Object.entries(enemiesObj || {});
    let allyPower = 0;
    let enemyPower = 0;
    allies.forEach(([name, lv]) => {
      let base = LEVEL_POWER[String(lv || '无').trim()];
      if (typeof base !== 'number') base = 1;
      if (user && user.name && name === user.name && typeof user.powerPercent === 'number') {
        base *= (0.85 + 0.3 * Math.max(0, Math.min(100, user.powerPercent)) / 100);
      }
      allyPower += base;
    });
    enemies.forEach(([, lv]) => {
      let base = LEVEL_POWER[String(lv || '无').trim()];
      if (typeof base !== 'number') base = 1;
      enemyPower += base;
    });
    if (allyPower <= 0) allyPower = 1;
    if (enemyPower <= 0) enemyPower = 1;

    const total = allyPower + enemyPower;
    const ratio = allyPower / enemyPower;
    const multiple = Math.max(allyPower, enemyPower) / Math.max(0.1, Math.min(allyPower, enemyPower));
    const maxChainLength = multiple > 5.0 ? 4 : 5;

    // 脱身固定 10，其余 90 按双方战力比例分给制胜与失败（确保三者严格和为 100 且非负）
    const escapeW = 10;
    const winW = Math.round((90 * allyPower / total) * 10) / 10;
    const loseW = Math.round((100 - escapeW - winW) * 10) / 10;

    let tier = '势均力敌';
    if (ratio >= 5.0) tier = '绝对碾压';
    else if (ratio >= 1.5) tier = '我方占优';
    else if (ratio >= 0.67) tier = '势均力敌';
    else if (ratio > 0.2) tier = '敌强我弱';
    else tier = '绝对劣势';

    return {
      allyPower: Math.round(allyPower * 10) / 10,
      enemyPower: Math.round(enemyPower * 10) / 10,
      ratio: Math.round(ratio * 100) / 100,
      multiple: Math.round(multiple * 100) / 100,
      tier,
      maxChainLength,
      chainLength: maxChainLength,
      isMultiAlly: allies.length >= 2,
      baseWeights: { '制胜': winW, '脱身': escapeW, '失败': loseW }
    };
  }

  // 第一阶段：按 70% 基础均分 + 30% 态度定向加权，从联合池无放回抽取 3 个不重复的「基础导向-加权关键词」
  function rollCombatTargets(gap, combatAttitude, rng, customWeights) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const attWeights = getAttitudeWeights(combatAttitude, customWeights);
    const candidates = [];

    BASE_ORIENTATIONS.forEach((base) => {
      const baseW = (gap && gap.baseWeights && gap.baseWeights[base]) || 0;
      if (baseW <= 0) return;
      let pool = (ORIENTATION_POOLS[base] || []).slice();
      pool = pool.filter((keyword) => !RESTRICTED_KEYWORDS.includes(keyword) || (attWeights[keyword] || 0) > 0);
      if (!gap.isMultiAlly) pool = pool.filter((k) => k !== '羁绊');
      if (!pool.length) return;

      const matched = pool.filter((k) => (attWeights[k] || 0) > 0);
      const matchedSum = matched.reduce((acc, k) => acc + attWeights[k], 0);

      pool.forEach((kw) => {
        const baseShare = 0.7 / pool.length;
        const attShare = matchedSum > 0
          ? ((attWeights[kw] || 0) > 0 ? 0.3 * (attWeights[kw] / matchedSum) : 0)
          : (0.3 / pool.length);
        const weight = baseW * (baseShare + attShare);
        if (weight > 0) {
          candidates.push({ base, keyword: kw, label: base + '-' + kw, weight });
        }
      });
    });

    const picked = [];
    const pool = candidates.slice();
    while (picked.length < 3 && pool.length > 0) {
      const totalW = pool.reduce((acc, item) => acc + item.weight, 0);
      let r = rand() * totalW;
      let idx = 0;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].weight;
        if (r <= 0) { idx = i; break; }
      }
      const chosen = pool.splice(idx, 1)[0];
      const n = picked.length + 1;
      picked.push({
        comboId: 'C' + n,
        id: 'RES_' + n,
        keyId: 'EV_K' + n,
        baseCode: BASE_CODES[chosen.base] || 'B_WIN',
        base: chosen.base,
        keyword: chosen.keyword,
        label: chosen.label,
        weight: Math.round(chosen.weight * 100) / 100
      });
    }
    return picked;
  }

  // 第三阶段：构建一次性预生成整场战斗事件、过渡描写与结果的精准提示词
  function buildPreGenMessages(opts) {
    const combat = opts.combat || { allies: {}, enemies: {} };
    const user = opts.user || {};
    const gap = evaluatePowerGap(combat.allies, combat.enemies, user);
    const targets = (Array.isArray(opts.targets) && opts.targets.length === 3)
      ? opts.targets
      : rollCombatTargets(gap, opts.combatAttitude || '稳重周全', opts.rng, opts.attitudeWeights);

    const allyList = Object.entries(combat.allies || {}).map(([n, lv]) => n + '(' + lv + '级)').join('、') || '主角';
    const enemyList = Object.entries(combat.enemies || {}).map(([n, lv]) => n + '(' + lv + '级)').join('、') || '未知强敌';
    const invKeys = Object.keys((user && user.inventory) || {}).slice(0, 12).join('、') || '无';
    const doNames = ((user && user.doc && user.doc.doList) || []).map((d) => d.name + ':' + (d.value || '').slice(0, 36)).join('；') || '无';

    const failTargets = targets.filter((t) => t.base === '失败');
    const presentBaseCodes = Array.from(new Set(targets.map((t) => t.baseCode)));
    const unusedBaseCodes = ['B_WIN', 'B_ESC', 'B_FAIL'].filter((c) => presentBaseCodes.indexOf(c) < 0);

    // 仅提取本局 3 个组合中实际出现的关键词含义
    const usedKeywords = [];
    targets.forEach((t) => {
      if (usedKeywords.indexOf(t.base) < 0) usedKeywords.push(t.base);
      if (usedKeywords.indexOf(t.keyword) < 0) usedKeywords.push(t.keyword);
    });
    const glossaryLines = usedKeywords
      .filter((k) => KEYWORD_GLOSSARY[k])
      .map((k) => {
        const codeTag = BASE_CODES[k] ? (BASE_CODES[k] + '·') : '';
        return '  - 「' + codeTag + k + '」：' + KEYWORD_GLOSSARY[k];
      })
      .join('\n');

    const comboLines = targets.map((t) =>
      '  - 组合 ' + t.comboId + '：基础导向 ' + t.baseCode + '（' + t.base + '） + 加权关键词「' + t.keyword + '」 → 对应关键词事件 ' + t.keyId + '，对应战斗结果 ' + t.id
    ).join('\n');

    const negCardTotal = 1 + failTargets.length;
    const negRule = failTargets.length
      ? '固定生成 ' + negCardTotal + ' 张卡：第 1 张为「开战」(target 填 "EV_BATTLE"，transition 必须写明双方谈崩、正式开战的过渡描写)；其余 ' + failTargets.length + ' 张分别对应 ' + failTargets.map((t) => '组合 ' + t.comboId + ' 的「' + t.keyword + '」失败结果(target 填 "' + t.id + '"，transition 写明玩家直接示弱/落入下风的过渡描写)').join('、') + '。'
      : '固定生成 1 张卡：「开战」(target 填 "EV_BATTLE"，transition 必须写明双方谈崩、正式开战的过渡描写)。';

    // 内置判断 EV_BATTLE 选项卡规则：按本局基础导向种数（3种各异 / 2种 / 1种全同）动态生成
    let battleRule = '';
    let battleChoicesSchema = '';
    if (presentBaseCodes.length === 3) {
      battleRule = '固定生成 3 张卡，分别对应本局的 3 个基础导向：B_WIN（制胜）、B_ESC（脱身）、B_FAIL（失败），每张卡必须写明对应 baseCode，其 transition 描写选择该方向后顺势切入对应关键词事件的过渡过程。';
      battleChoicesSchema = '[' + presentBaseCodes.map((bc) => '{"label":"4~10字卡名","desc":"20~45字行动说明","transition":"45~85字过渡衔接描写","baseCode":"' + bc + '"}').join(',') + ']';
    } else if (presentBaseCodes.length === 2) {
      const descList = presentBaseCodes.map((bc) => {
        const bName = CODE_TO_BASE[bc];
        const ks = targets.filter((t) => t.baseCode === bc).map((t) => t.keyId).join(' 或 ');
        return bc + '（' + bName + '，baseCode 填 "' + bc + '"，选中后将进入 ' + ks + '）';
      }).join('、');
      battleRule = '本局仅包含 2 种基础导向，固定生成 2 张卡，分别对应：' + descList + '；不要生成未出现的 ' + unusedBaseCodes.join('、') + ' 导向卡。每张卡的 transition 描写选择该方向后顺势切入下一事件的过渡过程。';
      battleChoicesSchema = '[' + presentBaseCodes.map((bc) => '{"label":"4~10字卡名","desc":"20~45字行动说明","transition":"45~85字过渡衔接描写","baseCode":"' + bc + '"}').join(',') + ']';
    } else {
      const onlyCode = presentBaseCodes[0] || 'B_WIN';
      const onlyName = CODE_TO_BASE[onlyCode] || '制胜';
      battleRule = '本局 3 个组合均属于「' + onlyCode + '（' + onlyName + '）」导向，固定生成 3 张不同切入思路的 ' + onlyCode + ' 导向卡（baseCode 均填 "' + onlyCode + '"），分别呈现 3 种不同的开战起手方式；不要生成 ' + unusedBaseCodes.join('、') + ' 导向卡。';
      battleChoicesSchema = '[' + [1, 2, 3].map(() => '{"label":"4~10字卡名","desc":"20~45字行动说明","transition":"45~85字过渡衔接描写","baseCode":"' + onlyCode + '"}').join(',') + ']';
    }

    const kwEventRules = targets.map((t) => {
      const otherKeys = targets.filter((o) => o.keyId !== t.keyId && o.baseCode === t.baseCode).map((o) => o.keyId);
      const continuation = otherKeys.length
        ? '继续交锋的选项各指向 ' + otherKeys.join('、') + '，每个目标各 1 张，其余选项指向本事件结果。'
        : '本导向没有其他关键词事件，3 张卡均指向本事件结果，分别描写不同的收尾行动及其即时取舍。';
      return '   - ' + t.keyId + '（组合 ' + t.comboId + '，' + t.baseCode + '）：固定 3 张卡；保留至少 1 张 target 为 "' + t.id + '" 的收尾卡。' + continuation + ' target 仅可使用本行指定的目标。';
    }).join('\n');

    const baseCodeLegend = presentBaseCodes.map((bc) => bc + '（' + CODE_TO_BASE[bc] + '）').join('、');

    const choiceExample = (target) => ({
      label: '4~10字卡名', desc: '20~45字行动说明',
      transition: '45~85字过渡衔接描写', target
    });
    const negotiationSchema = JSON.stringify([
      choiceExample('EV_BATTLE'), ...failTargets.map((target) => choiceExample(target.id))
    ]);
    const keywordEventsSchema = JSON.stringify(Object.fromEntries(targets.map((target) => {
      const destinations = targets.filter((other) => other.keyId !== target.keyId && other.baseCode === target.baseCode)
        .map((other) => other.keyId);
      while (destinations.length < 3) destinations.push(target.id);
      return [target.keyId, {
        title: '事件名', desc: '60~110字当前局面', choices: destinations.map(choiceExample)
      }];
    })));

    const sys = [
      '你是《花园巡防官》战斗模拟引擎，负责根据系统已抽取完成的战斗结果组合，生成连贯的战斗事件、过渡衔接描写与战斗模拟结果。你必须只输出一个合法 JSON 对象，严禁输出 JSON 以外的任何多余解释。',
      '',
      '【代号约定（严禁混用）】',
      '  - 事件代号：EV_NEG（第 1 阶段·交涉事件）、EV_BATTLE（第 2 阶段·开战事件）、EV_K1 / EV_K2 / EV_K3（第 2 阶段·3 个加权关键词事件）',
      '  - 本局基础导向代号：' + baseCodeLegend,
      '  - 组合与结果代号：C1→RES_1、C2→RES_2、C3→RES_3',
      '',
      '【本局已抽取完成的 3 个组合（已定死，你只需照此生成，不得更改）】',
      comboLines,
      '【本局关键词含义（按当前剧情规模灵活演绎）】',
      glossaryLines,
      '【战斗链条上限】总步数不超过 ' + gap.maxChainLength + ' 步（含最终结果，可更短）。前端负责限制步数，并隐藏通向已访问事件的选项；请完整填写所有事件与选项。',
      '',
      '【生成规则】',
      '1. EV_NEG（交涉事件）：',
      '   - desc：60~110 字，描写双方开始对峙的临战局面，贴合当前剧情规模与玩家战斗态度；先承接近期剧情，已经发生的开场动作无需重演。',
      '   - logPrefix：25~45 字，简述双方对峙开端，作为最终战报第 1 段引子。',
      '   - choices：' + negRule,
      '2. EV_BATTLE（开战事件，EV_NEG 点「开战」后进入）：',
      '   - desc：60~110 字，描写正式交锋后的第一波局势。',
      '   - choices：' + battleRule,
      '   - 前端会随机进入所选导向下的一个关键词事件。开战卡 transition 只建立该导向的局势，不提前写死具体关键词事件、胜负或某个结局。',
      '3. keywordEvents（3 个加权关键词事件 EV_K1、EV_K2、EV_K3）：',
      kwEventRules,
      '4. results（3 个战斗结果 RES_1、RES_2、RES_3）：',
      '   - 严格对应 C1、C2、C3，各写 title（结局名）与 log（90~160 字剧情收束，交代最终局面、双方状态与下一幕的切入点）。',
      '   - RES_1、RES_2、RES_3 都必须完整填写 title 与 log，即使本次玩家不会进入该分支，也不能留空或写空对象。',
      '   - log 是直接接在最后一次行动之后的小说正文：用现场动作、声音、环境变化与人物反应呈现交锋如何结束，并留下能衔接下一幕的具体细节。描述应与所有通向该结果的路径兼容。',
      '   - 结果正文不能写成结算播报或规则总结，也不能只重复最后一次行动。伤势、消耗与物品变化必须有剧情依据。',
      '   - 同一失败结果可能从交涉阶段直接进入，也可能在交锋后进入。log 聚焦此刻的局面和可见状态，不预设每条路线都经历了多轮战斗、固定时长或同一套招式。',
      '   - 基础导向、关键词、组合和节点代号仅用于内部组织数据。所有面向玩家的 title、label、desc、transition、logPrefix、log 都用自然的剧情语言，不标注内部分类、组合标签或跳转代号。',
      '',
      '【行动与衔接】',
      '- 事件 desc 呈现当前局面和眼前问题；选项 label/desc 呈现准备采取的行动及可观察的取舍；transition 用45~85字写出这次行动的即时变化，衔接目标事件或结果；结果 log 负责收束。字数为篇幅参考，字段内容须完整。',
      '- 每张卡都必须填写 transition。同一事件的选项应有不同的行动方式、收益或风险，过渡描写体现该差别；差异应由当前动作即可呈现，不依赖尚未实现的资源数值或额外判定。',
      '- 进入另一事件的 transition 留下继续应对的局面；直达结果的 transition 呈现决定性变化，把后续余波交给结果 log。相邻段落不重复完成同一个动作。',
      '- 关键词事件可能从开战事件或同导向的其他事件进入。事件开头与结局都应能承接这些入口；人物位置、持械状态、伤势和环境变化须连贯，不假定未选择的路线已经发生。',
      '',
      '【输出 JSON 结构】',
      '{"sceneTitle":"战局标题","EV_NEG":{"title":"交涉事件名","desc":"60~110字对峙描述","logPrefix":"25~45字对峙开端","choices":' + negotiationSchema + '},"EV_BATTLE":{"title":"开战事件名","desc":"60~110字交锋描述","choices":' + battleChoicesSchema + '},"keywordEvents":' + keywordEventsSchema + ',"results":{"RES_1":{"title":"结局名","log":"90~160字剧情收束"},"RES_2":{"title":"结局名","log":"90~160字剧情收束"},"RES_3":{"title":"结局名","log":"90~160字剧情收束"}}}'
    ].join('\n');

    const usr = [
      '【局势评估】' + gap.tier + '（我方战力 ' + gap.allyPower + ' vs 敌方战力 ' + gap.enemyPower + '，倍数 ' + gap.multiple + 'x，链条上限 ≤' + gap.maxChainLength + ' 步）',
      '【我方队伍】' + allyList,
      '【敌方队伍】' + enemyList,
      '【主角状态】身体：' + (user.bodyState || '正常') + '；能量余量：' + (user.doc ? (user.doc.energyRemain ?? 100) : 0) + '%；渴求值：' + (user.cravingVal || 0) + '%；欲望体：' + doNames + '；物品栏：' + invKeys,
      '【玩家战前态度】战斗态度：' + (opts.combatAttitude || '稳重周全') + (gap.isMultiAlly ? ('；指挥态度：' + (opts.commandAttitude || '统筹协同')) : ''),
      '【近期剧情语境】\n' + String(opts.recentPlot || '刚遭遇敌对目标，冲突一触即发。').slice(-4000)
    ].join('\n');

    return {
      gap,
      targets,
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
    if (first < 0) throw new Error('模型未返回有效战斗 JSON');

    // 字符串感知的大括号深度扫描：精准截到根对象闭合处，免疫模型末尾多吐一个 `}` 的常见错误
    let depth = 0;
    let inStr = false;
    let escaped = false;
    let endIdx = -1;
    for (let i = first; i < body.length; i++) {
      const ch = body[i];
      if (inStr) {
        if (escaped) { escaped = false; }
        else if (ch === '\\') { escaped = true; }
        else if (ch === '"') { inStr = false; }
      } else {
        if (ch === '"') { inStr = true; }
        else if (ch === '{') { depth += 1; }
        else if (ch === '}') {
          depth -= 1;
          if (depth === 0) { endIdx = i; break; }
        }
      }
    }
    const last = endIdx > first ? endIdx : body.lastIndexOf('}');
    if (last <= first) throw new Error('模型未返回有效战斗 JSON');
    const slice = body.slice(first, last + 1);
    try {
      return JSON.parse(slice);
    } catch (_) {
      // 轻度容错：清理对象/数组末尾多余逗号后重试
      const repaired = slice.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(repaired);
    }
  }

  function pickIconKey(rawKey, fallback) {
    const k = String(rawKey || '').trim();
    if (ALL_KEYWORDS.indexOf(k) >= 0) return k === '失败' ? '战败' : k;
    return fallback === '失败' ? '战败' : (fallback || '制胜');
  }

  // 校验并兜底修复整张事件图，确保任何分支都不会死锁或越界
  function normalizeBattleData(raw, targets, maxChainLength) {
    const obj = typeof raw === 'string' ? extractJsonObject(raw) : raw;
    if (!obj || typeof obj !== 'object') throw new Error('战斗数据为空');

    const safeTargets = (Array.isArray(targets) && targets.length === 3)
      ? targets
      : [
          { comboId: 'C1', id: 'RES_1', keyId: 'EV_K1', baseCode: 'B_WIN', base: '制胜', keyword: '破局', label: '制胜-破局' },
          { comboId: 'C2', id: 'RES_2', keyId: 'EV_K2', baseCode: 'B_ESC', base: '脱身', keyword: '情欲', label: '脱身-情欲' },
          { comboId: 'C3', id: 'RES_3', keyId: 'EV_K3', baseCode: 'B_FAIL', base: '失败', keyword: '屈从', label: '失败-屈从' }
        ];
    const limit = Math.max(3, Math.min(6, Number(maxChainLength) || 5));
    const validResIds = new Set(safeTargets.map((t) => t.id));
    const validKeyIds = new Set(safeTargets.map((t) => t.keyId));
    const failTargets = safeTargets.filter((t) => t.base === '失败');

    const targetByKeyId = {};
    const targetByResId = {};
    safeTargets.forEach((t) => {
      targetByKeyId[t.keyId] = t;
      targetByResId[t.id] = t;
    });

    // 1. Results (RES_1 / RES_2 / RES_3)
    const results = {};
    safeTargets.forEach((t, idx) => {
      const legacyId = 'r' + (idx + 1);
      const rObj = (obj.results && (obj.results[t.id] || obj.results[legacyId])) || {};
      results[t.id] = {
        comboId: t.comboId,
        id: t.id,
        keyId: t.keyId,
        baseCode: t.baseCode,
        base: t.base,
        keyword: t.keyword,
        label: t.label,
        title: String(rObj.title || '尘埃落定'),
        log: typeof rObj.log === 'string' ? rObj.log.trim() : ''
      };
      if (!results[t.id].log || results[t.id].log === '战局最终走向了「' + t.label + '」。') {
        throw new Error('战斗结果 ' + t.id + ' 缺少有效的剧情收束描写，请重新推演');
      }
    });

    // 2. EV_NEG (1 fixed EV_BATTLE + 1 direct card per B_FAIL target)
    const rawNeg = obj.EV_NEG || obj.negotiation || {};
    const rawNegChoices = Array.isArray(rawNeg.choices) ? rawNeg.choices : [];
    const negChoices = [];
    const battleCard = rawNegChoices.find((c) => c && (c.target === 'EV_BATTLE' || c.target === 'battle')) || rawNegChoices[0];
    negChoices.push({
      label: String((battleCard && battleCard.label) || '亮出架势 · 正式开战'),
      desc: String((battleCard && battleCard.desc) || '不再周旋，直接拉开架势进入正面交锋。'),
      transition: String((battleCard && (battleCard.transition || battleCard.log)) || '话不投机半句多，你抬手摆开迎战架势，敌方眼中厉色一闪，冲突瞬间爆发！'),
      target: 'EV_BATTLE',
      iconKey: '制胜'
    });
    failTargets.forEach((ft) => {
      const matched = rawNegChoices.find((c) => c && (c.target === ft.id || c.target === ('r' + ft.id.slice(-1))));
      negChoices.push({
        label: String((matched && matched.label) || '放下戒备'),
        desc: String((matched && matched.desc) || '缓缓垂下双手，尝试让对方停下逼近的脚步。'),
        transition: String((matched && (matched.transition || matched.log)) || '你缓缓垂下防备姿态，交涉当场急转直下，敌方步步逼近将你彻底压制。'),
        target: ft.id,
        iconKey: pickIconKey(ft.keyword, '战败')
      });
    });

    const negotiation = {
      id: 'EV_NEG',
      title: String(rawNeg.title || '临战交涉 · 狭路对峙'),
      desc: String(rawNeg.desc || '双方迎面撞上，空气骤然紧绷，一触即发。'),
      logPrefix: String(rawNeg.logPrefix || '双方狭路相逢，气氛剑拔弩张。'),
      choices: negChoices
    };

    // 3. EV_BATTLE (按本局实际基础导向种数 1 / 2 / 3 动态校验选项卡)
    const rawBe = obj.EV_BATTLE || obj.battleEvent || {};
    const rawBeChoices = Array.isArray(rawBe.choices) ? rawBe.choices : [];
    const presentBaseCodes = Array.from(new Set(safeTargets.map((t) => t.baseCode || BASE_CODES[t.base] || 'B_WIN')));
    let beChoices = [];
    if (presentBaseCodes.length === 1) {
      const onlyCode = presentBaseCodes[0];
      const onlyName = CODE_TO_BASE[onlyCode] || '制胜';
      beChoices = rawBeChoices.slice(0, 3).map((c, idx) => ({
        label: String((c && c.label) || (onlyName + '起手 ' + (idx + 1))),
        desc: String((c && c.desc) || ('顺着「' + onlyName + '」方向切入交锋。')),
        transition: String((c && (c.transition || c.log)) || ('你选择了「' + onlyName + '」起手，局势顺势切入关键阶段。')),
        baseCode: onlyCode,
        base: onlyName,
        iconKey: pickIconKey(onlyName, '制胜')
      }));
      while (beChoices.length < 3) {
        const idx = beChoices.length + 1;
        beChoices.push({
          label: onlyName + '起手 ' + idx,
          desc: '顺着「' + onlyName + '」方向切入交锋。',
          transition: '你果断出手，局势顺势切入关键阶段。',
          baseCode: onlyCode,
          base: onlyName,
          iconKey: pickIconKey(onlyName, '制胜')
        });
      }
    } else {
      beChoices = presentBaseCodes.map((bCode) => {
        const bName = CODE_TO_BASE[bCode] || '制胜';
        const matched = rawBeChoices.find((c) => c && (c.baseCode === bCode || c.base === bName));
        return {
          label: String((matched && matched.label) || (bName === '制胜' ? '抢占先机' : (bName === '脱身' ? '伺机脱身' : '陷入被动'))),
          desc: String((matched && matched.desc) || ('顺着「' + bName + '」方向展开下一步应对。')),
          transition: String((matched && (matched.transition || matched.log)) || ('你在正面交锋中选择了「' + bName + '」的应对节奏，战局瞬间朝新的关键点倾斜。')),
          baseCode: bCode,
          base: bName,
          iconKey: pickIconKey(bName, '制胜')
        };
      });
    }

    const battleEvent = {
      id: 'EV_BATTLE',
      title: String(rawBe.title || '正式交锋'),
      desc: String(rawBe.desc || '试探结束，双方瞬间交手，局势急剧升温。'),
      choices: beChoices
    };

    // 4. Keyword Events (EV_K1 / EV_K2 / EV_K3)
    const keywordEvents = {};
    safeTargets.forEach((t, idx) => {
      const legacyKey = 'k' + (idx + 1);
      const rawK = (obj.keywordEvents && (obj.keywordEvents[t.keyId] || obj.keywordEvents[legacyKey])) || {};
      const rawCs = Array.isArray(rawK.choices) ? rawK.choices : [];
      const cleaned = rawCs.slice(0, 3).map((c, j) => {
        let tgt = String((c && c.target) || '').trim();
        if (/^k([123])$/.test(tgt)) tgt = 'EV_K' + tgt.slice(1);
        if (/^r([123])$/.test(tgt)) tgt = 'RES_' + tgt.slice(1);
        if (tgt === t.keyId || (!validKeyIds.has(tgt) && !validResIds.has(tgt))) {
          tgt = t.id;
        }
        const destKey = targetByKeyId[tgt]
          ? targetByKeyId[tgt].keyword
          : (targetByResId[tgt] ? targetByResId[tgt].keyword : t.keyword);
        return {
          label: String((c && c.label) || ('临机应变 ' + (j + 1))),
          desc: String((c && c.desc) || '抓住眼前瞬间做出应对。'),
          transition: String((c && (c.transition || c.log)) || '你果断出手，这一步瞬间撬动了眼前的战局走向。'),
          target: tgt,
          iconKey: pickIconKey(destKey, t.keyword)
        };
      });
      if (!cleaned.some((c) => validResIds.has(c.target))) {
        if (cleaned.length >= 3) cleaned[cleaned.length - 1].target = t.id;
        else cleaned.push({
          label: '定鼎一击',
          desc: '顺着当前局势顺水推舟，一锤定音。',
          transition: '局势在这一瞬彻底尘埃落定，双方胜负已然分晓。',
          target: t.id,
          iconKey: pickIconKey(t.keyword, t.base)
        });
      }
      keywordEvents[t.keyId] = {
        comboId: t.comboId,
        id: t.keyId,
        resultId: t.id,
        baseCode: t.baseCode,
        base: t.base,
        keyword: t.keyword,
        title: String(rawK.title || '瞬息之间'),
        desc: String(rawK.desc || '交锋间隙稍纵即逝，你必须立刻决定接下来的行动。'),
        choices: cleaned
      };
    });

    return {
      sceneTitle: String(obj.sceneTitle || '遭遇战'),
      maxChainLength: limit,
      targets: safeTargets,
      negotiation,
      battleEvent,
      keywordEvents,
      results
    };
  }

  // 第四阶段：状态机（含 EV_NEG → EV_BATTLE → EV_K1~3 → RES_1~3 与每步过渡衔接文本）
  function createBattleSession(battle, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const state = {
      battle,
      currentNode: 'EV_NEG', // 'EV_NEG' | 'EV_BATTLE' | 'EV_K1' | 'EV_K2' | 'EV_K3' | 'RESULT'
      visitedNodes: new Set(),
      discardedNodes: new Set(),
      stepsTaken: 0,
      lastTransition: '',
      logs: {
        negotiationPrefix: battle.negotiation.logPrefix || '',
        negotiationChoice: null,
        processLogs: []
      },
      result: null
    };

    function getCurrentNodeData() {
      if (state.currentNode === 'EV_NEG') return battle.negotiation;
      if (state.currentNode === 'EV_BATTLE') return battle.battleEvent;
      if (battle.keywordEvents && battle.keywordEvents[state.currentNode]) {
        return battle.keywordEvents[state.currentNode];
      }
      return null;
    }

    function getAvailableChoices() {
      if (state.currentNode === 'RESULT') return [];
      const node = getCurrentNodeData();
      if (!node) return [];
      if (state.currentNode === 'EV_NEG') {
        return node.choices.slice();
      }
      if (state.currentNode === 'EV_BATTLE') {
        // 仅展示本局实际存在对应加权关键词事件的基础导向选项卡（防止点到空导向）
        const activeBases = new Set(battle.targets.map((t) => t.base));
        const filtered = node.choices.filter((c) => activeBases.has(c.base));
        return filtered.length ? filtered : node.choices.slice();
      }
      // EV_K1~3：删去指向已访问/已舍弃事件的卡；若下一步已达链长上限，仅保留直达结果卡
      const mustEndNext = (state.stepsTaken + 1) >= (battle.maxChainLength - 1);
      let list = node.choices.filter((c) => {
        if (state.visitedNodes.has(c.target) || state.discardedNodes.has(c.target)) return false;
        if (mustEndNext && !(battle.results && battle.results[c.target])) return false;
        return true;
      });
      if (!list.length) {
        const fallback = node.choices.find((c) => battle.results && battle.results[c.target]);
        if (fallback) {
          list = [fallback];
        } else {
          list = [{
            label: '收束局势',
            desc: '顺着眼下局势顺水推舟，迎来最终结果。',
            transition: '双方动作在瞬间定格，这场交锋终于分出了结果。',
            target: node.resultId,
            iconKey: pickIconKey(node.keyword, node.base)
          }];
        }
      }
      return list;
    }

    function finishAtResult(resId) {
      const res = (battle.results && battle.results[resId]) || battle.results[battle.targets[0].id];
      state.result = res;
      state.currentNode = 'RESULT';
      return { done: true, result: res };
    }

    function choose(choiceIdx) {
      const choices = getAvailableChoices();
      const picked = choices[choiceIdx];
      if (!picked) return { done: state.currentNode === 'RESULT', result: state.result };

      const node = getCurrentNodeData();
      state.stepsTaken += 1;
      state.lastTransition = picked.transition || '';

      if (state.currentNode === 'EV_NEG') {
        state.visitedNodes.add('EV_NEG');
        state.logs.negotiationChoice = { eventTitle: node.title, choiceLabel: picked.label, transition: picked.transition };
        if (picked.target === 'EV_BATTLE') {
          state.currentNode = 'EV_BATTLE';
          return { done: false };
        }
        return finishAtResult(picked.target);
      }

      if (state.currentNode === 'EV_BATTLE') {
        state.visitedNodes.add('EV_BATTLE');
        state.logs.processLogs.push({ eventTitle: node.title, choiceLabel: picked.label, transition: picked.transition });
        const chosenBase = picked.base;
        const matchingKeyIds = [];
        Object.values(battle.keywordEvents || {}).forEach((kEv) => {
          if (kEv.base !== chosenBase) {
            state.discardedNodes.add(kEv.id);
          } else if (!state.visitedNodes.has(kEv.id)) {
            matchingKeyIds.push(kEv.id);
          }
        });
        if (!matchingKeyIds.length || state.stepsTaken >= battle.maxChainLength - 1) {
          const fallbackT = battle.targets.find((t) => t.base === chosenBase) || battle.targets[0];
          return finishAtResult(fallbackT.id);
        }
        const nextKeyId = matchingKeyIds[Math.floor(rand() * matchingKeyIds.length)];
        state.currentNode = nextKeyId;
        return { done: false };
      }

      // 当前处于 EV_K1 / EV_K2 / EV_K3
      const curKeyId = state.currentNode;
      state.visitedNodes.add(curKeyId);
      state.logs.processLogs.push({ eventTitle: node.title, choiceLabel: picked.label, transition: picked.transition });

      if (battle.results && battle.results[picked.target]) {
        return finishAtResult(picked.target);
      }
      if (
        battle.keywordEvents &&
        battle.keywordEvents[picked.target] &&
        !state.visitedNodes.has(picked.target) &&
        !state.discardedNodes.has(picked.target) &&
        state.stepsTaken < battle.maxChainLength - 1
      ) {
        state.currentNode = picked.target;
        return { done: false };
      }
      return finishAtResult(node.resultId);
    }

    return {
      state,
      getCurrentNodeData,
      getAvailableChoices,
      choose
    };
  }

  // 最终战报：严格按 1.交涉阶段（含开战/失败过渡） → 2.交锋经过（含每步过渡） → 3.战斗结果 组合
  function validateBattleData(raw, targets, maxChainLength) {
    const obj = typeof raw === 'string' ? extractJsonObject(raw) : raw;
    const requireText = (value, field) => {
      if (typeof value !== 'string' || !value.trim()) throw new Error(field + ' 缺少正文');
    };
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('回复缺少战斗 JSON 对象');
    const nodes = [
      ['EV_NEG', obj.EV_NEG], ['EV_BATTLE', obj.EV_BATTLE],
      ...targets.map((target) => [target.keyId, obj.keywordEvents && obj.keywordEvents[target.keyId]])
    ];
    const validTargets = new Set(['EV_BATTLE', ...targets.map((t) => t.keyId), ...targets.map((t) => t.id)]);
    const bases = new Set(targets.map((t) => t.baseCode));
    for (const [id, node] of nodes) {
      requireText(node && node.title, id + '.title');
      requireText(node && node.desc, id + '.desc');
      if (!Array.isArray(node.choices) || !node.choices.length) throw new Error(id + ' 缺少选项');
      const expectedCount = id === 'EV_NEG' ? 1 + targets.filter((t) => t.baseCode === 'B_FAIL').length
        : (id === 'EV_BATTLE' && bases.size > 1 ? bases.size : 3);
      if (node.choices.length !== expectedCount) throw new Error(id + ' 选项数量应为 ' + expectedCount);
      for (const choice of node.choices) {
        requireText(choice && choice.label, id + '.label');
        requireText(choice && choice.desc, id + '.choice.desc');
        requireText(choice && choice.transition, id + '.transition');
        if (id === 'EV_BATTLE') {
          if (!bases.has(choice.baseCode)) throw new Error(id + ' 选项基础导向无效');
        } else if (!validTargets.has(choice.target) || choice.target === id ||
          (id !== 'EV_NEG' && choice.target === 'EV_BATTLE') ||
          (id === 'EV_NEG' && choice.target !== 'EV_BATTLE' && !targets.some((t) => t.baseCode === 'B_FAIL' && t.id === choice.target))) {
          throw new Error(id + ' 选项跳转目标无效');
        }
      }
    }
    requireText(obj.EV_NEG.logPrefix, 'EV_NEG.logPrefix');
    if ([...bases].some((base) => !obj.EV_BATTLE.choices.some((choice) => choice.baseCode === base))) {
      throw new Error('开战事件未覆盖本局基础导向');
    }
    if (!obj.EV_NEG.choices.some((choice) => choice.target === 'EV_BATTLE')) throw new Error('交涉事件缺少开战选项');
    for (const target of targets) {
      const result = obj.results && obj.results[target.id];
      requireText(result && result.title, target.id + '.title');
      requireText(result && result.log, target.id + '.log');
      if (!obj.keywordEvents[target.keyId].choices.some((choice) => choice.target === target.id)) {
        throw new Error(target.keyId + ' 缺少直达对应结果的选项');
      }
    }
    return normalizeBattleData(obj, targets, maxChainLength);
  }

  function buildEditableReport(opts) {
    const res = opts.result || {};
    const logs = opts.logs || {};
    const paragraphs = [
      logs.negotiationPrefix,
      logs.negotiationChoice && logs.negotiationChoice.transition,
      ...(Array.isArray(logs.processLogs) ? logs.processLogs.map((entry) => entry && entry.transition) : []),
      res.log
    ].filter((text) => typeof text === 'string' && text.trim()).map((text) => text.trim());
    paragraphs.push('（请依据以上战斗经过与结果，沉浸式描写本场战斗，并自然衔接后续剧情与状态变化。）');
    return paragraphs.join('\n\n');
  }

  window.LPGardenCombatEngine = {
    BASE_ORIENTATIONS,
    BASE_CODES,
    CODE_TO_BASE,
    ORIENTATION_POOLS,
    ATTITUDE_WEIGHT_KEYS,
    ALL_KEYWORDS,
    KEYWORD_GLOSSARY,
    LEVEL_POWER,
    COMBAT_ATTITUDES,
    COMMAND_ATTITUDES,
    evaluatePowerGap,
    rollCombatTargets,
    buildPreGenMessages,
    normalizeBattleData,
    createBattleSession,
    validateBattleData,
    buildEditableReport
  };
})();
