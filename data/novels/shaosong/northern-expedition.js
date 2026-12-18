// Event numbers are stable Shaosong IDs. Strategic points are regional
// reading anchors, and the local frame uses relative positions from the novel.
const song = '#FF5555';
const places = {
  bian: [34.8, 114.31, '东京'],
  daming: [36.29, 115.18, '大名府'],
  pujin: [34.83, 110.24, '蒲津'],
  linfen: [36.08, 111.52, '临汾'],
  taiyuan: [37.87, 112.55, '太原'],
  huolu: [38.08, 114.05, '获鹿一带'],
  zhending: [38.15, 114.57, '真定'],
  yanjing: [39.9, 116.4, '燕京'],
  juhua: [40.48, 120.81, '菊花岛'],
};
const track = (label, stops) => ({
  label, side: 'song', stops: stops.map(([event, place]) => ({event, point: places[place].slice(0, 2)}))
});

export const northernBattlefields = {
  'northern-war': {
    name: '北伐灭金 · 战略总图',
    campaign: '北伐灭金',
    war: true,
    geographic: true,
    overview: true,
    legend: [['宋', song]],
    bounds: [[34.2, 109.65], [41.05, 121.4]],
    places: ['shaosong-v5-zilugao', 'shaosong-daming', 'shaosong-pujin-west',
      'shaosong-linfen', 'shaosong-taiyuan', 'shaosong-v6-huolu', 'shaosong-zhending',
      'shaosong-yanjing', 'shaosong-v6-juhua'],
    geoNodes: Object.values(places).map(([lat, lon, label]) => ({point: [lat, lon], label})),
    tracks: [
      track('河北一路', [[2326, 'bian'], [2404, 'daming']]),
      track('河东一路', [[2345, 'pujin'], [2451, 'linfen'], [2484, 'taiyuan']]),
      track('出井陉向河北', [[2497, 'taiyuan'], [2500, 'huolu'], [2513, 'zhending']]),
      track('接管燕京与北疆议约', [[2513, 'zhending'], [2532, 'yanjing'], [2542, 'juhua']]),
    ],
  },
  'northern-daming': {
    name: '大名府—元城战场',
    campaign: '北伐灭金',
    anchor: {lat: 36.29, lon: 115.18},
    widthKm: 31,
    origin: [170, 95],
    background: 'daming-battle.svg',
    places: ['shaosong-daming', 'shaosong-v5-daming-city', 'shaosong-v5-yuancheng',
      'shaosong-v5-daming-yuan-river', 'shaosong-v5-daming-old-town', 'shaosong-v5-yuancheng-north',
      'shaosong-v5-yongji-west-bridge', 'shaosong-v5-daming-south-crossing',
      'shaosong-v5-daming-west-front', 'shaosong-v5-daming-east-front', 'shaosong-v5-yuancheng-north-breach'],
    nodes: [[123, 92, '元城'], [213, 92, '大名城'], [168, 110, '两城间河道'],
      [287, 72, '故城镇'], [72, 94, '永济渠西桥头'], [170, 150, '城南渡河区']],
  },
};

const strategicPhases = {
  '两路北伐': [2326, 2337, 2341, 2345],
  '河北围元城与河东北进': [2404, 2422, 2445, 2451],
  '除夕两线破城': [2483, 2484, 2485, 2486],
  '出井陉与获鹿决战': [2497, 2500, 2508, 2511, 2513],
  '燕京接管与塞外追击': [2532, 2533, 2535, 2537],
  '菊花岛议约': [2542],
};
const mapScenes = (battlefield, phases) => Object.fromEntries(
  Object.entries(phases).flatMap(([phase, ids]) => ids.map(id => [id, {battlefield, phase}]))
);
const local = mapScenes('northern-daming', {
  '双城对峙与水军换道': [2404, 2410, 2413, 2415],
  '北垒拒援与合围': [2416, 2421, 2422, 2426, 2427],
  '封冻后的东西两线': [2441, 2443, 2444, 2445],
  '除夕破城': [2478, 2481, 2483, 2486],
});

const unit = (x, y, label, side, kind) => ({x, y, label, side, kind});
const s = (x, y, label, kind = 'troops') => unit(x, y, label, 'song', kind);
const j = (x, y, label, kind = 'troops') => unit(x, y, label, 'jin', kind);
function stage(id, units, routes = [], routeSides = []) {
  Object.assign(local[id], {units, routes, routeSides});
}
stage(2404, [s(195, 83, '岳飞', 'person'), j(140, 89, '元城东港砲位', 'artillery')]);
stage(2410, [s(283, 86, '张荣、王贵转船', 'ship')], [[[298, 104], [280, 106], [249, 119], [172, 119]]], ['song']);
stage(2413, [s(172, 107, '萧恩水军', 'ship'), j(140, 89, '元城东港砲位', 'artillery')], [[[173, 130], [172, 107]]], ['song']);
stage(2415, [s(151, 148, '田师中、张子盖'), s(170, 150, '南线浮桥', 'bridge')], [[[207, 135], [175, 149], [144, 146]]], ['song']);
stage(2416, [s(124, 56, '宋军北垒', 'camp'), s(170, 74, '换道轮船', 'ship')]);
stage(2421, [s(72, 94, '背嵬军守桥头'), j(109, 102, '元城西门守军')]);
stage(2422, [s(124, 56, '岳飞与北垒守军'), j(117, 30, '馆陶来援 · 阿里部')], [[[135, 14], [120, 35], [122, 51]]], ['jin']);
stage(2426, [s(165, 49, '张荣水军', 'ship'), j(92, 48, '阿里部断后')], [[[167, 107], [165, 49]], [[112, 52], [82, 40]]], ['song', 'jin']);
stage(2427, [s(124, 56, '外层北垒', 'camp'), s(106, 118, '围城营垒', 'camp'), j(127, 93, '元城守军')]);
stage(2441, [j(30, 120, '西线金军'), s(78, 124, '宋军西南营垒', 'camp')], [[[31, 120], [54, 118], [76, 124]]], ['jin']);
stage(2443, [j(251, 74, '王伯龙骑军', 'cavalry'), s(220, 49, '田师中后卫')], [[[312, 64], [251, 74], [224, 52]]], ['jin']);
stage(2444, [s(224, 54, '张子盖与田师中'), s(248, 105, '张宪骑军', 'cavalry'), j(269, 62, '王伯龙部')], [[[248, 105], [254, 79], [269, 62]]], ['song']);
stage(2445, [s(283, 63, '岳云、杨再兴、郭进', 'cavalry'), j(311, 54, '王伯龙退兵', 'cavalry')], [[[255, 74], [281, 65], [311, 54]]], ['song']);
stage(2478, [j(133, 142, '金军试图截水'), s(167, 97, '宋军水军', 'ship')]);
stage(2481, [s(124, 49, '宋军攻城'), s(170, 87, '宋军水军', 'ship'), j(124, 91, '高景山守军')]);
stage(2483, [s(122, 45, '宋军', 'troops'), unit(124, 72, '元城北门破口', 'neutral', 'fire')]);
stage(2486, [s(124, 85, '岳飞部由缺口入城')], [[[122, 46], [124, 72], [124, 85]]], ['song']);

export const northernScenes = {
  'northern-war': mapScenes('northern-war', strategicPhases),
  'northern-daming': local,
};
