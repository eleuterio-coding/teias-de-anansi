import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SRD} from './reviewed-data.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../'+n,import.meta.url),'utf8'));
test('projection exactly matches separate reviewed source files and fixed checkpoints',()=>{
 const o=read('srd-priority-oracle.json'),b=read('srd-background-consultation-review.json'),bg=read('srd-background-choice.json'),cp=read('srd-priority-checkpoint.json'),v=read('srd-oracles.json');
 assert.equal(SRD.sourceSha256,o.sourceSha256);assert.equal(SRD.sourceSha256,b.sourceSha256);assert.equal(SRD.sourceSha256,cp.sourceSha256);assert.equal(SRD.sourceSha256,v.sourceSha256);
 assert.equal(SRD.attribution,b.attribution);assert.equal(SRD.priorityZipSha256,cp.results.priorityZipSha256);assert.equal(SRD.categoryZipSha256,bg.categoryZipSha256);
 for(const k of ['weapon','armor','gear'])assert.deepEqual(SRD[k],o[k]);
 assert.deepEqual(SRD.classes,o.classes.map(({title,primary,hitDie,saves,subclass})=>({title,primary,hitDie,saves:saves.split(' and '),subclass})));
 assert.deepEqual(SRD.species,o.species.map(([title,size,speed])=>({title,sizes:size.split(' or '),speed})));
 assert.deepEqual(SRD.backgrounds,b.records);assert.deepEqual(SRD.backgroundRule,bg.rule);
 assert.deepEqual(SRD.abilityModifiers,v.cases.filter(x=>x.mechanic==='ability_modifier').map(x=>x.expected));
 assert.deepEqual(SRD.proficiency,v.cases.filter(x=>x.mechanic==='proficiency_bonus').map(x=>x.expected));
 assert.equal(SRD.importAllowed,false);assert.equal(SRD.homologated,false);
});
