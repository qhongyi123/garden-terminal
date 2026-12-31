(function () {
  'use strict';

  const DEFAULT_WALLPAPERS = [
    { id: 'default', name: '等高线底纹', value: '' },
    { id: 'bio-mist', name: '生态雾白', value: 'linear-gradient(155deg,#f3f6f4 0%,#dde9e2 55%,#cde0d5 100%)' },
    { id: 'concrete', name: '冷灰混凝土', value: 'linear-gradient(155deg,#edf1f4 0%,#d7e0e8 55%,#c5d2dd 100%)' },
    { id: 'obsidian', name: '深空黑曜', value: 'linear-gradient(155deg,#101513 0%,#19221e 55%,#0c100e 100%)' }
  ];

  const LONG_TIMEOUT_METHODS = new Set(['api:call', 'api:fetchModels', 'host:getGardenContext', 'host:getForumContext', 'host:rewriteChatFloor']);

  function buildMockGardenReply(messages) {
    const userMsg = (Array.isArray(messages) ? messages : []).filter((m) => m && m.role === 'user').map((m) => String(m.content || '')).join('\n');
    if (/花潮(?:刷新)?生成/.test(userMsg)) {
      const mReg = userMsg.match(/为「([^」]+)区」花潮(?:刷新)?生成/);
      const regName = mReg ? mReg[1] : '雏菊';
      const wantTrends = /热搜榜顺带刷新任务|顺带刷新热搜榜/.test(userMsg);
      const payload = {
        posts: [
          {
            authorInfo: { nickname: '夜巡热可可', email: '@night_cocoa', region: regName, affiliation: regName + '外勤 · B级' },
            postInfo: {
              publishedAt: '刚刚',
              topics: ['#' + regName + '夜巡实况', '#圣母小助手手下留情'],
              content: {
                type: 'graphic',
                text: '刚结束外环晚班回到基地，顺手在更衣室门口拍了张制服领口透气的照片，结果不到十秒就被圣母小助手贴了风纪打码……我连拉链都没拉下来啊喂！',
                photos: [{ title: '更衣室走廊刚下班的背影', description: '暖黄走廊灯光下，巡防官把外套搭在臂弯里，白衬衫衣领微微敞开，手里拎着一杯冒热气的可可。' }],
                poll: null,
                video: null
              }
            },
            likes: 618, reposts: 74, views: 9420, commentCount: 162,
            comments: [
              { author: '三号穹顶摸鱼王', text: '圣母小助手今天绩效KPI拉满，我刚才发张白丝鞋带图也被吞了哈哈哈哈。' },
              { author: '后勤茶水间长老', text: '快下来一楼喝碗热的，刚出炉的司康还有最后三块！' },
              { author: '夜猫子巡防', text: '求发一下未打码原图描述，姐妹们靠文字脑补也行！' }
            ]
          },
          {
            authorInfo: { nickname: '蜜露试吃雷达', email: '@miel_radar', region: regName, affiliation: '后勤补给 · 试吃员' },
            postInfo: {
              publishedAt: '6分钟前',
              topics: ['#' + regName + '宵夜投票', '#蜜露速递'],
              content: {
                type: 'graphic',
                text: '今晚值班室拼单蜜露速递，姐妹们快帮我选一下压轴甜品！再不下单二楼那家焦糖布丁又要售罄了！',
                photos: [],
                poll: {
                  options: [
                    { label: '双倍焦糖布丁配冰美式', votes: 312 },
                    { label: '热乎黑椒牛排便当', votes: 289 }
                  ],
                  picked: -1
                },
                video: null
              }
            },
            likes: 425, reposts: 41, views: 6180, commentCount: 95,
            comments: [
              { author: '干饭先锋队', text: '成年人全都要！刚发了花园币别省着！' },
              { author: '值班室摸鱼菌', text: '投了牛排，夜巡不吃肉真的顶不住。' }
            ]
          }
        ]
      };
      if (wantTrends) {
        payload.trends = [
          { tag: '#' + regName + '夜巡风纪打码名场面', count: '13.2万 讨论', hot: true },
          { tag: '#蜜露深夜拼单大战', count: '9.4万 讨论', hot: true },
          { tag: '#' + regName + '巡防官换装测评', count: '6.8万 讨论', hot: false },
          { tag: '#外环异常潮汐速报', count: '4.5万 讨论', hot: false },
          { tag: '#圣母小助手今天也在加班', count: '3.2万 讨论', hot: false }
        ];
      }
      return JSON.stringify(payload);
    }
    if (userMsg.includes('巡防官成人影片目录')) {
      const isVip = userMsg.includes('会员制影厅');
      return JSON.stringify({
        videos: [
          { category: isVip ? '无码原档' : '自拍', code: isVip ? 'VIP-5001' : 'BJ-2001', duration: isVip ? '51:20' : '27:40', size: isVip ? '4.62 GB' : '1.52 GB', quality: isVip ? '4K' : '1080P', title: isVip ? '【4K无码刷新】夜巡归来后的更衣室秘密：双人贴身缠绵完整母带' : '【实时刷新】刚结束花冠层夜班，回宿舍忘关终端镜头后的私密自拍', author: isVip ? '暗房原片库' : '樱花味抑制剂', views: isVip ? 236000 : 148000, summary: '离线预览仿真刷新生成的示例片单，点击下载链接即可测试完整正片生成流程。' },
          { category: isVip ? '伊菈特辑' : '制服', code: isVip ? 'VIP-5002' : 'BJ-2002', duration: isVip ? '46:15' : '33:10', size: isVip ? '3.98 GB' : '1.88 GB', quality: isVip ? '4K' : '1080P', title: isVip ? '【伊菈过载实录】被伊芙搭档诱发后的深层失控特辑' : '新款白色弹力执勤服试穿测评：拉链卡住后的意外发展', author: isVip ? '伊菈观察日记' : '三号穹顶摸鱼王', views: isVip ? 198000 : 112000, summary: '离线预览仿真刷新生成的第二部影片，支持按分类筛选与一键下载正片。' }
        ]
      });
    }
    if (userMsg.includes('请完整写出以下影片的正片内容')) {
      return JSON.stringify({
        script: '[00:00 开场]\n柔和的暖光洒在花苞之巢宿舍的穿衣镜前，镜头稳稳架在床头柜上，清晰收录了门锁落下的轻响与呼吸声。\n\n[08:30 升温]\n巡防官制服的金属搭扣被指尖一颗颗解开，布料滑落肩头，微热的肌肤在柔光下泛起淡淡红晕……\n\n[22:15 高潮]\n镜头缓缓推近，失控的喘息与低语在安静的室内清晰回荡。\n\n[尾声]\n（当前为离线预览仿真生成的完整正片占位；接入真实酒馆 API 后将按本片标题、分类与世界观完整写出 1200~2200 字正片实录。）',
        highlights: ['第一视角近景收音', '巡防官制服反差细节', '完整时间轴分段'],
        comments: [{ author: '夜班咖啡续命', text: '下载速度真快，细节太顶了！' }, { author: '薄荷放映室', text: '已收藏，建议戴耳机观看~' }]
      });
    }
    if (userMsg.includes('爆菊论坛讨论帖')) {
      return JSON.stringify({
        topics: [
          { board: '观影交流', pin: '', author: '奶糖味圣杯', replies: 31, views: 4120, lastTime: '刚刚', title: '【刚刷到的新片】VIP-5001 完整正片太绝了，姐妹们快去下！', posts: [{ who: '奶糖味圣杯', time: '刚刚', text: '刚花 1000 花园币解锁了会员厅，第一部就下了 VIP-5001，值回票价！' }, { who: '巴黎夜未眠', time: '刚刚', text: '火速跟上！' }] },
          { board: '求片寻源', pin: '', author: '铁砧小队副手', replies: 19, views: 2380, lastTime: '2分钟前', title: '求推荐洋甘菊花区风格的硬核制服片，越真实越好', posts: [{ who: '铁砧小队副手', time: '2分钟前', text: '最近迷上了北方硬核风，有同好指路一下编号吗？' }] }
        ]
      });
    }
    if (userMsg.includes('花园论坛') && userMsg.includes('总部公告')) {
      return JSON.stringify({
        announcements: [
          { tag: '紧急', title: '东区外环欲魔潮汐预警（请各小队加强夜巡）', summary: '监测到微弱波动，建议双人以上编组执勤。' },
          { tag: '通知', title: '本月原液上缴配额核算窗口已开放', summary: '请在月底前前往内务局终端核对绩效积分。' },
          { tag: '维护', title: '蜜露之馆二层配给站将于明晨例行检修', summary: '检修期间可移步一层大食堂或补给窗口。' },
          { tag: '演习', title: '跨花区联合次领域协同演练报名通道开启', summary: '完成演练可额外获得 300 工作积分。' }
        ],
        posts: [
          { author: '三号穹顶摸鱼王', time: '8分钟前', title: '今天巡逻遇到一只超级懒的史莱姆欲魔笑死我了', tags: ['#日常巡逻', '#欲魔图鉴'], content: '本来都拉满警戒了，结果它贴着路灯柱子一动不动，我拿拘束器轻轻一碰直接滚进收纳罐里，今天 KPI 稳了！', comments: [{ author: '夜班咖啡续命', content: '羡慕哭了，我昨天追凝结型追了三条街。' }, { author: '后勤小透明', content: '记得回来把圣杯密封圈洗一下哦前辈~' }] },
          { author: '樱花味抑制剂', time: '26分钟前', title: '蜜露三层新上的焦糖布丁真的绝了！', tags: ['#蜜露三层', '#招牌菜'], content: '刚交完这个月指标犒劳自己一顿，三层窗口限量供应，下午四点去刚好还有最后两份，姐妹们冲！', comments: [{ author: '铁砧小队副手', content: '留一份给我！马上换班！' }, { author: '白昼灯', content: '收藏了，明天发了花园币就去。' }] },
          { author: '次领域菜鸟', time: '1小时前', title: '求助：展开次领域时总是慢半拍怎么办？', tags: ['#展开时机', '#新人磨合'], content: '模拟考核每次都卡在同步延迟 0.5 秒，前辈们平时是怎么练手感的呀？', comments: [{ author: '巡防老油条', content: '别盯着指示灯，听嗡鸣声变调那一瞬直接按下去就行。' }, { author: '风铃草', content: '先把能源校准调到稳定档，手感会顺很多。' }] }
        ],
        tasks: [
          { title: '【D级】中区广场例行巡视与原液采集', details: '在中区商业街及周边公共区域巡逻 2 小时，完成基础采集指标并上传巡防日志。', reward: '250 花园币' },
          { title: '【C级】西闸外环小型欲魔清理委托', details: '协助外勤小队清除西闸附近游荡的凝结型欲魔，确保补给车队通行安全。', reward: '520 花园币' },
          { title: '【B级】疑似枯萎教会据点外围侦察', details: '前往旧港区外围核实可疑物资流动线索，无需正面交战，带回影像与频段记录即可。', reward: '1100 工作积分' }
        ],
        fortune_text: '今日执勤顺风顺水，巡逻路上容易撞见前辈请客，顺带小心晚上回宿舍被室友拉着聊到半夜哦~',
        fortune_level: '大吉',
        fortune_advice: '宜：趁早完成巡防指标去蜜露之馆加餐；忌：忘记给便携终端充电。'
      });
    }
    if (userMsg.includes('附近的人')) {
      return JSON.stringify({
        people: [
          { terminalId: 'G-408219-A', nickname: '风铃草', realName: '苏念', identity: '温室养护员', bio: '今天湿度刚调好，别乱碰玻璃穹顶', distance: '180m', description: '负责东区生态穹顶的日常巡检与营养液配比，随身带着剪枝钳。', region: '花园东区-三号温室', moments: [{ content: '三号穹顶的银叶兰终于抽芽了，比预计早了两天。', time: '12分钟前' }] },
          { terminalId: 'G-719504-K', nickname: '铁砧', realName: '陆沉', identity: '外环巡防队员', bio: '夜班交接中，有事留言', distance: '620m', description: '驻守外环闸口的老队员，话不多但对巡防路线了如指掌。', region: '外环-西闸岗亭', moments: [{ content: '今晚风沙有点大，补给车晚点了二十分钟。', time: '45分钟前' }] },
          { terminalId: 'G-330188-M', nickname: '白昼灯', realName: '林汐', identity: '档案整理员', bio: '旧终端日志永远理不完…', distance: '1.1km', description: '在中央资料库整理往期通讯备份，习惯用便利贴记下奇怪的终端号。', region: '中央区-资料馆', moments: [{ content: '在旧档案柜里翻出一张十年前的花园平面图。', time: '2小时前' }] }
        ]
      });
    }
    if (userMsg.includes('可能认识的人')) {
      return JSON.stringify({
        people: [
          { terminalId: 'G-902411-S', nickname: '巡林客', realName: '沈砚', identity: '花园巡防官', bio: '巡逻间隙看一眼消息', reason: '同属巡防联络网', description: '经常在中区与外环之间往返，习惯把重要通知写在终端备忘里。', region: '花园中区-巡防署', fromWorldBook: true, moments: [{ content: '巡防路线表已更新，大家出发前记得核对频段。', time: '28分钟前' }] },
          { terminalId: 'G-514820-R', nickname: '琥珀茶', realName: '温岚', identity: '配给站店长', bio: '热茶刚煮好，路过进来歇脚', reason: '常去补给点', description: '经营花园中区的小型补给站，消息灵通，认识大半个区的巡防员。', region: '花园中区-补给站', fromWorldBook: false, moments: [{ content: '新到一批蜂蜜饼干，留了两盒在柜台后面。', time: '1小时前' }] },
          { terminalId: 'G-682315-V', nickname: '零号频段', realName: '周明', identity: '通讯维护师', bio: '信号满格就是最好的消息', reason: '近期终端检修', description: '负责维护花园终端中继塔，偶尔会在深夜测试加密频道。', region: '北区-中继塔', fromWorldBook: false, moments: [{ content: '中继塔固件升级完成，延迟降了 18ms。', time: '3小时前' }] }
        ]
      });
    }
    if (userMsg.includes('搜索查询')) {
      return JSON.stringify({
        results: [
          { terminalId: 'G-884120-X', nickname: '回声节点', realName: '顾遥', identity: '情报联络员', bio: '按编号找人比按名字准', matchReason: '关键词匹配终端档案' }
        ]
      });
    }
    if (userMsg.includes('详细个人档案')) {
      return JSON.stringify({
        terminalId: 'G-902411-S', nickname: '巡林客', realName: '沈砚', identity: '花园巡防官',
        bio: '巡逻间隙看一眼消息', description: '做事干脆利落，不爱客套；但只要发来求助定位，基本都会第一时间回复。',
        region: '花园中区-巡防署',
        moments: [
          { content: '刚巡完南门一圈，照明灯换了新的，亮堂多了。', time: '40分钟前' },
          { content: '谁把我的便携终端充电线顺走了，自觉还回来。', time: '昨天' },
          { content: '雨停了，穹顶外侧的水汽散得挺快。', time: '3天前' }
        ]
      });
    }
    if (userMsg.includes('朋友圈动态')) {
      return JSON.stringify({
        moments: [
          { content: '刚忙完手头这一阵，终于能喘口气喝口热的了。', time: '刚刚' },
          { content: '听说今晚中区广场有临时集市，待会儿过去逛逛。', time: '18分钟前' }
        ]
      });
    }
    if (userMsg.includes('正文可互动人物提取')) {
      return JSON.stringify({
        people: [
          { name: '风铃草', identity: '温室养护员', bio: '在三号温室养护银叶兰', excerpt: '风铃草笑着招了招手，递来一杯热花茶。' },
          { name: '白昼灯', identity: '档案整理员', bio: '负责中央资料馆旧终端归档', excerpt: '白昼灯合上文件夹，低声提醒你核对今晚的频段。' }
        ]
      });
    }
    if (userMsg.includes('群聊名称：')) {
      return '风铃草: 收到！我这边三号温室一切正常~\n铁砧: 刚换完班，有事直接喊我。\n白昼灯: 我顺手把刚刚的记录也归档啦。';
    }
    return '收到啦，我刚好在线。\n你那边现在方便吗？有事直接跟我说就行~';
  }

  function createStandaloneMock() {
    const memStore = new Map();
    const listeners = new Map();
    const emit = (ev, data) => {
      for (const fn of (listeners.get(ev) || []).slice()) {
        try { fn(data); } catch (_) {}
      }
    };
    const lsGet = (k) => {
      try { return localStorage.getItem(k); } catch (_) { return memStore.has(k) ? memStore.get(k) : null; }
    };
    const lsSet = (k, v) => {
      const s = String(v == null ? '' : v);
      try { localStorage.setItem(k, s); } catch (_) { memStore.set(k, s); }
    };
    const lsDel = (k) => {
      try { localStorage.removeItem(k); } catch (_) { memStore.delete(k); }
    };
    const lsKeys = (pref) => {
      const keys = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && /^(?:garden_terminal|garden_forum|garden_mod)_/.test(k) && (!pref || k.startsWith(pref))) keys.push(k);
        }
      } catch (_) {
        for (const k of memStore.keys()) {
          if (/^(?:garden_terminal|garden_forum|garden_mod)_/.test(k) && (!pref || k.startsWith(pref))) keys.push(k);
        }
      }
      return keys;
    };
    const hashPairStr = (str) => {
      let a = 2166136261, b = 5381;
      const s = String(str || '');
      for (let i = 0; i < s.length; i++) {
        a = Math.imul(a ^ s.charCodeAt(i), 16777619);
        b = Math.imul(b, 33) ^ s.charCodeAt(i);
      }
      return (a >>> 0).toString(16) + '_' + (b >>> 0).toString(16);
    };
    const sanitizeLegacyCid = (cid) => String(cid || 'default').replace(/[^a-zA-Z0-9_\-:.]/g, '_').slice(0, 64) || 'default';
    const sanitizeTerminalCid = (cid) => {
      const raw = String(cid || 'default');
      return sanitizeLegacyCid(raw) === raw ? raw : ('cid_' + hashPairStr(raw));
    };
    const globalsStorageKey = (cid) => 'garden_mod_vars_v1_' + hashPairStr(String(cid || ''));
    const collectChatKeys = (targetChatId) => {
      const cid = String(targetChatId || 'preview-chat');
      const termPrefix = 'garden_terminal_' + sanitizeTerminalCid(cid) + '_';
      const forumKey = 'garden_forum_' + sanitizeLegacyCid(cid) + '_data';
      const globalsKey = globalsStorageKey(cid);
      const profileKey = 'garden_terminal_global_profile_card';
      const terminalKeys = lsKeys(termPrefix);
      return { cid, termPrefix, forumKey, globalsKey, profileKey, terminalKeys };
    };
    const summarizeChat = (targetChatId) => {
      const info = collectChatKeys(targetChatId);
      let contactsCount = 0, groupsCount = 0, chatLogsCount = 0;
      for (const k of info.terminalKeys) {
        const suf = k.slice(info.termPrefix.length);
        if (suf === 'state') {
          try {
            const st = JSON.parse(lsGet(k) || 'null');
            if (st && Array.isArray(st.friends)) contactsCount = st.friends.length;
            if (st && Array.isArray(st.groups)) groupsCount = st.groups.length;
          } catch (_) {}
        } else if (suf.startsWith('chat_') || suf.startsWith('gchat_')) {
          chatLogsCount++;
        }
      }
      const hasForum = Boolean(lsGet(info.forumKey));
      let globalsCount = 0;
      const rawG = lsGet(info.globalsKey);
      if (rawG) {
        try {
          const doc = JSON.parse(rawG);
          if (doc && doc.values && typeof doc.values === 'object') globalsCount = Object.keys(doc.values).length;
        } catch (_) {}
      }
      const keysCount = info.terminalKeys.length + (hasForum ? 1 : 0) + (globalsCount > 0 ? 1 : 0);
      const hasData = contactsCount > 0 || groupsCount > 0 || chatLogsCount > 0 || hasForum || globalsCount > 0;
      return { chatId: info.cid, hasData, contactsCount, groupsCount, chatLogsCount, hasForum, globalsCount, keysCount };
    };
    const settings = {
      wallpaper: { type: 'preset', presetId: 'default', value: '' },
      apiProfiles: [{ id: 'default-api', name: '默认接口', provider: 'openai', apiUrl: 'https://api.openai.com/v1/chat/completions', apiKey: '', model: 'gpt-4o-mini', maxTokens: 2048, temperature: 0.7 }],
      activeApiProfileId: 'default-api',
      apiConfig: { id: 'default-api', name: '默认接口', provider: 'openai', apiUrl: 'https://api.openai.com/v1/chat/completions', apiKey: '', model: 'gpt-4o-mini', maxTokens: 2048, temperature: 0.7 },
      apiRouting: { mode: 'custom', lightModel: '' },
      presetFollowHost: false,
      presetSource: 'custom',
      protectOutgoingPrompt: false,
      textTransform: { enabled: false, mode: 'zwc' },
      system: { clockSource: 'system', mvuTimePath: '世界.时间' },
      presets: (function () { try { const r = localStorage.getItem('lp_preview_presets_v1'); return r ? JSON.parse(r) : []; } catch (_) { return []; } })(),
      activePresetId: (function () { try { return localStorage.getItem('lp_preview_active_preset_v1') || null; } catch (_) { return null; } })()
    };
    const inspector = {
      filter: 'all',
      apiCalls: [
        { id: 1, time: '21:44:12', provider: 'openai', model: 'gpt-4o-mini', status: 'ok', duration: 486, endpoint: 'https://api.openai.com/v1/chat/completions', messages: [{ role: 'user', content: '读取花园生态区当前状态' }], response: '生态穹顶湿度 62%，系统各节点同步稳定。', error: null }
      ],
      consoleLogs: [
        { id: 1, time: '21:44:12', type: 'log', message: '[API #1] 响应成功 (486ms) · openai / gpt-4o-mini\n返回长度: 24 字符\n内容预览:\n生态穹顶湿度 62%，系统各节点同步稳定。' }
      ]
    };
    const apps = [
      { id: 'settings', name: '设置', dockOnly: true, builtin: true },
      { id: 'prompt-viewer', name: '提示词查看器', dockOnly: false, builtin: true },
      { id: 'quick-note', name: '备忘终端', dockOnly: false, builtin: true }
    ];
    const mockMvuStatus = {
      linked: true,
      user: {
        name: '园丁预览',
        identity: '雏菊总部 · 外勤巡防科 · 资深巡防官',
        fakeIdentity: '生态穹顶实习生',
        bodyState: '精力充沛、微热',
        surroundings: '风铃草, 铁砧, 三号生态穹顶',
        psyche: '今天巡防路线还算平静，待会儿顺路去蜜露之馆买份焦糖布丁。',
        inventory: {
          '便携圣杯 Mk.II': { rawKey: '便携圣杯 Mk.II', 数量: 1, 信息: '标准采集容器，密封状态良好' },
          '次领域展开器': { rawKey: '次领域展开器', 数量: 1, 信息: '应急展开用战术模块' },
          '樱花味抑制剂': { rawKey: '樱花味抑制剂', 数量: 3, 信息: '缓解渴求波动的常备药剂' }
        },
        powerGrade: 'B',
        powerPercent: 68,
        cravingType: 'ET',
        cravingVal: 32,
        doc: {
          status: true,
          type: 'ET',
          level: 'B',
          energy: { type: '以太原液', available: 760, cap: 1024 },
          dp: { status: true, type: '翡翠欲宫' },
          doList: [
            { name: '荆棘拘束', value: '短时束缚小型欲魔并稳定次领域边缘', status: 'awake' },
            { name: '潮汐共鸣', value: '感应半径 500 米内的异常欲魔波动', status: 'sleep' }
          ]
        }
      },
      tasks: [
        { id: 't1', title: '东区外环常规巡逻', brief: '巡查三号温室至西闸沿线，排查小型凝结型欲魔并上传巡防报告。', deadline: '今日 22:00', reward: '350 花园币', status: '进行中', grade: 'C级', clue: '留意西闸监控盲区残留的异常以太波动' },
        { id: 't2', title: '核查旧港区可疑频段', brief: '采集枯萎教会外围通讯信号，避免正面冲突。', deadline: '明日 18:00', reward: '900 工作积分', status: '待执行', grade: 'B级', clue: '' }
      ],
      people: [
        { name: '风铃草', relationship: '友好', mood: '轻松', favorability: '48', situation: '在三号温室养护银叶兰' },
        { name: '铁砧', relationship: '普通', mood: '沉稳', favorability: '22', situation: '在西闸岗亭交接夜班' }
      ],
      combat: { status: '未交战', attitude: '稳重周全', allies: {}, enemies: {} },
      special: null,
      phone: {
        待触发事件: {},
        持续状态: { 花粉邀约信号: '无', 花之网热度: '无' },
        近期动态: []
      },
      economy: {
        花园币: 3000,
        工作积分: 0,
        影子金币: 0
      }
    };
    const mockGardenClock = {
      linked: true,
      date: '2111/10/28',
      time: '15:10',
      period: '下午',
      rawTime: '下午 - 15:10',
      location: '日本-东京-雏菊总部-巡防员办公室',
      weather: '（室内）人工恒温',
      stage: '日常',
      ttk: false
    };

    function snapInspector() {
      const filteredLogs = inspector.filter === 'all' ? inspector.consoleLogs.slice().reverse() : inspector.consoleLogs.filter((l) => l.type === inspector.filter).reverse();
      return { filter: inspector.filter, apiCalls: inspector.apiCalls.slice(), consoleLogs: inspector.consoleLogs.slice(), filteredLogs, apiCount: inspector.apiCalls.length, errorCount: inspector.consoleLogs.filter((l) => l.type === 'error').length };
    }

    return {
      isHostMode: () => false,
      onEvent(ev, cb) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(cb);
      },
      async request(method, params) {
        const p = params || {};
        if (method === 'state:snapshot') {
          const now = new Date();
          let savedOrb = '';
          try { savedOrb = localStorage.getItem('littlePhone_v2_orb_icon') || ''; } catch (_) {}
          return { clock: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), chatId: 'preview-chat', characterName: '默认角色（预览）', userName: '园丁预览', persona: { name: '园丁预览', description: '离线预览模式身份' }, worldTime: { date: '2111/10/28', time: '15:10', text: '当前日期：2111/10/28，时间：15:10' }, gardenClock: mockGardenClock, settings, orbIcon: savedOrb, mvuStatus: mockMvuStatus, wallpaperCss: settings.wallpaper.value, defaultWallpapers: DEFAULT_WALLPAPERS, apps, inspector: snapInspector() };
        }
        if (method === 'worldbook:applyModePreset') {
          const enCount = Array.isArray(p.enableNames) ? p.enableNames.length : 0;
          const disCount = Array.isArray(p.disableNames) ? p.disableNames.length : 0;
          return { ok: true, updatedCount: enCount + disCount, books: ['花园巡防官(离线预览)'] };
        }
        if (method === 'host:getGardenClock') return mockGardenClock;
        if (method === 'host:getChatMessages') {
          if (!window.__LP_MOCK_ST_CHAT__) {
            window.__LP_MOCK_ST_CHAT__ = [
              { index: 0, isUser: false, isSystem: false, name: '花园巡防官 · 叙事', text: '世界树升降梯缓缓停在花冠层，柔和的薄荷色指示灯亮起。蜜露之馆的午市香气顺着走廊飘了过来，你的终端屏幕上跳出一条新的执勤同步提示。\n\n（当前为离线预览仿真模式；导入酒馆后将实时同步 SillyTavern 正文对话。）', sendDate: '2111/10/28 15:08' },
              { index: 1, isUser: true, isSystem: false, name: '园丁预览', text: '我整理了一下巡防官制服的领口，顺着花冠走廊走向大厅。', sendDate: '2111/10/28 15:10' }
            ];
          }
          const list = window.__LP_MOCK_ST_CHAT__;
          return { ok: true, chatId: 'preview-chat', characterName: '花园巡防官', userName: '园丁预览', total: list.length, messages: list.slice(-(p.limit || 60)) };
        }
        if (method === 'host:sendChatMessage') {
          const txt = String(p.text || '').trim();
          if (!txt) throw new Error('发送内容不能为空');
          if (!window.__LP_MOCK_ST_CHAT__) window.__LP_MOCK_ST_CHAT__ = [];
          const list = window.__LP_MOCK_ST_CHAT__;
          const now = new Date();
          const ts = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
          list.push({ index: list.length, isUser: true, isSystem: false, name: '园丁预览', text: txt, sendDate: ts });
          setTimeout(() => {
            list.push({ index: list.length, isUser: false, isSystem: false, name: '花园巡防官 · 叙事', text: '【酒馆同步回复预览】已收到你的行动：「' + txt + '」。在真实酒馆环境中，此处将自动显示 SillyTavern 生成的最新剧情回复。', sendDate: ts });
            emit('clock-updated', mockGardenClock);
          }, 550);
          return { ok: true, sentText: txt };
        }
        if (method === 'host:getFollowStatus') {
          return { ok: true, connected: false, source: 'preview', model: 'preview-model', presetName: '离线预览预设', profiles: [], hasGenerateRaw: false };
        }
        if (method === 'host:rewriteChatFloor') {
          const list = window.__LP_MOCK_ST_CHAT__ || [];
          const target = list[p.floorIndex];
          if (!target) throw new Error('目标楼层不存在');
          if (!Array.isArray(target.swipes)) target.swipes = [target.text];
          const rewritten = '【重写版 #' + (target.swipes.length) + '】' + target.text + '\n（已按要求「' + String(p.feedbackText || '优化文笔').slice(0, 40) + '」原地重写，原稿已保留在 Swipe 1）';
          target.swipes.push(rewritten);
          target.swipeId = target.swipes.length - 1;
          target.swipeCount = target.swipes.length;
          target.text = rewritten;
          return { ok: true, floorIndex: p.floorIndex, swipeId: target.swipeId, swipeCount: target.swipeCount, text: rewritten, mvuIsolated: true };
        }
        if (method === 'host:switchChatSwipe') {
          const list = window.__LP_MOCK_ST_CHAT__ || [];
          const target = list[p.floorIndex];
          if (!target || !Array.isArray(target.swipes) || !target.swipes.length) throw new Error('无可切换版本');
          const next = ((Number(p.swipeIndex) % target.swipes.length) + target.swipes.length) % target.swipes.length;
          target.swipeId = next;
          target.text = target.swipes[next];
          return { ok: true, floorIndex: p.floorIndex, swipeId: next, swipeCount: target.swipes.length, text: target.text };
        }
        if (method === 'host:rerollChatFloor') {
          const list = window.__LP_MOCK_ST_CHAT__ || [];
          const idx = Number.isInteger(p.floorIndex) ? p.floorIndex : (list.length - 1);
          if (idx <= 0 || !list[idx]) throw new Error('该楼层不支持重刷');
          list.splice(idx);
          const now = new Date();
          const ts = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
          setTimeout(() => {
            list.push({ index: list.length, isUser: false, isSystem: false, name: '花园巡防官 · 叙事', text: '【已重刷】已舍弃上一版回复，根据你的上一条输入重新生成了全新剧情内容。', sendDate: ts });
            emit('clock-updated', mockGardenClock);
          }, 500);
          return { ok: true, deletedCount: 1, floorIndex: idx };
        }
        if (method === 'host:runSlash') return { ok: true, simulated: true };
        if (method === 'worldbook:getLorebooks') return { ok: true, books: ['花园巡防官'] };
        if (method === 'worldbook:getLorebookEntries') return { ok: true, entries: [] };
        if (method === 'worldbook:setLorebookEntries') return { ok: true };
        if (method === 'host:scanStoryCharacters') {
          return {
            ok: true,
            chatId: 'preview-chat',
            messageCount: 6,
            signature: 'preview-chat|6|风铃草:mvu:alive,铁砧:mvu:alive,白昼灯:story:alive,旧队长:story:deceased',
            characters: [
              { name: '风铃草', source: 'mvu', identity: '友好', bio: '在三号温室养护银叶兰', mood: '轻松', favorability: '48', excerpt: '友好 · 轻松 · 在三号温室养护银叶兰', lastSeenFloor: 5, vitalStatus: 'alive', vitalReason: '' },
              { name: '铁砧', source: 'mvu', identity: '普通', bio: '在西闸岗亭交接夜班', mood: '沉稳', favorability: '22', excerpt: '普通 · 沉稳 · 在西闸岗亭交接夜班', lastSeenFloor: 4, vitalStatus: 'alive', vitalReason: '' },
              { name: '白昼灯', source: 'story', identity: '正文对话角色', bio: '刚发来档案室的频段核对提醒', mood: '', favorability: '', excerpt: '白昼灯笑道：「资料馆的旧日志刚整理完，随时来拿。」', lastSeenFloor: 5, vitalStatus: 'alive', vitalReason: '' },
              { name: '旧队长', source: 'story', identity: '正文登场角色', bio: '', mood: '', favorability: '', excerpt: '路过纪念碑时想起已故的旧队长曾留下的叮嘱。', lastSeenFloor: 3, vitalStatus: 'deceased', vitalReason: '正文判定：已故的旧队长' }
            ]
          };
        }
        if (method === 'mvu:getStatus') return mockMvuStatus;
        if (method === 'mvu:resetCombat') {
          if (mockMvuStatus && mockMvuStatus.combat) {
            mockMvuStatus.combat = { status: '未交战', attitude: '稳重周全', allies: {}, enemies: {} };
          }
          emit('mvu-updated', mockMvuStatus);
          return { ok: true, mvuStatus: mockMvuStatus };
        }
        if (method === 'mvu:setCombatAttitude') {
          const valid = ['稳重周全', '全力死战', '伺机脱身', '交涉周旋', '魅惑勾引', '示弱屈从'];
          const nextAtt = String((p && p.attitude) || '').trim();
          if (!valid.includes(nextAtt)) return { ok: false, error: '无效的交战态度：' + (nextAtt || '空') };
          if (!mockMvuStatus.combat) mockMvuStatus.combat = { status: '未交战', attitude: '稳重周全', allies: {}, enemies: {} };
          mockMvuStatus.combat.attitude = nextAtt;
          emit('mvu-updated', mockMvuStatus);
          return { ok: true, attitude: nextAtt, mvuStatus: mockMvuStatus };
        }
        if (method === 'mvu:upsertPhoneEvent') {
          if (!mockMvuStatus.phone) {
            mockMvuStatus.phone = { 待触发事件: {}, 持续状态: { 花粉邀约信号: '无', 花之网热度: '无' }, 近期动态: [] };
          }
          const parseDt = (str, isNow) => {
            const m = String(str || '').trim().match(/(\d{3,4})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})(?:[^\d]+(\d{1,2})\s*[:：时点]\s*(\d{1,2}))?/);
            if (!m) return null;
            return { dayNum: Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000) };
          };
          const pushArc = (tag, k, ev, suffix) => {
            const line = ('[' + tag + '] ' + ((ev && ev.来源) || '小手机') + '·' + ((ev && ev.类型) || '日程') + '：' + String((ev && ev.摘要) || k).slice(0, 72) + (suffix ? ('（' + suffix + '）') : '')).slice(0, 140);
            mockMvuStatus.phone.近期动态 = [line].concat((mockMvuStatus.phone.近期动态 || []).filter((x) => x !== line)).slice(0, 12);
          };
          const key = String((p && (p.id || p.key || p.title)) || ('evt_' + Date.now()));
          if (p && p.remove) {
            delete mockMvuStatus.phone.待触发事件[key];
          } else {
            const prev = (mockMvuStatus.phone.待触发事件[key] && typeof mockMvuStatus.phone.待触发事件[key] === 'object') ? mockMvuStatus.phone.待触发事件[key] : {};
            const merged = Object.assign({ 类型: '其他日程', 来源: '小手机', 触发时机: '稍后', 地点: '未知', 对象: '无', 摘要: '', 状态: '待触发' }, prev, p || {});
            if (merged.状态 === '已完结' || merged.状态 === '已取消') {
              pushArc(merged.状态 === '已完结' ? '已完成' : '已取消', key, merged);
              delete mockMvuStatus.phone.待触发事件[key];
            } else {
              mockMvuStatus.phone.待触发事件[key] = merged;
            }
          }
          const nowP = parseDt(mockMvuStatus.world && mockMvuStatus.world.date, true);
          if (nowP) {
            Object.entries(mockMvuStatus.phone.待触发事件).forEach(([k, ev]) => {
              const dueP = parseDt(ev && ev.触发时机, false);
              if (dueP && (nowP.dayNum - dueP.dayNum) > 3) {
                pushArc('已过期', k, ev, '逾期超3天自动清理');
                delete mockMvuStatus.phone.待触发事件[k];
              }
            });
          }
          emit('mvu-updated', mockMvuStatus);
          return { ok: true, key, mvuStatus: mockMvuStatus };
        }
        if (method === 'mvu:updatePhoneState') {
          if (!mockMvuStatus.phone) {
            mockMvuStatus.phone = { 待触发事件: {}, 持续状态: { 花粉邀约信号: '无', 花之网热度: '无' }, 近期动态: [] };
          }
          if (p && p.花粉邀约信号 !== undefined) mockMvuStatus.phone.持续状态.花粉邀约信号 = String(p.花粉邀约信号 || '无');
          if (p && p.花之网热度 !== undefined) mockMvuStatus.phone.持续状态.花之网热度 = String(p.花之网热度 || '无');
          if (p && p.recentPost) {
            const line = String(p.recentPost).slice(0, 140);
            mockMvuStatus.phone.近期动态 = [line].concat((mockMvuStatus.phone.近期动态 || []).filter((x) => x !== line)).slice(0, 12);
          }
          if (p && Array.isArray(p.近期动态)) {
            mockMvuStatus.phone.近期动态 = p.近期动态.map((x) => String(x || '').slice(0, 140)).filter(Boolean).slice(0, 12);
          }
          emit('mvu-updated', mockMvuStatus);
          return { ok: true, mvuStatus: mockMvuStatus };
        }
        if (method === 'mvu:adjustEconomy') {
          if (!mockMvuStatus.economy) mockMvuStatus.economy = { 花园币: 3000, 工作积分: 0, 影子金币: 0 };
          const pairs = [['花园币', 'deltaGardenCoins'], ['工作积分', 'deltaWorkPoints'], ['影子金币', 'deltaShadowCoins']];
          for (const [field, dk] of pairs) {
            if (p && p[dk] !== undefined && p[dk] !== null && p[dk] !== '') {
              const d = Number(p[dk]);
              if (Number.isFinite(d)) {
                const nextVal = Math.round(mockMvuStatus.economy[field] + d);
                if (p.requireSufficient && nextVal < 0) return { ok: false, error: field + '不足' };
                mockMvuStatus.economy[field] = Math.max(0, nextVal);
              }
            } else if (p && p[field] !== undefined && p[field] !== null && p[field] !== '') {
              const v = Number(p[field]);
              if (Number.isFinite(v)) mockMvuStatus.economy[field] = Math.max(0, Math.round(v));
            }
          }
          emit('mvu-updated', mockMvuStatus);
          return { ok: true, economy: Object.assign({}, mockMvuStatus.economy), mvuStatus: mockMvuStatus };
        }
        if (method === 'mvu:upsertTask') {
          const title = String((p && (p.title || p.name)) || '').trim();
          if (!title) return { ok: false, error: '任务名称为空' };
          if (!Array.isArray(mockMvuStatus.tasks)) mockMvuStatus.tasks = [];
          const idx = mockMvuStatus.tasks.findIndex((t) => t && t.title === title);
          const prevTask = idx >= 0 ? mockMvuStatus.tasks[idx] : null;
          const hasClue = Boolean(p && (p.线索 !== undefined || p.clue !== undefined));
          const clue = hasClue
            ? String(p.线索 !== undefined ? p.线索 : p.clue).trim()
            : String((prevTask && prevTask.clue) || '').trim();
          const goalStr = String((p && (p.目标 !== undefined ? p.目标 : (p.简述 !== undefined ? p.简述 : (p.brief || p.details)))) || '');
          const nextTask = {
            id: (prevTask && prevTask.id) || ('t-' + Date.now().toString(36)),
            title,
            goal: goalStr,
            brief: goalStr,
            deadline: String((p && (p.期限 !== undefined ? p.期限 : p.deadline)) || '无') || '无',
            reward: String((p && (p.报酬 !== undefined ? p.报酬 : p.reward)) || '无') || '无',
            status: String((p && (p.状态 !== undefined ? p.状态 : p.status)) || '进行中') || '进行中',
            grade: String((p && (p.难度 !== undefined ? p.难度 : p.grade)) || '无') || '无',
            clue
          };
          if (idx >= 0) mockMvuStatus.tasks[idx] = nextTask;
          else mockMvuStatus.tasks.push(nextTask);
          const activeList = mockMvuStatus.tasks.filter((t) => t && (!t.status || t.status === '进行中'));
          if (activeList.length > 3) {
            for (let i = 0; i < activeList.length - 3; i++) activeList[i].status = '搁置';
          } else if (activeList.length < 3 && (nextTask.status === '已完成' || nextTask.status === '失败')) {
            const shelved = mockMvuStatus.tasks.filter((t) => t && t.status === '搁置');
            for (let i = 0; i < Math.min(3 - activeList.length, shelved.length); i++) shelved[i].status = '进行中';
          }
          emit('mvu-updated', mockMvuStatus);
          return { ok: true, mvuStatus: mockMvuStatus };
        }
        if (method === 'mvu:deleteInventoryItem') {
          const k = String(p.itemName || '');
          if (k && mockMvuStatus.user && mockMvuStatus.user.inventory && mockMvuStatus.user.inventory[k]) {
            delete mockMvuStatus.user.inventory[k];
            emit('mvu-updated', mockMvuStatus);
            return { ok: true, mvuStatus: mockMvuStatus };
          }
          return { ok: false, error: '物品不存在' };
        }
        if (method === 'launcher:getIcon') {
          let icon = '';
          try { icon = localStorage.getItem('littlePhone_v2_orb_icon') || ''; } catch (_) {}
          return { ok: true, icon };
        }
        if (method === 'launcher:setIcon') {
          const icon = String(p.value || '').trim();
          try {
            if (!icon) localStorage.removeItem('littlePhone_v2_orb_icon');
            else localStorage.setItem('littlePhone_v2_orb_icon', icon);
          } catch (_) {}
          return { ok: true, icon };
        }
        if (method === 'host:getGardenContext') {
          const now = new Date();
          const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
          return {
            chatId: 'preview-chat',
            characterName: '默认角色（预览）',
            userName: '园丁预览',
            userAvatarUrl: '',
            persona: { name: '园丁预览', description: '离线预览模式身份' },
            worldTime: { date: '花园历 04-12', time: hhmm, 日期: '花园历 04-12', 时间: hhmm, text: '当前日期：花园历 04-12，时间：' + hhmm },
            recentMessages: [],
            recentChatText: '',
            worldView: '【离线预览世界观】花园是一座由生态穹顶、巡防署与终端中继网构成的乌托邦聚落。',
            charBook: '',
            combinedWorldBook: '【离线预览世界观】花园是一座由生态穹顶、巡防署与终端中继网构成的乌托邦聚落。',
            existingCharacters: { names: [], worldbookNames: [], variableNames: [], variableArchives: {} },
            worldbookSource: 'standalone-mock',
            worldbookName: '预览世界书(离线)'
          };
        }
        if (method === 'host:getForumContext') {
          const now = new Date();
          const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
          return {
            chatId: 'preview-chat',
            characterName: '默认角色（预览）',
            userName: '园丁预览',
            persona: { name: '园丁预览', description: '离线预览模式身份' },
            worldTime: { date: '花园历 04-12', time: hhmm, text: '当前日期：花园历 04-12，时间：' + hhmm },
            recentChatText: '',
            worldBook: '【离线预览世界观】花园是一座由四大花区总部、巡防官与内网论坛组成的虚构世界。',
            worldbookSource: 'standalone-mock',
            activePreset: null
          };
        }
        if (method === 'host:forumAction') {
          return { ok: true, simulated: true };
        }
        if (method === 'storage:get') {
          return { ok: true, value: lsGet(String(p.key || '')) };
        }
        if (method === 'storage:set') {
          lsSet(String(p.key || ''), p.value);
          return { ok: true };
        }
        if (method === 'storage:remove') {
          lsDel(String(p.key || ''));
          return { ok: true };
        }
        if (method === 'storage:listKeys') {
          return { ok: true, keys: lsKeys(String((p && p.prefix) || '')) };
        }
        if (method === 'save:getSummary') {
          return Object.assign({ ok: true }, summarizeChat(p && p.chatId));
        }
        if (method === 'save:export') {
          const info = collectChatKeys(p && p.chatId);
          const terminal = {};
          for (const k of info.terminalKeys) {
            const suf = k.slice(info.termPrefix.length);
            const raw = lsGet(k);
            if (raw !== null && raw !== undefined) {
              try { terminal[suf] = JSON.parse(raw); } catch (_) { terminal[suf] = raw; }
            }
          }
          let forum = null;
          const rawF = lsGet(info.forumKey);
          if (rawF) { try { forum = JSON.parse(rawF); } catch (_) { forum = null; } }
          let globals = {};
          const rawG = lsGet(info.globalsKey);
          if (rawG) {
            try {
              const doc = JSON.parse(rawG);
              if (doc && doc.values && typeof doc.values === 'object') globals = doc.values;
            } catch (_) {}
          }
          let profileCard = null;
          if (!p || p.includeProfileCard !== false) {
            const rawP = lsGet(info.profileKey);
            if (rawP) { try { profileCard = JSON.parse(rawP); } catch (_) { profileCard = null; } }
          }
          return {
            ok: true,
            archive: {
              format: 'garden-phone-save-v1',
              version: 1,
              exportedAt: new Date().toISOString(),
              meta: {
                sourceChatId: info.cid,
                label: String((p && p.label) || '').trim().slice(0, 80),
                summary: summarizeChat(info.cid)
              },
              slots: { terminal, forum, globals, profileCard }
            }
          };
        }
        if (method === 'save:import') {
          const arc = p && p.archive;
          if (!arc || typeof arc !== 'object' || arc.format !== 'garden-phone-save-v1' || !arc.slots || typeof arc.slots !== 'object') {
            return { ok: false, error: '无效的小手机存档文件（格式须为 garden-phone-save-v1）' };
          }
          const info = collectChatKeys(p && p.targetChatId);
          const mode = (p && p.mode === 'merge') ? 'merge' : 'replace';
          if (mode === 'replace') {
            for (const k of info.terminalKeys) lsDel(k);
            lsDel(info.forumKey);
            lsDel(info.globalsKey);
          }
          let written = 0;
          const termSlots = arc.slots.terminal && typeof arc.slots.terminal === 'object' ? arc.slots.terminal : {};
          for (const [suf, val] of Object.entries(termSlots)) {
            if (!/^[a-zA-Z0-9_\-:.]{1,80}$/.test(suf)) continue;
            lsSet(info.termPrefix + suf, typeof val === 'string' ? val : JSON.stringify(val));
            written++;
          }
          if (arc.slots.forum && typeof arc.slots.forum === 'object') {
            lsSet(info.forumKey, JSON.stringify(arc.slots.forum));
            written++;
          }
          if (arc.slots.globals && typeof arc.slots.globals === 'object' && Object.keys(arc.slots.globals).length > 0) {
            let mergedVals = Object.assign({}, arc.slots.globals);
            if (mode === 'merge') {
              try {
                const prevDoc = JSON.parse(lsGet(info.globalsKey) || 'null');
                if (prevDoc && prevDoc.values && typeof prevDoc.values === 'object') mergedVals = Object.assign({}, prevDoc.values, mergedVals);
              } catch (_) {}
            }
            lsSet(info.globalsKey, JSON.stringify({ version: 1, chatId: info.cid, values: mergedVals }));
            written++;
          }
          if ((!p || p.includeProfileCard !== false) && arc.slots.profileCard && typeof arc.slots.profileCard === 'object') {
            lsSet(info.profileKey, JSON.stringify(arc.slots.profileCard));
            written++;
          }
          emit('chat-context-changed', { chatId: info.cid });
          return { ok: true, chatId: info.cid, importedKeysCount: written, summary: summarizeChat(info.cid) };
        }
        if (method === 'save:clearChat') {
          const info = collectChatKeys(p && p.targetChatId);
          let removed = 0;
          for (const k of info.terminalKeys) { lsDel(k); removed++; }
          if (lsGet(info.forumKey) !== null) { lsDel(info.forumKey); removed++; }
          if (lsGet(info.globalsKey) !== null) { lsDel(info.globalsKey); removed++; }
          if (p && p.clearProfileCard === true && lsGet(info.profileKey) !== null) { lsDel(info.profileKey); removed++; }
          emit('chat-context-changed', { chatId: info.cid });
          return { ok: true, chatId: info.cid, removedCount: removed, summary: summarizeChat(info.cid) };
        }
        if (method === 'worldbook:readGardenChat') return { ok: true, messages: [], memories: [] };
        if (method === 'worldbook:syncGardenChat' || method === 'worldbook:deleteGardenChat' || method === 'worldbook:clearGardenChats') {
          return { ok: true, worldbookName: '预览世界书(离线)' };
        }
        if (method === 'api:call') {
          const reply = buildMockGardenReply(p.messages || []);
          const t = new Date().toLocaleTimeString('zh-CN', { hour12: false });
          const id = Date.now();
          inspector.apiCalls.unshift({ id, time: t, provider: 'standalone-mock', model: settings.apiConfig.model || 'preview-sim', status: 'ok', duration: 240, endpoint: 'standalone://garden-sim', messages: p.messages || [], response: reply, error: null });
          inspector.consoleLogs.push({ id: id + 1, time: t, type: 'log', message: '[API #' + id + '] 响应成功 (240ms) · standalone-mock / ' + (settings.apiConfig.model || 'preview-sim') + '\n内容预览:\n' + String(reply).slice(0, 200) });
          emit('inspector-updated', snapInspector());
          return { ok: true, text: reply };
        }
        if (method === 'settings:save') {
          if (p.apiConfig) Object.assign(settings.apiConfig, p.apiConfig);
          if (p.apiRouting) Object.assign(settings.apiRouting, p.apiRouting);
          if (p.presetSource === 'none' || p.presetSource === 'follow' || p.presetSource === 'custom') {
            settings.presetSource = p.presetSource;
            settings.presetFollowHost = p.presetSource === 'follow';
          } else if (p.presetFollowHost !== undefined) {
            settings.presetFollowHost = Boolean(p.presetFollowHost);
            settings.presetSource = settings.presetFollowHost ? 'follow' : 'custom';
          }
          if (p.protectOutgoingPrompt !== undefined) {
            settings.protectOutgoingPrompt = Boolean(p.protectOutgoingPrompt);
          }
          if (p.textTransform && typeof p.textTransform === 'object') {
            const prevTt = settings.textTransform || { enabled: false, mode: 'zwc' };
            settings.textTransform = {
              enabled: p.textTransform.enabled !== undefined ? Boolean(p.textTransform.enabled) : Boolean(prevTt.enabled),
              mode: p.textTransform.mode || prevTt.mode || 'zwc'
            };
          }
          if (p.system) Object.assign(settings.system, p.system);
          if (Array.isArray(p.presets)) {
            settings.presets = p.presets;
            try { localStorage.setItem('lp_preview_presets_v1', JSON.stringify(p.presets)); } catch (_) {}
          }
          if (p.activePresetId !== undefined) {
            settings.activePresetId = p.activePresetId;
            try {
              if (p.activePresetId) localStorage.setItem('lp_preview_active_preset_v1', String(p.activePresetId));
              else localStorage.removeItem('lp_preview_active_preset_v1');
            } catch (_) {}
          }
          emit('settings-changed', settings);
          return { ok: true, settings };
        }
        if (method === 'wallpaper:setPreset') {
          const wp = DEFAULT_WALLPAPERS.find((w) => w.id === p.presetId) || DEFAULT_WALLPAPERS[0];
          settings.wallpaper = { type: 'preset', presetId: wp.id, value: wp.value };
          emit('wallpaper-changed', { wallpaper: settings.wallpaper, wallpaperCss: wp.value });
          return { ok: true, wallpaperCss: wp.value };
        }
        if (method === 'wallpaper:setCustom') {
          settings.wallpaper = { type: p.type || 'url', presetId: null, value: p.value || '' };
          const css = p.value ? 'url("' + String(p.value).replace(/"/g, '\\"') + '") center / cover no-repeat' : '';
          emit('wallpaper-changed', { wallpaper: settings.wallpaper, wallpaperCss: css });
          return { ok: true, wallpaperCss: css };
        }
        if (method === 'wallpaper:reset') {
          settings.wallpaper = { type: 'preset', presetId: 'default', value: '' };
          emit('wallpaper-changed', { wallpaper: settings.wallpaper, wallpaperCss: '' });
          return { ok: true, wallpaperCss: '' };
        }
        if (method === 'api:fetchModels') return { ok: true, models: ['gpt-4o-mini', 'gpt-4.1', 'gemini-2.0-flash', 'claude-3-5-sonnet'] };
        if (method === 'inspector:snapshot') return snapInspector();
        if (method === 'inspector:setFilter') { inspector.filter = p.filter || 'all'; emit('inspector-updated', snapInspector()); return snapInspector(); }
        if (method === 'inspector:clear') { if (p.target === 'logs') inspector.consoleLogs = []; else inspector.apiCalls = []; emit('inspector-updated', snapInspector()); return snapInspector(); }
        if (method === 'inspector:export') return { json: JSON.stringify(inspector, null, 2) };
        if (method === 'demo:simulateTrace') {
          const t = new Date().toLocaleTimeString('zh-CN', { hour12: false });
          const id = Date.now();
          inspector.apiCalls.unshift({ id, time: t, provider: settings.apiConfig.provider || 'openai', model: settings.apiConfig.model || 'gpt-4o-mini', status: 'ok', duration: 368, endpoint: settings.apiConfig.apiUrl, messages: [{ role: 'user', content: '实时终端模拟请求' }], response: '已写入内置提示词查看器（敏感 Key 自动脱敏）。', error: null });
          inspector.consoleLogs.push({ id: id + 1, time: t, type: 'log', message: '[API #' + id + '] 响应成功 (368ms) · ' + (settings.apiConfig.provider || 'openai') + ' / ' + (settings.apiConfig.model || 'gpt-4o-mini') + '\n内容预览:\n已写入内置提示词查看器（敏感 Key 自动脱敏）。' });
          emit('inspector-updated', snapInspector());
          return snapInspector();
        }
        if (method === 'shell:getSource') {
          const href = (typeof window !== 'undefined' && window.location && window.location.href) || '';
          const isLocal = /^http:\/\/(127\.0\.0\.1|localhost)\b/i.test(href) || /^file:/i.test(href);
          return {
            ok: true,
            supported: false,
            standalone: true,
            mode: isLocal ? 'local' : 'remote',
            url: href,
            remoteUrl: 'https://qhongyi123.github.io/garden-terminal/index.html',
            localUrl: 'http://127.0.0.1:41735/web-hud/index.html'
          };
        }
        if (method === 'shell:setSource') {
          return { ok: false, supported: false, standalone: true, error: '独立网页预览不支持切换加载源，请在酒馆远程壳内使用' };
        }
        if (method === 'worldbook:getLorebooks') {
          return { ok: true, books: ['花园巡防官', '花园巡防官角色世界书（扶她版 - 扶她改称伊菈）'] };
        }
        return { ok: true };
      }
    };
  }

  const TRACKED_WRITE_METHODS = new Set([
    'mvu:upsertPhoneEvent', 'mvu:updatePhoneState', 'mvu:adjustEconomy', 'mvu:upsertTask',
    'mvu:resetCombat', 'mvu:setCombatAttitude', 'mvu:deleteInventoryItem',
    'worldbook:syncGardenChat', 'worldbook:deleteGardenChat', 'worldbook:clearGardenChats',
    'worldbook:setLorebookEntries', 'worldbook:applyModePreset',
    'host:forumAction', 'storage:set', 'storage:remove', 'save:import', 'save:clearChat'
  ]);

  const writeLog = (function () {
    const entries = [];
    const subs = new Set();
    let seq = 0;
    function push(rec) {
      const item = Object.assign({
        id: ++seq,
        time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
        channel: 'rpc',
        method: '',
        target: '',
        summary: '',
        payload: null,
        ok: true,
        error: ''
      }, rec || {});
      entries.unshift(item);
      if (entries.length > 120) entries.length = 120;
      subs.forEach((fn) => { try { fn(item); } catch (_) {} });
      return item;
    }
    return {
      push,
      getAll: () => entries.slice(),
      clear: () => { entries.length = 0; subs.forEach((fn) => { try { fn(null); } catch (_) {} }); },
      subscribe: (fn) => {
        if (typeof fn !== 'function') return () => {};
        subs.add(fn);
        return () => subs.delete(fn);
      }
    };
  })();
  if (typeof window !== 'undefined') window.LPHudWriteLog = writeLog;

  function summarizeWritePayload(method, params) {
    const p = (params && typeof params === 'object') ? params : {};
    if (method === 'storage:set' || method === 'storage:remove') {
      const k = String(p.key || '');
      const len = typeof p.value === 'string' ? p.value.length : 0;
      return { target: 'storage:' + k, summary: method === 'storage:remove' ? ('删除键 ' + k) : ('写入键 ' + k + ' (' + len + ' 字符)'), payload: { key: k, valueLength: len } };
    }
    if (method === 'mvu:upsertPhoneEvent') {
      const id = String(p.id || p.key || p.title || '');
      return { target: 'stat_data.小手机.待触发事件.' + id, summary: p.remove ? ('移除事件 ' + id) : ((p.来源 || '小手机') + ' · ' + (p.类型 || '日程') + ' [' + (p.状态 || '待触发') + ']'), payload: p };
    }
    if (method === 'mvu:updatePhoneState') {
      const keys = Object.keys(p).filter((k) => p[k] !== undefined);
      return { target: 'stat_data.小手机.(持续状态/近期动态)', summary: '更新字段：' + (keys.join('、') || '无'), payload: p };
    }
    if (method === 'mvu:adjustEconomy') {
      const parts = [];
      if (p.deltaGardenCoins !== undefined) parts.push('花园币 ' + (Number(p.deltaGardenCoins) >= 0 ? '+' : '') + p.deltaGardenCoins);
      else if (p.花园币 !== undefined) parts.push('花园币=' + p.花园币);
      if (p.deltaWorkPoints !== undefined) parts.push('工作积分 ' + (Number(p.deltaWorkPoints) >= 0 ? '+' : '') + p.deltaWorkPoints);
      else if (p.工作积分 !== undefined) parts.push('工作积分=' + p.工作积分);
      if (p.deltaShadowCoins !== undefined) parts.push('影子金币 ' + (Number(p.deltaShadowCoins) >= 0 ? '+' : '') + p.deltaShadowCoins);
      else if (p.影子金币 !== undefined) parts.push('影子金币=' + p.影子金币);
      return { target: 'stat_data.经济', summary: (p.reason ? (p.reason + ' · ') : '') + (parts.join('，') || '同步经济变量'), payload: p };
    }
    if (method === 'mvu:upsertTask') {
      const t = String(p.title || p.name || '');
      return { target: 'stat_data.任务.' + t, summary: '写入任务「' + t + '」[' + (p.状态 || p.status || '进行中') + ']', payload: p };
    }
    if (method === 'mvu:resetCombat') {
      return { target: 'stat_data.战斗', summary: '重置战斗状态为「未交战」、态度为「稳重周全」并清空双方队伍', payload: p };
    }
    if (method === 'mvu:setCombatAttitude') {
      return { target: 'stat_data.战斗.交战态度', summary: '切换交战态度为「' + String(p.attitude || '稳重周全') + '」', payload: p };
    }
    if (method === 'mvu:deleteInventoryItem') {
      return { target: 'stat_data.主角.物品栏.' + String(p.itemName || ''), summary: '删除物品：' + String(p.itemName || ''), payload: p };
    }
    if (method === 'host:forumAction') {
      return { target: p.action === 'claim-task' ? 'stat_data.任务 + /send' : 'host:forumAction', summary: '论坛动作：' + String(p.action || '') + (p.taskTitle ? (' · ' + p.taskTitle) : ''), payload: p };
    }
    if (method.indexOf('worldbook:') === 0) {
      return { target: 'worldbook:' + String(p.bookName || p.contactName || '花园巡防官'), summary: method + (p.contactName ? (' · ' + p.contactName) : ''), payload: p };
    }
    return { target: method, summary: method, payload: p };
  }

  function createBridgeClient() {
    const isFramed = (typeof window !== 'undefined' && window.parent && window.parent !== window);
    const isSrcdoc = (typeof window !== 'undefined' && window.location && window.location.href === 'about:srcdoc');
    let directChannel = null;
    try {
      const tok = typeof window !== 'undefined' ? window.__LP_DIRECT_TOKEN__ : '';
      if (tok && window.parent && window.parent.__LP_V2_OFFLINE_CHANNELS__) {
        directChannel = window.parent.__LP_V2_OFFLINE_CHANNELS__[tok] || null;
      }
    } catch (_) {}

    let hostMode = Boolean(directChannel);
    let hostOrigin = null;
    let hostSource = null;
    let seq = 0;
    const pending = new Map();
    const listeners = new Map();
    const mock = createStandaloneMock();

    function emit(ev, data) {
      for (const fn of (listeners.get(ev) || []).slice()) {
        try { fn(data); } catch (_) {}
      }
    }

    if (isFramed && !directChannel) {
      ['chat-context-changed', 'mvu-updated', 'inspector-updated', 'clock-updated', 'settings-changed', 'wallpaper-changed'].forEach((evName) => {
        mock.onEvent(evName, (data) => {
          if (!hostMode) emit(evName, data);
        });
      });
    }

    if (directChannel && typeof directChannel.addDirectListener === 'function') {
      directChannel.addDirectListener((msg) => {
        if (msg && msg.ns === 'little-phone-v2' && msg.kind === 'host-event') {
          emit(msg.event, msg.data);
        }
      });
    }

    function safeTargetOrigin() {
      return (hostOrigin && hostOrigin !== 'null') ? hostOrigin : '*';
    }

    function sendRpc(method, params, timeoutMs) {
      if (directChannel) {
        return directChannel.invoke(method, params || {});
      }
      return new Promise((resolve, reject) => {
        const id = 'rpc-' + (++seq);
        const ms = timeoutMs || (LONG_TIMEOUT_METHODS.has(method) ? 90000 : 10000);
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error('桥接请求超时: ' + method));
        }, ms);
        pending.set(id, { resolve, reject, timer });
        try {
          window.parent.postMessage({ ns: 'little-phone-v2', kind: 'rpc-req', id, method, params: params || {} }, safeTargetOrigin());
        } catch (err) {
          pending.delete(id);
          clearTimeout(timer);
          reject(err);
        }
      });
    }

    if (isFramed && !directChannel) {
      try {
        if (document.referrer) {
          const orig = new URL(document.referrer).origin;
          if (orig && orig !== 'null') hostOrigin = orig;
        }
      } catch (_) {}

      window.addEventListener('message', (e) => {
        const msg = e.data;
        if (!msg || msg.ns !== 'little-phone-v2') return;
        if (!isSrcdoc && hostOrigin && e.origin && e.origin !== 'null' && e.origin !== hostOrigin) return;

        // Tavern Helper runs the remote shell inside its own about:srcdoc iframe,
        // so replies posted to us have e.source === helperIframe (a sibling/child of window.parent),
        // not strictly window.parent. Bind hostSource on the first valid response.
        const isParent = e.source === window.parent;
        const isBoundSource = hostSource && e.source === hostSource;
        const isExpectedReply = !hostSource && msg.kind === 'rpc-res' && pending.has(msg.id);
        if (!isParent && !isBoundSource && !isExpectedReply) return;
        if (!hostSource && e.source) hostSource = e.source;
        if (!isSrcdoc && !hostOrigin && e.origin && e.origin !== 'null') hostOrigin = e.origin;

        if (msg.kind === 'rpc-res' && pending.has(msg.id)) {
          const item = pending.get(msg.id);
          pending.delete(msg.id);
          clearTimeout(item.timer);
          if (msg.ok) item.resolve(msg.result);
          else item.reject(new Error(msg.error || 'RPC 失败'));
        } else if (msg.kind === 'host-event') {
          emit(msg.event, msg.data);
        }
      });
    }

    return {
      async init() {
        if (directChannel) {
          hostMode = true;
          try { await directChannel.invoke('hello', { clientVersion: '2.0.0' }); } catch (_) {}
          return { mode: 'host', direct: true };
        }
        if (isFramed) {
          for (let attempt = 0; attempt < 5; attempt++) {
            try {
              const res = await sendRpc('hello', { clientVersion: '2.0.0' }, 1200);
              if (res && res.ok) {
                hostMode = true;
                if (typeof console !== 'undefined' && console.log) {
                  console.log('[GardenBridge] host handshake OK | ' + JSON.stringify({ hostOrigin, sameAsParent: hostSource === window.parent }));
                }
                return { mode: 'host', hostOrigin };
              }
            } catch (_) {}
            if (attempt < 4) await new Promise((r) => setTimeout(r, 200));
          }
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[GardenBridge] host handshake failed after 5 attempts, falling back to standalone mock | hostOrigin=' + hostOrigin);
          }
        }
        hostMode = false;
        return { mode: 'standalone' };
      },
      isFramed: () => isFramed,
      isHostMode: () => hostMode,
      forceHostClose() {
        if (directChannel) {
          directChannel.invoke('shell:close', {}).catch(() => {});
          return;
        }
        if (!isFramed) return;
        try {
          window.parent.postMessage({ ns: 'little-phone-v2', kind: 'rpc-req', id: 'close-' + Date.now(), method: 'shell:close', params: {} }, safeTargetOrigin());
        } catch (_) {}
      },
      onEvent(ev, cb) {
        if (isFramed || directChannel) {
          if (!listeners.has(ev)) listeners.set(ev, []);
          listeners.get(ev).push(cb);
        } else {
          mock.onEvent(ev, cb);
        }
      },
      request(method, params, timeoutMs) {
        const prom = hostMode ? sendRpc(method, params, timeoutMs) : mock.request(method, params);
        if (TRACKED_WRITE_METHODS.has(method)) {
          const info = summarizeWritePayload(method, params);
          return Promise.resolve(prom).then((res) => {
            const ok = !(res && res.ok === false);
            writeLog.push({
              channel: method.indexOf('mvu:') === 0 ? 'mvu' : (method.indexOf('worldbook:') === 0 ? 'worldbook' : (method.indexOf('storage:') === 0 ? 'storage' : 'host')),
              method,
              target: info.target,
              summary: info.summary,
              payload: info.payload,
              ok,
              error: ok ? '' : String((res && res.error) || '写入失败')
            });
            return res;
          }, (err) => {
            writeLog.push({
              channel: method.indexOf('mvu:') === 0 ? 'mvu' : 'rpc',
              method,
              target: info.target,
              summary: info.summary,
              payload: info.payload,
              ok: false,
              error: String((err && err.message) || err || '请求异常')
            });
            throw err;
          });
        }
        return prom;
      }
    };
  }

  window.LPBridgeClient = { createBridgeClient, DEFAULT_WALLPAPERS };
})();
