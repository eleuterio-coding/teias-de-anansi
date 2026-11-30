// This component is mounted only by the isolated staging build inside the real protected Hub route.
import {reviewed,createPreview} from '../library-operational/functional/functional.mjs';
import {addExperimentalCharacter,changeExperimentalCombat} from '../extractor-pinned/adapters/srd521/functional/organizer-adapter.mjs';
import {S} from '../extractor-pinned/organizador-combate/src/schema.js';
const attrs=['Strength','Dexterity','Constitution','Intelligence','Wisdom','Charisma'];
const pt=['Força','Destreza','Constituição','Inteligência','Sabedoria','Carisma'];
const labels={classes:'Classes',species:'Espécies',backgrounds:'Antecedentes',weapon:'Armas',armor:'Armaduras',gear:'Equipamentos'};
const blank=()=>({name:'',className:'',level:'',species:'',size:'',background:'',baseScores:Object.fromEntries(attrs.map(k=>[k,''])),increases:{}});
const blankCombat=()=>({maxHP:'',currentHP:'',initiativeOrder:'',armor:'',armorTrained:'',shield:'',shieldTrained:'',weapons:[]});
const signed=n=>n>=0?'+'+n:String(n);
const numeric=v=>{if(typeof v!=='string'||!/^-?\d+$/.test(v))throw Error('Preencha os números inteiros explicitamente.');return Number(v)};
const yes=v=>{if(!['yes','no'].includes(v))throw Error('Informe o treinamento ou escolha manual.');return v==='yes'};
const titles=xs=>xs.map(x=>x.title);
const clean=(x)=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,numeric(v)]));
const pendingText='Prévia parcial: efeitos de classe, espécie, talentos, maestrias, magias, progressão completa e validação integral não estão liberados.';
export function makeExperimentalPage(R){
 const h=R.createElement,button=(label,onClick,disabled=false,primary=false)=>h('button',{type:'button',className:'ds-button '+(primary?'ds-button--primary':'ds-button--secondary'),onClick,disabled},label);
 const panel=(title,...children)=>h('section',{className:'hub-panel hub-section'},h('h2',null,title),...children);
 const grid=(...children)=>h('div',{className:'hub-library-filters'},...children);
 const field=(label,node)=>h('label',{key:label},label,node);
 const select=(label,value,set,opts)=>field(label,h('select',{'aria-label':label,value,onChange:e=>set(e.target.value)},h('option',{value:''},'Selecione'),...opts.map(v=>h('option',{key:typeof v==='string'?v:v[0],value:typeof v==='string'?v:v[0]},typeof v==='string'?v:v[1]))));
 const input=(label,value,set,type='text',extra={})=>field(label,h('input',{'aria-label':label,type,value,onChange:e=>set(e.target.value),...extra}));
 const bool=(label,value,set)=>select(label,value,set,[['yes','Sim'],['no','Não']]);
 const table=(caption,headers,rows)=>h('div',{className:'ds-table-scroll',tabIndex:0},h('table',{className:'ds-data-table'},h('caption',null,caption),h('thead',null,h('tr',null,...headers.map(x=>h('th',{key:x,scope:'col'},x)))),h('tbody',null,...rows.map((row,i)=>h('tr',{key:i},...row.map((x,j)=>h('td',{key:j},x)))))));
 const errorText=e=>'Não foi possível concluir: '+e.message;
 return function ExperimentalPage(){
  const [tab,setTab]=R.useState('library'),[category,setCategory]=R.useState('classes'),[query,setQuery]=R.useState('');
  const [draft,setDraft]=R.useState(blank),[combat,setCombat]=R.useState(blankCombat),[preview,setPreview]=R.useState(null),[err,setErr]=R.useState(''),[notice,setNotice]=R.useState('');
  const [note,setNote]=R.useState(''),[state,setState]=R.useState(()=>S.fresh()),[target,setTarget]=R.useState(''),[damage,setDamage]=R.useState('');
  const notes=note.trim()?[{id:'session-note',text:note.trim()}]:[];
  const navigate=t=>{setTab(t);setErr('');setNotice('')};
  const run=fn=>{setErr('');setNotice('');try{fn()}catch(e){setErr(errorText(e))}};
  const update=(k,v)=>{setPreview(null);setDraft(d=>({...d,[k]:v,...(k==='species'?{size:''}:k==='background'?{increases:{}}:{})}))};
  const updScore=(k,v)=>{setPreview(null);setDraft(d=>({...d,baseScores:{...d.baseScores,[k]:v}}))};
  const updIncrease=(k,v)=>{setPreview(null);setDraft(d=>({...d,increases:{...d.increases,[k]:v}}))};
  const changeCombat=(k,v)=>setCombat(c=>({...c,[k]:v,...(k==='shield'?{shieldTrained:''}:{})}));
  const changeWeapon=(i,k,v)=>setCombat(c=>({...c,weapons:c.weapons.map((w,j)=>i===j?{...w,[k]:v,...(k==='name'?{mode:'',ability:'',proficient:''}:{})}:w)}));
  const formInput=()=>({...draft,level:numeric(draft.level),baseScores:clean(draft.baseScores),increases:clean(draft.increases)});
  const manualInput=()=>({...combat,maxHP:numeric(combat.maxHP),currentHP:numeric(combat.currentHP),initiativeOrder:numeric(combat.initiativeOrder),armorTrained:yes(combat.armorTrained),shield:yes(combat.shield),shieldTrained:combat.shield==='yes'?yes(combat.shieldTrained):false,weapons:combat.weapons.map(w=>({...w,proficient:yes(w.proficient)}))});
  const species=reviewed.species.find(s=>s.title===draft.species),background=reviewed.backgrounds.find(b=>b.title===draft.background);
  const libraryRows=reviewed[category].filter(r=>r.title.toLowerCase().includes(query.toLowerCase()));
  const librarySummary=r=>r.fields?Object.entries(r.fields).map(([k,v])=>k+': '+v).join(' · '):category==='classes'?'Dado de vida: d'+r.hitDie+' · Salvaguardas: '+r.saves.join(', '):category==='species'?r.sizes.join(' / ')+' · '+r.speed+' pés':'Perícias: '+r.skills.join(', ')+' · Talento: '+r.feat.title;
  const useRecord=r=>{if(category==='classes')update('className',r.title);if(category==='species')update('species',r.title);if(category==='backgrounds')update('background',r.title);navigate('creation')};
  const showPreview=()=>run(()=>{setPreview(null);const p=createPreview(formInput(),notes);setPreview(p);setNotice('Prévia parcial calculada. Nenhuma ficha salva.')});
  const transfer=()=>run(()=>{if(!preview)throw Error('Valide a prévia atual primeiro.');const r=addExperimentalCharacter(state,formInput(),manualInput(),notes);setState(r.state);setTarget(String(r.unitId));navigate('organizer');setNotice('Combatente adicionado somente à memória da sessão.')});
  const act=(type)=>run(()=>{if(notes.length&&type==='start')throw Error('Regras da Casa requerem adjudicação separada.');setState(changeExperimentalCombat(state,type==='damage'?{type,id:numeric(target),amount:numeric(damage)}:{type}));if(type==='damage')setDamage('')});
  const tabs=[['library','Biblioteca revisada'],['creation','Criação de personagem'],['house','Regras da Casa'],['prepare','Preparar combate'],['organizer','Organizador experimental']];
  return h('section',{'aria-label':'Laboratório SRD experimental'},
   h('div',{className:'hub-dashboard-notice'},h('strong',null,'Laboratório SRD 5.2.1 — somente em memória'),h('p',null,'Não é uma ficha completa. Não há importação, gravação ou conexão com Firebase. Sair desta rota ou recarregar descarta a sessão.'),h('p',null,pendingText)),
   h('nav',{className:'hub-filter','aria-label':'Etapas experimentais'},...tabs.map(([k,l])=>h('button',{key:k,type:'button',className:'ds-button '+(tab===k?'ds-button--primary':'ds-button--secondary'),'aria-current':tab===k?'step':undefined,onClick:()=>navigate(k)},l))),
   err&&h('p',{role:'alert',className:'hub-dashboard-notice'},err),notice&&h('p',{role:'status',className:'hub-dashboard-notice'},notice),
   tab==='library'&&panel('Biblioteca SRD revisada',grid(select('Categoria',category,v=>{if(v)setCategory(v);setQuery('')},Object.entries(labels)),input('Buscar registro',query,setQuery)),h('p',{role:'status'},libraryRows.length+' registros revisados no recorte'),h('div',{className:'hub-library-results'},...libraryRows.map(r=>h('article',{key:r.title,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,r.title),h('small',null,librarySummary(r)),['classes','species','backgrounds'].includes(category)&&button('Usar '+r.title,()=>useRecord(r)))))),h('details',null,h('summary',null,'Fonte e limites'),h('p',null,reviewed.attribution),h('p',null,reviewed.scope))),
   tab==='creation'&&panel('Criação de personagem — prévia parcial',grid(input('Nome',draft.name,v=>update('name',v),'text',{maxLength:100}),select('Classe',draft.className,v=>update('className',v),titles(reviewed.classes)),select('Nível',draft.level,v=>update('level',v),Array.from({length:20},(_,i)=>String(i+1))),select('Espécie',draft.species,v=>update('species',v),titles(reviewed.species)),select('Tamanho',draft.size,v=>update('size',v),species?.sizes??[]),select('Antecedente',draft.background,v=>update('background',v),titles(reviewed.backgrounds))),
    h('h3',null,'Atributos iniciais informados manualmente'),grid(...attrs.map((k,i)=>input(pt[i],draft.baseScores[k],v=>updScore(k,v),'number',{min:1,max:20,step:1}))),
    h('h3',null,'Aumentos do antecedente'),background?grid(...background.eligible.map(k=>select('Aumento '+pt[attrs.indexOf(k)],draft.increases[k]??'',v=>updIncrease(k,v),['0','1','2']))):h('p',null,'Selecione um antecedente.'),
    button('Calcular prévia',showPreview,false,true),
    preview&&h('section',{'aria-label':'Ficha parcial',className:'hub-section'},h('h3',null,preview.official.name),h('p',null,'Proficiência '+signed(preview.official.proficiency)+' · Deslocamento-base '+preview.official.baseSpeed+' pés'),table('Atributos e salvaguardas-base',['Atributo','Valor','MOD','Salvaguarda'],attrs.map((k,i)=>[pt[i],preview.official.scores[k],signed(preview.official.mods[k]),signed(preview.official.baseSavingThrows[k])])),h('p',null,'Talento identificado, efeito não aplicado: '+preview.official.originFeat.title),button('Preparar transferência',()=>navigate('prepare'),false,true))),
   tab==='house'&&panel('Regras da Casa — separadas',h('p',null,'Anotação privada da sessão; não altera as regras oficiais. Uma anotação não vazia bloqueia a transferência automática. Nenhuma regra da campanha foi pré-carregada.'),grid(input('Anotação da sessão',note,v=>{setNote(v);setPreview(null)},'text',{maxLength:1000})),button('Limpar anotação',()=>{setNote('');setPreview(null)},!note)),
   tab==='prepare'&&panel('Preparar combate — dados manuais',h('p',null,preview?'Prévia válida: '+preview.official.name:'Calcule uma prévia atual na etapa de criação.'),h('p',null,'Informe os PV, a ordem de iniciativa e o treinamento; efeitos e alcance não são resolvidos automaticamente.'),
    grid(input('PV máximos',combat.maxHP,v=>changeCombat('maxHP',v),'number',{min:1}),input('PV atuais',combat.currentHP,v=>changeCombat('currentHP',v),'number',{min:0}),input('Iniciativa informada',combat.initiativeOrder,v=>changeCombat('initiativeOrder',v),'number'),select('Armadura',combat.armor,v=>changeCombat('armor',v),titles(reviewed.armor.filter(a=>a.title!=='Shield'))),bool('Treinamento com armadura',combat.armorTrained,v=>changeCombat('armorTrained',v)),bool('Usa escudo',combat.shield,v=>changeCombat('shield',v)),combat.shield==='yes'&&bool('Treinamento com escudo',combat.shieldTrained,v=>changeCombat('shieldTrained',v))),
    ...combat.weapons.map((w,i)=>h('fieldset',{key:i,className:'hub-panel'},h('legend',null,'Arma '+(i+1)),grid(select('Arma '+(i+1),w.name,v=>changeWeapon(i,'name',v),titles(reviewed.weapon)),select('Modalidade '+(i+1),w.mode,v=>changeWeapon(i,'mode',v),[['melee','Corpo a corpo'],['ranged','À distância']]),select('Atributo '+(i+1),w.ability,v=>changeWeapon(i,'ability',v),[['Strength','Força'],['Dexterity','Destreza']]),bool('Proficiência arma '+(i+1),w.proficient,v=>changeWeapon(i,'proficient',v))),button('Remover arma '+(i+1),()=>setCombat(c=>({...c,weapons:c.weapons.filter((_,j)=>j!==i)}))))),
    h('div',{className:'hub-filter'},button('Adicionar arma',()=>setCombat(c=>({...c,weapons:[...c.weapons,{name:'',mode:'',ability:'',proficient:''}]})),combat.weapons.length>=30),button('Transferir ao Organizador',transfer,!preview||state.combat.round!==0||notes.length>0,true)),notes.length>0&&h('p',{role:'status'},'Transferência bloqueada por Regra da Casa pendente.')),
   tab==='organizer'&&panel('Organizador de Combate — sessão experimental',h('p',null,'Rodada '+state.combat.round+' · '+(state.combat.units.find(u=>u.id===state.combat.active)?.name??'Sem turno ativo')),
    table('Combatentes em memória',['Nome','Iniciativa','CA-base','PV','Ataques-base'],state.combat.units.map(u=>[u.name,u.init,u.defense,u.hp+'/'+u.max,u.weaponAttacks.map(w=>w.name+' '+w.attack+' · '+w.damage+' · '+w.range).join(' | ')])),
    h('div',{className:'hub-filter'},button('Iniciar combate',()=>act('start'),!state.combat.units.length||!!state.combat.round||notes.length>0,true),button('Próximo turno',()=>act('next'),!state.combat.round),button('Encerrar combate',()=>act('end'),!state.combat.round),button('Desfazer ação',()=>act('undo'),!state.history.length)),
    grid(select('Alvo do dano manual',target,setTarget,state.combat.units.map(u=>[String(u.id),u.name])),input('Dano adjudicado',damage,setDamage,'number',{min:1})),button('Registrar dano manual',()=>act('damage'),!state.combat.round||!target),h('p',null,'Sem rolagem automática, cura, edição de atributos, aplicação de maestria ou condição. Os ataques são valores-base congelados.')),
   h('p',{className:'hub-dashboard-muted'},'Homologação integral e importação bloqueadas. Fonte: SRD 5.2.1 · CC BY 4.0.'));
 }
}
