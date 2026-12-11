(function () {
  'use strict';

  const QUICK_OPTIONS = [
    {
      id: 'lore-fix',
      label: '设定错误',
      text: '核对并修正本楼中与《花园巡防官》世界观及当前状态变量冲突的设定错误（如地表/地下层级混淆、伊菈/伊芙生理特征错误、未引欲却使用超能力、越级战力表现等），在不偏离核心剧情的前提下使所有细节严格符合设定。'
    },
    {
      id: 'ooc-fix',
      label: '人物OOC',
      text: '修正人物言行、语气与心理描写中的 OOC 问题，严格贴合各角色的身份立场、性格底色及当前好感度与关系状态，避免角色突然降智、无缘由顺从或情绪断层。'
    },
    {
      id: 'nsfw-pace',
      label: '性爱节奏过快',
      text: '放慢亲密与性爱桥段的推进节奏，补足前戏、情绪铺垫、感官细节与双方反应拉扯，避免一步到位或机械跳过过程，让氛围与生理反应递进更自然。'
    },
    {
      id: 'anti-ai',
      label: '去AI味',
      text: '删去套路化的 AI 腔、刻意排比、结尾强行升华与油腻浮夸台词，改用自然克制的叙述与口语化对话，消除重复句式。'
    },
    {
      id: 'no-godmod',
      label: '禁止抢话',
      text: '删除代写玩家台词、擅自替玩家做决定或越过玩家直接推进后续行动的内容，把剧情自然停留在需要玩家回应的节点，将主动权交还给玩家。'
    },
    {
      id: 'more-detail',
      label: '补细节扩写',
      text: '在保持原剧情走向不变的前提下，补充场景氛围、光影气味、肢体微动作与心理留白等具体描写，增强画面感并适当充实篇幅。'
    }
  ];

  function getOptions() {
    return QUICK_OPTIONS.map((o) => Object.assign({}, o));
  }

  function buildFeedbackText(selectedIds, extraNote) {
    const idSet = new Set(Array.isArray(selectedIds) ? selectedIds : []);
    const parts = QUICK_OPTIONS.filter((o) => idSet.has(o.id)).map((o) => o.text);
    const note = String(extraNote || '').trim();
    if (note) parts.push(note);
    return parts.join('\n');
  }

  window.LPGardenRewriteLib = {
    getOptions,
    buildFeedbackText
  };
})();
