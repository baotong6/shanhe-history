// Each row: first event, place, side, supported state, optional label.
// A later row at the same place supersedes the earlier one. A position
// labelled "活动" indicates a force in the area, not occupation.
// "争夺" indicates competing forces or active siege at the named place.
const s='song', j='jin', q='qi', x='xia', l='liao', m='mongol', r='rebel', g='goryeo';
const held='据守', active='活动', contested='争夺';
export const situationPalette={
  song:['宋','#ff7068'],jin:['金','#d49aff'],qi:['齐','#55d7c3'],xia:['西夏','#ffd447'],
  liao:['西辽','#53b9ff'],mongol:['蒙兀','#ff983d'],goryeo:['高丽','#8dd678'],
  rebel:['地方武装','#e7be75'],contested:['争夺','#f6df92'],
};

export const archiveSituations = {
  'huai-overview': [
    [63,'bagong',s,held],[63,'xiacai',s,contested],[63,'shouchun',j,active],
    [146,'xiacai',s,held],[167,'mengcheng',j,active],[172,'jinan',j,held],
  ],
  'plains-overview': [
    [229,'cai-ruyang',j,contested],[245,'shanzhou',s,held],[558,'nanyang',s,contested],
    [713,'nanyang',s,held],[771,'yingchang',s,active],[835,'luoyang',j,contested],
    [846,'huazhou',s,held],[863,'heyin',s,active],
  ],
  'yellow-overview': [
    [1060,'pingyin',s,contested],[1060,'jinan',q,held],[1081,'wushan-market',q,active],
    [1184,'puyang-harbor',j,contested],[1192,'puyang-harbor',s,active,'宋军击破水寨后收兵'],
    [1667,'zichuan',q,contested],[1681,'zichuan',s,held],[1689,'jinan',s,held],
  ],
  'guanxi-overview': [
    [1249,'yanfu-front',j,active],[1249,'changan',s,held],[1251,'kaolao',j,contested],
    [1290,'fangzhou',s,contested],[1309,'fangzhou',s,held],[1346,'beiluo-camp',j,active],
    [1356,'jinlishan-camp',j,active],[1384,'yaoshan',s,active],[1392,'fangzhou',s,held],
  ],
  'pacification-overview': [
    [885,'jiangning',r,held],[885,'jiangnan-mutiny',s,active],[934,'jiangning',s,held],
    [1426,'jiangling',s,active],[1430,'huarong',s,active],[1430,'dongting',r,active],
    [1486,'yuanjiang',s,held],[1486,'dongting',s,active],[1617,'xingguo',r,contested],
    [1625,'xingguo',s,held],[2292,'qianzhou',s,active,'虔州南部平叛（地点范围待考）'],
  ],
  'northern-war': [
    [2326,'bian',s,held],[2326,'daming',j,held],[2326,'taiyuan',j,held],
    [2326,'zhending',j,held],[2326,'yanjing',j,held],[2345,'pujin',s,held],
    [2404,'daming',s,contested,'大名府双城分守'],[2451,'linfen',s,active],
    [2483,'daming',s,contested,'元城破口'],[2484,'taiyuan',s,contested,'太原破口'],
    [2485,'taiyuan',s,held],[2486,'daming',s,held],[2500,'v6-huolu',s,contested],
    [2508,'v6-huolu',s,active,'获鹿决战后金军溃退'],[2513,'zhending',s,held],
    [2532,'yanjing',s,held],[2533,'v6-posu',g,active],
    [2537,'v6-huangshui',j,contested,'流亡营地遇袭，来骑身份有争议'],[2542,'v6-juhua',s,active,'菊花岛议约'],
  ],
  'huai-front': [
    [63,'xiacai',s,contested],[63,'bagong',s,held],[77,'shouchun',j,active],
    [146,'xiacai',s,held],[167,'mengcheng',j,active],
  ],
  'liangshan-raid': [
    [121,'liangshan',s,contested,'缩头滩：岳飞诱敌入滩'],
    [122,'liangshan',s,contested,'缩头滩：张荣舟师现身'],[124,'liangshan',s,active,'缩头滩：宋军获捷'],
  ],
  'cai-defense': [
    [229,'cai-ruyang',j,contested,'金军先锋抵西岸，蔡州城外受压'],
    [232,'cai-ruyang',s,contested,'翟冲义军抵城北'],[239,'cai-ruyang',s,active,'翟彪部击退耶律马五（战报）'],
  ],
  'nanyang-defense': [
    [558,'nanyang',s,held],[558,'nanyang-citygate-unknown',j,active],
    [580,'nanyang-north-inner-moat',s,contested],[608,'nanyang-north-passages',j,contested],
    [636,'nanyang-south-contact',s,active],[713,'nanyang-north-wall',s,active,'赵玖登北城观金军退走'],
    [726,'nanyang-east-camp',j,held],
  ],
  'central-counterattack': [
    [742,'jin-hq',j,held],[771,'jin-hq',s,active,'长社金军败退'],[817,'wuyang-li-north',s,contested],
    [824,'ru-reserve',s,active,'焚阵后撤'],[835,'luoyang',j,contested],[840,'changquan-ferry',j,active],
  ],
  'shanzhou-defense': [
    [245,'shanzhou',s,held],[354,'anyi',s,held],[356,'wenxi',s,held],
    [495,'jiezhou',s,contested],[842,'zhongtiaoshan',j,active],[843,'luoyang',s,active,'调整黄河防线'],
  ],
  'dongping-defense': [
    [1060,'pingyin',s,contested],[1067,'wushan-market',q,active],
    [1075,'wushan-camp',s,held],[1093,'pingyin-plain',s,contested],[1104,'pingyin-yue-camp',s,contested],
  ],
  'xiaowusao-defense': [
    [1184,'puyang-harbor',j,contested],[1186,'puyang-harbor',s,contested,'宋军封堵并夹击水寨'],
    [1188,'puyang-eastlevee',s,active],[1192,'puyang-harbor',s,active,'宋军击破水寨后收兵'],
  ],
  'yanfu-fighting': [
    [1249,'yanfu-front',j,active],[1250,'diaoyin-pass',s,contested],[1251,'kaolao',j,contested],
    [1252,'fangzhou',s,held],[1256,'qingzhou-shaan',s,active],
  ],
  'fangzhou-fighting': [
    [1290,'fangzhou-slope',s,contested],[1293,'beiluo-camp',j,active],
    [1298,'fangzhou-huagou',j,active],[1309,'fangzhou-slope',s,held,'坊州守军获捷'],
  ],
  'yaoshan-battle': [
    [1338,'yaoshan',s,active],[1356,'jinlishan-camp',j,held],[1363,'yaoshan-marsh',s,contested],
    [1384,'yaoshan-gate',s,active],[1392,'fangzhou',s,held],
  ],
  'daming-campaign': [
    [2404,'v5-daming-city',s,held],[2404,'v5-yuancheng',j,held],[2415,'v5-daming-south-crossing',s,active],
    [2422,'v5-yuancheng-north',s,contested,'馆陶援军冲击北垒'],[2441,'v5-daming-west-front',s,contested],
    [2445,'v5-daming-east-front',s,active,'东线宋军反击'],[2486,'v5-yuancheng',s,held],
  ],
  'hedong-campaign': [
    [2345,'v5-hezhong-pujin-east',s,held],[2345,'v5-hedong-city',j,held],
    [2358,'v5-xileng',s,contested],[2358,'v5-tieling',s,held],[2358,'v5-huishui-jin-camp',j,active],
    [2389,'v5-hedong-city',s,held],[2395,'v5-quwo',s,active],
    [2451,'linfen',s,active],[2463,'taiyuan',j,contested],[2485,'taiyuan',s,held],
  ],
  'huolu-campaign': [
    [2495,'v6-shouyang',s,active],[2497,'v6-jingxing',s,active],[2500,'v6-huolu',s,contested],
    [2500,'zhending',j,held],[2508,'v6-huolu',s,active,'高地与东线合势'],[2511,'v6-hutuo-bridge',s,held],
    [2513,'zhending',s,held],
  ],
  'yanjing-campaign': [
    [2532,'yanjing',s,held],
    [2537,'v6-huangshui',j,contested,'金廷流亡营地遇袭'],
    [2542,'v6-juhua',s,active,'菊花岛议约'],
  ],
  'jiangning-campaign': [
    [885,'jiangning-city',r,held],[885,'jiangnan-mutiny',s,active],[932,'jiangning-shibu',s,contested],
    [933,'jiangning-zhongshan',s,active],[934,'jiangning-city',s,held],[935,'jiangning-niutou',s,active],
  ],
  'dongting-campaign': [
    [1426,'jiangling',s,held],[1426,'dongting',r,active],[1430,'huarong',s,active],
    [1486,'yuanjiang',s,held],[1488,'dongting',s,active,'洞庭平叛后议善后'],
  ],
  'ganzhou-south': [[2292,'qianzhou',s,active,'虔州南部平叛，战场未详']],
  'jiangxi-campaign': [
    [1617,'xingguo',r,active],[1617,'xingguo-redhill',s,contested],[1622,'xingguo-west',s,active],
    [1623,'xingguo-ferry',s,active,'临江受降'],[1625,'xingguo-gushidong',s,held],[1625,'xingguo',s,active],
  ],
  'zichuan-campaign': [
    [1667,'zichuan',q,held],[1667,'zichuan-east',s,contested],[1673,'zichuan-north',s,contested],
    [1677,'zichuan-south',s,active],[1681,'zichuan',s,held],
  ],
  'xia-war': [
    [1849,'fangzhou',s,active],[1849,'xingqing',x,held],[1849,'lingzhou',x,held],
    [1849,'yanzhou-xia',x,held],[1849,'datong',j,held],
    [1872,'shazhou-dunhuang',l,active],[1911,'xingqing',s,held],
    [1956,'houtao',l,active],[1956,'mongol-steppe',m,active],[1957,'dongsheng',j,active],
    [2000,'lingzhou',s,held],[2023,'song-houtao-camp',s,held],[2055,'jinhe-lake',l,active,'宋辽等方会盟'],
  ],
  'xia-xingling': [
    [1869,'zhongan',s,active],[1869,'xingqing',x,held],[1869,'lingzhou',x,held],
    [1886,'xiakou',s,held],[1906,'xingqing-south-river',s,active],[1911,'xingqing',s,held],
    [1976,'lingzhou',x,contested],[2000,'lingzhou',s,held],
  ],
  'xia-hengshan': [
    [1841,'baoanjun',s,held],[1841,'yanzhou-xia',x,held],[1841,'hongzhou-xia',x,held],
    [1927,'yanan',s,active],[1936,'tiemenguan',x,active],[1941,'yanzhou-xia',x,contested],
    [1944,'hongzhou-xia',s,held],[1952,'yanzhou-xia',s,contested],
  ],
  'xia-hexi': [
    [1871,'shazhou-dunhuang',l,active],[1919,'jisang',l,contested,'济桑交战，来自事后军报'],
    [1931,'helanshan',l,active],[1956,'houtao',l,active,'西辽前锋与蒙兀诸部会师'],
    [1956,'houtao-fork',m,active],[2067,'helan-farewell',l,active,'宋辽贺兰山下送别'],
  ],
  'xia-hetao': [
    [1930,'shizhou-jin',j,active],[1957,'dongsheng',j,active],[2012,'keyimen',s,active],
    [2014,'wulahai',l,held],[2016,'houtao-fork',s,active],[2023,'song-houtao-camp',s,held],
    [2023,'kiyat-camp',m,held],[2037,'datong',j,held],[2055,'jinhe-lake',l,active,'宋辽等方会盟'],
  ],
};
