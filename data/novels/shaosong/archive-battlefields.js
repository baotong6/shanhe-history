const field = (name, background, widthKm, places, nodes, fallbackAnchor) => ({
  name, background, widthKm, origin:[170,95], places:places.map(id=>'shaosong-'+id),
  nodes, fallbackAnchor, archiveMap:true,
});
const unit = (x,y,label,side,kind='troops')=>({x,y,label,side,kind});
const s = (x,y,label,kind)=>unit(x,y,label,'song',kind);
const j = (x,y,label,kind)=>unit(x,y,label,'jin',kind);
const unknown = (x,y,label,kind)=>unit(x,y,label,'neutral',kind);
const route = (side,...points)=>({side,points});
export const archiveBattlefields = {
  'taiyuan-siege': field('太原围城与除夕破城','taiyuan-siege.svg',14,[
    'taiyuan','v5-taiyuan-southeast','v5-taiyuan-north-yard','v5-taiyuan-west-water','v5-taiyuan-sw-breach','v5-taiyuan-ne-breach',
  ],[[168,92,'太原城'],[70,96,'汾水'],[170,56,'北关'],[230,105,'东关'],[165,137,'南关']]),
  'huolu-battle': field('获鹿—太平河决战','huolu-battle.svg',23,[
    'v6-huolu','v6-taiping','v6-stonebridge','v6-taiping-upstream','v6-high-ground','v6-high-ground-east','v6-jin-camp',
  ],[[218,36,'获鹿城'],[132,93,'石桥'],[57,109,'太平河上游'],[145,110,'石桥前坡'],[168,132,'主高地'],[242,151,'金军主寨']], [38.08,114.05]),
  'hutuo-bridge': field('滹沱河浮桥争夺','hutuo-bridge.svg',16,[
    'zhending','v6-hutuo-bridge',
  ],[[186,38,'真定方向'],[157,89,'浮桥区域'],[160,120,'蒲速越营地'],[83,150,'获鹿方向']]),
  'huangshui-camp': field('潢水南岸营地夜乱','huangshui-camp.svg',20,[
    'v6-huangshui',
  ],[[166,85,'潢水'],[157,132,'南岸流亡营地（范围示意）']], [43.5,119.1]),
  'yuanjiang-siege': field('沅江围城','yuanjiang-siege.svg',11,[
    'yuanjiang','yuanjiang-command','yuanjiang-reeds',
  ],[[172,105,'沅江县城'],[247,140,'湖区与水寨方向']]),
};

const steps = {
  'taiyuan-siege': [
    [2463,'太原城下',[s(160,166,'宋围军','camp'),j(169,91,'太原守军')]],
    [2464,'东南接战',[s(246,139,'日本援军'),j(229,115,'金骑','cavalry')]],
    [2467,'城北工事',[s(183,22,'砲车工场','artillery'),j(171,93,'太原守军')]],
    [2470,'城西工事',[s(86,106,'城西汾水工程'),j(169,93,'太原守军')]],
    [2471,'后军增援',[s(75,77,'吴玠后军'),s(177,29,'城北宋营','camp')]],
    [2484,'西南开缺',[s(116,131,'赵玖与入城宋军'),unknown(134,115,'西南缺口','fire')],[route('song',[110,150],[134,115],[148,105])]],
    [2485,'东北开缺',[s(235,63,'韩世忠所部'),unknown(201,72,'东北缺口','fire'),j(168,94,'折合退入城内','person')],[route('song',[249,48],[201,72],[183,90])]],
  ],
  'huolu-battle': [
    [2498,'雨中相持',[s(211,54,'获鹿方向宋军'),j(169,135,'高地金军')],[],
      '第八章。获鹿城南先有遭遇战，暴雨涨水，两军隔河对峙。'],
    [2499,'雨中相持',[s(208,58,'曲端等抵获鹿'),j(173,132,'金军据高地')],[],
      '第九章。曲端等到达获鹿；初三凌晨细雨重起。'],
    [2500,'石桥与前坡',[s(129,72,'王德'),s(139,106,'呼延通守前坡'),j(156,119,'斜卯阿里'),s(60,82,'韩世忠向上游')],[
      route('song',[130,73],[132,93],[139,105]),
    ],'第十章。石桥一线先接战；韩世忠另率左军趋向更西南的太平河上游。'],
    [2501,'石桥与前坡',[s(139,105,'王德父子'),j(157,122,'阿里所部')],[],
      '第十一章。桥头小坡反复争夺，宋军渡河接续；大规模交战同时在西侧上游展开。'],
    [2502,'上游交战',[s(45,133,'韩世忠左军'),j(76,146,'仆散乌者'),s(88,119,'李世辅轻骑','cavalry')],[
      route('song',[83,114],[95,128],[111,135]),
    ],'第十二章。仆散乌者在上游阵亡；李世辅所部后来由临河与高地间隙穿过金军阵线。'],
    [2503,'上游交战',[s(137,103,'王德'),j(155,121,'斜卯阿里'),s(71,134,'上游左军')],[],
      '第十二章。此段叙事切回石桥前坡，王德击杀阿里；上游与桥头是并行战线。'],
    [2504,'高地决战',[j(169,135,'完颜奔睹'),s(136,107,'桥前宋军')],[
      route('jin',[172,136],[157,123],[138,107]),
    ],'第十三章。奔睹从主高地向太平河推进，争夺渡河部队立足的坡面。'],
    [2505,'高地决战',[s(143,105,'赵玖过石桥','person'),s(231,90,'东线宋军渡河'),j(174,134,'高地金军')],[
      route('song',[130,74],[132,93],[143,105]),
    ],'第十四章。赵玖从石桥渡河，高地东侧另有大批宋军渡河整队。'],
    [2506,'高地决战',[j(242,152,'高地南偏东主寨','camp'),unknown(251,127,'洪涯与虞允文','person')],[],
      '第十四章。洪涯说明金营与高地、石邑和真定的关联；下游水师只在对话中被提及。'],
    [2507,'高地决战',[j(224,126,'拔离速重骑','heavyCavalry'),s(247,102,'东线宋军'),s(189,124,'杨再兴骑军','cavalry')],[],
      '第十五章。拔离速在高地东侧战团中落马，帅旗与金牌后来落入宋军手中，确切死因未明。'],
    [2508,'高地决战',[s(174,133,'高地宋军'),s(270,119,'东线宋军'),j(242,151,'金军连营','camp')],[
      route('song',[176,132],[207,144],[230,148]),route('song',[272,119],[255,134],[243,143]),
    ],'第十五章。高地宋军压进，与东线西来的宋军呼应，金军全线溃散。'],
    [2509,'高地决战',[s(172,134,'宋军压下高地'),j(195,149,'完颜活女','person')],[],
      '第十六章。金军溃退时，完颜活女在高地坡面冲阵身死。'],
    [2510,'滹沱河浮桥追击',[j(159,119,'蒲速越营寨','camp'),j(97,143,'金军退向浮桥'),unknown(157,89,'浮桥群','bridge')],[
      route('jin',[95,145],[152,117],[157,88],[162,62]),
    ],'第十六章。洪涯、高庆裔等经蒲速越营后浮桥渡至北岸。兀术另去石邑，图上的北渡线为洪涯等人所行。','hutuo-bridge'],
    [2511,'滹沱河浮桥追击',[s(104,141,'成闵、董先、邵云所部'),j(122,126,'蒲速越出营迎战'),unknown(157,89,'滹沱河浮桥','bridge')],[
      route('song',[97,151],[123,128],[155,115],[157,89],[172,61]),
    ],'第十六章。追兵在赴浮桥途中遭遇蒲速越，继而夺桥，遣游骑渡河北窥真定。','hutuo-bridge'],
    [2513,'滹沱河浮桥追击',[s(186,42,'宋军抵真定'),unknown(157,89,'滹沱河浮桥','bridge')],[],
      '第十七章。决战次日真定守军进退失据，城中夜间生乱；初五赵玖到真定。','hutuo-bridge'],
  ],
  'huangshui-camp': [
    [2535,'流亡营地',[j(157,133,'金廷流亡营地','camp')]],
    [2537,'夜袭与溃散',[j(157,133,'南岸营地','camp'),unknown(94,57,'北岸来骑（身份有争议）','cavalry'),unknown(180,137,'营地失火','fire')]],
  ],
  'yuanjiang-siege': [
    [1485,'围攻沅江',[s(92,112,'宋军'),unknown(172,105,'沅江守寨','wall')]],
    [1486,'钟相出降',[s(110,129,'宋军营'),unknown(145,126,'钟相出降','person')]],
    [1488,'议平叛善后',[s(112,127,'张浚与岳飞','person')]],
  ],
};
steps['hutuo-bridge']=steps['huolu-battle'].filter(row=>row[5]==='hutuo-bridge')
  .map(([id,phase,units,routes,note])=>[id,phase,units,routes,note]);

export const archiveBattleScenes=Object.fromEntries(Object.entries(steps).map(([battlefield,rows])=>[
  battlefield,Object.fromEntries(rows.map(([id,phase,units,routes=[],note,frame])=>[id,{
    battlefield,phase,units,routes:routes.map(r=>r.points),routeSides:routes.map(r=>r.side),archiveMap:true,
    ...(note?{note}:{}),...(frame?{frame}:{}),
  }])),
]));
