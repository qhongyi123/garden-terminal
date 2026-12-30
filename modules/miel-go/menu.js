(function () {
  'use strict';

  const FLOORS = ['全部', '食堂一楼', '食堂二楼', '食堂三楼'];
  const SUB_CATS = ['主食', '轻食', '甜点', '饮品', '收藏'];

  const FLOOR1_WINDOWS = [
    { id: 'w-gaifan', name: '盖饭窗口', icon: '🍛', bg: '#ffebb8', desc: '热浇卤汁与现炸猪排，夜巡前最抗饿的经典大份盖饭。' },
    { id: 'w-shaguo', name: '砂锅窗口', icon: '🍲', bg: '#ffdcc4', desc: '小火慢炖的滚烫砂锅浓汁硬菜，后勤科排队常客。' },
    { id: 'w-taocan', name: '套餐窗口', icon: '🍱', bg: '#ffeac0', desc: '荤素双拼标准执勤快餐，营养均衡出餐快。' },
    { id: 'w-mianshi', name: '面食窗口', icon: '🍜', bg: '#ffe4cf', desc: '浓汤拉面与冰镇冷面现煮现捞，冷热皆宜。' },
    { id: 'w-qingshi', name: '轻食窗口', icon: '🥗', bg: '#e2f2cd', desc: '低脂高蛋白鸡胸与鲜脆蔬果，换班间隙清爽补给。' },
    { id: 'w-kuaican', name: '快餐窗口', icon: '🍙', bg: '#e7f0da', desc: '饭团配现冲热汤，赶着集合十秒即取。' },
    { id: 'w-zhoudang', name: '粥档窗口', icon: '🥣', bg: '#f6ead2', desc: '绵密滚粥配现炸脆油条，清晨与夜班后暖胃首选。' },
    { id: 'w-dianxin', name: '点心台', icon: '🍮', bg: '#ffe7d6', desc: '食堂阿姨每日限量现蒸现烤，软糯香甜平价解馋。' },
    { id: 'w-yinpin', name: '饮品台', icon: '🧋', bg: '#fff0c4', desc: '大杯现熬冰饮与温热豆浆，平价解渴随打随走。' }
  ];

  const SHOPS = [
    {
      id: 'ninglu-tea',
      name: '凝露茶室',
      floor: '食堂二楼',
      badge: 'LSP 原液特调',
      isLsp: true,
      accent: '#e85d8a',
      bg: '#ffe5ee',
      desc: '精馏低浓度 LSP 原液融入现泡茶底与芝士奶盖，香甜微暖、提神解乏（下单可备注浓度）。',
      iconKey: 'shop-tea'
    },
    {
      id: 'warm-honey',
      name: '温热蜜坊',
      floor: '食堂二楼',
      badge: 'LSP 能量甜品',
      isLsp: true,
      accent: '#e07b24',
      bg: '#ffedd4',
      desc: '现烤舒芙蕾、松饼与千层佐以温热 LSP 浓缩蜜露，高强度外勤后回能最快的人气甜品铺。',
      iconKey: 'shop-sweet'
    },
    {
      id: 'vital-supply',
      name: '元气补给站',
      floor: '食堂二楼',
      badge: 'LSP 恢复补给',
      isLsp: true,
      accent: '#2c9466',
      bg: '#ddf5e8',
      desc: '合规配比 LSP 能量制品入汤与轻食杯，专为刚结束次领域巡防的小队准备的温补窗口。',
      iconKey: 'shop-supply'
    },
    {
      id: 'crown-grill',
      name: '花冠炙烤屋',
      floor: '食堂二楼',
      badge: '品质硬菜',
      isLsp: false,
      accent: '#b94420',
      bg: '#ffe2d1',
      desc: '普通高品质铁板炙烤与焗烤正餐，现煎牛排、烤鸡排与炭烤五花肉，发奖金改善伙食首选。',
      iconKey: 'shop-grill'
    },
    {
      id: 'morning-dew',
      name: '晨露轻食馆',
      floor: '食堂二楼',
      badge: '清爽轻食',
      isLsp: false,
      accent: '#548c3e',
      bg: '#e5f2d9',
      desc: '主打低负担普通沙拉碗、法式浓汤、厚蛋三明治与燕麦咖啡，控糖减脂与日常午休绝配。',
      iconKey: 'shop-salad'
    }
  ];

  const FOODS = [
    // 一楼：巡防大食堂（按窗口分组，菜品保留自身分类 cat，不展示「食堂一楼 · xx窗口」）
    {
      id: 'f1-hongshaorou', name: '红烧肉温泉蛋盖饭', floor: '食堂一楼', windowId: 'w-gaifan', shopId: '', shop: '',
      cat: '主食', price: 13, bg: '#ffdb92', isLsp: false,
      desc: '酱香五花肉配流心温泉蛋和烫青菜，浇上一勺热卤汁，夜巡前最抗饿的一楼招牌。'
    },
    {
      id: 'f1-niunan', name: '番茄炖牛腩饭', floor: '食堂一楼', windowId: 'w-shaguo', shopId: '', shop: '',
      cat: '主食', price: 15, bg: '#ffd5b6', isLsp: false,
      desc: '砂锅慢炖的酸甜浓汁番茄牛腩配一大碗白米饭，后勤科常年排队热销款。'
    },
    {
      id: 'f1-jipai', name: '照烧鸡排双拼饭', floor: '食堂一楼', windowId: 'w-taocan', shopId: '', shop: '',
      cat: '主食', price: 12, bg: '#ffe6ad', isLsp: false,
      desc: '现切焦香照烧鸡排配半颗卤蛋、玉米粒与青豆，标准执勤快餐双拼。'
    },
    {
      id: 'f1-lamian', name: '巡防员大碗豚骨拉面', floor: '食堂一楼', windowId: 'w-mianshi', shopId: '', shop: '',
      cat: '主食', price: 11, bg: '#ffe1c6', isLsp: false,
      desc: '乳白浓郁豚骨汤底配两片叉烧、鸣门卷、溏心蛋与海苔，下夜班热汤暖胃。'
    },
    {
      id: 'f1-curry', name: '食堂大盘咖喱猪排饭', floor: '食堂一楼', windowId: 'w-gaifan', shopId: '', shop: '',
      cat: '主食', price: 13, bg: '#ffe4b5', isLsp: false,
      desc: '金黄酥脆炸猪排浇上浓稠土豆胡萝卜日式咖喱，大食堂周三限定人气王。'
    },
    {
      id: 'f1-shishu', name: '鸡胸肉时蔬能量盒', floor: '食堂一楼', windowId: 'w-qingshi', shopId: '', shop: '',
      cat: '轻食', price: 11, bg: '#e3f1cc', isLsp: false,
      desc: '嫩煎切片鸡胸肉配脆生菜、小番茄与水煮蛋，附一袋低脂油醋汁。'
    },
    {
      id: 'f1-fantuan', name: '紫菜蛋花汤配饭团', floor: '食堂一楼', windowId: 'w-kuaican', shopId: '', shop: '',
      cat: '轻食', price: 8, bg: '#e8efd9', isLsp: false,
      desc: '两个海苔梅子/金枪鱼三角饭团搭配一碗现冲紫菜蛋花汤，赶着集合十秒取餐。'
    },
    {
      id: 'f1-corn', name: '玉米火腿蔬菜沙拉', floor: '食堂一楼', windowId: 'w-qingshi', shopId: '', shop: '',
      cat: '轻食', price: 9, bg: '#e6f5d5', isLsp: false,
      desc: '清甜玉米粒、火腿丁、脆黄瓜片与生菜拌沙拉酱，换班间隙的清爽之选。'
    },
    {
      id: 'f1-congee', name: '皮蛋瘦肉滚粥配油条', floor: '食堂一楼', windowId: 'w-zhoudang', shopId: '', shop: '',
      cat: '轻食', price: 7, bg: '#f6ebd4', isLsp: false,
      desc: '绵密白粥撒上葱花、肉丝与皮蛋丁，配一根现炸金黄脆油条，暖胃又顶饱。'
    },
    {
      id: 'f1-soba', name: '冰镇冷荞麦面', floor: '食堂一楼', windowId: 'w-mianshi', shopId: '', shop: '',
      cat: '轻食', price: 9, bg: '#eae4d7', isLsp: false,
      desc: '竹帘盛放爽滑冰镇荞麦面，撒海苔丝配小盅鲣鱼蘸汁与山葵，天热最开胃。'
    },
    {
      id: 'f1-buding', name: '食堂焦糖布丁', floor: '食堂一楼', windowId: 'w-dianxin', shopId: '', shop: '',
      cat: '甜点', price: 6, bg: '#ffefc2', isLsp: false,
      desc: '食堂阿姨每天限量蒸制的滑嫩鸡蛋布丁，顶上一层微苦回甘的琥珀焦糖。'
    },
    {
      id: 'f1-redbean', name: '热乎红豆大福', floor: '食堂一楼', windowId: 'w-dianxin', shopId: '', shop: '',
      cat: '甜点', price: 5, bg: '#fde4ea', isLsp: false,
      desc: '软糯雪白糯米皮裹满绵密红豆沙，刚蒸好还带着温热甜香，一口一个不粘牙。'
    },
    {
      id: 'f1-eggtart', name: '现烤葡式蛋挞（两枚）', floor: '食堂一楼', windowId: 'w-dianxin', shopId: '', shop: '',
      cat: '甜点', price: 7, bg: '#ffebc2', isLsp: false,
      desc: '千层酥脆金黄塔皮盛着微微焦斑的嫩滑奶香蛋液，下午三点半准时出炉。'
    },
    {
      id: 'f1-taiyaki', name: '蜜豆鲷鱼烧', floor: '食堂一楼', windowId: 'w-dianxin', shopId: '', shop: '',
      cat: '甜点', price: 6, bg: '#f8e1c4', isLsp: false,
      desc: '现压焦香小鱼造型华夫饼，肚子里塞满温热甜红豆泥，从头咬到尾都很满足。'
    },
    {
      id: 'f1-tiramisu', name: '食堂小方盒提拉米苏', floor: '食堂一楼', windowId: 'w-dianxin', shopId: '', shop: '',
      cat: '甜点', price: 8, bg: '#f0dfd1', isLsp: false,
      desc: '便携透明小方盒装马斯卡彭奶油与咖啡手指饼，表面厚厚一层微苦可可粉。'
    },
    {
      id: 'f1-ningmengcha', name: '冰镇柠檬红茶', floor: '食堂一楼', windowId: 'w-yinpin', shopId: '', shop: '',
      cat: '饮品', price: 5, bg: '#fff0bd', isLsp: false,
      desc: '超大杯加冰鲜切柠檬红茶，酸甜解腻，一楼窗口自助灌装同款。'
    },
    {
      id: 'f1-barley', name: '冰镇烘焙大麦茶', floor: '食堂一楼', windowId: 'w-yinpin', shopId: '', shop: '',
      cat: '饮品', price: 5, bg: '#f4e3c3', isLsp: false,
      desc: '清香解腻的无糖烘焙大麦茶，大杯加冰，一楼最便宜的解渴常客。'
    },
    {
      id: 'f1-soymilk', name: '现磨热豆浆', floor: '食堂一楼', windowId: 'w-yinpin', shopId: '', shop: '',
      cat: '饮品', price: 5, bg: '#f7efd9', isLsp: false,
      desc: '晨班必打的微甜温热现磨豆浆，豆香浓郁，配饭团油条绝佳。'
    },
    {
      id: 'f1-plum', name: '老式冰酸梅汤', floor: '食堂一楼', windowId: 'w-yinpin', shopId: '', shop: '',
      cat: '饮品', price: 6, bg: '#f2dae6', isLsp: false,
      desc: '乌梅山楂甘草慢熬的冰凉酸梅汤，表面漂着几粒金黄干桂花。'
    },
    {
      id: 'f1-orange', name: '鲜榨冰橙汁', floor: '食堂一楼', windowId: 'w-yinpin', shopId: '', shop: '',
      cat: '饮品', price: 7, bg: '#ffe3bd', isLsp: false,
      desc: '食堂鲜榨甜橙汁，果肉饱满酸甜爽口，补充维 C 一杯搞定。'
    },

    // 二楼 · 凝露茶室（LSP 原液特调奶茶铺）
    {
      id: 's1-peach', name: '蜜桃原液奶盖乌龙', floor: '食堂二楼', shopId: 'ninglu-tea', shop: '凝露茶室',
      cat: '饮品', price: 28, bg: '#ffded8', isLsp: true,
      desc: '白桃乌龙茶底融入口感丝滑的低浓度 LSP 原液，覆盖厚厚海盐奶盖与水蜜桃果肉。'
    },
    {
      id: 's1-boba', name: '浓醇 LSP 珍珠鲜奶', floor: '食堂二楼', shopId: 'ninglu-tea', shop: '凝露茶室',
      cat: '饮品', price: 32, bg: '#f7e1cb', isLsp: true,
      desc: '黑糖与精馏 LSP 原液挂壁的浓醇鲜奶，底部铺满软糯弹牙的琥珀珍珠。'
    },
    {
      id: 's1-mint', name: '冰镇薄荷原液气泡饮', floor: '食堂二楼', shopId: 'ninglu-tea', shop: '凝露茶室',
      cat: '饮品', price: 26, bg: '#d7f4ee', isLsp: true,
      desc: '沁凉薄荷青柠苏打点缀微甜原液糖浆，气泡绵密，外勤晒完太阳喝一口直冲天灵盖。'
    },
    {
      id: 's1-latte', name: '夜巡提神双倍凝露拿铁', floor: '食堂二楼', shopId: 'ninglu-tea', shop: '凝露茶室',
      cat: '饮品', price: 35, bg: '#ecd8c3', isLsp: true,
      desc: '双份意式浓缩配焦糖原液奶油顶，提神又回暖，夜班值守小队的续命神器。'
    },

    // 二楼 · 温热蜜坊（LSP 能量甜品 & 舒芙蕾专门店）
    {
      id: 's2-souffle', name: '流心原液熔岩舒芙蕾', floor: '食堂二楼', shopId: 'warm-honey', shop: '温热蜜坊',
      cat: '甜点', price: 42, bg: '#ffe8cc', isLsp: true,
      desc: '现烤蓬松双层厚舒芙蕾，一勺切开流出温热金粉色 LSP 熔岩奶酱，配一球香草雪糕。'
    },
    {
      id: 's2-pancake', name: '蜜露原液双层松饼', floor: '食堂二楼', shopId: 'warm-honey', shop: '温热蜜坊',
      cat: '甜点', price: 36, bg: '#ffe8ad', isLsp: true,
      desc: '三片金黄焦香热松饼淋满温润 LSP 蜂蜜原液，顶上放一块缓缓融化的有盐黄油。'
    },
    {
      id: 's2-mille', name: '草莓凝露千层蛋糕', floor: '食堂二楼', shopId: 'warm-honey', shop: '温热蜜坊',
      cat: '甜点', price: 46, bg: '#ffd9e0', isLsp: true,
      desc: '十八层手工薄饼夹入原液淡奶油与鲜草莓果肉，甜润不腻、回能极快。'
    },
    {
      id: 's2-sundae', name: '微醺原液焦糖圣代', floor: '食堂二楼', shopId: 'warm-honey', shop: '温热蜜坊',
      cat: '甜点', price: 38, bg: '#fce0d4', isLsp: true,
      desc: '高脚玻璃杯装焦糖脆片、牛乳雪糕、微醺原液酱与巧克力蛋卷，配一颗亮红糖渍樱桃。'
    },

    // 二楼 · 元气补给站（LSP 能量滋补轻食/汤品铺）
    {
      id: 's3-soup', name: '高能原液菌菇鸡汤盅', floor: '食堂二楼', shopId: 'vital-supply', shop: '元气补给站',
      cat: '轻食', price: 48, bg: '#f8e6be', isLsp: true,
      desc: '文火隔水慢炖的香菇枸杞老母鸡汤，出锅前调入合规计量 LSP 能量液，温和滋补。'
    },
    {
      id: 's3-oat', name: 'LSP 蜂蜜燕麦能量杯', floor: '食堂二楼', shopId: 'vital-supply', shop: '元气补给站',
      cat: '轻食', price: 34, bg: '#e4f0d5', isLsp: true,
      desc: '厚酸奶、烤燕麦脆、蓝莓香蕉片与原液花蜜分层装杯，便携高能随时补状态。'
    },
    {
      id: 's3-jelly', name: '巡防特调精力果冻礼盒', floor: '食堂二楼', shopId: 'vital-supply', shop: '元气补给站',
      cat: '甜点', price: 40, bg: '#e3ecfb', isLsp: true,
      desc: '一盒三枚宝石感 LSP 能量果冻（蜜桃、青柠、琥珀蜜），冰凉弹滑，随身带走超方便。'
    },

    // 二楼 · 花冠炙烤屋（普通高品质铁板/炙烤正餐店）
    {
      id: 's4-steak', name: '黑椒厚切牛排饭', floor: '食堂二楼', shopId: 'crown-grill', shop: '花冠炙烤屋',
      cat: '主食', price: 64, bg: '#f7d5c6', isLsp: false,
      desc: '滋滋冒香的铁板厚切西冷牛排配现磨黑椒汁、太阳蛋和翠绿西兰花，下班犒劳自己必点。'
    },
    {
      id: 's4-chicken', name: '香草迷迭香烤鸡腿排', floor: '食堂二楼', shopId: 'crown-grill', shop: '花冠炙烤屋',
      cat: '主食', price: 52, bg: '#ffe9b2', isLsp: false,
      desc: '迷迭香与蒜油腌制整只带骨大鸡腿排，外皮焦脆多汁，搭配时蔬与香米饭。'
    },
    {
      id: 's4-pasta', name: '芝士焗海鲜意面', floor: '食堂二楼', shopId: 'crown-grill', shop: '花冠炙烤屋',
      cat: '主食', price: 58, bg: '#ffe2be', isLsp: false,
      desc: '番茄奶油意面铺满大虾与贝肉，覆上厚厚马苏里拉芝士焗至金黄拉丝。'
    },
    {
      id: 's4-porkbelly', name: '炭烤五花肉拼盘', floor: '食堂二楼', shopId: 'crown-grill', shop: '花冠炙烤屋',
      cat: '主食', price: 68, bg: '#f9d8cf', isLsp: false,
      desc: '果木炭烤至边缘微焦的厚切五花肉，附鲜脆生菜叶、蒜片与秘制辣酱碟。'
    },

    // 二楼 · 晨露轻食馆（普通精致轻食/浓汤/咖啡店）
    {
      id: 's5-salmon', name: '炙烤三文鱼牛油果碗', floor: '食堂二楼', shopId: 'morning-dew', shop: '晨露轻食馆',
      cat: '轻食', price: 48, bg: '#dff2da', isLsp: false,
      desc: '微炙挪威三文鱼配扇切牛油果、紫甘蓝与杂粮饭，白雪监督彩花控饮食时的首选。'
    },
    {
      id: 's5-pumpkin', name: '法式奶油南瓜浓汤配法棍', floor: '食堂二楼', shopId: 'morning-dew', shop: '晨露轻食馆',
      cat: '轻食', price: 36, bg: '#ffdda5', isLsp: false,
      desc: '烤贝贝南瓜打成绵密浓汤，拉上淡奶油旋纹，配两片蒜香烤酥法棍切片。'
    },
    {
      id: 's5-sandwich', name: '厚蛋烧全麦三明治', floor: '食堂二楼', shopId: 'morning-dew', shop: '晨露轻食馆',
      cat: '轻食', price: 30, bg: '#f6ecc8', isLsp: false,
      desc: '烘烤全麦吐司夹入厚切松软玉子烧、鲜红番茄片与脆生菜，清爽饱腹无负担。'
    },
    {
      id: 's5-matcha', name: '抹茶燕麦拿铁', floor: '食堂二楼', shopId: 'morning-dew', shop: '晨露轻食馆',
      cat: '饮品', price: 28, bg: '#e1efbd', isLsp: false,
      desc: '现刷宇治抹茶融入丝滑燕麦奶，奶泡拉出柔和心形，清香微苦不甜腻。'
    }
  ];

  const BOOKING_TYPES = [
    { id: 'private-dinner', name: '私密包间晚宴', desc: '全隔音花窗包厢，由主厨现场烹制当季多道式料理', priceHint: '180 花园币起' },
    { id: 'squad-feast', name: '小队庆功长桌席', desc: '适合 4–8 位巡防官小队团建庆功，含整桌炙烤与特调饮品', priceHint: '480 花园币起' },
    { id: 'attendant-dining', name: '专属侍应陪餐体验', desc: '预约三楼持证侍应一对一布菜、斟酒与轻声谈心服务', priceHint: '320 花园币起' },
    { id: 'tonic-banquet', name: '定制滋补私宴', desc: '按引欲体质与执勤损耗定制的高阶温补私房席（可选原液佐餐）', priceHint: '380 花园币起' }
  ];

  const svgWrap = (body) =>
    '<svg aria-hidden="true" viewBox="0 0 100 100"><ellipse cx="50" cy="84" rx="36" ry="6" fill="#883d101e"/>' + body + '</svg>';

  const DISH_ART = {
    'f1-hongshaorou': () =>
      '<path fill="#f5e4cb" d="M5 43Q12 88 50 88Q88 88 95 43"/>' +
      '<path fill="#fff" d="M5 43Q9 75 51 78Q90 76 95 43"/>' +
      '<ellipse cx="50" cy="43" rx="46" ry="25" fill="#fff"/>' +
      '<ellipse cx="50" cy="43" rx="41" ry="21" fill="#ffebbf"/>' +
      [[26, 34], [46, 27], [24, 49], [42, 47], [55, 56]].map(([x, y]) =>
        '<g transform="translate(' + x + ' ' + y + ') rotate(-15)"><rect x="-10" y="-9" width="22" height="17" rx="5" fill="#aa4322"/><path d="M-7-4h12" stroke="#ffb16a" stroke-width="3" stroke-linecap="round"/></g>'
      ).join('') +
      '<path fill="#fffdf6" d="M49 29Q48 11 64 16Q81 14 84 32Q79 44 63 43Q43 41 49 29"/>' +
      '<circle cx="66" cy="29" r="10" fill="#ffae0a"/><circle cx="64" cy="26" r="3" fill="#ffe177"/>' +
      '<path d="M72 56Q53 42 71 43Q75 31 80 45Q96 45 72 56" fill="#619e37"/>' +
      '<path d="M19 68q29 20 62 0" fill="none" stroke="#ff8e29" stroke-width="3" stroke-linecap="round"/>',

    'f1-niunan': () =>
      '<rect x="2" y="44" width="96" height="13" rx="6" fill="#613a36"/>' +
      '<path d="M12 39H88V65Q87 86 50 86T12 65" fill="#97362a"/>' +
      '<ellipse cx="50" cy="41" rx="39" ry="22" fill="#552e32"/>' +
      '<ellipse cx="50" cy="41" rx="35" ry="18" fill="#e34a24"/>' +
      [[29, 37], [53, 34], [43, 49], [68, 43]].map(([x, y]) =>
        '<rect x="' + (x - 8) + '" y="' + (y - 7) + '" width="16" height="13" rx="4" fill="#872f1b"/><path d="M' + (x - 5) + ' ' + (y - 4) + 'h9" stroke="#d17d44" stroke-width="3" stroke-linecap="round"/>'
      ).join('') +
      '<path d="M50 34Q28 31 39 19Q48 19 50 34Q55 14 69 20Q68 31 50 34" fill="#75ac35"/>' +
      '<path d="M21 65q23 14 57 0" stroke="#d76237" fill="none" stroke-width="5" stroke-linecap="round"/>',

    'f1-jipai': () =>
      '<ellipse cx="50" cy="56" rx="46" ry="28" fill="#fff"/>' +
      '<ellipse cx="50" cy="54" rx="40" ry="23" fill="#fff5d9"/>' +
      '<path d="M16 48Q22 31 54 34Q68 37 64 56Q52 68 24 64Q13 61 16 48Z" fill="#c9651c"/>' +
      '<path d="M23 39l8 22M35 36l8 25M48 37l7 23" stroke="#6f2f0d" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M26 39l26 4" stroke="#f7be6d" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>' +
      '<ellipse cx="75" cy="46" rx="12" ry="14" fill="#b46c3a"/>' +
      '<ellipse cx="75" cy="46" rx="9" ry="11" fill="#fff6e0"/>' +
      '<circle cx="75" cy="48" r="5.5" fill="#f39c12"/>' +
      '<g fill="#5ea438"><circle cx="66" cy="65" r="4"/><circle cx="75" cy="66" r="4"/><circle cx="82" cy="61" r="3.5"/></g>' +
      '<g fill="#ffca28"><circle cx="58" cy="68" r="3"/><circle cx="63" cy="70" r="2.8"/></g>',

    'f1-lamian': () =>
      '<path d="M15 24L25 14L38 22L28 38Z" fill="#2c4a34"/><path d="M26 20L36 12L49 20L39 36Z" fill="#223b28"/>' +
      '<path d="M7 45Q12 87 50 87Q88 87 93 45Z" fill="#a83226"/>' +
      '<path d="M14 66Q50 78 86 66" fill="none" stroke="#f3c669" stroke-width="3.5"/>' +
      '<ellipse cx="50" cy="45" rx="44" ry="22" fill="#3a231c"/>' +
      '<ellipse cx="50" cy="45" rx="40" ry="19" fill="#f6dfb0"/>' +
      '<path d="M20 48q12-7 24 0t24-2t14 4" fill="none" stroke="#e4b253" stroke-width="4" stroke-linecap="round"/>' +
      '<ellipse cx="33" cy="42" rx="14" ry="9" fill="#c76e44"/><ellipse cx="33" cy="42" rx="10" ry="6" fill="#e9a980"/>' +
      '<circle cx="67" cy="42" r="10" fill="#fff"/><path d="M67 42m-5 0a5 5 0 1 1 8 3a3 3 0 1 1-4-3" fill="none" stroke="#ee6a8b" stroke-width="2.5" stroke-linecap="round"/>' +
      '<ellipse cx="50" cy="54" rx="11" ry="8" fill="#fff9e8"/><circle cx="50" cy="54" r="5" fill="#ff9f1a"/>' +
      '<g fill="#4f9b3a"><circle cx="46" cy="36" r="2.5"/><circle cx="53" cy="38" r="2.5"/><circle cx="50" cy="33" r="2"/></g>',

    'f1-shishu': () =>
      '<rect x="10" y="25" width="80" height="56" rx="16" fill="#c9935b"/>' +
      '<rect x="15" y="30" width="70" height="46" rx="12" fill="#77b64a"/>' +
      '<circle cx="28" cy="46" r="11" fill="#8fd05b"/><circle cx="70" cy="44" r="11" fill="#63a43b"/><circle cx="48" cy="64" r="11" fill="#85c752"/>' +
      '<g transform="rotate(-12 40 48)"><rect x="20" y="36" width="32" height="10" rx="5" fill="#f9e6c9"/><rect x="23" y="48" width="32" height="10" rx="5" fill="#f5dbb3"/><path d="M26 39h20M29 51h20" stroke="#cf8b4a" stroke-width="2.5" stroke-linecap="round"/></g>' +
      '<circle cx="69" cy="44" r="7.5" fill="#e84335"/><circle cx="67" cy="42" r="2" fill="#ff9a8d"/>' +
      '<circle cx="62" cy="62" r="6.5" fill="#ef5340"/>' +
      '<ellipse cx="75" cy="62" rx="10" ry="8" fill="#fffdf7"/><circle cx="75" cy="62" r="4.5" fill="#ffbe26"/>',

    'f1-fantuan': () =>
      '<path d="M12 68L29 30Q33 23 37 30L54 68Q56 74 49 74H17Q10 74 12 68Z" fill="#fffdf8" stroke="#e8dcc8" stroke-width="2"/>' +
      '<rect x="21" y="57" width="24" height="17" rx="3" fill="#233d2c"/>' +
      '<circle cx="33" cy="45" r="4" fill="#d94257"/>' +
      '<path d="M46 53Q48 80 71 80Q94 80 96 53Z" fill="#574135"/>' +
      '<ellipse cx="71" cy="53" rx="25" ry="11" fill="#735747"/>' +
      '<ellipse cx="71" cy="53" rx="21" ry="8.5" fill="#f4cb66"/>' +
      '<path d="M58 53q8-4 14 1t12-1" fill="none" stroke="#fff7c2" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M62 56l7-3l4 4z" fill="#2c4936"/><path d="M76 50l6 2l-3 4z" fill="#2c4936"/>' +
      '<path d="M64 36q-3-6 1-11M74 35q-3-6 1-11" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>',

    'f1-buding': () =>
      '<ellipse cx="50" cy="74" rx="42" ry="12" fill="#fff"/>' +
      '<ellipse cx="50" cy="72" rx="34" ry="8" fill="#f3e6cf"/>' +
      '<path d="M23 70L32 31Q50 24 68 31L77 70Q50 79 23 70Z" fill="#ffd452"/>' +
      '<path d="M32 31Q50 22 68 31L71 42Q63 47 59 41Q53 49 46 41Q38 48 29 42Z" fill="#7c3312"/>' +
      '<path d="M37 32Q46 28 56 31" fill="none" stroke="#c87439" stroke-width="3" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M35 48L31 64" stroke="#fff1a8" stroke-width="4" stroke-linecap="round" opacity=".75"/>',

    'f1-ningmengcha': () =>
      '<path d="M56 38L68 8" stroke="#f05a28" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="71" cy="27" r="14" fill="#ffca28"/><circle cx="71" cy="27" r="11" fill="#fff5b2"/>' +
      '<path d="M71 17v20M61 27h20M64 20l14 14M64 34l14-14" stroke="#ffca28" stroke-width="2"/>' +
      '<path d="M24 26H76L69 83H31Z" fill="#fffdf6" opacity=".9"/>' +
      '<path d="M27 36H73L67 80H33Z" fill="#d96b1f"/>' +
      '<path d="M29 46Q50 53 71 46L67 80H33Z" fill="#b84c14"/>' +
      '<rect x="35" y="42" width="12" height="12" rx="3" fill="#fff5d6" opacity=".55" transform="rotate(-12 41 48)"/>' +
      '<rect x="52" y="48" width="11" height="11" rx="3" fill="#fff5d6" opacity=".5" transform="rotate(14 57 53)"/>' +
      '<rect x="20" y="23" width="60" height="7" rx="3.5" fill="#fff7e2"/>',

    'f1-curry': () =>
      '<ellipse cx="50" cy="56" rx="46" ry="27" fill="#fff"/>' +
      '<ellipse cx="50" cy="54" rx="40" ry="22" fill="#9c4a12"/>' +
      '<path d="M12 52Q14 34 49 33Q53 45 47 56Q43 67 48 75Q15 73 12 52Z" fill="#fffaf0"/>' +
      '<g transform="rotate(-16 54 50)"><rect x="34" y="39" width="38" height="18" rx="7" fill="#d48024"/><path d="M42 40v16M50 40v16M58 40v16M66 40v16" stroke="#8c4410" stroke-width="2.5"/></g>' +
      '<circle cx="72" cy="46" r="5" fill="#e86d24"/><rect x="65" y="59" width="9" height="7" rx="2.5" fill="#f3c969"/>' +
      '<circle cx="24" cy="61" r="3.5" fill="#d93829"/><circle cx="30" cy="64" r="2.8" fill="#d93829"/>',

    'f1-corn': () =>
      '<path d="M10 47Q15 84 50 84Q85 84 90 47Z" fill="#e9f6e8"/>' +
      '<ellipse cx="50" cy="47" rx="41" ry="21" fill="#ffffff"/>' +
      '<ellipse cx="50" cy="47" rx="36" ry="17" fill="#7ac14b"/>' +
      '<circle cx="32" cy="44" r="9" fill="#93d962"/><circle cx="67" cy="46" r="9" fill="#5da83a"/>' +
      '<rect x="44" y="38" width="11" height="9" rx="3" fill="#f48a94" transform="rotate(-15 49 42)"/>' +
      '<rect x="57" y="48" width="11" height="9" rx="3" fill="#f48a94" transform="rotate(12 62 52)"/>' +
      '<rect x="30" y="50" width="10" height="8" rx="3" fill="#f48a94" transform="rotate(8 35 54)"/>' +
      '<g fill="#ffd233"><circle cx="42" cy="53" r="3.5"/><circle cx="49" cy="56" r="3.5"/><circle cx="55" cy="41" r="3.2"/><circle cx="36" cy="41" r="3"/><circle cx="63" cy="41" r="3.2"/></g>',

    'f1-congee': () =>
      '<path d="M8 50Q12 83 44 83Q76 83 80 50Z" fill="#ffffff"/>' +
      '<ellipse cx="44" cy="50" rx="36" ry="17" fill="#f4efe2"/>' +
      '<ellipse cx="44" cy="50" rx="31" ry="14" fill="#fffdf6"/>' +
      '<rect x="28" y="45" width="8" height="7" rx="2.5" fill="#465242" transform="rotate(-10 32 48)"/>' +
      '<rect x="46" y="51" width="8" height="7" rx="2.5" fill="#465242" transform="rotate(14 50 54)"/>' +
      '<path d="M36 53q6-4 11 0M42 43q7-3 12 1" stroke="#e2a898" stroke-width="3.2" stroke-linecap="round" fill="none"/>' +
      '<g fill="#4da13a"><circle cx="39" cy="48" r="2.2"/><circle cx="56" cy="48" r="2.2"/><circle cx="32" cy="55" r="2"/></g>' +
      '<g transform="translate(76 48) rotate(22)"><rect x="-9" y="-26" width="9" height="52" rx="4.5" fill="#e5972a"/><rect x="0" y="-24" width="9" height="50" rx="4.5" fill="#f2b249"/></g>',

    'f1-soba': () =>
      '<rect x="10" y="28" width="66" height="52" rx="8" fill="#4a3122"/>' +
      '<rect x="15" y="33" width="56" height="42" rx="5" fill="#e5c88e"/>' +
      '<path d="M16 42h54M16 51h54M16 60h54M16 69h54" stroke="#c49e58" stroke-width="1.6"/>' +
      '<ellipse cx="43" cy="54" rx="22" ry="15" fill="#b8a58d"/>' +
      '<path d="M25 50q18-9 36 0M24 56q19-7 38 0M27 62q16-6 32 0" fill="none" stroke="#8b7760" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M37 45l8 5M45 44l-6 7M49 48l-7 5" stroke="#232c24" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M74 52H93L89 79H78Z" fill="#3a2822"/><ellipse cx="83.5" cy="52" rx="9.5" ry="4" fill="#593322"/>' +
      '<circle cx="84" cy="45" r="4.5" fill="#7ac953"/>',

    'f1-redbean': () =>
      '<ellipse cx="50" cy="72" rx="42" ry="13" fill="#d9edd0"/>' +
      '<path d="M18 68Q26 42 52 54Q74 44 82 68Q50 76 18 68Z" fill="#77b55a" opacity=".55"/>' +
      '<ellipse cx="36" cy="55" rx="22" ry="18" fill="#fffdf8" stroke="#efe6da" stroke-width="1.5"/>' +
      '<path d="M46 44Q64 33 78 46Q84 58 75 68Q58 72 46 65Z" fill="#fffdf8" stroke="#efe6da" stroke-width="1.5"/>' +
      '<ellipse cx="64" cy="56" rx="11" ry="9" fill="#7c2934"/>' +
      '<circle cx="61" cy="54" r="2.2" fill="#a8434f"/><circle cx="67" cy="58" r="2" fill="#5e1b24"/>',

    'f1-eggtart': () =>
      '<g transform="translate(-8 5)">' +
        '<path d="M20 50L28 73H60L68 50Z" fill="#d99434"/>' +
        '<ellipse cx="44" cy="50" rx="25" ry="12" fill="#eab054"/>' +
        '<ellipse cx="44" cy="50" rx="19" ry="9" fill="#ffd94a"/>' +
        '<ellipse cx="41" cy="48" rx="5" ry="2.8" fill="#7c3a12" opacity=".7"/>' +
        '<circle cx="51" cy="52" r="2.5" fill="#7c3a12" opacity=".6"/>' +
      '</g>' +
      '<g transform="translate(14 -10)">' +
        '<path d="M24 52L31 74H61L68 52Z" fill="#c78024"/>' +
        '<ellipse cx="46" cy="52" rx="23" ry="11" fill="#f2ba5c"/>' +
        '<ellipse cx="46" cy="52" rx="17" ry="8" fill="#ffe15c"/>' +
        '<ellipse cx="48" cy="50" rx="5.5" ry="3" fill="#6f300c" opacity=".72"/>' +
        '<circle cx="38" cy="53" r="2.2" fill="#6f300c" opacity=".55"/>' +
      '</g>',

    'f1-taiyaki': () =>
      '<path d="M16 52Q22 28 54 31Q68 33 74 44L89 33Q92 48 84 53Q92 61 88 73L73 61Q65 73 46 73Q20 73 16 52Z" fill="#cf7d2b"/>' +
      '<path d="M20 52Q25 33 53 35Q65 37 70 46L70 57Q63 68 46 68Q24 68 20 52Z" fill="#e89c42"/>' +
      '<circle cx="33" cy="47" r="3.2" fill="#6e3610"/>' +
      '<path d="M44 42q5 4 0 8M52 42q5 4 0 8M60 44q4 4 0 8M44 53q5 4 0 8M52 53q5 4 0 8" fill="none" stroke="#a65b19" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M25 58Q30 62 36 59" fill="none" stroke="#8a4412" stroke-width="2.5" stroke-linecap="round"/>',

    'f1-tiramisu': () =>
      '<rect x="18" y="34" width="64" height="46" rx="8" fill="#ffffff" stroke="#e4d6c5" stroke-width="2"/>' +
      '<rect x="22" y="58" width="56" height="18" rx="4" fill="#7d4a2b"/>' +
      '<rect x="22" y="44" width="56" height="14" fill="#fff6e0"/>' +
      '<rect x="22" y="36" width="56" height="9" rx="3" fill="#592e16"/>' +
      '<circle cx="36" cy="40" r="1.5" fill="#9c623d"/><circle cx="52" cy="40" r="1.5" fill="#9c623d"/><circle cx="65" cy="40" r="1.5" fill="#9c623d"/>' +
      '<path d="M62 34L79 16" stroke="#d9c6b0" stroke-width="4.5" stroke-linecap="round"/>' +
      '<ellipse cx="59" cy="36" rx="7" ry="4" fill="#e8dcc8" transform="rotate(-30 59 36)"/>',

    'f1-barley': () =>
      '<path d="M70 39Q92 37 89 56Q86 70 68 68" fill="none" stroke="#e8dcc8" stroke-width="8" stroke-linecap="round"/>' +
      '<rect x="22" y="25" width="50" height="58" rx="10" fill="#fffdf6" stroke="#ebdfc9" stroke-width="2"/>' +
      '<rect x="26" y="33" width="42" height="46" rx="7" fill="#c97b24"/>' +
      '<rect x="33" y="37" width="11" height="11" rx="3" fill="#fff2cf" opacity=".55" transform="rotate(-14 38 42)"/>' +
      '<rect x="49" y="42" width="10" height="10" rx="3" fill="#fff2cf" opacity=".5" transform="rotate(15 54 47)"/>' +
      '<path d="M40 72L52 50" stroke="#ffe19c" stroke-width="2.5" stroke-linecap="round"/>' +
      '<ellipse cx="44" cy="60" rx="3.5" ry="2" fill="#ffe19c" transform="rotate(-35 44 60)"/><ellipse cx="50" cy="56" rx="3.5" ry="2" fill="#ffe19c" transform="rotate(25 50 56)"/>',

    'f1-soymilk': () =>
      '<path d="M27 34H73L66 84H34Z" fill="#f7eed9"/>' +
      '<path d="M29 48H71L69 66H31Z" fill="#e6c88c"/>' +
      '<ellipse cx="47" cy="57" rx="5.5" ry="4" fill="#fff7df" transform="rotate(-18 47 57)"/>' +
      '<ellipse cx="56" cy="58" rx="5" ry="3.5" fill="#f2c45a" transform="rotate(20 56 58)"/>' +
      '<rect x="22" y="27" width="56" height="8" rx="4" fill="#ffffff"/>' +
      '<path d="M38 20q-3-6 2-11M50 18q-3-6 2-11M62 20q-3-6 2-11" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".9"/>',

    'f1-plum': () =>
      '<path d="M24 28H76L69 83H31Z" fill="#fff9fb"/>' +
      '<path d="M27 37H73L67 80H33Z" fill="#7c2748"/>' +
      '<path d="M29 49Q50 55 71 49L67 80H33Z" fill="#5c1934"/>' +
      '<circle cx="42" cy="66" r="8" fill="#3a1020"/><circle cx="58" cy="69" r="7" fill="#471429"/>' +
      '<g fill="#ffd247"><circle cx="38" cy="43" r="2.4"/><circle cx="49" cy="45" r="2.6"/><circle cx="60" cy="42" r="2.2"/><circle cx="53" cy="39" r="2"/></g>' +
      '<rect x="21" y="25" width="58" height="6" rx="3" fill="#f5e6ec"/>',

    'f1-orange': () =>
      '<path d="M55 36L66 7" stroke="#f05a36" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M55 36L66 7" stroke="#ffffff" stroke-width="5" stroke-dasharray="5 5"/>' +
      '<circle cx="71" cy="30" r="13" fill="#ff8f1a"/><circle cx="71" cy="30" r="10" fill="#ffd166"/>' +
      '<path d="M28 24H72L67 84H33Z" fill="#fffdf6"/>' +
      '<path d="M31 35H69L65 81H35Z" fill="#ff9e1f"/>' +
      '<path d="M33 61Q50 66 67 61L65 81H35Z" fill="#f07c0f"/>' +
      '<rect x="37" y="40" width="6" height="24" rx="3" fill="#fff4cf" opacity=".45"/>',

    's1-peach': () =>
      '<path d="M54 34L64 7" stroke="#e45d8c" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M24 27H76L69 84H31Z" fill="#fff"/>' +
      '<path d="M27 38H73L67 81H33Z" fill="#f79681"/>' +
      '<path d="M25 27Q50 20 75 27V39Q64 46 57 38Q48 47 39 38Q32 45 25 39Z" fill="#fff7ef"/>' +
      '<circle cx="48" cy="59" r="13" fill="#ffd9cf"/><path d="M48 48Q35 61 48 70Q61 61 48 48Z" fill="#ff738f"/>' +
      '<path d="M68 20Q74 28 68 33Q62 28 68 20Z" fill="#ffb84d"/><circle cx="67" cy="28" r="1.8" fill="#fff6d1"/>',

    's1-boba': () =>
      '<path d="M52 34L60 6" stroke="#5c3118" stroke-width="6.5" stroke-linecap="round"/>' +
      '<path d="M22 30Q22 25 28 25H72Q78 25 78 30L73 74Q71 84 50 84Q29 84 27 74Z" fill="#fff7ea"/>' +
      '<path d="M25 41Q42 52 54 44Q64 53 76 42L73 72Q71 81 50 81Q29 81 27 72Z" fill="#f2d5a8"/>' +
      '<path d="M28 50q14 10 24 0t20 4" fill="none" stroke="#9e5a28" stroke-width="5" stroke-linecap="round" opacity=".55"/>' +
      [[35, 73], [44, 76], [53, 74], [62, 75], [39, 65], [49, 66], [59, 65]].map(([x, y]) =>
        '<circle cx="' + x + '" cy="' + y + '" r="4.8" fill="#3f2114"/><circle cx="' + (x - 1.5) + '" cy="' + (y - 1.5) + '" r="1.4" fill="#9c6a4a"/>'
      ).join('') +
      '<rect x="20" y="22" width="60" height="8" rx="4" fill="#ffcb5c"/>',

    's1-mint': () =>
      '<path d="M56 34L66 7" stroke="#22a866" stroke-width="4.5" stroke-linecap="round"/>' +
      '<path d="M26 24H74L68 83H32Z" fill="#e9fcf7"/>' +
      '<path d="M29 36H71L66 80H34Z" fill="#4fd1b5"/>' +
      '<path d="M31 54Q50 48 69 54L66 80H34Z" fill="#23a792"/>' +
      '<circle cx="43" cy="64" r="3" fill="#fff" opacity=".75"/><circle cx="56" cy="57" r="2.2" fill="#fff" opacity=".8"/><circle cx="49" cy="46" r="2.6" fill="#fff" opacity=".75"/><circle cx="60" cy="70" r="2" fill="#fff" opacity=".7"/>' +
      '<circle cx="42" cy="43" r="9" fill="#9be05b"/><circle cx="42" cy="43" r="6.5" fill="#e2f8c6"/>' +
      '<path d="M46 25Q34 12 46 13Q50 18 46 25Q58 10 64 19Q57 26 46 25Z" fill="#2c9e5b"/>',

    's1-latte': () =>
      '<path d="M26 36H74L67 84H33Z" fill="#704024"/>' +
      '<path d="M29 50H71L69 68H31Z" fill="#e8c394"/>' +
      '<circle cx="50" cy="59" r="6" fill="#704024"/><path d="M48 56q4 3 0 6" fill="none" stroke="#e8c394" stroke-width="1.8"/>' +
      '<path d="M25 36Q25 18 50 18Q75 18 75 36Z" fill="#fff9ef"/>' +
      '<path d="M35 28Q50 12 65 28" fill="none" stroke="#e89a38" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M39 21Q50 16 61 23" fill="none" stroke="#d4721c" stroke-width="2.5" stroke-linecap="round"/>' +
      '<rect x="21" y="33" width="58" height="7" rx="3.5" fill="#fff"/>',

    's2-souffle': () =>
      '<ellipse cx="50" cy="73" rx="44" ry="13" fill="#fff"/>' +
      '<rect x="19" y="45" width="62" height="26" rx="13" fill="#f7c865"/>' +
      '<rect x="24" y="27" width="52" height="24" rx="12" fill="#ffdb82"/>' +
      '<path d="M31 28Q50 20 69 28Q67 36 59 38V56Q54 64 50 56V40Q42 38 38 45Q33 48 31 39Z" fill="#f57599"/>' +
      '<circle cx="50" cy="23" r="10" fill="#fffdf6"/>' +
      '<path d="M46 19q4-3 8 0" fill="none" stroke="#ffe7a8" stroke-width="2.5" stroke-linecap="round"/>',

    's2-pancake': () =>
      '<ellipse cx="50" cy="67" rx="46" ry="20" fill="#fff"/>' +
      [57, 45, 33].map((y) => '<rect x="14" y="' + y + '" width="72" height="20" rx="10" fill="#bd6322"/><ellipse cx="50" cy="' + y + '" rx="36" ry="12" fill="#ffc358"/>').join('') +
      '<path fill="#ea8c22" d="M21 31Q48 14 78 31Q80 38 68 39V60Q62 69 59 60V41Q45 37 40 43V51Q35 56 32 49V39Z"/>' +
      '<rect x="39" y="23" width="21" height="11" rx="3" fill="#fff2a1"/>',

    's2-mille': () =>
      '<ellipse cx="50" cy="76" rx="42" ry="11" fill="#fff"/>' +
      '<path d="M18 68L78 46V70L18 76Z" fill="#f6c78c"/>' +
      '<path d="M18 60L78 39V46L18 68Z" fill="#fff9ef"/>' +
      '<path d="M18 52L78 32V39L18 60Z" fill="#f59eb4"/>' +
      '<path d="M18 44L78 26V32L18 52Z" fill="#fff9ef"/>' +
      '<path d="M18 44L56 21L78 26L18 44Z" fill="#ffd9a0"/>' +
      '<path d="M48 25Q54 11 63 22Q56 31 48 25Z" fill="#e63956"/>' +
      '<path d="M35 32Q40 20 48 29Q42 37 35 32Z" fill="#e63956"/>' +
      '<path d="M55 15l4-4M55 15l-4-3" stroke="#4f9b3a" stroke-width="2.5" stroke-linecap="round"/>',

    's2-sundae': () =>
      '<rect x="44" y="70" width="12" height="12" fill="#f7e2d4"/><ellipse cx="50" cy="82" rx="18" ry="5" fill="#fff"/>' +
      '<path d="M24 38H76L63 72H37Z" fill="#fff6eb"/>' +
      '<path d="M28 48H72L66 64H34Z" fill="#e58c3a"/><path d="M34 62H66L62 71H38Z" fill="#9c481c"/>' +
      '<path d="M26 40Q26 22 50 22Q74 22 74 40Z" fill="#fffdf8"/>' +
      '<path d="M34 26Q50 11 66 26Z" fill="#fff6de"/>' +
      '<path d="M62 28L77 12" stroke="#6f361a" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="48" cy="18" r="6.5" fill="#d92b49"/><circle cx="46" cy="16" r="1.8" fill="#ffa1b1"/>',

    's3-soup': () =>
      '<path d="M16 46H84V63Q82 83 50 83Q18 83 16 63Z" fill="#fffdf8"/>' +
      '<path d="M22 65Q50 75 78 65" fill="none" stroke="#e4b362" stroke-width="3"/>' +
      '<ellipse cx="50" cy="46" rx="34" ry="14" fill="#efe2ca"/>' +
      '<ellipse cx="50" cy="46" rx="29" ry="11" fill="#f2b83e"/>' +
      '<path d="M33 44Q41 37 49 44Q41 47 33 44Z" fill="#8b552e"/><rect x="39" y="45" width="4" height="5" rx="1.5" fill="#e2c7a4"/>' +
      '<ellipse cx="62" cy="47" rx="5" ry="3" fill="#d83f2e"/><ellipse cx="52" cy="51" rx="4" ry="2.5" fill="#d83f2e"/>' +
      '<path d="M36 27q-3-7 2-12M50 25q-3-7 2-12M64 27q-3-7 2-12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>',

    's3-oat': () =>
      '<rect x="26" y="25" width="48" height="58" rx="12" fill="#fffdf6"/>' +
      '<rect x="30" y="34" width="40" height="16" fill="#fff5e0"/>' +
      '<rect x="30" y="50" width="40" height="14" fill="#d99a44"/>' +
      '<rect x="30" y="64" width="40" height="15" rx="6" fill="#f3c65d"/>' +
      '<ellipse cx="50" cy="30" rx="22" ry="7" fill="#fff8e8"/>' +
      '<circle cx="40" cy="27" r="5" fill="#465799"/><circle cx="49" cy="24" r="4.5" fill="#5b6db8"/>' +
      '<ellipse cx="60" cy="28" rx="7" ry="4.5" fill="#ffe787"/><circle cx="60" cy="28" r="1.5" fill="#c99a3e"/>' +
      '<rect x="24" y="21" width="52" height="6" rx="3" fill="#c79a63"/>',

    's3-jelly': () =>
      '<rect x="10" y="32" width="80" height="48" rx="12" fill="#f7ece0" stroke="#e2c7a6" stroke-width="2.5"/>' +
      '<rect x="16" y="38" width="68" height="36" rx="8" fill="#ffffff"/>' +
      '<path d="M21 66L25 46Q31 42 37 46L41 66Z" fill="#f4789c"/><circle cx="29" cy="51" r="2.2" fill="#ffd9e5"/>' +
      '<path d="M40 66L44 46Q50 42 56 46L60 66Z" fill="#64cc8c"/><circle cx="48" cy="51" r="2.2" fill="#d5f9e2"/>' +
      '<path d="M59 66L63 46Q69 42 75 46L79 66Z" fill="#f7b334"/><circle cx="67" cy="51" r="2.2" fill="#fff0be"/>' +
      '<path d="M38 32Q50 18 62 32" fill="none" stroke="#e45d8c" stroke-width="4" stroke-linecap="round"/>',

    's4-steak': () =>
      '<ellipse cx="50" cy="56" rx="46" ry="27" fill="#3a3335"/>' +
      '<ellipse cx="50" cy="54" rx="41" ry="22" fill="#52484a"/>' +
      '<path d="M16 50Q22 33 52 36Q67 39 62 58Q48 70 22 65Q12 60 16 50Z" fill="#8c3b22"/>' +
      '<path d="M24 44l14 14M36 40l14 15M48 41l9 10M24 55l24-12M31 61l24-12" stroke="#571f10" stroke-width="2.8" stroke-linecap="round"/>' +
      '<ellipse cx="73" cy="49" rx="13" ry="10" fill="#fffdf6"/><circle cx="74" cy="49" r="5.5" fill="#ffad14"/>' +
      '<g fill="#4d9b3b"><circle cx="64" cy="65" r="5.5"/><circle cx="72" cy="63" r="5"/><circle cx="69" cy="69" r="4.5"/></g>',

    's4-chicken': () =>
      '<ellipse cx="50" cy="60" rx="47" ry="26" fill="#fff"/>' +
      '<ellipse cx="45" cy="56" rx="34" ry="20" fill="#fff0be"/>' +
      '<path d="M52 42L76 18Q76 9 83 13Q93 18 84 24Q88 36 77 32L59 51" fill="#fff" stroke="#d99755" stroke-width="2"/>' +
      '<path d="M20 39Q37 23 57 30Q74 38 56 61Q30 81 16 59Q10 48 20 39" fill="#af4920"/>' +
      '<ellipse cx="38" cy="44" rx="24" ry="16" fill="#ee8726" transform="rotate(-23 38 44)"/>' +
      '<path d="M23 41l10 13m1-20 10 14m0-17 9 12" stroke="#a84a1f" stroke-width="4" stroke-linecap="round"/>' +
      '<g fill="#479844"><circle cx="71" cy="57" r="9"/><circle cx="80" cy="53" r="8"/><circle cx="76" cy="63" r="7"/></g>' +
      '<circle cx="55" cy="69" r="6" fill="#ec4027"/>',

    's4-pasta': () =>
      '<rect x="7" y="45" width="86" height="10" rx="5" fill="#c74b2b"/>' +
      '<ellipse cx="50" cy="54" rx="40" ry="24" fill="#df6138"/>' +
      '<ellipse cx="50" cy="50" rx="36" ry="20" fill="#ffcf54"/>' +
      '<path d="M24 47q12-8 24 0t26-1M22 55q14-7 28 1t26-2" fill="none" stroke="#e49622" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M29 44Q36 33 47 41Q43 49 36 47Z" fill="#ef5a35"/>' +
      '<path d="M55 48Q64 38 73 47Q68 55 61 52Z" fill="#ef5a35"/>' +
      '<g fill="#4d9b3b"><circle cx="48" cy="48" r="3"/><circle cx="54" cy="42" r="2.5"/><circle cx="43" cy="56" r="2.5"/></g>',

    's4-porkbelly': () =>
      '<rect x="9" y="29" width="82" height="50" rx="14" fill="#b77b48"/>' +
      '<rect x="14" y="34" width="72" height="40" rx="10" fill="#d9a16c"/>' +
      '<circle cx="30" cy="54" r="14" fill="#6eb447"/><circle cx="37" cy="47" r="11" fill="#82c956"/>' +
      [[38, 39], [46, 48], [54, 57]].map(([x, y]) =>
        '<g transform="translate(' + x + ' ' + y + ') rotate(-18)"><rect x="-15" y="-6" width="32" height="12" rx="4" fill="#9a3e22"/><path d="M-11 0h24" stroke="#f7cbb2" stroke-width="3.5" stroke-linecap="round"/></g>'
      ).join('') +
      '<circle cx="75" cy="52" r="9" fill="#fff"/><circle cx="75" cy="52" r="6" fill="#d93829"/>',

    's5-salmon': () =>
      '<path d="M9 48Q14 84 50 84Q86 84 91 48Z" fill="#c68f56"/>' +
      '<ellipse cx="50" cy="48" rx="42" ry="21" fill="#f7ecd8"/>' +
      '<circle cx="35" cy="46" r="13" fill="#6fb347"/><circle cx="65" cy="49" r="12" fill="#8f549e"/>' +
      '<g transform="rotate(-12 40 48)"><rect x="21" y="37" width="28" height="17" rx="5" fill="#f57c51"/><path d="M25 40l6 11M33 39l6 12M41 40l5 10" stroke="#ffd8c7" stroke-width="2.2" stroke-linecap="round"/></g>' +
      '<path d="M52 38Q71 32 76 47Q65 56 52 49Z" fill="#5da642"/><path d="M55 41Q68 37 72 46Q64 52 55 47Z" fill="#b9e378"/>' +
      '<circle cx="63" cy="44" r="4" fill="#7c4b27"/>',

    's5-pumpkin': () =>
      '<path d="M10 47Q15 84 48 84Q81 84 86 47Z" fill="#fff"/>' +
      '<ellipse cx="48" cy="47" rx="39" ry="20" fill="#fff"/>' +
      '<ellipse cx="48" cy="47" rx="34" ry="16" fill="#f59824"/>' +
      '<path d="M48 47q12 0 4 5t-15-2q-7-10 15-11t15 14" fill="none" stroke="#fff7e2" stroke-width="3" stroke-linecap="round"/>' +
      '<g transform="translate(76 62) rotate(-28)"><ellipse cx="0" cy="0" rx="16" ry="8" fill="#c77b2d"/><ellipse cx="0" cy="-1" rx="13" ry="5.5" fill="#f9df9d"/></g>',

    's5-sandwich': () =>
      '<g transform="translate(-4 3)">' +
        '<path d="M16 66L50 22L84 66Z" fill="#c7833a"/>' +
        '<path d="M21 64L50 28L79 64Z" fill="#f7e2b6"/>' +
        '<path d="M24 58H76" stroke="#5da63f" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M27 52H73" stroke="#e84a3c" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="26" y="40" width="48" height="11" rx="4" fill="#ffd447"/>' +
      '</g>' +
      '<path d="M36 74L64 38L92 74Z" fill="#b8732d" opacity=".95"/>' +
      '<path d="M41 72L64 43L87 72Z" fill="#faebca"/>' +
      '<rect x="46" y="55" width="36" height="9" rx="3" fill="#ffd447"/>',

    's5-matcha': () =>
      '<path d="M68 39Q98 32 92 55Q88 69 67 67" stroke="#fff" fill="none" stroke-width="9"/>' +
      '<path d="M9 30H76V60Q75 84 43 84T9 60Z" fill="#fff"/>' +
      '<path d="M14 34H71V62Q44 54 14 66Z" fill="#82b757"/>' +
      '<ellipse cx="42" cy="31" rx="34" ry="14" fill="#fff"/>' +
      '<ellipse cx="42" cy="31" rx="29" ry="10" fill="#67983b"/>' +
      '<path d="M42 37Q12 24 38 26L42 30Q47 19 57 28Q57 32 42 37" fill="#fffde9"/>' +
      '<path d="M43 79Q41 60 25 65Q26 78 43 79Q63 79 61 63Q45 64 43 79" fill="#42793a"/>'
  };

  const SHOP_ICONS = {
    'shop-tea': () => '<circle cx="50" cy="50" r="42" fill="#ffe5ee"/><path d="M35 34H65L61 74H39Z" fill="#f78ca6"/><path d="M34 34Q50 26 66 34V43Q57 48 50 42Q43 48 34 43Z" fill="#fff"/><path d="M53 33L61 16" stroke="#c73e6c" stroke-width="5" stroke-linecap="round"/>',
    'shop-sweet': () => '<circle cx="50" cy="50" r="42" fill="#ffedd4"/><rect x="26" y="47" width="48" height="20" rx="10" fill="#f6c15c"/><rect x="30" y="34" width="40" height="17" rx="8" fill="#ffdb82"/><path d="M34 35Q50 28 66 35Q63 44 55 43V56Q51 61 48 56V43Q40 45 34 35Z" fill="#f27392"/>',
    'shop-supply': () => '<circle cx="50" cy="50" r="42" fill="#ddf5e8"/><path d="M24 48H76V60Q75 76 50 76Q25 76 24 60Z" fill="#fff"/><ellipse cx="50" cy="48" rx="26" ry="10" fill="#f2bc46"/><path d="M40 34q-2-6 2-10M50 32q-2-6 2-10M60 34q-2-6 2-10" fill="none" stroke="#2c9466" stroke-width="3" stroke-linecap="round"/>',
    'shop-grill': () => '<circle cx="50" cy="50" r="42" fill="#ffe2d1"/><ellipse cx="50" cy="56" rx="30" ry="18" fill="#443838"/><path d="M28 52Q33 40 56 42Q68 45 64 58Q52 67 32 62Z" fill="#a84323"/><path d="M35 47l10 10M46 45l10 10" stroke="#5e1f0e" stroke-width="3" stroke-linecap="round"/>',
    'shop-salad': () => '<circle cx="50" cy="50" r="42" fill="#e5f2d9"/><path d="M22 52Q26 76 50 76Q74 76 78 52Z" fill="#c79158"/><circle cx="38" cy="48" r="11" fill="#6db344"/><circle cx="54" cy="45" r="11" fill="#88c958"/><circle cx="62" cy="51" r="8" fill="#ef5340"/>'
  };

  function renderDishArt(food) {
    const fn = food && DISH_ART[food.id];
    return svgWrap(fn ? fn() : DISH_ART['f1-hongshaorou']());
  }

  function renderShopArt(shop) {
    const fn = shop && SHOP_ICONS[shop.iconKey];
    return '<svg aria-hidden="true" viewBox="0 0 100 100">' + (fn ? fn() : SHOP_ICONS['shop-tea']()) + '</svg>';
  }

  window.LPMielGoMenu = {
    FLOORS,
    SUB_CATS,
    FLOOR1_WINDOWS,
    SHOPS,
    FOODS,
    BOOKING_TYPES,
    DISH_ART,
    renderDishArt,
    renderShopArt
  };
})();
