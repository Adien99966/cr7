'use strict';
const teams = {
  'sporting-cp':'葡萄牙体育','manchester-united':'曼联','real-madrid':'皇家马德里',
  juventus:'尤文图斯',portugal:'葡萄牙','al-nassr':'利雅得胜利'
};
const tournaments = {
  'primeira-liga':'葡超','copa-de-portugal':'葡萄牙杯','premier-league':'英超',
  'fa-cup':'英格兰足总杯',eurocopa:'欧洲杯','eliminatorias-mundial':'世界杯预选赛',
  'liga-de-campeones-fase-previa':'欧冠资格赛','copa-de-la-liga-inglesa':'英格兰联赛杯',
  amistosos:'国家队友谊赛',mundial:'世界杯','clasificacion-eurocopa':'欧洲杯预选赛',
  'liga-de-campeones':'欧冠','mundial-de-clubes':'世俱杯','la-liga':'西甲',
  'copa-del-rey':'西班牙国王杯','supercopa-de-espana':'西班牙超级杯',
  'supercopa-de-la-uefa':'欧洲超级杯','copa-confederaciones':'联合会杯','serie-a':'意甲',
  'supercopa-de-italia':'意大利超级杯','liga-de-naciones':'欧国联','copa-italia':'意大利杯',
  'liga-europa':'欧联杯','liga-saudi':'沙特职业联赛','campeonato-arabe-de-clubes':'阿拉伯俱乐部冠军杯',
  'liga-de-campeones-afc':'亚冠','copa-del-rey-saudi':'沙特国王杯',
  'supercopa-saudi':'沙特超级杯','liga-de-campeones-afc-two':'亚冠二级联赛'
};
const opponentNames = {
  Moreirense:'莫雷拉人',Arsenal:'阿森纳',Croatia:'克罗地亚',Juventus:'尤文图斯',
  Chelsea:'切尔西',Barcelona:'巴塞罗那','Al-Fayha':'费哈',Getafe:'赫塔费',Parma:'帕尔马',
  Villarreal:'比利亚雷亚尔',Spain:'西班牙',France:'法国',Germany:'德国',Argentina:'阿根廷',
  'Al-Shabab':'利雅得青年','Al-Sadd':'萨德'
};
const categories = {
  club:'俱乐部赛事',national:'国家队赛事',penalty:'点球',open:'运动战（有标注）',
  header:'头球（有标注）',unknown:'进球方式未注明', ...tournaments
};
const isCollection = g => g.video?.kind === '进球合集（未定位）';
const technique = g => ({penal:'点球',juego:'运动战'}[g.play]);
const bodyPart = g => ({cabeza:'头球','pie-derecho':'右脚','pie-izquierdo':'左脚'}[g.body]);
const opponent = g => opponentNames[g.opp] || g.opp;
const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
function matchesCategory(g, value) {
  switch (value) {
    case 'club': return !!g.team && g.team !== 'portugal';
    case 'national': return g.team === 'portugal';
    case 'penalty': return g.play === 'penal';
    case 'open': return g.play === 'juego';
    case 'header': return g.body === 'cabeza';
    case 'unknown': return !!g.date && !g.play && !g.body;
    default: return !value || g.tournament === value;
  }
}
function filterGoals(rows, filters) {
  const query = normalize(filters.q.trim());
  const number = query.match(/^(?:#|第\s*)?(\d{1,4})(?:\s*球)?$/);
  const selected = rows.filter(g => {
    if (filters.team && filters.team !== g.team) return false;
    if (filters.year && g.date?.slice(0,4) !== filters.year) return false;
    if (!matchesCategory(g,filters.category)) return false;
    if (filters.state === 'played' && !g.date) return false;
    if (filters.state === 'future' && g.date) return false;
    if (filters.state === 'video' && !g.video) return false;
    if (filters.state === 'collection' && !isCollection(g)) return false;
    if (filters.state === 'matched' && (!g.video || isCollection(g))) return false;
    if (filters.state === 'missing' && (!g.date || g.video)) return false;
    if (number) return g.n === Number(number[1]);
    const haystack = [g.date,teams[g.team],g.team?.replaceAll('-',' '),g.opp,g.alias,opponent(g),
      tournaments[g.tournament],technique(g),bodyPart(g)].filter(Boolean).join(' ');
    return !query || normalize(haystack).includes(query);
  });
  return filters.order === 'desc' ? selected.reverse() : selected;
}
function archiveRows(goals) {
  const future = Array.from({length:Math.max(0,1000-goals.length)},(_,i)=>({n:goals.length+i+1}));
  return [...goals,...future];
}
function initialize(goals) {
  const get = id => document.getElementById(id);
  if (!Array.isArray(goals) || !goals.length || goals.some((g,i)=>g.n!==i+1)) {
    get('error').hidden=false;
    return;
  }
  const rows = archiveRows(goals);
  const videoCount = goals.filter(g=>g.video).length;
  const collectionCount = goals.filter(isCollection).length;
  get('total').textContent = goals.length;
  get('meter').value = goals.length;
  get('remaining').textContent = '截至 '+goals.at(-1).date+' · '+(goals.length>=1000?'已达成千球':'距离目标 '+(1000-goals.length)+' 球');
  get('coverage').textContent = goals.length+' 条已收录 · '+videoCount+' 球有视频链接（'+collectionCount+' 球为未定位合集）';
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  function external(url, text, cls) {
    const a = el('a',text,cls);
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    return a;
  }
  function card(g) {
    const row = el('article',null,'row');
    const badge = '#'+String(g.n).padStart(3,'0');
    const thumb = g.video ? external(g.video.url,badge,'thumb') : el('div',badge,'thumb');
    thumb.append(el('small',g.video?(isCollection(g)?'▶ 合集':'▶ 视频'):g.date?'进球档案':'待更新'));
    if (g.video) thumb.setAttribute('aria-label','第 '+g.n+' 球 · '+g.video.publisher+' · '+g.video.kind);
    const info = el('div');
    if (!g.date) {
      info.append(el('h3','第 '+g.n+' 球 · 预留档案'),el('p','比赛资料待更新。'));
    } else {
      info.append(el('h3',teams[g.team]+' 对 '+opponent(g)));
      const method = [technique(g),bodyPart(g)].filter(Boolean).join(' · ');
      info.append(el('p',[g.date,tournaments[g.tournament],g.score&&'终场 '+g.score,
        g.minute&&g.minute+'′',method].filter(Boolean).join(' · ')));
      if (g.disputed) info.append(el('p','归属有争议：沙特职业联赛计入，Opta 记作乌龙球。'));
      if (g.video) info.append(external(g.video.url,'观看'+g.video.kind+' ↗ · '+g.video.publisher,'watch'));
      else info.append(el('p','暂无核实视频'));
      if (isCollection(g)) info.append(el('p','此球收录于合集，具体时间点待核实。'));
      const sources = el('details');
      sources.append(el('summary','比赛数据来源'));
      const links = el('ul');
      g.sources.forEach((url,i) => {
        const item = el('li');
        item.append(external(url,'来源 '+(i+1)+' · '+new URL(url).hostname+' ↗'));
        links.append(item);
      });
      sources.append(links);
      info.append(sources);
    }
    row.append(thumb,info);
    return row;
  }
  for (const [id,items] of [
    ['team',Object.entries(teams)],
    ['year',[...new Set(goals.map(g=>g.date.slice(0,4)))].reverse().map(y=>[y,y])],
    ['category',Object.entries(categories)]
  ]) for (const [value,label] of items) get(id).add(new Option(label,value));
  for (const [id,name] of Object.entries(teams)) {
    const tile = el('div',name,'stat');
    tile.append(el('b',String(goals.filter(g=>g.team===id).length)));
    get('totals').append(tile);
  }
  const ids = ['q','team','year','category','state','order'];
  const pageSize = 20;
  let page = 1;
  function render() {
    const filters = Object.fromEntries(ids.map(id=>[id,get(id).value]));
    const found = filterGoals(rows, filters);
    const pages = Math.max(1,Math.ceil(found.length/pageSize));
    page=Math.max(1,Math.min(page,pages));
    get('list').replaceChildren(...found.slice((page-1)*pageSize,page*pageSize).map(card));
    get('results').textContent=found.length?'共 '+found.length+' 条':'没有匹配的档案。';
    get('page').textContent=page+' / '+pages;
    get('prev').disabled=page===1;
    get('next').disabled=page===pages;
  }
  for (const id of ids) get(id).addEventListener('input',()=>{
    if (id==='q' && /^(?:#|第\s*)?(\d{1,4})(?:\s*球)?$/.test(normalize(get('q').value.trim()))) {
      get('state').value='';
    }
    page=1;
    render();
  });
  get('prev').addEventListener('click',()=>{page--;render();get('archive').scrollIntoView();});
  get('next').addEventListener('click',()=>{page++;render();get('archive').scrollIntoView();});
  render();
}
if (typeof document !== 'undefined') initialize(globalThis.CR7_GOALS);
if (typeof module !== 'undefined') module.exports = {filterGoals,archiveRows,teams,tournaments};

