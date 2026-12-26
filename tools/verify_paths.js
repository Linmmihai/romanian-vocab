const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
require('../taxonomy.js');
const taxonomy=globalThis.RomanianVocabTaxonomy;
const {words}=require('../data/vocab.json');
const rows=require('../data/situations.json');
const scope={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','paths.js'),'utf8'),scope);
const extra=scope.expandSituations(rows);
const all=[...words,...extra];
assert.equal(all.length,6109);
assert.equal(new Set(all.map(w=>w.id)).size,all.length);
assert.equal(new Set(all.map(w=>taxonomy.normalizedWordKey(w.ro))).size,all.length);
for(const w of extra) {
  assert(w.ro && w.zh && !/[\u3400-\u9fff]/.test(w.ro));
  assert(!taxonomy.looksLikeTemplateWord(w));
  assert(!taxonomy.wordMatchesLearningCollection(w,'news_core'));
  assert(!taxonomy.wordMatchesLearningCollection(w,'scenario_phrasebook'));
  const beginner=w.grammar_data.path==='a1';
  assert.equal(taxonomy.wordMatchesLearningCollection(w,'path_a1'),beginner);
  assert.equal(taxonomy.wordMatchesLearningCollection(w,'path_c1'),!beginner);
  const {usage_note,focus}=w.grammar_data;
  assert(usage_note && /[一-龥]/u.test(usage_note),w.ro);
  if (focus) assert(w.ro.includes(focus) && focus!==w.ro.replace(/[.!?,]+$/,''),w.ro);
  assert(!usage_note.includes(w.ro),w.ro);
  if(scope.pathModel(w)) assert.notEqual(scope.pathModel(w)[0],w.ro);
}
assert.equal(new Set(extra.map(w=>w.grammar_data.usage_note)).size,extra.length);
const {examples}=require('../data/examples.json');
for(const w of words) {
  const focus=w.grammar_data.example_focus;
  assert(focus && w.example_ro.includes(focus),w.ro);
  assert(!/^(mă|te|se|ne|vă)$/iu.test(focus) || w.part_of_speech!=='verb',w.ro);
  const [sample]=examples[w.ro.toLocaleLowerCase('ro')];
  assert.equal(sample.focus,focus,w.ro);
  assert.equal(sample.ro,w.example_ro,w.ro);
  assert.equal(sample.zh,w.example_zh,w.ro);
}
const output=scope.mixPathTiers([Array(14).fill('core'),Array(4).fill('weak'),Array(2).fill('challenge')]);
assert.equal(output.slice(0,10).filter(t=>t==='weak').length,2);
assert.equal(output.slice(0,10).filter(t=>t==='challenge').length,1);
assert.equal(scope.mixPathTiers([[],[],[1,2,3]]).join(','),'1,2,3');
console.log('Verified distinct path ids, texts, target forms, usage notes and scoped practice mix.');
