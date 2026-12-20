const assert = require('node:assert/strict');
const test = require('node:test');
require('./goals.js');
const {filterGoals, archiveRows, teams, tournaments} = require('./app.js');
const goals = globalThis.CR7_GOALS;
const rows = archiveRows(goals);
const select = overrides => filterGoals(rows,{q:'',team:'',year:'',category:'',state:'played',order:'desc',...overrides});

test('991 dated records with complete sequence, sources, and six consistent team totals',()=>{
  assert.deepEqual(goals.map(g=>g.n),Array.from({length:991},(_,i)=>i+1));
  for(const g of goals) {
    assert.match(g.date,/^\d{4}-\d\d-\d\d$/);
    assert.ok(teams[g.team] && tournaments[g.tournament] && g.opp && g.score);
    assert.ok(g.sources.length && g.sources.every(url=>new URL(url).protocol==='https:'));
  }
  assert.deepEqual(Object.keys(teams).map(team=>select({team}).length),[5,145,450,101,146,144]);
  assert.equal(goals.at(-1).date,'2026-12-16');
});
test('supports Chinese and Latin text, goal numbers, date and combined filters',()=>{
  assert.deepEqual(select({q:'第 ９００ 球'}).map(g=>g.n),[900]);
  assert.deepEqual(select({q:'费哈',year:'2026',team:'al-nassr',category:'liga-saudi'}).slice(0,2).map(g=>g.n),[991,990]);
  assert.deepEqual(select({q:'Croatia',team:'portugal',year:'2024',category:'national'}).map(g=>g.n),[900]);
  assert.deepEqual(select({q:'2002-10-07',order:'asc'}).map(g=>g.n),[1,2]);
  assert.equal(select({category:'penalty'}).length,184);
  assert.equal(select({q:'###'}).length,0);
});
test('reserves 992–1000 and separates verified link targets from missing videos',()=>{
  assert.deepEqual(select({state:'future',order:'asc'}).map(g=>g.n),[992,993,994,995,996,997,998,999,1000]);
  const videos = select({state:'video'});
  const collections = select({state:'collection'});
  const matched = select({state:'matched'});
  assert.equal(videos.length, collections.length + matched.length);
  assert.equal(videos.length + select({state:'missing'}).length, 991);
  assert.ok(videos.length >= 863);
  assert.ok(collections.some(g=>g.team==='real-madrid'));
  assert.ok(matched.some(g=>g.n===900));
  for(const {video} of videos) {
    const url=new URL(video.url);
    assert.equal(url.protocol,'https:');
    assert.ok(!/\/results|\/search/.test(url.pathname));
    assert.ok(video.publisher && video.kind);
  }
  assert.equal(goals[981].disputed,true);
});
