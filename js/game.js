// Main game controller:
// - multi-zone world (living room / kitchen / study / street with shops, NPCs, cars)
// - orbit camera, joystick + keyboard + tap-to-walk movement, drag-to-carry
// - sine-wave speech bubbles (no human voice), personality stats, coins & shops
// - love / hit / eat / sleep interactions, burden ("揽事") events
(function () {
  const STORAGE_KEY = 'wolf_officer_chibi_v2';

  // ---------------- DOM ----------------
  const $ = (id) => document.getElementById(id);
  const container = $('canvas-container');
  const elUiLayer = $('ui-layer');
  const elMoodTag = $('mood-tag');
  const elZoneName = $('zone-name');
  const elFoodDrawer = $('food-drawer');
  const elWeaponDrawer = $('weapon-drawer');
  const elBurdenPill = $('burden-pill');
  const elSleepBtn = document.querySelector('[data-act="sleep"]');
  const elEatBtn = document.querySelector('[data-act="eat"]');
  const elHitBtn = document.querySelector('[data-act="hit"]');
  const elLoveBtn = document.querySelector('[data-act="love"]');
  const elSoundBtn = $('btn-sound');
  const elCamBtn = $('btn-cam');
  const elHelpBtn = $('btn-help');
  const elMapBtn = $('btn-map');
  const elHelpModal = $('help-modal');
  const elHelpOk = $('help-btn-ok');
  const elMapModal = $('map-modal');
  const elMapClose = $('map-close');
  const elModal = $('event-modal');
  const elModalTitle = $('modal-title');
  const elModalDesc = $('modal-desc');
  const elBtnShare = $('modal-btn-share');
  const elBtnLet = $('modal-btn-let');
  const elBtnClose = $('modal-btn-close');
  const elChoiceModal = $('choice-modal');
  const elChoiceBadge = $('choice-badge');
  const elChoiceTitle = $('choice-title');
  const elChoiceDesc = $('choice-desc');
  const elChoiceActions = $('choice-actions');
  const elChoiceClose = $('choice-close');
  const elShop = $('shop-modal');
  const elShopBadge = $('shop-badge');
  const elShopTitle = $('shop-title');
  const elShopGreet = $('shop-greet');
  const elShopCoins = $('shop-coins');
  const elShopItems = $('shop-items');
  const elShopClose = $('shop-close');
  const elCoinVal = $('coin-val');
  const elDriveBar = $('drive-bar');
  const elDriveCarName = $('drive-car-name');
  const elBtnHorn = $('btn-horn');
  const elBtnCarExit = $('btn-car-exit');
  const elJoy = $('joystick');
  const elJoyKnob = $('joy-knob');
  const elFade = $('fade');
  const elToast = $('toast');
  const elTouchTip = $('touch-tip');
  const elBubble = $('world-bubble');
  const elBubbleSfx = $('wb-sfx');
  const elBubbleText = $('wb-text');
  const foodCountEls = {
    meat: $('count-meat'), pudding: $('count-pudding'),
    milk: $('count-milk'), bone: $('count-bone')
  };

  // Unlock WebAudio on the very first user gesture anywhere (buttons included)
  window.addEventListener('pointerdown', function () { window.WolfAudio.unlock(); }, true);
  window.addEventListener('keydown', function () { window.WolfAudio.unlock(); }, true);

  const statEls = {};
  ['hunger', 'energy', 'trust', 'burden'].forEach((k) => {
    statEls[k] = {
      val: $('stat-' + k + '-val'),
      bar: $('stat-' + k + '-bar'),
      item: $('stat-' + k + '-val').closest('.stat-item')
    };
  });

  // ---------------- STATE ----------------
  const defaultStats = {
    hunger: 72, energy: 78, trust: 62, burden: 38, coins: 40,
    bag: {}, ownedCars: [], activeCar: null,
    carX: 2.2, carZ: 0.85, carYaw: Math.PI / 2
  };
  let stats = loadStats();
  let isSleeping = false;
  let activeEvent = null;
  let nextEventTimer = 24 + Math.random() * 10;
  let zzzTimer = 0;
  let cameraShake = 0;
  let introSaid = false;
  let introTimer = 1.2;
  let pendingSay = null;
  let foodHideTimer = 0;
  let toyCooldown = 0;
  let toyReleasedAt = -99;

  // autonomous behaviour
  let idleTimer = 6;
  let idleAction = null;
  let idleTalkTimer = 8;
  let sleepTravel = null;
  let walkTarget = null;
  let walkLastDist = null;
  let walkStuckT = 0;
  let lastInteract = 0;
  let stepSoundTimer = 0;

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        const s = Object.assign({}, defaultStats, d);
        s.bag = Object.assign({}, d.bag || {});
        s.ownedCars = Array.isArray(d.ownedCars) ? d.ownedCars.slice() : [];
        return s;
      }
    } catch (e) {}
    return Object.assign({}, defaultStats, { bag: {}, ownedCars: [] });
  }
  function saveStats() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); } catch (e) {}
  }
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const bagCount = (id) => Math.floor(Number(stats.bag[id]) || 0);

  // ---------------- DATA: speech styles ----------------
  // Every spoken line is delivered as sine-wave notes; mood shapes the pitch contour.
  const STYLES = {
    bark:   { mood: 'happy',  label: '汪！' },
    hum:    { mood: 'happy',  label: '哼呜～' },
    talk:   { mood: 'talk',   label: '〰' },
    whine:  { mood: 'sad',    label: '呜……' },
    humble: { mood: 'humble', label: '呜嗯…' },
    heavy:  { mood: 'humble', label: '嘿咻…' },
    yelp:   { mood: 'scared', label: '嗷呜！' },
    scared: { mood: 'scared', label: '咿呀…' },
    sleepy: { mood: 'sleepy', label: 'Zzz…' }
  };

  // ---------------- DIALOGUES ----------------
  const DIALOGUES = {
    intro: [
      '报、报告！我是刚来报到的狼警官……虽然看起来有点大只，其实特别胆小，请、请多关照！有什么脏活累活都可以推给我！'
    ],
    zoneIntro: {
      kitchen: ['这、这里是厨房……灶台我每天都擦三遍的。要不要我给大家做点夜宵？'],
      study: ['书房到了……值班表上还有好多没写完的报告，我、我这就去写！'],
      street: ['哇……街、街上好热闹！车好多…我、我会靠边走，需要帮忙拎东西的话随时叫我！']
    },
    love: [
      '呜…像我这样没用又胆小的家伙，真的可以被这样温柔地摸摸吗？……谢谢你，你的手心好暖……',
      '唔唔…尾巴不小心自己摇起来了！对不起扫到灰尘了吗？待会我立刻把地板再擦三遍！',
      '被、被夸奖了…耳朵有点发烫……其实刚才房间里的杂物我也顺手整理过了，千万别和我客气！',
      '只是轻轻安抚一下，我就觉得自己能再帮大家扛十箱文件了…真的非常感谢你……'
    ],
    headpat: [
      '哇啊！帽、帽子歪了吗？……原来只是在摸头呀，我还以为自己又做错事要被骂了……',
      '请、请轻一点…耳朵很敏感的……呜，但是这样好安心……'
    ],
    chestTap: [
      '呀！别、别戳胸口啦……我只是平时抢着帮队友搬重物才长了这点肌肉，其实胆子比兔子还小……',
      '呜…毛被弄乱了吗？对不起，是不是看起来太凶吓到你了？我一点都不凶的……'
    ],
    tailTap: [
      '呜哇！！尾、尾巴被抓住了！吓死我了…对不起，是不是它挡住你的路了？',
      '唔…尾巴很蓬松对吧？冬天可以给你当抱枕用，只要你不嫌弃……'
    ],
    pickup: [
      '咦、咦？我飞起来了？！呜…请不要突然拎我，我会晕的……',
      '呜哇…好高……我、我会乖乖不动，你拎着的时候请轻一点……'
    ],
    dropped: [
      '嗯…到这里就可以了吗？谢谢、谢谢你拎着我……',
      '呼…落地了。那个，有需要我帮忙搬东西随时叫我！'
    ],
    chase: [
      '汪！那个红色的玩具球！我、我可以帮你把它叼回来！',
      '哼哼，这次我一定能追上！……啊，请别告诉别人我跑得这么慢。'
    ],
    caught: [
      '汪呜！抓、抓到了！这个应该还给你……还是我帮你收好？',
      '嘿咻——好，玩具叼回来了！这么点小事不用感谢我啦！'
    ],
    dragToy: ['汪！这边吗？我来我来！', '等我等我，马上就追到！'],
    sit: ['坐、坐一下下……你没在看我做错什么吧？……没有就好。'],
    idle: [
      '……那份巡逻报告，不知道大家写完了没有……',
      '如果有人忙不过来，我可以按下巴铃……啊没有，我是说我可以帮忙！',
      '呜，周围好安静……要不要去擦擦地板呢？',
      '尾巴今天好像有点兴奋，抱歉抱歉。'
    ],
    hit: [
      '对、对不起！！是我不好！就算那件事原本是队长弄错的，也肯定是我没提前提醒才害大家受累……请只骂我一个就好了！',
      '呜…好痛……对不起我又挡路了吗？别去怪旁边的小队，所有的错都算在我头上吧……',
      '唔嗯…我知道自己这么大只却这么胆小很丢人……我会更努力干活弥补的，请不要讨厌我……',
      '对不起！咖啡洒了不是新人的错，是我路过时呼吸太大声吓到他了……扣我晚饭也没关系的……'
    ],
    sleep: [
      '呼…唔…那份执勤报告……让我来写就好……大家先去休息吧……呼噜……',
      '没关系的…这点小事我一个人扛得住……不用管我……晚安……',
      '居然能睡这么软的床…真的可以吗……谢谢你帮我盖被子……呼……'
    ],
    wake: [
      '呜哇！我、我睡着了吗？！真对不起耽误干活了！还有什么别人没做完的事吗，现在全部交给我！'
    ],
    enterCar: [
      '呜…我、我会慢慢开的！喇叭只按一下下…大家别怕！',
      '系、系好安全带了…时速先定在比走路快一点点！'
    ],
    exitCar: [
      '呼…到、到了！谢谢小车，辛苦你了…我先把它停好。',
      '下、下车了。呜，我开车的时候有没有挡到别人呀…对不起！'
    ],
    horn: [
      '叭、叭…！对不起对不起，我不是故意吓到路人的！',
      '啊，喇叭好大声…我、我下次轻轻按…'
    ],
    driveScared: [
      '呜哇！前、前面有人！慢一点慢一点…',
      '车、车好多…我开得像蜗牛一样，大家别笑我…'
    ]
  };

  // foods: base = home snack (no bag item), bagEat = better version when bought from the store
  const FOODS = {
    meat: {
      name: '烤肉排', icon: '🍖',
      base: { hunger: 26, energy: 8, burden: -4, trust: 4 },
      bagEat: { hunger: 38, energy: 12, burden: -6, trust: 8 },
      eat: '哇…烤肉排！好香……我、我先吃一小口，剩下的留给你和值夜班的同事！',
      bagEatLine: '便利店买的烤肉便当…还热乎着！呜，真的可以全部给我吃吗？那我吃一半，另一半留给大家……'
    },
    pudding: {
      name: '草莓布丁', icon: '🍮',
      base: { hunger: 18, energy: 6, burden: -12, trust: 9 },
      bagEat: { hunger: 24, energy: 8, burden: -15, trust: 13 },
      eat: '草莓布丁…好甜好软……像我这样粗手粗脚的家伙吃这么精致的点心，真有点受宠若惊……',
      bagEatLine: '便利店买的草莓布丁！…盖子我舔干净了，盒子待会我自己洗！真的好好吃……'
    },
    milk: {
      name: '温牛奶', icon: '🥛',
      base: { hunger: 16, energy: 14, burden: -10, trust: 7 },
      bagEat: { hunger: 20, energy: 20, burden: -12, trust: 10 },
      eat: '热呼呼的牛奶……喝下去之后感觉不那么紧张了。杯子待会我自己洗，顺便把厨房的碗也一起洗掉吧！',
      bagEatLine: '便利店的温牛奶…喝完感觉胆子都大了一点点。杯子我来洗，顺便把大家的碗也洗了吧！'
    },
    bone: {
      name: '骨头饼干', icon: '🦴',
      base: { hunger: 22, energy: 6, burden: -6, trust: 8 },
      bagEat: { hunger: 28, energy: 8, burden: -8, trust: 11 },
      eat: '咔嚓咔嚓…好香的骨头饼干！那个…如果你不介意，我能分一半带去给门口值岗的同事吗？',
      bagEatLine: '便利店买的骨头饼干！这一大包…我分一半带给大金和值夜班的同事，可以吗？'
    }
  };

  // ---- bonk tools ----
  const WEAPONS = {
    hand: {
      label: '👋 徒手拍', trust: 12, energy: 6, burden: 9, shake: 0.2,
      sound: 'playHit', particle: 'hit', particleCount: 5, swing: null,
      lines: DIALOGUES.hit
    },
    brick: {
      label: '🧱 板砖', trust: 22, energy: 14, burden: 14, shake: 0.55,
      sound: 'playBonk', particle: 'hit', particleCount: 10, swing: 'brick',
      lines: [
        '呜哇！！板、板砖?!为什么随身带着这种东西啊！…对不起，我这就去反省！',
        '呜嗯…头上好痛……是不是我在梦里也偷懒了？对不起对不起！',
        '嗷呜……砖头都搬家了，回头我把仓库也重新码一遍！'
      ]
    },
    pan: {
      label: '🍳 平底锅', trust: 18, energy: 12, burden: 12, shake: 0.45,
      sound: 'playBonk', particle: 'star', particleCount: 9, swing: 'pan',
      lines: [
        '哐——！！耳朵嗡嗡的…锅、锅子是不是被我敲凹了？我待会去买新的赔！',
        '呜哇…眼前有小星星…对不起！今天晚饭我来洗一百个盘子！',
        '嗷…这声音好响…隔壁小队要不要紧？我去道歉！'
      ]
    },
    paper: {
      label: '📰 报纸卷', trust: 8, energy: 4, burden: 7, shake: 0.12,
      sound: 'playPaper', particle: 'star', particleCount: 5, swing: 'paper',
      lines: [
        '啪！…呜…报纸卷其实一点都不痛…所以请、请用力一点也没关系…咦，我在说什么啊。',
        '呜…像被教官训话一样……我错了我错了，马上写检讨！',
        '啪嗒…纸屑掉了一地…对不起，我马上打扫！'
      ]
    },
    squirt: {
      label: '🔫 水枪', trust: 6, energy: 8, burden: 5, shake: 0.08,
      sound: 'playSplash', particle: 'star', particleCount: 7, swing: 'squirt',
      lines: [
        '咿呀——！水、水好冰！毛都湿透了……呜，等我甩干，别拍下来！',
        '嗷呜…湿答答的…对不起！我这就去阳台罚站滴水！',
        '抖抖抖…啊，水甩到你了吗？对不起对不起！'
      ]
    }
  };

  const BURDEN_EVENTS = [
    { title: '巡逻队的积压报告', desc: '隔壁小队把 12 份逾期报告全堆在门口偷懒去了。狼警官正悄悄把箱子往自己怀里抱，小声嘟囔着："大家一定很累了，这些本来也该我顺手检查的……"' },
    { title: '打翻的咖啡与黑锅', desc: '同事不小心把咖啡泼到了值班表上，却慌张地跑开了。狼警官正拿抹布跪地猛擦，准备等长官来时主动说是自己撞翻的。' },
    { title: '堆积如山的仓库快递', desc: '后勤组说今天不想加班就下班了。狼警官背起两箱沉甸甸的器材，浑身冒汗还硬撑着笑："我力气大，多扛一点也没关系的，可不能麻烦别人……"' },
    { title: '没洗的碗筷和垃圾桶', desc: '茶水间堆满了大家用完的杯盘。狼警官默默挽起战术手套准备全包了："反正我也没什么本事，能帮大家扫扫卫生就已经很开心了。"' },
    { title: '队友训练迟到的惩罚', desc: '新来的队员睡过头没赶上集合，狼警官正准备举手替他顶罪："是我昨晚没去敲门叫醒他，加罚跑圈也请让我替他跑吧！"' }
  ];

  // ---------------- SHOPS / CARS / NPCs ----------------
  const CARS = [
    { id: 'mini', name: '奶油小面包车', icon: '🚐', price: 80, color: 0xf7e3a1, scale: 1.0, speed: 3.0, police: false,
      desc: '慢吞吞、圆滚滚，适合胆小的他。',
      buyLine: '这、这辆车真的可以给我开吗？…我保证开得像蜗牛一样稳！' },
    { id: 'sedan', name: '二手小轿车', icon: '🚗', price: 150, color: 0x5b8def, scale: 1.1, speed: 3.5, police: false,
      desc: '稳稳当当，喇叭很轻。',
      buyLine: '呜哇…是蓝色的小轿车！我会每天洗三遍的…不，洗十遍！' },
    { id: 'police', name: '警车涂装小车', icon: '🚓', price: 220, color: 0x2f4a8c, scale: 1.12, speed: 3.8, police: true,
      desc: '他其实不太敢开警笛…',
      buyLine: '警、警车涂装？！我只是个胆小鬼警…鸣笛的时候请、请捂住耳朵！' },
    { id: 'sport', name: '红色小跑车', icon: '🏎️', price: 300, color: 0xd9452f, scale: 1.18, speed: 4.6, police: false,
      desc: '噌——他会被自己的车速吓到。',
      buyLine: '跑、跑车？！呜…我怕我一踩油门就先把自己吓哭…不过我会慢慢开的！' }
  ];

  const SHOPS = {
    conv: { name: '便利店 · 24h', icon: '🛒', greet: '猫店长咪咪在柜台后面打着哈欠："欢迎光临～零食便当都有哦。"', items: [
      { id: 'bento', name: '烤肉便当', icon: '🍱', price: 12, type: 'bag', bag: 'meat', desc: '存进背包 · 喂食时饱食+38 体力+12', buyLine: '便当…！我、我先放进背包，回去再慢慢吃…' },
      { id: 'pudding', name: '草莓布丁', icon: '🍮', price: 8, type: 'bag', bag: 'pudding', desc: '存进背包 · 喂食时安心更高', buyLine: '布丁！好、好精致…我先收好，别压坏了…' },
      { id: 'milk', name: '温牛奶', icon: '🥛', price: 6, type: 'bag', bag: 'milk', desc: '存进背包 · 喂食时体力更高', buyLine: '温牛奶…睡前喝一定很安心。' },
      { id: 'bone', name: '骨头饼干', icon: '🦴', price: 5, type: 'bag', bag: 'bone', desc: '存进背包 · 喂食时饱食+', buyLine: '骨头饼干！这一大包…可以分给大金也尝尝…' },
      { id: 'balloon', name: '红气球', icon: '🎈', price: 10, type: 'gift', effect: { trust: 8, burden: -2 }, desc: '送给他 · 安心+8 揽事-2', useLine: '给我的吗？！…我、我长这么大还没拿过气球…谢谢！' }
    ]},
    flower: { name: '花店 · 小花房', icon: '💐', greet: '花店姐姐笑着递来一束刚包好的花："挑一束送给重要的人吧？"', items: [
      { id: 'daisy', name: '小雏菊', icon: '🌼', price: 10, type: 'gift', effect: { trust: 6, burden: -6 }, desc: '送给他 · 安心+6 揽事-6', useLine: '雏、雏菊？送我？…我明明只会帮倒忙…呜，谢谢你，我会好好插起来的。' },
      { id: 'sunflower', name: '向日葵', icon: '🌻', price: 18, type: 'gift', effect: { trust: 10, burden: -10 }, desc: '送给他 · 安心+10 揽事-10', useLine: '向、向日葵！像小太阳一样…放在房间里，大家都会心情好吧？' },
      { id: 'succulent', name: '多肉盆栽', icon: '🪴', price: 25, type: 'gift', effect: { trust: 12, burden: -8, energy: 4 }, desc: '送给他 · 安心+12 揽事-8 体力+4', useLine: '多肉…我会记得浇水的！出差的时候也拜托邻居帮忙照看…啊，是不是太麻烦人家了…' }
    ]},
    cafe: { name: '咖啡店 ☕', icon: '☕', greet: '咖啡店老板擦着杯子："来点什么？热乎的刚做好。"', items: [
      { id: 'coffee', name: '热咖啡', icon: '☕', price: 10, type: 'serve', effect: { energy: 20, burden: -6 }, desc: '当场喝 · 体力+20 揽事-6', useLine: '苦、苦…但是好暖和。喝完就能帮大家多跑两趟腿了！' },
      { id: 'cocoa', name: '热可可', icon: '🍫', price: 9, type: 'serve', effect: { trust: 6, energy: 10 }, desc: '当场喝 · 安心+6 体力+10', useLine: '甜、甜甜的…呜，我可不可以留一半给大金？他今天被队长骂了…' },
      { id: 'sandwich', name: '三明治', icon: '🥪', price: 14, type: 'serve', effect: { hunger: 24, energy: 8, trust: 3 }, desc: '当场吃 · 饱食+24 体力+8', useLine: '大口吃掉…啊，掉了一粒面包屑，我捡起来吃掉就好！' }
    ]},
    toy: { name: '玩具 · 书店', icon: '🧸', greet: '店员举着新到的书和玩具："给胆小的朋友挑一份礼物？"', items: [
      { id: 'story', name: '睡前故事书', icon: '📖', price: 15, type: 'gift', effect: { trust: 10, burden: -5 }, desc: '送给他 · 安心+10 揽事-5', useLine: '故事书…！那、那我晚上念给睡不着的同事听，可以吗？' },
      { id: 'puzzle', name: '拼图', icon: '🧩', price: 18, type: 'gift', effect: { burden: -8, trust: 4 }, desc: '送给他 · 揽事-8 安心+4', useLine: '拼图…一个人慢慢拼的时候，脑子能放空一下…谢谢你。' },
      { id: 'frisbee', name: '飞盘', icon: '🥏', price: 20, type: 'gift', effect: { trust: 7, energy: 5 }, desc: '送给他 · 安心+7 体力+5', useLine: '飞盘？我、我会叼回来！这次一定比追红球跑得快一点…大概。' }
    ]},
    car: { name: '铃铛汽车店 🚗', icon: '🚗', greet: '车行老板拍拍引擎盖："都是好车，可以试坐一下！"', items: CARS.map((c) => ({
      id: c.id, name: c.name, icon: c.icon, price: c.price, type: 'car', car: c, desc: c.desc
    })) },
    vending: { name: '自动贩卖机', icon: '🥤', greet: '投币口亮着幽幽的蓝光，里面摆满了饮料。', items: [
      { id: 'soda', name: '汽水', icon: '🥤', price: 3, type: 'serve', effect: { energy: 8 }, desc: '当场喝 · 体力+8', useLine: '咕嘟咕嘟…啊！气泡冲上来了…对、对不起，我打嗝了…' },
      { id: 'juice', name: '果汁', icon: '🧃', price: 3, type: 'serve', effect: { trust: 3, energy: 4 }, desc: '当场喝 · 安心+3 体力+4', useLine: '甜的…这个味道，像小时候喝过的。谢谢你请我。' },
      { id: 'choco', name: '巧克力', icon: '🍫', price: 4, type: 'serve', effect: { hunger: 8, energy: 4, trust: 2 }, desc: '当场吃 · 饱食+8 体力+4', useLine: '巧克力…我舍不得吃完，掰一半留着给大金吧？' }
    ]}
  };

  const NPCS = {
    clerk: {
      name: '猫店长 咪咪', badge: '🐱 便利店门口',
      prompt: '咪咪店长抱着一摞比她还高的饮料箱，尾巴急得直甩："哎呀呀…进货的箱子太重啦，谁能帮我搬一下呀？"',
      chatter: ['咪咪店长："今天生意不错，多亏了大家照顾喵～"', '咪咪店长："你又来啦？要不要来个便当？"'],
      options: [
        { label: '✋ 我来帮你搬！', sub: '揽事+8 · 金币+10 · 体力-4', effect: { coins: 10, burden: 8, energy: -4 }, anim: 'helping', mood: 'humble', line: '我、我来搬！这种重活我最拿手了…嘿咻…店长您别客气！' },
        { label: '🙋 建议她叫大金一起搬', sub: '安心+2', effect: { trust: 2 }, anim: null, mood: 'humble', line: '那个…要不要叫大金一起来搬？一个人搬会闪到腰的…啊，我是不是多嘴了…' }
      ]
    },
    colleague: {
      name: '同事 大金', badge: '🐶 咖啡店外',
      prompt: '大金抱着一沓比脸还高的报告凑过来："狼警官！这沓报告能不能帮我写一下？我今晚约了人…就这一次，拜托了！"',
      chatter: ['大金："嘿嘿，狼警官最好说话了，下次有活还找你～"', '大金："我在等咖啡，要不要也给你带一杯？"'],
      options: [
        { label: '📦 揽下来帮他写', sub: '揽事+14 · 金币+12 · 体力-6', effect: { coins: 12, burden: 14, energy: -6 }, anim: 'helping', mood: 'humble', line: '好、好的！反正我写得慢，多写一点也没关系…您快去吧，约会别迟到！' },
        { label: '🙅 这次让他自己写', sub: '安心+4 · 揽事-4', effect: { trust: 4, burden: -4 }, anim: 'bow', mood: 'humble', line: '大、大金…这次能不能你自己写？我、我也还有事…（声音越来越小）对、对不起！' },
        { label: '🤝 陪他一起写一半', sub: '揽事+6 · 金币+6', effect: { coins: 6, burden: 6, energy: -3 }, anim: 'helping', mood: 'talk', line: '那我们一人一半吧！我写得不好，您别嫌弃…' }
      ]
    },
    grandma: {
      name: '羊奶奶', badge: '🐑 玩具店门口',
      prompt: '羊奶奶拎着两大袋菜站在路边直喘气："哎哟…这几袋菜沉得很，我家就在街那头，走两步就得歇一歇…"',
      chatter: ['羊奶奶："小狼警官真是个热心肠的好孩子呀。"', '羊奶奶："奶奶给你留了两根胡萝卜，拿回去吃啊。"'],
      options: [
        { label: '✋ 帮她拎菜回家', sub: '揽事+8 · 金币+10 · 体力-5', effect: { coins: 10, burden: 8, energy: -5 }, anim: 'helping', mood: 'humble', line: '奶奶您慢点走！这些菜我来拎，一点都不沉…真、真的！' },
        { label: '🪑 陪她坐下歇一会儿', sub: '安心+4 · 揽事-2', effect: { trust: 4, burden: -2 }, anim: 'bow', mood: 'humble', line: '奶奶，先在长椅上坐一会儿吧！我、我去给您接杯热水…' }
      ]
    },
    kid: {
      name: '兔兔小朋友', badge: '🐰 花店旁',
      prompt: '兔兔的红气球卡在了树梢上，她踮着脚快哭了："呜呜…我的气球…够不到…"',
      chatter: ['兔兔："大狗狗，你的帽子好威风呀！"', '兔兔："我长大也要当警察，保护大家！"'],
      options: [
        { label: '🐰 跳起来帮她够气球', sub: '安心+5 · 揽事+3', effect: { trust: 5, burden: 3 }, anim: 'love', mood: 'happy', line: '别哭别哭！我、我试试跳起来拿…（蹦）啊，拿到了！下次要抓好绳子哦！' },
        { label: '🍬 先分给她一颗糖', sub: '安心+3 · 揽事+2', effect: { trust: 3, burden: 2 }, anim: 'bow', mood: 'humble', line: '气球等风一吹就下来啦…这个先给你吃，别哭了好不好？' }
      ]
    },
    bird: {
      name: '小鸟 啾啾', badge: '🐦 长椅上',
      lines: [
        '啾啾啾——（小鸟叫了两声，好像在说"谢谢"）',
        '小鸟歪着头看了他很久，然后…叼来一颗小石子放在他手心里。',
        '啾啾！小鸟说它今天也有点害怕打雷…他小声安慰了它好一会儿。'
      ]
    }
  };

  // ---------------- TIMERS / COOLDOWNS ----------------
  const cooldowns = {};
  function cool(key, secs) {
    if ((cooldowns[key] || 0) > 0) return false;
    cooldowns[key] = secs;
    return true;
  }
  function tickCooldowns(dt) {
    for (const k in cooldowns) {
      if (cooldowns[k] > 0) cooldowns[k] = Math.max(0, cooldowns[k] - dt);
    }
  }
  function applyEffect(e) {
    if (!e) return;
    for (const k in e) {
      if (k === 'coins') stats.coins = Math.max(0, stats.coins + e[k]);
      else if (stats[k] !== undefined) stats[k] = clamp(stats[k] + e[k]);
    }
  }

  // ---------------- BUBBLE (typewriter, world anchored, sine-wave voice) ----------------
  let bubbleText = '', bubbleShown = 0, bubbleTyping = false, bubbleVisibleT = 0, speechT = 0;
  let nowSec = 0;

  function say(text, style) {
    style = style || STYLES.talk;
    bubbleText = text;
    bubbleShown = 0;
    bubbleTyping = true;
    bubbleVisibleT = 6.6;
    elBubble.classList.remove('hidden', 'pop');
    void elBubble.offsetWidth;
    elBubble.classList.add('pop', 'typing', 'speaking');
    elBubbleText.textContent = '';
    elBubbleSfx.textContent = style.label || '〰';
    speechT = Math.min(6, 0.7 + text.length * 0.085);
    // the only "voice": sine-wave notes shaped by the mood of the line
    window.WolfAudio.playSineSpeech(text, style.mood || 'talk');
    lastInteract = nowSec;
  }
  function line(text, key) {
    say(text, STYLES[key] || STYLES.talk);
  }
  function updateBubble(dt) {
    if (speechT > 0) {
      speechT -= dt;
      if (speechT <= 0) elBubble.classList.remove('speaking');
    }
    if (bubbleTyping) {
      bubbleShown = Math.min(bubbleText.length, bubbleShown + dt * 26);
      elBubbleText.textContent = bubbleText.slice(0, Math.floor(bubbleShown));
      if (bubbleShown >= bubbleText.length) {
        bubbleTyping = false;
        elBubble.classList.remove('typing');
      }
    } else if (bubbleVisibleT > 0) {
      bubbleVisibleT -= dt;
      if (bubbleVisibleT <= 0) {
        elBubble.classList.add('hidden');
        elBubble.classList.remove('speaking');
        elBubbleText.textContent = '';
        elBubbleSfx.textContent = '';
      }
    }
  }

  // ---------------- THREE.JS SETUP ----------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x232a3d);
  scene.fog = new THREE.FogExp2(0x232a3d, 0.03);

  const camera = new THREE.PerspectiveCamera(
    40,
    (window.innerWidth || 360) / (window.innerHeight || 720),
    0.1,
    90
  );
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const room = window.createRoomEnvironment(scene);
  const extraZones = window.WolfZones.build(scene);
  const streetZone = extraZones.street;

  const livingZone = {
    id: 'living', name: '客厅', emoji: '🏠', group: room.group,
    bounds: { minX: -3.6, maxX: 3.6, minZ: -3.45, maxZ: 3.6 },
    solids: [
      { x: -2.7, z: -2.5, r: 1.0 }, { x: 2.9, z: 0.3, r: 0.68 }, { x: 2.4, z: -2.7, r: 0.55 },
      { x: 3.5, z: -1.4, r: 0.55 }, { x: -3.5, z: 1.9, r: 0.55 }
    ],
    spawn: { x: 0, z: 0.6, yaw: 0 },
    baseRadius: 4.4, phi: 1.2, background: 0x232a3d, fogColor: 0x232a3d, fogDensity: 0.03,
    update: function (dt, elapsed) { room.update(dt, elapsed, isSleeping); }
  };
  const zones = { living: livingZone, kitchen: extraZones.kitchen, study: extraZones.study, street: extraZones.street };
  let zoneId = 'living';
  let zone = zones.living;
  for (const k in zones) zones[k].group.visible = (k === 'living');
  const visited = {};

  const WOLF_SCALE = 1.2;      // chibi model ~1.22 tall at 1.0
  const wolf = window.createWolfModel();
  wolf.root.scale.setScalar(WOLF_SCALE);
  scene.add(wolf.root);

  const wolfPos = new THREE.Vector3(0, 0, 0.6);
  let wolfYaw = 0; // model front is +Z

  // Soft blob shadow under the wolf
  const blobCanvas = document.createElement('canvas');
  blobCanvas.width = blobCanvas.height = 64;
  {
    const c = blobCanvas.getContext('2d');
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobCanvas), transparent: true, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(0.95, 0.85, 1);
  blob.position.y = 0.012;
  scene.add(blob);

  // ---------------- CAR STATE ----------------
  const carState = { x: Number(stats.carX) || 2.2, z: Number(stats.carZ) || 0.85, yaw: Number(stats.carYaw) || Math.PI / 2 };
  let driving = false;
  let engineTimer = 0;
  function getCar(id) {
    for (let i = 0; i < CARS.length; i++) if (CARS[i].id === id) return CARS[i];
    return null;
  }
  function applyActiveCar(resetPos) {
    const def = getCar(stats.activeCar);
    if (!def) { streetZone.hideCar(); return; }
    streetZone.applyCar(def);
    if (resetPos) {
      stats.carX = 2.2; stats.carZ = 0.85; stats.carYaw = Math.PI / 2;
    }
    carState.x = Number(stats.carX); carState.z = Number(stats.carZ); carState.yaw = Number(stats.carYaw);
    if (!isFinite(carState.x)) carState.x = 2.2;
    if (!isFinite(carState.z)) carState.z = 0.85;
    if (!isFinite(carState.yaw)) carState.yaw = Math.PI / 2;
    const owned = streetZone.owned.group;
    owned.position.set(carState.x, 0, carState.z);
    owned.rotation.y = carState.yaw;
    if (!driving && wolf.root.parent === owned && scene.add) {
      // make sure the wolf is not left parented to the car when the car is (re)placed
      scene.add(wolf.root);
      wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
      wolf.root.rotation.y = wolfYaw;
    }
  }
  if (stats.activeCar) applyActiveCar(false);

  // ---------------- CAMERA ----------------
  const isLandscape = () => window.innerWidth > window.innerHeight;
  const camState = {
    theta: isLandscape() ? 0.25 : 0.15,
    phi: 1.2,
    radius: 5,
    targetTheta: isLandscape() ? 0.25 : 0.15,
    targetPhi: 1.2,
    targetRadius: 5,
    focus: new THREE.Vector3(0, 0.62, 0.4),
    targetFocus: new THREE.Vector3(0, 0.62, 0.4)
  };

  function fitRadius() {
    const aspect = (window.innerWidth || 360) / (window.innerHeight || 720);
    const base = zone.baseRadius || 4.4;
    if (aspect >= 1) return base * (0.92 + 0.22 / Math.min(aspect, 2.2));
    return base * (1.0 + (1.0 - aspect) * 0.3);
  }
  function zoomLimits() {
    const base = zone.baseRadius || 4.4;
    return { min: base * 0.55, max: base * 2.1 };
  }
  function resetCamera() {
    camState.targetTheta = isLandscape() ? 0.25 : 0.15;
    camState.targetPhi = zone.phi || 1.2;
    camState.targetRadius = fitRadius();
    camState.targetFocus.set(wolfPos.x * 0.82, zoneId === 'street' ? 0.7 : 0.62, wolfPos.z * 0.7 + 0.25);
  }

  // ---------------- ZONE TRAVEL ----------------
  let pendingTravel = null;
  let fadeOutT = 0;
  let toastT = 0;

  function showToast(text) {
    elToast.textContent = text;
    elToast.classList.remove('hidden');
    toastT = 2.6;
  }
  const ZONE_TIPS = {
    living: '摇杆/方向键移动 · 点门进出 · 点右上 🗺 换房间',
    kitchen: '点冰箱 / 灶台 / 水槽互动 · 点门回客厅 · 🗺 换房间',
    study: '点电脑 / 电话 / 文件 · 点门回厨房 · 🗺 换房间',
    street: '点店门逛商店 · 点街上的人帮忙 · 点右上 🗺 回家'
  };
  function spawnFor(to, from) {
    if (to === 'living') {
      if (from === 'street') return { x: 2.7, z: -1.4, yaw: -Math.PI / 2 };
      return { x: -2.8, z: 1.9, yaw: Math.PI / 2 };
    }
    if (to === 'kitchen') {
      if (from === 'study') return { x: 2.35, z: 0.4, yaw: -Math.PI / 2 };
      return { x: -2.35, z: 1.35, yaw: Math.PI / 2 };
    }
    if (to === 'study') return { x: -2.3, z: 1.45, yaw: Math.PI / 2 };
    if (to === 'street') return { x: -0.25, z: -2.1, yaw: 0 };
    return null;
  }
  function travelTo(id, opts) {
    opts = opts || {};
    if (!zones[id] || pendingTravel) return;
    if (id === zoneId && !opts.force) return;
    if (driving) exitCar(false);
    if (isSleeping) {
      isSleeping = false; sleepTravel = null;
      setSleepLabels(false);
      wolf.rig.rotation.x = 0; wolf.rig.position.y = wolf.rigBaseY();
      wolf.setState('idle', 0);
    }
    closeFoodDrawer();
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    resetJoy();
    room.hideFoodProp();
    pendingTravel = { id: id, spawn: opts.spawn || null, after: opts.after || null, t: 0.2 };
    elFade.classList.add('show');
  }
  function applyTravel(pt) {
    zoneId = pt.id;
    zone = zones[zoneId];
    for (const k in zones) zones[k].group.visible = (k === zoneId);
    const sp = pt.spawn || zone.spawn;
    placeWolf(sp.x, sp.z, true);
    wolfYaw = (sp.yaw !== undefined) ? sp.yaw : Math.PI;
    wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
    wolf.root.rotation.y = wolfYaw;
    wolf.rig.rotation.x = 0; wolf.rig.position.y = wolf.rigBaseY();
    wolf.setState('idle', 0);
    wolf.setCarrying(false);
    if (zoneId === 'living') {
      scene.background = new THREE.Color(0x232a3d);
      if (scene.fog && scene.fog.color && scene.fog.color.setHex) {
        scene.fog.color.setHex(0x232a3d); scene.fog.density = 0.03;
      }
    } else {
      scene.background = new THREE.Color(zone.background);
      if (scene.fog && scene.fog.color && scene.fog.color.setHex) {
        scene.fog.color.setHex(zone.fogColor || zone.background); scene.fog.density = zone.fogDensity || 0.02;
      }
    }
    if (zoneId === 'street' && stats.activeCar) applyActiveCar(false);
    resetCamera();
    elZoneName.textContent = zone.emoji + ' ' + zone.name;
    if (ZONE_TIPS[zoneId]) elTouchTip.textContent = ZONE_TIPS[zoneId];
    showToast(zone.emoji + ' ' + zone.name);
    fadeOutT = 0.2;
    if (!visited[zoneId]) {
      visited[zoneId] = true;
      if (zoneId !== 'living') pendingSay = { t: 0.35, text: pick(DIALOGUES.zoneIntro[zoneId]), key: 'hum' };
    }
    if (pt.after === 'sleep') startSleep();
    updateUI();
  }

  // ---------------- MOVEMENT / COLLISION ----------------
  function zoneClampXZ(x, z, b) {
    const B = b || zone.bounds;
    return { x: Math.max(B.minX, Math.min(B.maxX, x)), z: Math.max(B.minZ, Math.min(B.maxZ, z)) };
  }
  function pushOutSolids(x, z) {
    const list = zone.solids || [];
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        let dx = x - s.x, dz = z - s.z;
        let d = Math.hypot(dx, dz);
        const min = s.r + 0.3;
        if (d < min) {
          if (d < 0.0001) { dx = 1; dz = 0; d = 1; }
          x = s.x + (dx / d) * min;
          z = s.z + (dz / d) * min;
        }
      }
    }
    return { x: x, z: z };
  }
  function isFreeSpot(x, z) {
    const list = zone.solids || [];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (Math.hypot(x - s.x, z - s.z) < s.r + 0.3 - 0.001) return false;
    }
    return true;
  }
  function placeWolf(x, z, force) {
    let c = zoneClampXZ(x, z);
    if (!isFreeSpot(c.x, c.z)) {
      for (let i = 0; i < 3; i++) {
        const p = pushOutSolids(c.x, c.z);
        c = zoneClampXZ(p.x, p.z);
        if (isFreeSpot(c.x, c.z)) break;
      }
    }
    // If the spot is a wall/furniture pocket the wolf cannot squeeze into, stay put
    // instead of snapping back and forth inside the collider. Forced placement
    // (zone spawns, getting out of the car, dropping from carry) accepts the spot.
    if (!force && !isFreeSpot(c.x, c.z) && isFreeSpot(wolfPos.x, wolfPos.z)) return;
    wolfPos.x = c.x; wolfPos.z = c.z;
  }
  // Clamp a tap destination into the zone and out of furniture, so the wolf can
  // always actually reach the point he was told to walk to.
  function resolveTarget(x, z) {
    let c = zoneClampXZ(x, z);
    if (isFreeSpot(c.x, c.z)) return c;
    for (let i = 0; i < 4; i++) {
      let moved = false;
      const list = zone.solids || [];
      for (let j = 0; j < list.length; j++) {
        const s = list[j];
        let dx = c.x - s.x, dz = c.z - s.z;
        let d = Math.hypot(dx, dz);
        const min = s.r + 0.3;
        if (d < min) {
          if (d < 1e-4) {
            // centred on the solid: push toward where the wolf is coming from
            dx = wolfPos.x - s.x; dz = wolfPos.z - s.z; d = Math.hypot(dx, dz);
            if (d < 1e-4) { dx = 0; dz = 1; d = 1; }
          }
          c = zoneClampXZ(s.x + (dx / d) * min, s.z + (dz / d) * min);
          moved = true;
        }
      }
      if (isFreeSpot(c.x, c.z)) return c;
      if (!moved) break;
    }
    // nearest free spot in rings around the requested point (handles furniture
    // tucked against the walls where a single push-out gets clamped back in)
    for (let rad = 0.4; rad <= 3.2; rad += 0.3) {
      for (let a = 0; a < 20; a++) {
        const ang = (a / 20) * Math.PI * 2;
        const q = zoneClampXZ(x + Math.cos(ang) * rad, z + Math.sin(ang) * rad);
        if (isFreeSpot(q.x, q.z)) return q;
      }
    }
    return { x: clamp(wolfPos.x, zone.bounds.minX, zone.bounds.maxX), z: clamp(wolfPos.z, zone.bounds.minZ, zone.bounds.maxZ) };
  }
  function faceDirYaw(dx, dz, dt, rate) {
    if (Math.abs(dx) + Math.abs(dz) < 1e-5) return;
    const targetYaw = Math.atan2(dx, dz);
    const diff = ((targetYaw - wolfYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    wolfYaw += diff * Math.min(1, dt * (rate || 10));
  }
  function moveToward(pos, tx, tz, speed, dt) {
    const dx = tx - pos.x, dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.02) return 0;
    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    faceDirYaw(dx, dz, dt, 9);
    return dist;
  }
  function faceCar(dx, dz, dt) {
    if (Math.abs(dx) + Math.abs(dz) < 1e-5) return;
    const targetYaw = Math.atan2(dx, dz);
    const diff = ((targetYaw - carState.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    carState.yaw += diff * Math.min(1, dt * 4.5);
  }

  // ---------------- INPUT (joystick + keyboard) ----------------
  const joy = { active: false, pointerId: null, x: 0, y: 0 };
  const keys = { up: false, down: false, left: false, right: false };
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', w: 'up', W: 'up',
    ArrowDown: 'down', KeyS: 'down', s: 'down', S: 'down',
    ArrowLeft: 'left', KeyA: 'left', a: 'left', A: 'left',
    ArrowRight: 'right', KeyD: 'right', d: 'right', D: 'right'
  };
  function keyAction(e) {
    return KEYMAP[e.code] || KEYMAP[e.key];
  }
  window.addEventListener('keydown', (e) => {
    const a = keyAction(e);
    if (a) { keys[a] = true; if (e.preventDefault) e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    const a = keyAction(e);
    if (a) { keys[a] = false; if (e.preventDefault) e.preventDefault(); }
  });
  function setJoyFromEvent(e) {
    const r = elJoy.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const max = Math.max(22, r.width * 0.34);
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    joy.x = dx / max; joy.y = -dy / max;
    elJoyKnob.style.transform = 'translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px)';
  }
  function resetJoy() {
    joy.active = false; joy.pointerId = null; joy.x = 0; joy.y = 0;
    elJoyKnob.style.transform = 'translate(0px,0px)';
  }
  elJoy.addEventListener('pointerdown', (e) => {
    if (isSleeping) return;
    joy.active = true; joy.pointerId = e.pointerId;
    if (elJoy.setPointerCapture) elJoy.setPointerCapture(e.pointerId);
    window.WolfAudio.unlock();
    setJoyFromEvent(e);
    if (e.preventDefault) e.preventDefault();
  });
  elJoy.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.pointerId) return;
    setJoyFromEvent(e);
    if (e.preventDefault) e.preventDefault();
  });
  ['pointerup', 'pointercancel'].forEach((t) => {
    elJoy.addEventListener(t, (e) => {
      if (e.pointerId === joy.pointerId || e.pointerId === undefined) resetJoy();
    });
  });
  function getInput() {
    let ix = joy.active ? joy.x : 0;
    let iy = joy.active ? joy.y : 0;
    const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const ky = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    ix += kx; iy += ky;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    return { x: ix, y: iy, mag: Math.min(1, mag) };
  }
  function inputToWorld(inp) {
    const th = camState.theta;
    const fwdX = -Math.sin(th), fwdZ = -Math.cos(th);
    const rightX = Math.cos(th), rightZ = -Math.sin(th);
    let dx = fwdX * inp.y + rightX * inp.x;
    let dz = fwdZ * inp.y + rightZ * inp.x;
    const m = Math.hypot(dx, dz);
    if (m > 1e-4) { dx /= m; dz /= m; }
    return { dx: dx, dz: dz, mag: inp.mag };
  }

  // ---------------- BUBBLE / UI HELPERS ----------------
  function fxPos(h) { return new THREE.Vector3(wolfPos.x, h || 0.9, wolfPos.z + 0.15); }
  function hearts(n) { room.spawnParticles('heart', fxPos(0.95), n || 7); }
  function stars(n) { room.spawnParticles('star', fxPos(0.8), n || 5); }

  function closeFoodDrawer() {
    elFoodDrawer.classList.add('hidden');
    if (elEatBtn && elEatBtn.classList) elEatBtn.classList.remove('active');
    if (elWeaponDrawer) elWeaponDrawer.classList.add('hidden');
    if (elHitBtn && elHitBtn.classList) elHitBtn.classList.remove('active');
  }
  function setSleepLabels(sleeping) {
    if (elSleepBtn && elSleepBtn.classList) elSleepBtn.classList.toggle('active', sleeping);
    const n = elSleepBtn ? elSleepBtn.querySelector('.act-name') : null;
    const s = elSleepBtn ? elSleepBtn.querySelector('.act-sub') : null;
    if (n) n.textContent = sleeping ? '醒' : '睡';
    if (s) s.textContent = sleeping ? '叫醒他' : '哄睡休息';
  }

  // ---------------- ACTIONS: love / hit / eat / sleep ----------------
  function wakeUp() {
    if (!isSleeping) return false;
    isSleeping = false;
    sleepTravel = null;
    // step off the bed to the foot side so he doesn't stand inside the mattress
    const c = Math.cos(room.bedAngle), sn = Math.sin(room.bedAngle);
    const cands = [
      { x: room.bedCenter.x + sn * 1.1, z: room.bedCenter.z + c * 1.1 },
      { x: room.bedCenter.x + 1.15, z: room.bedCenter.z + 0.2 },
      { x: 0, z: 0.6 }
    ];
    let spot = null;
    for (let i = 0; i < cands.length && !spot; i++) {
      const r = resolveTarget(cands[i].x, cands[i].z);
      if (Math.hypot(r.x - cands[i].x, r.z - cands[i].z) < 0.25) spot = r;
    }
    if (!spot) spot = resolveTarget(0, 0.6);
    placeWolf(spot.x, spot.z, true);
    wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
    wolf.setState('idle', 0);
    setSleepLabels(false);
    room.hideFoodProp();
    resetCamera();
    line(pick(DIALOGUES.wake), 'yelp');
    return true;
  }

  function performLove(customLine, particlePos) {
    if (driving) return;
    idleAction = null;
    walkTarget = null; walkLastDist = null; walkStuckT = 0;
    if (isSleeping) wakeUp();
    closeFoodDrawer();
    room.hideFoodProp();
    wolf.setState('love', 2.8);
    stats.trust = clamp(stats.trust + 10);
    stats.burden = clamp(stats.burden - 10);
    room.spawnParticles('heart', particlePos || new THREE.Vector3(wolfPos.x, 0.95, wolfPos.z + 0.2), 7);
    line(customLine || pick(DIALOGUES.love), 'hum');
    updateUI();
  }

  function performHit(weapon) {
    if (driving) return;
    idleAction = null;
    if (isSleeping) wakeUp();
    closeFoodDrawer();
    room.hideFoodProp();
    walkTarget = null;
    wolf.setState('hit', 2.6);
    wolf.reactHit();
    const w = WEAPONS[weapon] || WEAPONS.hand;
    stats.trust = clamp(stats.trust - w.trust);
    stats.energy = clamp(stats.energy - w.energy);
    stats.burden = clamp(stats.burden + w.burden);
    cameraShake = w.shake;
    window.WolfAudio[w.sound]();
    const hitPos = new THREE.Vector3(wolfPos.x, 0.85, wolfPos.z + 0.2);
    room.spawnParticles(w.particle, hitPos, w.particleCount);
    if (w.swing) room.swingWeapon(w.swing);
    say(pick(w.lines), STYLES.yelp);
    updateUI();
  }

  function performEat(foodType) {
    if (driving) return;
    idleAction = null;
    if (isSleeping) wakeUp();
    closeFoodDrawer();
    walkTarget = null;
    const f = FOODS[foodType] || FOODS.meat;
    const fromBag = bagCount(foodType) > 0;
    if (fromBag) {
      stats.bag[foodType] = bagCount(foodType) - 1;
      applyEffect(f.bagEat);
    } else {
      applyEffect(f.base);
    }
    wolf.setState('eat', 3.2);
    // food prop is part of the living room; re-parent it to the root scene when eating elsewhere
    if (zoneId !== 'living' && scene.add) scene.add(room.foodGroup);
    else if (room.group.add) room.group.add(room.foodGroup);
    room.showFoodProp(foodType);
    const fx = wolfPos.x + Math.sin(wolfYaw) * 0.45;
    const fz = wolfPos.z + Math.cos(wolfYaw) * 0.45;
    room.foodGroup.position.set(fx, 0.78, fz);
    foodHideTimer = 3.2;
    window.WolfAudio.playEat();
    room.spawnParticles('star', new THREE.Vector3(fx, 0.9, fz), 6);
    say(fromBag ? f.bagEatLine : f.eat, STYLES[fromBag ? 'hum' : 'humble']);
    if (fromBag) showToast('吃掉了背包里的「' + f.name + '」 · 剩余 ' + bagCount(foodType));
    updateUI();
  }

  function startSleep() {
    if (isSleeping) return;
    walkTarget = null; idleAction = null;
    closeFoodDrawer();
    room.hideFoodProp();
    isSleeping = true;
    walkTarget = null; walkLastDist = null; walkStuckT = 0;
    sleepTravel = { t: 0 };
    wolf.setState('sleep', 0);
    setSleepLabels(true);
    line(pick(DIALOGUES.sleep), 'sleepy');
    updateUI();
  }
  function toggleSleep() {
    if (driving) return;
    if (isSleeping) { wakeUp(); return; }
    if (zoneId !== 'living') {
      line('那、那我先回房间睡觉了…', 'sleepy');
      travelTo('living', { spawn: { x: 0.9, z: -1.0, yaw: -Math.PI / 2 }, after: 'sleep' });
      return;
    }
    startSleep();
  }

  // ---------------- BURDEN EVENTS ----------------
  function triggerBurdenPrompt() {
    if (activeEvent) return;
    activeEvent = pick(BURDEN_EVENTS);
    elBurdenPill.classList.remove('hidden');
    window.WolfAudio.playAlert();
  }
  function openBurdenEvent() {
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    if (!activeEvent) activeEvent = pick(BURDEN_EVENTS);
    elModalTitle.textContent = activeEvent.title;
    elModalDesc.textContent = activeEvent.desc;
    elModal.classList.remove('hidden');
  }
  elBurdenPill.addEventListener('click', openBurdenEvent);

  elBtnShare.addEventListener('click', () => {
    elModal.classList.add('hidden');
    elBurdenPill.classList.add('hidden');
    activeEvent = null;
    nextEventTimer = 32;
    if (isSleeping) wakeUp();
    wolf.setState('love', 2.8);
    stats.trust = clamp(stats.trust + 14);
    stats.burden = clamp(stats.burden - 18);
    hearts(7);
    say('不、不用！怎么能让主人你亲自帮我分担这种杂事呢？！……呜，谢谢你拦住我，心里一下子轻松了好多……', STYLES.whine);
    updateUI();
  });

  elBtnLet.addEventListener('click', () => {
    elModal.classList.add('hidden');
    elBurdenPill.classList.add('hidden');
    activeEvent = null;
    nextEventTimer = 32;
    if (isSleeping) wakeUp();
    if (zoneId === 'living') { walkTarget = { x: room.pilePos.x - 0.8, z: room.pilePos.z + 0.9, arriving: 'helping' }; walkLastDist = null; walkStuckT = 0; }
    else wolf.setState('helping', 3.2);
    stats.burden = clamp(stats.burden + 16);
    stats.energy = clamp(stats.energy - 8);
    stats.trust = clamp(stats.trust + 4);
    stats.coins = Math.floor(stats.coins) + 8;
    stars(5);
    showToast('+8 金币 · 揽事+16 · 体力-8');
    line('太好了，这些活就全交给我吧！能帮上大家的忙我真的很开心……嘿咻，一点都不重！', 'heavy');
    updateUI();
  });

  elBtnClose.addEventListener('click', () => elModal.classList.add('hidden'));
  elModal.addEventListener('click', (e) => { if (e.target === elModal) elModal.classList.add('hidden'); });

  // ---------------- HELP / MAP ----------------
  elHelpBtn.addEventListener('click', () => { walkTarget = null; walkLastDist = null; walkStuckT = 0; elHelpModal.classList.remove('hidden'); });
  elHelpOk.addEventListener('click', () => elHelpModal.classList.add('hidden'));
  elHelpModal.addEventListener('click', (e) => { if (e.target === elHelpModal) elHelpModal.classList.add('hidden'); });

  function closeMap() { elMapModal.classList.add('hidden'); }
  elMapBtn.addEventListener('click', () => { walkTarget = null; walkLastDist = null; walkStuckT = 0; elMapModal.classList.remove('hidden'); });
  elMapClose.addEventListener('click', closeMap);
  elMapModal.addEventListener('click', (e) => { if (e.target === elMapModal) closeMap(); });
  const mapButtons = document.querySelectorAll('.map-btn');
  for (let i = 0; i < mapButtons.length; i++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        const id = chipValue(btn, 'zone');
        closeMap();
        if (id && zones[id]) travelTo(id, { spawn: null });
      });
    })(mapButtons[i]);
  }

  // ---------------- CHOICE MODAL ----------------
  function openChoice(o) {
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    elChoiceBadge.textContent = o.badge || '💬 对话';
    elChoiceTitle.textContent = o.title || '';
    elChoiceDesc.textContent = o.desc || '';
    elChoiceActions.innerHTML = '';
    (o.options || []).forEach((opt) => {
      const b = document.createElement('button');
      b.className = 'modal-btn primary';
      b.innerHTML = '<span>' + opt.label + '</span><small>' + (opt.sub || '') + '</small>';
      b.addEventListener('click', () => {
        closeChoice();
        if (opt.act) opt.act();
      });
      elChoiceActions.appendChild(b);
    });
    elChoiceModal.classList.remove('hidden');
  }
  function closeChoice() { elChoiceModal.classList.add('hidden'); }
  elChoiceClose.addEventListener('click', closeChoice);
  elChoiceModal.addEventListener('click', (e) => { if (e.target === elChoiceModal) closeChoice(); });

  function talkNpc(key) {
    const npc = NPCS[key];
    if (!npc) return;
    if (isSleeping) { wakeUp(); return; }
    if (key === 'bird') {
      if (!cool('bird', 22)) { line('啾啾…小鸟在整理羽毛，好像不想被打扰…', 'talk'); return; }
      stats.trust = clamp(stats.trust + 1);
      stars(3);
      line(pick(npc.lines), 'hum');
      updateUI();
      return;
    }
    if ((cooldowns['npc:' + key] || 0) > 0) {
      line(pick(npc.chatter), 'talk');
      return;
    }
    cooldowns['npc:' + key] = 42;
    openChoice({
      badge: npc.badge, title: npc.name, desc: npc.prompt,
      options: npc.options.map((opt) => ({
        label: opt.label, sub: opt.sub,
        act: () => applyNpcFavor(key, opt)
      }))
    });
  }
  function applyNpcFavor(key, opt) {
    if (isSleeping) wakeUp();
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    applyEffect(opt.effect);
    if (opt.anim === 'helping') {
      wolf.setState('helping', 2.8);
      window.WolfAudio.playHelp();
    } else if (opt.anim === 'bow') {
      wolf.setState('bow', 2.2);
      window.WolfAudio.playHelp();
    } else if (opt.anim === 'love') {
      wolf.setState('love', 2.4);
      wolf.jump(1.1);
      window.WolfAudio.playLove();
    } else {
      wolf.setState('bow', 1.6);
    }
    stars(5);
    line(opt.line, opt.mood || 'humble');
    if (opt.effect.coins) showToast('+' + opt.effect.coins + ' 金币 · 揽事+' + (opt.effect.burden || 0));
    updateUI();
  }

  // ---------------- SHOP ----------------
  let currentShop = null;
  function openShop(id) {
    const shop = SHOPS[id];
    if (!shop) return;
    if (isSleeping) wakeUp();
    if (driving) return;
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    currentShop = id;
    renderShop();
    elShop.classList.remove('hidden');
    window.WolfAudio.unlock();
  }
  function closeShop() {
    elShop.classList.add('hidden');
    currentShop = null;
  }
  function renderShop() {
    if (!currentShop) return;
    const shop = SHOPS[currentShop];
    if (!shop) { closeShop(); return; }
    elShopBadge.textContent = shop.icon + ' 商店';
    elShopTitle.textContent = shop.name;
    elShopGreet.textContent = shop.greet || '';
    elShopCoins.textContent = '💰 ' + Math.floor(stats.coins);
    elShopItems.innerHTML = '';
    shop.items.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'shop-item';
      const ownsCar = item.type === 'car' && stats.ownedCars.indexOf(item.id) >= 0;
      let priceLabel = '💰 ' + item.price;
      if (item.type === 'car') {
        if (stats.activeCar === item.id) { b.classList.add('owned'); priceLabel = '✓ 正在开'; }
        else if (ownsCar) { priceLabel = '已拥有 · 点此换车'; }
      }
      if (stats.coins < item.price && !ownsCar) b.classList.add('cant');
      b.innerHTML =
        '<span class="si-icon">' + item.icon + '</span>' +
        '<span class="si-body"><span class="si-name">' + item.name + '</span>' +
        '<span class="si-desc">' + (item.desc || '') + '</span></span>' +
        '<span class="si-price">' + priceLabel + '</span>';
      b.addEventListener('click', () => buyItem(currentShop, item));
      elShopItems.appendChild(b);
    });
  }
  function denied(item) {
    window.WolfAudio.playDenied();
    showToast('金币不够…还差 ' + Math.max(0, Math.ceil(item.price - stats.coins)) + ' 币 · 帮大家干活能赚金币');
  }
  function buyItem(shopId, item) {
    if (!item) return;
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    if (item.type === 'car') {
      const ownsCar = stats.ownedCars.indexOf(item.id) >= 0;
      if (stats.activeCar === item.id) { showToast('已经在开这辆啦'); return; }
      if (!ownsCar && stats.coins < item.price) { denied(item); return; }
      if (!ownsCar) {
        stats.coins -= item.price;
        stats.ownedCars.push(item.id);
      }
      stats.activeCar = item.id;
      window.WolfAudio.playPurchase();
      applyActiveCar(true);
      closeShop();
      if (!isSleeping) {
        wolf.setState('love', 2.6);
        hearts(7);
      }
      showToast('🚗 「' + item.name + '」停在了街边 · 点车可以坐进去');
      line(item.car.buyLine, 'happy');
      updateUI();
      return;
    }
    if (stats.coins < item.price) { denied(item); return; }
    stats.coins -= item.price;
    window.WolfAudio.playPurchase();
    if (item.type === 'bag') {
      stats.bag[item.bag] = bagCount(item.bag) + 1;
      showToast('买到了「' + item.name + '」 · 已放进背包');
      line(item.buyLine || '买、买到了…谢谢惠顾！', 'hum');
      renderShop();
      updateUI();
      return;
    }
    applyEffect(item.effect);
    showToast('买到了「' + item.name + '」');
    closeShop();
    if (item.type === 'serve') {
      wolf.setState('eat', 2.6);
      window.WolfAudio.playEat();
    } else {
      wolf.setState('love', 2.8);
      window.WolfAudio.playLove();
      hearts(7);
    }
    stars(4);
    line(item.useLine || item.buyLine || '…谢谢！', 'hum');
    updateUI();
  }
  elShopClose.addEventListener('click', closeShop);
  elShop.addEventListener('click', (e) => { if (e.target === elShop) closeShop(); });

  // ---------------- PHONE (study) ----------------
  function phoneChoice() {
    if (!cool('phone', 45)) {
      line('电话安静下来了…刚才的对话还在脑子里转。', 'talk');
      return;
    }
    openChoice({
      badge: '☎️ 值班室来电', title: '隔壁小队的电话',
      desc: '电话那头是隔壁小队："那个…今晚的值班报告能不能麻烦你帮忙写一下？我们实在忙不过来…"',
      options: [
        { label: '📦 揽下来帮忙写', sub: '揽事+10 · 金币+6 · 体力-4', act: () => {
          applyEffect({ coins: 6, burden: 10, energy: -4 });
          wolf.setState('helping', 3.0);
          window.WolfAudio.playHelp();
          stars(5);
          showToast('+6 金币 · 揽事+10');
          line('没、没问题！我写得可快了…虽然可能会写错，但我一定认真写！', 'humble');
          updateUI();
        } },
        { label: '🙇 委婉拒绝（想早点休息）', sub: '安心+2 · 揽事-2', act: () => {
          applyEffect({ trust: 2, burden: -2 });
          wolf.setState('bow', 2.2);
          line('那、那个…今晚我想早点休息…真的对不起！…（电话那头愣了一下，说"好吧"）', 'humble');
          updateUI();
        } }
      ]
    });
  }

  // ---------------- ZONE ACTION TABLES ----------------
  const ZONE_ACTS = {
    // ----- kitchen -----
    'kitchen:counter': function () { decorReact(null); },
    'kitchen:sink': function () { actDishes(); },
    'kitchen:dishes': function () { actDishes(); },
    'kitchen:fridge': function () {
      if (!cool('fridge', 25)) { line('冰箱门我都擦过了，亮得能照镜子…', 'talk'); return; }
      let any = false;
      ['meat', 'pudding', 'milk', 'bone'].forEach((k) => { if (bagCount(k) > 0) any = true; });
      if (any) {
        line('冰箱里还冰着我们买的东西…想吃的时候点「吃」就好，我、我先留着！', 'hum');
      } else {
        stats.hunger = clamp(stats.hunger + 8);
        stats.trust = clamp(stats.trust + 1);
        showToast('喝了口水 · 饱食+8');
        line('冰箱里…只剩半瓶水了。没关系，我喝口水就不饿了…嗝。', 'humble');
        updateUI();
      }
    },
    'kitchen:stove': function () {
      if (!cool('stove', 55)) { line('汤还在灶上慢慢炖着呢…闻起来香不香？', 'talk'); return; }
      wolf.setState('helping', 3.0);
      window.WolfAudio.playHelp();
      stars(5);
      applyEffect({ coins: 8, burden: 6, energy: -4 });
      showToast('+8 金币 · 揽事+6');
      line('灶上炖着给值夜班同事们的汤…我多做一点，大家回来就能喝到热的！', 'humble');
      updateUI();
    },
    'kitchen:pantry': function () {
      if (!cool('pantry', 80)) { line('储物柜里的东西我都码整齐了…按保质期排的！', 'talk'); return; }
      stats.bag.bone = bagCount('bone') + 1;
      stats.trust = clamp(stats.trust + 2);
      showToast('在储物柜里找到 骨头饼干 ×1');
      line('储物柜里还有一包骨头饼干！先收着…饿的时候再吃。', 'hum');
      updateUI();
    },
    'kitchen:trash': function () {
      if (!cool('k:trash', 45)) { line('垃圾刚倒完，垃圾桶套了新袋子…是我换的！', 'talk'); return; }
      wolf.setState('helping', 2.2);
      window.WolfAudio.playHelp();
      applyEffect({ coins: 3, burden: 4 });
      stars(4);
      showToast('+3 金币 · 揽事+4');
      line('垃圾我来倒！…瓶子还能回收吧？我顺便分好类。', 'humble');
      updateUI();
    },
    'kitchen:table': function () { sitLine('在这里吃饭的话…等主人一起吃吧！我先摆好碗筷…'); },

    // ----- study -----
    'study:desk': function () {
      if (!cool('desk', 55)) { line('报告…我还在努力写，字有点丑，您别嫌弃…', 'talk'); return; }
      wolf.setState('helping', 3.0);
      window.WolfAudio.playHelp();
      stars(5);
      applyEffect({ coins: 9, burden: 10, energy: -6 });
      showToast('+9 金币 · 揽事+10');
      line('这些报告…大家一定都写累了吧。我来写！反正我也睡不着…', 'humble');
      updateUI();
    },
    'study:files': function () {
      if (!cool('files', 40)) { line('文件已经按日期排好了…这样大家找起来方便。', 'talk'); return; }
      wolf.setState('helping', 2.4);
      stars(4);
      applyEffect({ coins: 5, burden: 6, trust: 1 });
      showToast('+5 金币 · 揽事+6');
      line('这一摞是隔壁队长的逾期报告…我、我帮他整理好再送过去，他就不用被扣钱了！', 'humble');
      updateUI();
    },
    'study:books': function () {
      if (!cool('books', 40)) { line('书都按编号放回去了，看着真舒服。', 'talk'); return; }
      wolf.setState('helping', 2.0);
      stars(3);
      applyEffect({ trust: 2, burden: 4 });
      showToast('安心+2 · 揽事+4');
      line('大家借的书我来归位吧！…这本是《巡逻手册》，这本是《如何变得勇敢》…这本我还没看完…', 'humble');
      updateUI();
    },
    'study:jar': function () {
      if (!cool('jar', 6)) return;
      line('存钱罐里一共有 ' + Math.floor(stats.coins) + ' 金币…这些是大家给的跑腿费，我其实一分都不敢乱花…', 'talk');
      showToast('💰 存钱罐里有 ' + Math.floor(stats.coins) + ' 金币');
    },
    'study:cushion': function () {
      if (!cool('cushion', 35)) { line('懒人沙发…再、再坐一下下就好…', 'talk'); return; }
      wolf.setState('sit', 4.5);
      applyEffect({ energy: 6, burden: -3 });
      showToast('体力+6 · 揽事-3');
      line('就、就眯一小会儿…五分钟就好……', 'sleepy');
      updateUI();
    },
    'study:chair': function () { sitLine('坐在椅子上…好像自己也是能帮上忙的大人了。'); },
    'study:phone': function () { phoneChoice(); },

    // ----- street -----
    'street:bench': function () {
      wolf.setState('sit', 4);
      stats.trust = clamp(stats.trust + 1);
      line('坐、坐一会儿…街上的风好舒服。要是大家也都能歇一歇就好了。', 'hum');
      updateUI();
    },
    'street:mail': function () {
      if (!cool('mail', 35)) { line('邮筒空空的…今天应该没有我的信吧。', 'talk'); return; }
      applyEffect({ coins: 2, trust: 2 });
      showToast('+2 金币 · 安心+2');
      stars(3);
      line('有一封感谢信…「谢谢狼警官帮我找回了走丢的小猫」，还夹着两枚硬币…是、是给我的吗？', 'happy');
      updateUI();
    },
    'street:trash': function () {
      if (!cool('s:trash', 45)) { line('这附近的垃圾都被我捡干净了…大家住着也舒心一点。', 'talk'); return; }
      wolf.setState('helping', 2.2);
      window.WolfAudio.playHelp();
      applyEffect({ trust: 2, burden: 3 });
      stars(4);
      showToast('安心+2 · 揽事+3');
      line('街上的垃圾我来捡！…咦，这张纸还能当草稿纸用，别浪费…', 'humble');
      updateUI();
    },
    'street:vending': function () { openShop('vending'); },
    'street:cafeTable': function () {
      if (!cool('cafeTable', 20)) return;
      stats.trust = clamp(stats.trust + 1);
      line('咖啡好香…要是大家加完班能一起坐在这里喝一杯就好了。', 'hum');
      updateUI();
    },
    'street:gacha': function () {
      if (stats.coins < 2) { denied({ price: 2 }); return; }
      stats.coins -= 2;
      window.WolfAudio.playPurchase();
      const prizes = [
        { trust: 4, line: '扭蛋里是…一只小狼警官的迷你挂件！咦，长得好像我…' },
        { trust: 5, line: '扭蛋里是…一颗星星形状的糖！我、我舍不得吃，先收好！' },
        { trust: 3, line: '扭蛋里是…一张"好运"贴纸！我把它贴在值班表上，大家都会顺利吧？' },
        { trust: 6, line: '扭蛋里是…一排迷你警帽徽章！可以分给大金和小队们！' }
      ];
      const p = pick(prizes);
      stats.trust = clamp(stats.trust + p.trust);
      wolf.setState('love', 2.4);
      hearts(5);
      showToast('扭蛋 2 币 · 安心+' + p.trust);
      line(p.line, 'happy');
      updateUI();
    },
    'street:bird': function () { talkNpc('bird'); },

    // ----- living room extras -----
    'table': function () { sitLine('桌子擦过了！…要、要一起吃吗？'); },
    'shelf': function () { decorReact(null); },
    'window': function () {
      const h = new Date().getHours();
      line(h >= 19 || h < 6 ? '外面天黑了…邻楼的灯还亮着，是不是也有人还在加班呢？' : '窗外天气不错…不过我还是先把房间收拾干净再出去吧！', 'hum');
      stars(3);
    }
  };

  function actDishes() {
    if (!cool('dishes', 50)) { line('碗已经洗得亮晶晶的啦！…要、要不要我顺便把灶台也擦一遍？', 'talk'); return; }
    wolf.setState('helping', 2.8);
    window.WolfAudio.playHelp();
    stars(5);
    applyEffect({ coins: 6, burden: 8, energy: -4 });
    showToast('+6 金币 · 揽事+8');
    line('大家吃完堆在水槽里的碗…我、我来洗就好！反正我手大，洗得快！', 'humble');
    updateUI();
  }
  function sitLine(text) {
    if (isSleeping) wakeUp();
    wolf.setState('sit', 3.5);
    line(text, 'hum');
  }
  function decorReact(point) {
    if (isSleeping) wakeUp();
    stars(3);
    const lines = zoneId === 'street'
      ? ['这个我也擦过了！街上的东西我每天都会顺手擦一擦…', '啊，这个…有、有什么问题吗？需要我搬走吗？', '街上的东西都摆整齐了，大家走着也舒服吧！']
      : zoneId === 'kitchen'
        ? ['厨房我也擦过了！这里的油渍最难擦…', '啊，这个…我每天都擦三遍的，真的！', '需要我帮忙摆好吗？我、我马上就弄！']
        : zoneId === 'study'
          ? ['书房的东西我都按顺序放好了…', '有、有什么不对吗？我马上重新整理！', '这张值班表我也抄了一份，怕弄丢…']
          : ['这个也擦过了！房间里的东西我每天都擦三遍的……', '啊，这个……有、有什么问题吗？需要我搬走吗？', '是我整理的！看、看起来还可以吗？'];
    line(pick(lines), 'hum');
  }
  function handlePart(part, hitPoint) {
    if (!part) return false;
    if (part.indexOf('exit:') !== 0) { walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null; }
    if (part.indexOf('exit:') === 0) {
      const to = part.slice(5);
      if (zones[to]) travelTo(to, { spawn: spawnFor(to, zoneId) });
      return true;
    }
    if (part.indexOf('shop:') === 0) { openShop(part.slice(5)); return true; }
    if (part.indexOf('npc:') === 0) { talkNpc(part.slice(4)); return true; }
    if (part === 'car:own') { enterCar(); return true; }
    if (ZONE_ACTS[part]) { ZONE_ACTS[part](hitPoint); return true; }
    if (part === 'bed') { if (zoneId === 'living') toggleSleep(); return true; }
    if (part === 'chores' || part === 'box') { openBurdenEvent(); return true; }
    if (part === 'clock') {
      stars(3);
      window.WolfAudio.playAlert();
      const h = new Date().getHours();
      say(h >= 23 || h < 6 ? '已经这么晚了……主人你也早点休息吧，我先去写报告。' : '现在 ' + h + ' 点多。那个……有什么需要我做的吗？！', STYLES.hum);
      return true;
    }
    if (part.indexOf('weapon:') === 0) { performHit(part.split(':')[1]); return true; }
    if (part === 'toy') { if (zoneId === 'living') line('汪！那个红色的玩具球…要一起玩吗？', 'bark'); return true; }
    decorReact(hitPoint);
    return true;
  }

  // ---------------- CAR ENTER / EXIT ----------------
  function enterCar() {
    if (zoneId !== 'street' || !stats.activeCar || driving || pendingTravel) return;
    const def = getCar(stats.activeCar);
    if (!def) return;
    if (isSleeping) wakeUp();
    driving = true;
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    const db = zone.driveBounds || zone.bounds;
    carState.x = Math.max(db.minX, Math.min(db.maxX, carState.x));
    carState.z = Math.max(db.minZ, Math.min(db.maxZ, carState.z));
    streetZone.applyCar(def);
    const owned = streetZone.owned.group;
    owned.position.set(carState.x, 0, carState.z);
    owned.rotation.y = carState.yaw;
    wolf.setState('drive', 3);
    wolf.root.scale.setScalar(0.8 * WOLF_SCALE);
    wolf.root.position.set(0, 0.62, -0.2);
    wolf.root.rotation.set(0, 0, 0);
    wolf.rig.position.y = wolf.rigBaseY();
    wolf.rig.rotation.x = 0;
    owned.add(wolf.root);
    elUiLayer.classList.add('driving');
    elDriveBar.classList.remove('hidden');
    elDriveCarName.textContent = def.name;
    camState.targetRadius = fitRadius() * 1.08;
    camState.targetPhi = 1.06;
    stars(5);
    window.WolfAudio.playDoor();
    line(pick(DIALOGUES.enterCar), 'scared');
    updateUI();
  }
  function exitCar(sayIt) {
    if (!driving) return;
    driving = false;
    walkTarget = null; walkLastDist = null; walkStuckT = 0; idleAction = null;
    const owned = streetZone.owned.group;
    const yaw = carState.yaw;
    const b = zone.bounds;
    const cands = [1, -1].map((s) => ({ x: carState.x + Math.cos(yaw) * s * 1.15, z: carState.z - Math.sin(yaw) * s * 1.15 }));
    let spot = cands[0];
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      if (c.x >= b.minX && c.x <= b.maxX && c.z >= b.minZ && c.z <= b.maxZ) { spot = c; break; }
    }
    if (scene.add) scene.add(wolf.root);
    wolf.setCarrying(false);
    wolf.root.scale.setScalar(WOLF_SCALE);
    wolf.root.rotation.set(0, 0, 0);
    placeWolf(spot.x, spot.z, true);
    wolfYaw = yaw;
    wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
    wolf.root.rotation.y = wolfYaw;
    wolf.rig.position.y = wolf.rigBaseY();
    wolf.rig.rotation.x = 0;
    wolf.setState('idle', 0);
    elUiLayer.classList.remove('driving');
    elDriveBar.classList.add('hidden');
    stats.carX = carState.x; stats.carZ = carState.z; stats.carYaw = carState.yaw;
    resetCamera();
    if (sayIt !== false) line(pick(DIALOGUES.exitCar), 'hum');
    updateUI();
  }
  function honkHorn() {
    if (!driving) return;
    if (!cool('horn', 1.2)) return;
    window.WolfAudio.playHorn();
    cameraShake = 0.08;
    if (!bubbleTyping) line(pick(DIALOGUES.horn), 'scared');
  }
  elBtnHorn.addEventListener('click', honkHorn);
  elBtnCarExit.addEventListener('click', () => exitCar(true));

  // ---------------- BUTTONS ----------------
  elLoveBtn.addEventListener('click', () => performLove());
  elHitBtn.addEventListener('click', () => {
    elFoodDrawer.classList.add('hidden');
    elEatBtn.classList.remove('active');
    elWeaponDrawer.classList.toggle('hidden');
    elHitBtn.classList.toggle('active', !elWeaponDrawer.classList.contains('hidden'));
  });
  elEatBtn.addEventListener('click', () => {
    elWeaponDrawer.classList.add('hidden');
    elHitBtn.classList.remove('active');
    elFoodDrawer.classList.toggle('hidden');
    elEatBtn.classList.toggle('active', !elFoodDrawer.classList.contains('hidden'));
  });
  elSleepBtn.addEventListener('click', () => toggleSleep());

  const weaponChips = document.querySelectorAll('.weapon-chip');
  for (let i = 0; i < weaponChips.length; i++) {
    (function (chip) {
      chip.addEventListener('click', function () { performHit(chipValue(chip, 'weapon') || 'hand'); });
    })(weaponChips[i]);
  }
  const foodChips = document.querySelectorAll('.food-chip');
  for (let i = 0; i < foodChips.length; i++) {
    (function (chip) {
      chip.addEventListener('click', function () { performEat(chipValue(chip, 'food') || 'meat'); });
    })(foodChips[i]);
  }
  // reads data-* attributes; falls back to `.dataset` for the headless smoke-test stub
  function chipValue(el, attr) {
    if (el.dataset && el.dataset[attr]) return el.dataset[attr];
    return el.getAttribute ? el.getAttribute('data-' + attr) : null;
  }

  elSoundBtn.addEventListener('click', () => {
    const muted = window.WolfAudio.toggleMute();
    elSoundBtn.textContent = muted ? '🔇' : '🔊';
  });
  elCamBtn.addEventListener('click', resetCamera);

  // ---------------- POINTER: orbit / carry / walk / toy ----------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointers = new Map();
  let mode = null;          // null | 'orbit' | 'wolfDown' | 'carry' | 'toy'
  let wolfDown = null;      // pointer press on the wolf: a tap pets him, a drag carries him
  let dragStart = null;
  let lastPinch = null;
  let lastCarry = null;
  const toyGrabOffset = new THREE.Vector3();
  let interactGeo = null;

  function setNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
  }
  // three.js raycasting ignores `visible`, so hidden helper meshes (the burden
  // box while not carrying, the un-owned parked car, ...) would still swallow taps.
  function visibleChain(obj, top) {
    let cur = obj;
    while (cur) {
      if (cur.visible === false) return false;
      if (cur === top) return true;
      cur = cur.parent;
    }
    return true;
  }
  function hitWolf() {
    wolf.root.updateMatrixWorld(true);
    const hits = raycaster.intersectObject(wolf.root, true);
    for (let i = 0; i < hits.length; i++) {
      const o = hits[i].object;
      if (o.userData && o.userData.part && visibleChain(o, wolf.root)) return hits[i];
    }
    return null;
  }
  function hitToy() {
    if (zoneId !== 'living') return null;
    const hits = raycaster.intersectObject(room.toy, true);
    return hits[0] || null;
  }
  function chestPlane() {
    if (interactGeo && typeof interactGeo.dispose === 'function') interactGeo.dispose();
    interactGeo = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(0.45));
    return interactGeo;
  }
  function carryToPointer(clientX, clientY) {
    setNdc(clientX, clientY);
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(chestPlane(), pt)) {
      lastCarry = { x: pt.x, z: pt.z };
    }
  }
  function floorPoint(clientX, clientY) {
    setNdc(clientX, clientY);
    const pt = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    if (!raycaster.ray.intersectPlane(plane, pt)) return null;
    return pt;
  }
  function partTarget(part) {
    return new THREE.Vector3(
      wolfPos.x + (Math.random() - 0.5) * 0.25,
      part === 'cap' || part === 'head' ? 1.32 : 1.05,
      wolfPos.z + Math.random() * 0.15 + 0.15
    );
  }

  const canvasEl = renderer.domElement;

  canvasEl.addEventListener('pointerdown', (e) => {
    window.WolfAudio.unlock();
    canvasEl.setPointerCapture && canvasEl.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
    if (pointers.size === 2) {
      if (mode === 'carry') endCarry();
      if (mode === 'toy') endToy();
      wolfDown = null;
      mode = 'orbit';
      dragStart = null;
      lastPinch = pinchDist();
      return;
    }
    if (pointers.size > 2) return;

    if (driving) {
      mode = 'orbit';
      dragStart = { x: e.clientX, y: e.clientY, time: performance.now() };
      pointers.get(e.pointerId).moved = 0;
      return;
    }
    setNdc(e.clientX, e.clientY);
    const toyHit = hitToy();
    const wolfHit = toyHit ? null : hitWolf();

    if (toyHit) {
      mode = 'toy';
      const grab = floorPoint(e.clientX, e.clientY);
      toyGrabOffset.set(grab ? room.toy.position.x - grab.x : 0, 0, grab ? room.toy.position.z - grab.z : 0);
      tipOnce('toy');
      if (!isSleeping) line(pick(DIALOGUES.dragToy), 'bark');
    } else if (wolfHit && !isSleeping) {
      // quick tap = pet / poke that body part; dragging past a small threshold = carry
      mode = 'wolfDown';
      wolfDown = { hit: wolfHit, startX: e.clientX, startY: e.clientY, pointerId: e.pointerId };
    } else {
      mode = 'orbit';
      dragStart = { x: e.clientX, y: e.clientY, time: performance.now() };
      pointers.get(e.pointerId).moved = 0;
    }
  });

  function pinchDist() {
    const p = Array.from(pointers.values());
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }

  canvasEl.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (pointers.size === 2) {
      const d = pinchDist();
      if (lastPinch && d) {
        const lim = zoomLimits();
        camState.targetRadius = Math.max(lim.min, Math.min(lim.max, camState.targetRadius * (1 + (lastPinch - d) * 0.004)));
      }
      lastPinch = d;
      return;
    }
    if (mode === 'wolfDown' && wolfDown && e.pointerId === wolfDown.pointerId) {
      if (Math.hypot(e.clientX - wolfDown.startX, e.clientY - wolfDown.startY) > 6) {
        mode = 'carry';
        wolfDown = null;
        carryToPointer(e.clientX, e.clientY);
        wolf.setState('carry', 0);
        wolf.jump(0.6);
        tipOnce('carry');
        line(pick(DIALOGUES.pickup), 'whine');
      }
      return;
    }
    if (mode === 'orbit') {
      prev.moved = (prev.moved || 0) + Math.abs(dx) + Math.abs(dy);
      camState.targetTheta -= dx * 0.007;
      camState.targetPhi = Math.max(0.45, Math.min(1.45, camState.targetPhi - dy * 0.005));
    } else if (mode === 'carry') {
      carryToPointer(e.clientX, e.clientY);
    } else if (mode === 'toy') {
      const pt = floorPoint(e.clientX, e.clientY);
      if (pt) {
        const lim = 3.6;
        room.toy.position.x = Math.max(-lim + 0.3, Math.min(lim - 0.3, pt.x + toyGrabOffset.x));
        room.toy.position.z = Math.max(-lim + 0.3, Math.min(lim - 0.3, pt.z + toyGrabOffset.z));
      }
    }
  });

  function onPointerUp(e) {
    const prev = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = null;
    if (pointers.size > 0) return;

    const dur = prev ? performance.now() - prev.t : 999;
    const moved = prev ? prev.moved || 0 : 999;

    if (mode === 'orbit' && dragStart && moved < 16 && dur < 650) {
      handleTap(e.clientX, e.clientY);
    } else if (mode === 'wolfDown' && wolfDown) {
      const hit = wolfDown.hit;
      wolfDown = null;
      handleWolfTap(hit);
    } else if (mode === 'carry') {
      endCarry();
    } else if (mode === 'toy') {
      endToy();
    }
    wolfDown = null;
    mode = null;
    dragStart = null;
    lastCarry = null;
    canvasEl.classList.remove('grabbing');
  }
  canvasEl.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('pointercancel', onPointerUp);

  canvasEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    const lim = zoomLimits();
    camState.targetRadius = Math.max(lim.min, Math.min(lim.max, camState.targetRadius + e.deltaY * 0.004));
  }, { passive: false });

  function handleTap(clientX, clientY) {
    idleAction = null;
    if (driving) {
      const pt = floorPoint(clientX, clientY);
      if (pt) {
        const db = zone.driveBounds || zone.bounds;
        walkTarget = { x: Math.max(db.minX, Math.min(db.maxX, pt.x)), z: Math.max(db.minZ, Math.min(db.maxZ, pt.z)), arriving: null };
        room.showMarker(walkTarget.x, walkTarget.z);
      }
      return;
    }
    if (isSleeping) { wakeUp(); return; }
    setNdc(clientX, clientY);
    const wolfHit = hitWolf();
    if (wolfHit) { handleWolfTap(wolfHit); return; }

    const hits = raycaster.intersectObject(zone.group, true);
    for (let i = 0; i < hits.length; i++) {
      const o = hits[i].object;
      if (o && o.userData && o.userData.part && visibleChain(o, zone.group)) {
        if (handlePart(o.userData.part, hits[i].point)) return;
      }
    }
    // tap floor -> walk there
    const pt = floorPoint(clientX, clientY);
    if (pt) {
      const target = resolveTarget(pt.x, pt.z);
      walkTarget = { x: target.x, z: target.z, arriving: null };
      walkLastDist = null; walkStuckT = 0;
      const curState = wolf.getState();
      if (curState !== 'idle' && curState !== 'walk') wolf.setState('idle', 0);
      room.showMarker(target.x, target.z);
      tipOnce('walk');
    }
  }

  function handleWolfTap(hit) {
    const part = hit.object.userData.part;
    const p = partTarget(part === 'tail' ? 'tail' : part);
    if (isSleeping) { wakeUp(); return; }
    walkTarget = null; walkLastDist = null; walkStuckT = 0;
    if (part === 'cap' || part === 'head') {
      performLove(pick(DIALOGUES.headpat), p);
    } else if (part === 'chest') {
      wolf.setState('love', 2.4);
      stats.trust = clamp(stats.trust + 6);
      stats.burden = clamp(stats.burden - 5);
      room.spawnParticles('heart', p, 5);
      line(pick(DIALOGUES.chestTap), 'hum');
      updateUI();
    } else if (part === 'tail') {
      wolf.setState('hit', 1.6);
      stats.trust = clamp(stats.trust + 3);
      room.spawnParticles('star', p, 5);
      line(pick(DIALOGUES.tailTap), 'yelp');
      updateUI();
    } else if (part === 'butt') {
      // shy from behind: he peeks over his shoulder
      wolf.setState('shy', 1.8);
      wolfYaw += Math.PI;
      stats.trust = clamp(stats.trust + 5);
      stats.burden = clamp(stats.burden - 4);
      room.spawnParticles('heart', p, 5);
      line(pick(['呀！后、后面…原来是你在拍我呀，吓我一跳……', '呜…别、别拍后面啦，尾巴会自己翘起来的…', '从后面拍我的话，帽子会歪的…不过、不过还好是你。']), 'hum');
      updateUI();
    } else if (part === 'box') {
      openBurdenEvent();
    } else {
      performLove(null, p);
    }
  }

  function endCarry() {
    if (lastCarry) placeWolf(lastCarry.x, lastCarry.z, true);
    wolf.setState('idle', 0);
    wolf.jump(0.3);
    room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 0.2, wolfPos.z), 3);
    if (Math.random() < 0.6) line(pick(DIALOGUES.dropped), 'hum');
    stats.trust = clamp(stats.trust + 2);
    updateUI();
  }
  function endToy() {
    if (isSleeping) return;
    toyReleasedAt = nowSec;
  }

  // tip micro-copy
  const seenTips = {};
  const TIPS = {
    drag: '拖动屏幕转视角 · 双指缩放 · 点地板让他走过去',
    carry: '正在拎着他…松手可以把他放下来（他有点晕）',
    toy: '玩具被你拖动了！他会跑过来追着抓',
    walk: '他正快步走过去～点床铺可以睡觉，点门可以进出'
  };
  function tipOnce(k) {
    if (seenTips[k]) return;
    seenTips[k] = true;
    if (TIPS[k]) elTouchTip.textContent = TIPS[k];
  }

  // ---------------- UI ----------------
  function updateBar(key, val, color) {
    const v = Math.round(val);
    const e = statEls[key];
    e.val.textContent = v;
    e.bar.style.width = v + '%';
    e.bar.style.backgroundColor = color;
    e.item.classList.toggle('low', v < 25);
  }
  function getMoodLabel() {
    if (driving) return '紧张驾驶';
    if (isSleeping) return '熟睡中';
    if (wolf.getState() === 'carry') return '被拎着';
    if (stats.trust < 28) return '瑟瑟发抖';
    if (stats.burden > 75) return '强撑愧疚';
    if (stats.hunger < 25) return '肚子饿扁';
    if (stats.energy < 25) return '困倦乏力';
    if (stats.trust >= 80 && stats.burden <= 35) return '粘人安心';
    return '谦虚胆小';
  }
  function updateUI() {
    updateBar('hunger', stats.hunger, stats.hunger < 30 ? '#ff6b6b' : '#f6b93b');
    updateBar('energy', stats.energy, stats.energy < 30 ? '#ff6b6b' : '#70a1ff');
    updateBar('trust', stats.trust, '#ff6b9d');
    updateBar('burden', stats.burden, stats.burden > 70 ? '#ff7a45' : '#55efc4');
    elMoodTag.textContent = getMoodLabel();
    elCoinVal.textContent = Math.floor(stats.coins);
    elZoneName.textContent = zone.emoji + ' ' + zone.name;
    ['meat', 'pudding', 'milk', 'bone'].forEach((id) => {
      if (foodCountEls[id]) foodCountEls[id].textContent = bagCount(id) > 0 ? '×' + bagCount(id) : '';
    });
    if (currentShop && elShop && !elShop.classList.contains('hidden')) {
      elShopCoins.textContent = '💰 ' + Math.floor(stats.coins);
    }
    saveStats();
  }

  // ---------------- RESIZE (portrait + landscape) ----------------
  let lastOrientation = isLandscape();
  function onResize() {
    const w = window.innerWidth || 360, h = window.innerHeight || 720;
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 58 : 42;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    camState.targetRadius = fitRadius();
    camState.targetPhi = zone.phi || 1.2;
    if (isLandscape() !== lastOrientation) {
      lastOrientation = isLandscape();
      resetCamera();
    }
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 250));

  // ---------------- MAIN LOOP ----------------
  const bubbleWorld = new THREE.Vector3();
  const clock = { last: performance.now() };
  let uiTick = 0;

  function updateWolfWorld(dt, elapsed) {
    const state = wolf.getState();
    const modalOpen = !elModal.classList.contains('hidden') || !elChoiceModal.classList.contains('hidden') ||
      !elShop.classList.contains('hidden') || !elMapModal.classList.contains('hidden') ||
      !elHelpModal.classList.contains('hidden');
    let inp = getInput();
    if (modalOpen) inp = { x: 0, y: 0, mag: 0 };

    // ---- held by the player: follow the pointer with dangling legs ----
    if (mode === 'carry' && !driving) {
      if (lastCarry) {
        const c = zoneClampXZ(lastCarry.x, lastCarry.z);
        wolfPos.x += (c.x - wolfPos.x) * Math.min(1, dt * 14);
        wolfPos.z += (c.z - wolfPos.z) * Math.min(1, dt * 14);
      }
      if (wolf.getState() !== 'carry') wolf.setState('carry', 0);
      wolf.root.position.set(wolfPos.x, 0.45 + Math.sin(elapsed * 4) * 0.03, wolfPos.z);
      wolf.root.rotation.y = wolfYaw + Math.sin(elapsed * 5) * 0.2;
      return;
    }

    // ---- driving ----
    if (driving) {
      const def = getCar(stats.activeCar);
      const owned = streetZone.owned.group;
      const db = zone.driveBounds || zone.bounds;
      const w = inputToWorld(inp);
      let moving = false;
      if (inp.mag > 0.15 && zoneId === 'street') {
        walkTarget = null;
        const spd = (def ? def.speed : 3.2) * (0.5 + 0.5 * inp.mag);
        carState.x = Math.max(db.minX, Math.min(db.maxX, carState.x + w.dx * spd * dt));
        carState.z = Math.max(db.minZ, Math.min(db.maxZ, carState.z + w.dz * spd * dt));
        faceCar(w.dx, w.dz, dt);
        moving = true;
        engineTimer -= dt;
        if (engineTimer <= 0) { engineTimer = 0.34; window.WolfAudio.playEngine(inp.mag * 0.7); }
      } else if (walkTarget && zoneId === 'street') {
        const dx = walkTarget.x - carState.x, dz = walkTarget.z - carState.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.15) {
          const nx = dx / d, nz = dz / d;
          const spd = Math.min(def ? def.speed : 3.2, 2.0 + d);
          carState.x = Math.max(db.minX, Math.min(db.maxX, carState.x + nx * spd * dt));
          carState.z = Math.max(db.minZ, Math.min(db.maxZ, carState.z + nz * spd * dt));
          faceCar(nx, nz, dt);
          moving = true;
          engineTimer -= dt;
          if (engineTimer <= 0) { engineTimer = 0.34; window.WolfAudio.playEngine(0.45); }
        } else {
          walkTarget = null;
        }
      }
      owned.position.set(carState.x, 0, carState.z);
      owned.rotation.y = carState.yaw;
      wolfPos.x = carState.x; wolfPos.z = carState.z;
      // keep the drive state alive; model handles the sitting pose
      if (wolf.getState() !== 'drive') wolf.setState('drive', 0);
      return;
    }

    // ---- sleep / wake ----
    if (isSleeping && inp.mag > 0.2) wakeUp();
    if (isSleeping) {
      const c = Math.cos(room.bedAngle), sn = Math.sin(room.bedAngle);
      const centerX = room.bedWorld.x, centerZ = room.bedWorld.z;          // a fixed point on the mattress
      const SLEEP_L = 0.92;                                                 // feet pivot offset from the mattress centre
      const headDirX = -sn, headDirZ = -c;                                  // toward the headboard (bed local -Z)
      const footDirX = sn, footDirZ = c;                                    // toward the foot of the bed
      const desiredYaw = Math.atan2(headDirX, headDirZ);                    // wolf +Z = walking, points to the headboard
      if (sleepTravel && sleepTravel.t < 1) {
        // walk to the spot where the rig (feet pivot) will stand once he lies down
        const tx = centerX + footDirX * SLEEP_L, tz = centerZ + footDirZ * SLEEP_L;
        const dist = Math.hypot(tx - wolfPos.x, tz - wolfPos.z);
        if (dist > 0.08) {
          if (wolf.getState() !== 'walk') { wolf.setState('walk', 0); wolf.walkPhase = 0; }
          moveToward(wolfPos, tx, tz, 2.2, dt);
          wolf.walkPhase += dt * 1.8;
        } else {
          if (wolf.getState() !== 'sleep') wolf.setState('sleep', 0);
          sleepTravel.t = Math.min(1, sleepTravel.t + dt * 2.2);
        }
      } else if (wolf.getState() !== 'sleep') {
        wolf.setState('sleep', 0);
      }
      const lie = sleepTravel ? sleepTravel.t : 1;
      // while lying: nudge the feet pivot so his chest ends over the mattress centre
      const px = centerX + footDirX * SLEEP_L, pz = centerZ + footDirZ * SLEEP_L;
      if (lie > 0.02) {
        const k2 = Math.min(1, dt * 5 * lie);
        wolfPos.x += (px - wolfPos.x) * k2;
        wolfPos.z += (pz - wolfPos.z) * k2;
      }
      wolfYaw += (((desiredYaw - wolfYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5);
      wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
      wolf.root.rotation.y = wolfYaw;
      wolf.rig.rotation.x += ((-Math.PI / 2 * lie) - wolf.rig.rotation.x) * Math.min(1, dt * 5);
      const mattressTop = 0.43;                                             // top of the mattress
      wolf.rig.position.y += ((mattressTop + 0.45) - wolf.rig.position.y) * Math.min(1, dt * 5);
      return;
    }
    // upright again after waking: he hops off the bed, so snap the lying pose
    // back to the standing pose immediately instead of sinking through the floor
    wolf.rig.rotation.x = 0;
    wolf.rig.position.y = wolf.rigBaseY();

    const movingInput = inp.mag > 0.12;
    if (movingInput) {
      walkTarget = null;
      idleAction = null;
    }

    // ---- toy chase (only in the living room) ----
    const toyPos = room.toy.position;
    const toyDist = Math.hypot(toyPos.x - wolfPos.x, toyPos.z - wolfPos.z);
    const toyActive = zoneId === 'living' && mode === 'toy'; // only while the player drags it
    const canOverride = ['idle', 'walk', 'sit', 'chase', 'shy'].indexOf(state) >= 0;

    if (toyActive && toyDist > 0.5 && canOverride && toyCooldown <= 0 && !movingInput) {
      if (wolf.getState() !== 'chase') {
        wolf.setState('chase', 0);
        if (Math.random() < 0.5) line(pick(DIALOGUES.chase), 'bark');
        window.WolfAudio.playChase();
      }
      wolf.walkPhase += dt * 2.8;
      moveToward(wolfPos, toyPos.x, toyPos.z, 2.9, dt);
      placeWolf(wolfPos.x, wolfPos.z);
      if (toyDist < 0.58 && wolf.getState() === 'chase') {
        wolf.setState('love', 2.2);
        wolf.jump(1.2);
        room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 0.85, wolfPos.z), 6);
        line(pick(DIALOGUES.caught), 'bark');
        stats.trust = clamp(stats.trust + 5);
        stats.energy = clamp(stats.energy - 4);
        room.toy.position.set(1.25, 0.35, 0.95);
        toyCooldown = 7;
        updateUI();
      }
    } else if (movingInput) {
      const w = inputToWorld(inp);
      const speed = 2.6;
      if (wolf.getState() !== 'walk') { wolf.setState('walk', 0); wolf.walkPhase = 0; }
      placeWolf(wolfPos.x + w.dx * speed * (0.55 + 0.45 * inp.mag) * dt, wolfPos.z + w.dz * speed * (0.55 + 0.45 * inp.mag) * dt);
      faceDirYaw(w.dx, w.dz, dt, 12);
      wolf.walkPhase += dt * 1.8;
    } else if (walkTarget && ['idle', 'walk', 'chase', 'shy', 'yawn', 'scratch', 'sit'].indexOf(wolf.getState()) >= 0) {
      // walk to the tapped floor point; transient action poses (love/hit/eat/
      // helping/bow) never get stomped by a stale target because every action
      // clears walkTarget when it starts.
      if (wolf.getState() !== 'walk') { wolf.setState('walk', 0); wolf.walkPhase = 0; }
      moveToward(wolfPos, walkTarget.x, walkTarget.z, 2.4, dt);
      placeWolf(wolfPos.x, wolfPos.z);
      wolf.walkPhase += dt * 1.7;
      const distAfter = Math.hypot(walkTarget.x - wolfPos.x, walkTarget.z - wolfPos.z);
      if (distAfter < 0.08) {
        const arr = walkTarget.arriving;
        walkTarget = null; walkLastDist = null; walkStuckT = 0;
        if (arr) {
          wolf.setState(arr, 4.5);
          room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 0.6, wolfPos.z), 4);
        } else {
          wolf.setState('idle', 0);
        }
      } else {
        // guard against walking into a blocked corner forever
        if (walkLastDist === null || walkLastDist - distAfter > 0.012) walkStuckT = 0;
        else walkStuckT += dt;
        walkLastDist = distAfter;
        if (walkStuckT > 0.55) {
          walkTarget = null; walkLastDist = null; walkStuckT = 0;
          wolf.setState('idle', 0);
        }
      }
    } else {
      if (walkTarget && ['walk', 'chase', 'walkHelping'].indexOf(wolf.getState()) >= 0) { /* keep walking */ }
      else if (walkTarget) { walkTarget = null; walkLastDist = null; walkStuckT = 0; }
      if (['walk', 'chase', 'walkHelping'].indexOf(wolf.getState()) >= 0) wolf.setState('idle', 0);
    }

    // NOTE: the wolf never wanders, spins or sits on his own. He only moves when
    // the player drives him (joystick / keys / tap-to-walk / toy drag / scripted
    // errands). Idle life is limited to the model's built-in breathing, blinking,
    // ear twitches and tail sway, so he stays exactly where the player left him.
    idleAction = null;

    // NOTE: he does not turn on his own while standing. His facing only changes
    // when the player walks him somewhere (and a few explicit actions like
    // sleeping in bed or being startled from behind).

    wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
    wolf.root.rotation.y = wolfYaw;
  }

  function onTrafficStartle(car) {
    if (isSleeping || driving || mode === 'carry') return;
    wolf.jump(0.5);
    cameraShake = Math.max(cameraShake, 0.1);
    if (!bubbleTyping) line('呜哇！车、车来了！', 'yelp');
  }

  function animate(now) {
    const bodyClasses = document.body && document.body.classList;
    if (bodyClasses && !bodyClasses.contains('playing-game1')) {
      clock.last = now;
      setTimeout(() => requestAnimationFrame(animate), 220);
      return;
    }
    requestAnimationFrame(animate);
    const dt = Math.max(0, Math.min(0.05, (now - clock.last) / 1000));
    clock.last = now;
    const elapsed = now / 1000;
    nowSec = elapsed;

    // intro line
    if (!introSaid) {
      introTimer -= dt;
      if (introTimer <= 0) {
        introSaid = true;
        say(DIALOGUES.intro[0], STYLES.bark);
      }
    }
    if (pendingSay) {
      pendingSay.t -= dt;
      if (pendingSay.t <= 0) { line(pendingSay.text, pendingSay.key); pendingSay = null; }
    }

    // fade / travel timers
    if (pendingTravel) {
      pendingTravel.t -= dt;
      if (pendingTravel.t <= 0) {
        const pt = pendingTravel;
        pendingTravel = null;
        applyTravel(pt);
      }
    }
    if (fadeOutT > 0) {
      fadeOutT -= dt;
      if (fadeOutT <= 0) elFade.classList.remove('show');
    }
    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) elToast.classList.add('hidden');
    }
    tickCooldowns(dt);

    // --- passive stats ---
    if (isSleeping && zoneId === 'living') {
      stats.energy = clamp(stats.energy + dt * 4.2);
      stats.burden = clamp(stats.burden - dt * 2.2);
      stats.hunger = clamp(stats.hunger - dt * 0.35);
      zzzTimer -= dt;
      if (zzzTimer <= 0 && sleepTravel && sleepTravel.t >= 1) {
        zzzTimer = 1.3;
        room.spawnParticles('zzz', new THREE.Vector3(wolfPos.x + 0.15, 0.8, wolfPos.z - 0.2), 1);
      }
    } else if (mode !== 'carry' && !driving) {
      stats.hunger = clamp(stats.hunger - dt * 0.28);
      stats.energy = clamp(stats.energy - dt * 0.16);
      nextEventTimer -= dt;
      if (nextEventTimer <= 0 && !activeEvent && !isSleeping) {
        triggerBurdenPrompt();
        nextEventTimer = 40;
      }
    }

    if (foodHideTimer > 0) {
      foodHideTimer -= dt;
      if (foodHideTimer <= 0) room.hideFoodProp();
    }
    if (toyCooldown > 0) toyCooldown -= dt;

    // --- world & model ---
    updateWolfWorld(dt, elapsed);
    wolf.update(dt, elapsed, stats);
    room.updateFx(dt);
    zone.update(dt, elapsed, { wolfX: wolfPos.x, wolfZ: wolfPos.z, driving: driving, onStartle: onTrafficStartle });

    // soft blob shadow follows the wolf (not while driving)
    blob.visible = !driving;
    blob.position.x = wolfPos.x;
    blob.position.z = wolfPos.z;
    const lift = Math.max(0, wolf.root.position.y);
    blob.material.opacity = isSleeping ? 0.25 : Math.max(0.25, 0.9 - lift * 1.2);
    blob.scale.setScalar((isSleeping ? 1.25 : 0.95 + lift * 0.6) * WOLF_SCALE * 0.9);

    // footstep sound while walking
    const movingNow = !driving && ['walk', 'chase', 'walkHelping'].indexOf(wolf.getState()) >= 0;
    if (movingNow) {
      stepSoundTimer -= dt;
      if (stepSoundTimer <= 0) {
        stepSoundTimer = 0.28;
        window.WolfAudio.playStep();
      }
    }

    // --- UI & bubble ---
    uiTick += dt;
    if (uiTick >= 0.6) { uiTick = 0; updateUI(); }
    updateBubble(dt);

    // idle chatter
    if (!isSleeping && mode !== 'carry' && !driving && !pendingTravel && !bubbleTyping && bubbleVisibleT <= 0) {
      idleTalkTimer -= dt;
      if (nowSec - lastInteract > 16 && idleTalkTimer <= 0) {
        idleTalkTimer = 12 + Math.random() * 10;
        lastInteract = nowSec;
        line(pick(DIALOGUES.idle), 'hum');
      }
    }

    // --- camera ---
    const lerpK = Math.min(1, dt * 7);
    camState.targetFocus.x += (wolfPos.x * 0.82 - camState.targetFocus.x) * Math.min(1, dt * 3);
    camState.targetFocus.z += (wolfPos.z * 0.7 + 0.25 - camState.targetFocus.z) * Math.min(1, dt * 3);
    camState.targetFocus.y += ((zoneId === 'street' ? 0.7 : 0.62) - camState.targetFocus.y) * Math.min(1, dt * 3);
    if (isSleeping && zoneId === 'living') {
      camState.targetFocus.set(room.bedWorld.x * 0.78, 0.45, room.bedWorld.z * 0.72 + 0.2);
    }
    camState.theta += (camState.targetTheta - camState.theta) * lerpK;
    camState.phi += (camState.targetPhi - camState.phi) * lerpK;
    camState.radius += (camState.targetRadius - camState.radius) * lerpK;
    camState.focus.lerp(camState.targetFocus, lerpK);

    let sx = 0, sy = 0;
    if (cameraShake > 0) {
      cameraShake = Math.max(0, cameraShake - dt * 1.6);
      sx = (Math.random() - 0.5) * cameraShake;
      sy = (Math.random() - 0.5) * cameraShake;
    }
    const sinPhi = Math.sin(camState.phi);
    camera.position.set(
      camState.focus.x + camState.radius * sinPhi * Math.sin(camState.theta) + sx,
      camState.focus.y + camState.radius * Math.cos(camState.phi) + sy,
      camState.focus.z + camState.radius * sinPhi * Math.cos(camState.theta)
    );
    camera.lookAt(camState.focus);

    renderer.render(scene, camera);
    positionBubble();
  }

  function positionBubble() {
    if (elBubble.classList.contains('hidden')) return;
    camera.updateMatrixWorld();
    const lift = mode === 'carry' ? 0.55 : 0;
    bubbleWorld.set(wolfPos.x, (driving ? 2.3 : 1.55) + lift * 0.8 + Math.max(0, wolf.rig.position.y - wolf.rigBaseY()) * WOLF_SCALE, wolfPos.z);
    bubbleWorld.project(camera);
    const x = (bubbleWorld.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-bubbleWorld.y * 0.5 + 0.5) * window.innerHeight;
    elBubble.style.left = Math.round(x) + 'px';
    elBubble.style.top = Math.round(y) + 'px';
    elBubble.style.transform = 'translate(-50%, -100%)';
    const r = elBubble.getBoundingClientRect();
    const margin = 8;
    let dx = 0, dy = 0;
    if (r.left < margin) dx = margin - r.left;
    if (r.right > window.innerWidth - margin) dx = window.innerWidth - margin - r.right;
    if (r.top < margin) dy = margin - r.top;
    if (dx || dy) {
      elBubble.style.left = Math.round(x + dx) + 'px';
      elBubble.style.top = Math.round(y + dy) + 'px';
    }
  }

  // ---------------- BOOT ----------------
  onResize();
  resetCamera();
  updateUI();
  requestAnimationFrame(animate);

  // tiny debug handle for automated checks / console
  window.__wolfCare = {
    stats: () => stats,
    zone: () => zoneId,
    travel: travelTo,
    wolfState: () => wolf.getState(),
    driving: () => driving,
    enterCar, exitCar, openShop, closeShop, talkNpc, performEat, performLove, performHit, toggleSleep,
    part: (p) => handlePart(p, null),
    camera, scene, wolf, room,
    wolfPos: () => ({ x: wolfPos.x, z: wolfPos.z }),
    wolfYaw: () => wolfYaw,
    walkInfo: () => ({ active: !!walkTarget, x: walkTarget ? walkTarget.x : null, z: walkTarget ? walkTarget.z : null, stuckT: walkStuckT }),
    goTo: (x, z) => { walkTarget = null; idleAction = null; const t = resolveTarget(x, z); walkTarget = { x: t.x, z: t.z, arriving: null }; walkLastDist = null; walkStuckT = 0; return t; },
    buy: (shopId, itemId) => {
      const s = SHOPS[shopId];
      if (!s) return;
      for (let i = 0; i < s.items.length; i++) if (s.items[i].id === itemId) { buyItem(shopId, s.items[i]); return; }
    },
    zones
  };
})();