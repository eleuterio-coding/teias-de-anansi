import {SRD} from './reviewed-data.mjs';
const ATTR=['Strength','Dexterity','Constitution','Intelligence','Wisdom','Charisma'];
const req=(v,m)=>{if(!v)throw Error(m)};
const int=(v,min,max)=>{req(Number.isSafeInteger(v)&&v>=min&&v<=max,'integer outside scope');return v};
const bool=v=>{req(typeof v==='boolean','explicit boolean required');return v};
const exact=(x,keys)=>{req(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...keys].sort().join('|'),'unsupported or missing fields');return x};
const pick=(rows,title)=>{const v=rows.find(x=>x.title===title);req(v,'unreviewed identity');return v};
const clone=x=>JSON.parse(JSON.stringify(x));
export const reviewed=SRD;
export function modifier(score){return SRD.abilityModifiers[int(score,1,30)-1]}
export function proficiency(level){return SRD.proficiency[int(level,1,20)-1]}
export function houseLayer(notes=[]){
 req(Array.isArray(notes)&&notes.length<=50,'house notes');
 return {profile:'house-notes-only',applied:false,rules:notes.map(r=>{exact(r,['id','text']);req(typeof r.id==='string'&&r.id.length>0&&r.id.length<=80&&typeof r.text==='string'&&r.text.length>0&&r.text.length<=1000,'house note');return clone(r)})}
}
export function createPreview(input,houseNotes=[]){
 exact(input,['name','className','level','species','size','background','baseScores','increases']);
 req(typeof input.name==='string'&&input.name.trim()&&input.name.length<=100,'name');
 const c=pick(SRD.classes,input.className),s=pick(SRD.species,input.species),b=pick(SRD.backgrounds,input.background);
 req(s.sizes.includes(input.size),'size choice');exact(input.baseScores,ATTR);exact(input.increases,b.eligible);
 const increase=Object.values(input.increases).map(v=>int(v,0,2)).sort((a,b)=>a-b);
 req(SRD.backgroundRule.allowedIncreaseMultisets.some(v=>v.join()===increase.join()),'background distribution');
 const level=int(input.level,1,20),pb=proficiency(level),scores={},mods={},saves={};
 for(const k of ATTR){scores[k]=int(int(input.baseScores[k],1,20)+(input.increases[k]??0),1,SRD.backgroundRule.cap);mods[k]=modifier(scores[k]);saves[k]=mods[k]+(c.saves.includes(k)?pb:0)}
 return {format:'srd-character-preview/0.1',sourceSha256:SRD.sourceSha256,official:{name:input.name.trim(),className:c.title,level,species:s.title,size:input.size,baseSpeed:s.speed,background:b.title,scores,mods,proficiency:pb,baseSavingThrows:saves,backgroundSkills:clone(b.skills),originFeat:clone(b.feat),hitDie:c.hitDie,subclassIdentity:c.subclass},house:houseLayer(houseNotes),pending:['ability-generation-method','class-and-species-effects','feat-effects','full-skill-and-equipment-proficiencies','hp-and-level-up-effects','subclass-eligibility','multiclassing','full-sheet-validation'],complete:false,importAllowed:false}
}
export function armorComponent(name,dex,str,trained,shield,shieldTrained){
 int(dex,-5,10);int(str,1,30);bool(trained);bool(shield);bool(shieldTrained);
 const f=pick(SRD.armor,name).fields,m=/^(\d+)(?: \+ Dex modifier(?: \(max (\d+)\))?)?$/.exec(f.ac);req(m,'base armor required');
 const base=Number(m[1]),dexApplied=f.ac.includes('Dex')?(m[2]?Math.min(dex,Number(m[2])):dex):0;
 const threshold=f.strength==='-'?0:Number(f.strength.split(' ')[1]);
 return {ac:base+dexApplied+(shield&&shieldTrained?2:0),speedPenalty:str<threshold?10:0,stealthDisadvantage:f.stealth==='Disadvantage',strDexTestsDisadvantage:!trained,canCast:trained,scope:'base-armor-only'}
}
export function weaponComponent(name,mode,ability,str,dex,pb,proficient){
 int(str,-5,10);int(dex,-5,10);int(pb,2,6);bool(proficient);
 const f=pick(SRD.weapon,name).fields,melee=f.group.includes('Melee'),finesse=f.properties.includes('Finesse'),thrown=f.properties.includes('Thrown');
 req((mode==='melee'&&melee)||(mode==='ranged'&&(!melee||thrown)),'unsupported attack mode');
 req((finesse&&['Strength','Dexterity'].includes(ability))||(!finesse&&ability===(melee?'Strength':'Dexterity')),'unsupported attack ability');
 const mod=ability==='Strength'?str:dex;
 return {name,mode,ability,attack:mod+(proficient?pb:0),damageModifier:mod,baseDamage:f.damage,properties:f.properties,masteryLabel:f.mastery,scope:'ordinary-bonus-only',pending:['range-and-ammunition','heavy-restriction','versatile-damage','mastery-and-feat-effects','damage-resolution']}
}
// Recompute from inputs; no trust in serialized derived preview. Manual HP/order/proficiencies are explicitly external facts.
export function combatSnapshot(input,combat,houseNotes=[]){
 const p=createPreview(input,houseNotes);req(p.house.rules.length===0,'house rules require separate manual adjudication; no automatic combat transfer');
 exact(combat,['maxHP','currentHP','initiativeOrder','armor','armorTrained','shield','shieldTrained','weapons']);
 int(combat.maxHP,1,999999);int(combat.currentHP,0,combat.maxHP);int(combat.initiativeOrder,-999,999);
 req(Array.isArray(combat.weapons)&&combat.weapons.length<=30,'weapon list');
 const o=p.official,a=armorComponent(combat.armor,o.mods.Dexterity,o.scores.Strength,combat.armorTrained,combat.shield,combat.shieldTrained);
 const attacks=combat.weapons.map(w=>{exact(w,['name','mode','ability','proficient']);return weaponComponent(w.name,w.mode,w.ability,o.mods.Strength,o.mods.Dexterity,o.proficiency,w.proficient)});
 return {format:'srd-combat-snapshot/0.1',sourceSha256:SRD.sourceSha256,official:{character:o,armor:a,armorTitle:combat.armor,attacks,baseInitiativeBonus:o.mods.Dexterity},manual:{maxHP:combat.maxHP,currentHP:combat.currentHP,initiativeOrder:combat.initiativeOrder,armorTrained:combat.armorTrained,shield:combat.shield,shieldTrained:combat.shieldTrained,weaponProficiency:combat.weapons.map(w=>w.proficient)},house:p.house,pending:[...p.pending,'initiative-feat-effects','attack-resolution','final-speed-and-ac-effects'],complete:false,importAllowed:false}
}
export function requestOperation(operation){req(['preview','base-combat-snapshot'].includes(operation),'operation blocked: pending rule or production action');return operation}
