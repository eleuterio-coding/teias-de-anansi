import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inspectHubJson,inspectLibraryFile,inspectExtractorFiles,readStoredZip,libraryCategories,filterCatalog,candidateCategory,profiles} from '../assets/hub-library.js';
import {MAX_BYTES} from '../assets/compendio-contract.js';
const encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const digest=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const dh=v=>digest(encode(canonical(v)));
const opts={encode,decode,digest};
function hub(version='1.1',cats=['regras']){
 return {schemaVersion:'hub-compendio/'+version,systems:[{id:'s',name:'Synthetic',edition:'e'}],publications:[{id:'p',systemId:'s',title:'Fixture',source:'synthetic',rights:'test only'}],records:cats.map((category,i)=>({id:'r'+i,systemId:'s',publicationId:'p',category,title:'Ação '+i,visibility:'master',locator:'fixture',data:{}}))};
}
test('JSON 1.0',()=>{const r=inspectHubJson(hub('1.0'));assert.equal(r.valid,true);assert.equal(r.importAllowed,false)});
test('18 categorias 1.1',()=>{assert.equal(libraryCategories.length,18);const r=inspectHubJson(hub('1.1',libraryCategories));assert.equal(r.valid,true);assert.equal(r.preview.records.length,18);assert.equal(r.importAllowed,false)});
test('1.0 rejeita novas categorias',()=>assert.equal(inspectHubJson(hub('1.0',['talentos'])).valid,false));
test('versão desconhecida',()=>{const r=inspectHubJson(hub('9.9'));assert.equal(r.valid,false);assert.equal(r.format,'JSON incompatível')});
test('identidade JSON duplicada',()=>{const h=hub();h.records.push({...h.records[0]});assert.equal(inspectHubJson(h).valid,false)});
test('ID inválido',()=>{const h=hub();h.records[0].id='BAD';assert.equal(inspectHubJson(h).valid,false)});
test('referência cruzada',()=>{const h=hub();h.systems.push({id:'other',name:'Other',edition:'e'});h.records[0].systemId='other';assert.equal(inspectHubJson(h).valid,false)});
test('campos extras',()=>{const h=hub();h.records[0].extra=true;assert.equal(inspectHubJson(h).valid,false)});
test('filtro sem acentos',()=>{const rows=inspectHubJson(hub()).preview.records;assert.equal(filterCatalog(rows,{query:'acao',systemId:'s',publicationId:'p',category:'regras'}).length,1);assert.equal(filterCatalog(rows,{systemId:'other'}).length,0)});
test('tipos ambíguos',()=>{assert.equal(candidateCategory('item'),null);assert.equal(candidateCategory('spell'),'magias')});
test('JSON acima do limite real',async()=>{const b=encode(JSON.stringify({...hub(),padding:' '.repeat(MAX_BYTES)}));await assert.rejects(inspectLibraryFile({name:'x.json',size:1,arrayBuffer:async()=>b.buffer}),/após leitura/)});
test('limite declarado antes da leitura',async()=>{await assert.rejects(inspectLibraryFile({name:'x.json',size:MAX_BYTES+1,arrayBuffer:async()=>{assert.fail('leitura indevida')}}),/limite/)});
function fixture({pf=false,alias=false,orphan=false,unblocked=false,badRevision=false,duplicate=false,dependency=false,badScope=false,publication="XPHB",edition=null}={}){
 const {label,...scope}=profiles[pf?1:0];if(!pf)scope.publication=publication;if(edition!==null)scope.edition=edition;if(badScope)scope.edition='unknown';
 const diag={official:false,bloquear_importacao:true,scope,planStatus:'simulado'};
 const files=new Map(),put=(n,v)=>files.set(n,encode(JSON.stringify(v))),lines=(n,v)=>files.set(n,encode(v.map(x=>JSON.stringify(x)).join('\n')));
 put('manifesto.json',{version:'2.0.0',bloquear_importacao:!unblocked,integrationStatus:'bloqueada_sem_contrato_oficial',rc4:diag});
 put('multissistemas/manifesto.json',{scope,bloquear_importacao:true,homologacao:'bloqueada'});put('rc4/diagnostico.json',diag);
 const ids=[],native=[],raw=[];
 for(let i=0;i<2;i++){
  const path=(pf?'packs/pf2e/':'data/')+'fixture'+(alias?0:i),localId=pf?path+'#native'+i:alias?'r0':'r'+i,kind='spell',partition=dependency&&i===1?'dependencia':'principal',evidence={repo:pf?'foundryvtt/pf2e':'5etools-mirror-3/5etools-src',commit:pf?'edd853bd51a735e60477ab9b56536e1b233dd804':'2512db75eb48ef06f6190b086a82430887906dca',sourceSha:'b'.repeat(40),path,pointer:''},data={name:alias?'Synthetic 0':'Synthetic '+i};
  const legacyId=alias?'alias'+i:JSON.stringify([scope.system,scope.edition,scope.publication,evidence.repo,evidence.commit,localId]),logicalId=alias?'alias'+i:JSON.stringify([scope.adapter,scope.system,scope.edition,scope.publication,evidence.repo,[kind,pf?'native'+i:data.name.toLowerCase()]]);
  if(pf)Object.assign(data,{_id:'native'+i,type:kind,system:{publication:{title:scope.publication,remaster:true,license:'test-only'}}});
  const contentSha256=dh(data),revisionId=dh([logicalId,evidence.commit,evidence.path,evidence.pointer,evidence.sourceSha,contentSha256]);
  ids.push({logicalId,legacyId,localId,kind,partition,scope,revisionId:badRevision&&i===0?'0'.repeat(64):revisionId,contentSha256,commit:evidence.commit,sourceSha:evidence.sourceSha,stability:pf?'chave_nativa':'chave_contextual'});
  native.push({id:legacyId,localId,scope,nativeType:kind,partition,evidence,editionEvidence:'fixture',automation:'consultiva',bloquear_importacao:true});
  raw.push(pf?{id:legacyId,source:{publication:scope.publication,edition:'remaster',license:'test-only',pointer:'/system/publication'},data}:{id:'r'+i,path:evidence.path,pointer:'',category:kind,data});
 }
 if(orphan)raw.push({...raw[0],id:'orphan'});
 if(duplicate)ids[1]={...ids[0]};
 lines('rc1/identidades.jsonl',ids);lines('multissistemas/identidades.jsonl',native);
 if(pf)lines('registros-nativos.jsonl',raw);else{lines('registros.jsonl',raw);lines('dependencias/materializadas.jsonl',[])}
 put('proveniencia/hashes-sha256.json',Object.fromEntries([...files].map(([n,b])=>[n,digest(b)])));return files;
}
for(const pf of [false,true])test('pacote sintético '+(pf?'PF2e':'D&D'),async()=>{const r=await inspectExtractorFiles(fixture({pf}),opts);assert.equal(r.valid,true);assert.equal(r.importAllowed,false);assert.equal(r.preview.records.length,2)});
test('alias bruto com cardinalidade igual',async()=>assert.rejects(inspectExtractorFiles(fixture({alias:true}),opts),/Identidade RC1 recalculada divergente|múltiplas identidades/));
test('registro órfão',async()=>assert.rejects(inspectExtractorFiles(fixture({orphan:true}),opts),/Cobertura/));
test('bloqueio obrigatório',async()=>assert.rejects(inspectExtractorFiles(fixture({unblocked:true}),opts),/bloqueio/));
test('revisão divergente',async()=>assert.rejects(inspectExtractorFiles(fixture({badRevision:true}),opts),/revisão divergente/));
test('identidade duplicada',async()=>assert.rejects(inspectExtractorFiles(fixture({duplicate:true}),opts),/duplicada/));
test('edição desconhecida',async()=>assert.rejects(inspectExtractorFiles(fixture({badScope:true}),opts),/Escopo/));
test('dependência segregada',async()=>{const r=await inspectExtractorFiles(fixture({dependency:true}),opts);assert.equal(r.preview.records.length,1);assert.equal(r.preview.pending.length,1)});
test('SHA-256 global divergente',async()=>{const f=fixture();f.set('manifesto.json',encode('{}'));await assert.rejects(inspectExtractorFiles(f,opts),/SHA-256 divergente/)});
function zipOne(name,body){const n=encode(name),d=encode(body);let crc=0xffffffff;for(const b of d){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}crc=(crc^0xffffffff)>>>0;const local=30+n.length+d.length,central=46+n.length,b=new Uint8Array(local+central+22),v=new DataView(b.buffer),u16=(p,x)=>v.setUint16(p,x,true),u32=(p,x)=>v.setUint32(p,x,true);u32(0,0x04034b50);u16(4,20);u16(6,0x800);u32(14,crc);u32(18,d.length);u32(22,d.length);u16(26,n.length);b.set(n,30);b.set(d,30+n.length);u32(local,0x02014b50);u16(local+4,20);u16(local+6,20);u16(local+8,0x800);u32(local+16,crc);u32(local+20,d.length);u32(local+24,d.length);u16(local+28,n.length);b.set(n,local+46);const e=local+central;u32(e,0x06054b50);u16(e+8,1);u16(e+10,1);u32(e+12,central);u32(e+16,local);return b}
test('ZIP STORE válido',()=>assert.equal(decode(readStoredZip(zipOne('a','abc'),decode).get('a')),'abc'));
test('CRC32 corrompido',()=>{const z=zipOne('a','abc');z[31]^=1;assert.throws(()=>readStoredZip(z,decode),/CRC/)});
test('caminho perigoso',()=>assert.throws(()=>readStoredZip(zipOne('../a','abc'),decode),/Caminho/));

function reseal(f){f.delete('proveniencia/hashes-sha256.json');f.set('proveniencia/hashes-sha256.json',encode(JSON.stringify(Object.fromEntries([...f].map(([n,b])=>[n,digest(b)])))));return f}
function mutatePFSource(fn){const f=fixture({pf:true}),n='registros-nativos.jsonl',rows=decode(f.get(n)).split('\n').map(JSON.parse);fn(rows[0]);f.set(n,encode(rows.map(x=>JSON.stringify(x)).join('\n')));return reseal(f)}
test('contrato diagnóstico versionado e bloqueado',async()=>{for(const pf of [false,true]){const r=await inspectExtractorFiles(fixture({pf}),opts);assert.equal(r.interopVersion,'hub-extractor-diagnostic/1.0');assert.equal(r.importAllowed,false)}});
test('PF2e metadado de fonte divergente mesmo com selo recalculado',async()=>assert.rejects(inspectExtractorFiles(mutatePFSource(r=>r.source.publication='Other'),opts),/Metadados nativos/));
test('PF2e localizador de publicação divergente',async()=>assert.rejects(inspectExtractorFiles(mutatePFSource(r=>r.source.pointer='/other'),opts),/Metadados nativos/));
test('PF2e licença divergente',async()=>assert.rejects(inspectExtractorFiles(mutatePFSource(r=>r.source.license='other'),opts),/Metadados nativos/));

function editIndex(f,n,fn){const a=decode(f.get(n)).split('\n').map(JSON.parse);fn(a);f.set(n,encode(a.map(x=>JSON.stringify(x)).join('\n')));return reseal(f)}
test('schema RC1 rejeita campo extra',async()=>assert.rejects(inspectExtractorFiles(editIndex(fixture(),'rc1/identidades.jsonl',a=>a[0].extra=true),opts),/Identidade RC1 inválida/));
test('schema nativo exige automação consultiva',async()=>assert.rejects(inspectExtractorFiles(editIndex(fixture(),'multissistemas/identidades.jsonl',a=>a[0].automation='executavel'),opts),/Identidade nativa inválida/));
test('identidade lógica adulterada com revisão recalculada',async()=>{const f=fixture();const n=JSON.parse(decode(f.get('multissistemas/identidades.jsonl')).split('\n')[0]);editIndex(f,'rc1/identidades.jsonl',a=>{const r=a[0];r.logicalId='forged';r.revisionId=dh([r.logicalId,r.commit,n.evidence.path,n.evidence.pointer,r.sourceSha,r.contentSha256])});await assert.rejects(inspectExtractorFiles(f,opts),/recalculada divergente/)});
test('proveniência repo divergente',async()=>{const f=editIndex(fixture(),'multissistemas/identidades.jsonl',a=>a[0].evidence.repo='other/repo');await assert.rejects(inspectExtractorFiles(f,opts),/Proveniência/)});
test('estabilidade RC1 divergente',async()=>assert.rejects(inspectExtractorFiles(editIndex(fixture(),'rc1/identidades.jsonl',a=>a[0].stability='somente_revisao'),opts),/recalculada divergente/));

function editPFData(fn){
 const f=fixture({pf:true}),p='registros-nativos.jsonl',a=decode(f.get(p)).split('\n').map(JSON.parse);
 fn(a[0]);f.set(p,encode(a.map(x=>JSON.stringify(x)).join('\n')));
 const n=JSON.parse(decode(f.get('multissistemas/identidades.jsonl')).split('\n')[0]);
 return editIndex(f,'rc1/identidades.jsonl',rows=>{const r=rows[0];r.contentSha256=dh(a[0].data);r.revisionId=dh([r.logicalId,r.commit,n.evidence.path,n.evidence.pointer,r.sourceSha,r.contentSha256])});
}
test('PF2e aceita publicação em system.details',async()=>{const f=editPFData(r=>{r.data.system.details={publication:r.data.system.publication};delete r.data.system.publication;r.source.pointer='/system/details/publication'});assert.equal((await inspectExtractorFiles(f,opts)).valid,true)});
test('PF2e aceita metadados duplos equivalentes',async()=>{const f=editPFData(r=>r.data.system.details={publication:{...r.data.system.publication}});assert.equal((await inspectExtractorFiles(f,opts)).valid,true)});
test('PF2e rejeita metadados duplos conflitantes',async()=>assert.rejects(inspectExtractorFiles(editPFData(r=>r.data.system.details={publication:{...r.data.system.publication,title:'Other'}}),opts),/Metadados nativos/));
test('PF2e rejeita tipo divergente com hashes recalculados',async()=>assert.rejects(inspectExtractorFiles(editPFData(r=>r.data.type='feat'),opts),/Metadados nativos/));
test('PF2e rejeita edição divergente com hashes recalculados',async()=>assert.rejects(inspectExtractorFiles(editPFData(r=>r.data.system.publication.remaster=false),opts),/Metadados nativos/));
test('PF2e rejeita identificador nativo divergente',async()=>assert.rejects(inspectExtractorFiles(editPFData(r=>r.data._id='other'),opts),/Metadados nativos/));

for(const publication of ['XDMG','XMM']) {
 test(publication+' diagnóstico aceito e importação bloqueada',async()=>{const r=await inspectExtractorFiles(fixture({publication,dependency:true}),opts);assert.equal(r.valid,true);assert.equal(r.scope.publication,publication);assert.equal(r.importAllowed,false);assert.equal(r.preview.records.length,1);assert.equal(r.preview.pending.length,1)});
 test(publication+' edição não confirmada rejeitada',async()=>assert.rejects(inspectExtractorFiles(fixture({publication,edition:'nao_confirmada'}),opts),/Escopo/));
}
test('XGE edição não confirmada permanece segregado',async()=>assert.rejects(inspectExtractorFiles(fixture({publication:'XGE',edition:'nao_confirmada'}),opts),/XGE segregado/));
test('XGE não é promovido por edição 2024 declarada',async()=>assert.rejects(inspectExtractorFiles(fixture({publication:'XGE'}),opts),/XGE segregado/));
test('publicação desconhecida não entra no escopo',async()=>assert.rejects(inspectExtractorFiles(fixture({publication:'OTHER'}),opts),/Escopo/));

 
// Etapa 5: catálogo sintético, exclusivamente em memória; não representa conteúdo publicado.
test('auditoria final: pesquisa e filtros combinados em catálogo D&D 2024',()=>{
 const h={schemaVersion:'hub-compendio/1.1',systems:[{id:'dnd2024',name:'D&D',edition:'5e-2024-revisada'}],publications:['xphb','xdmg','xmm'].map(id=>({id,systemId:'dnd2024',title:id.toUpperCase(),source:'fixture',rights:'synthetic only'})),records:[
  {id:'a',publicationId:'xphb',category:'magias',title:'Ação Alfa',visibility:'master'},
  {id:'b',publicationId:'xphb',category:'talentos',title:'Ação Beta',visibility:'shared'},
  {id:'c',publicationId:'xdmg',category:'regras',title:'Ação Gama',visibility:'master'},
  {id:'d',publicationId:'xmm',category:'criaturas',title:'Criatura Delta',visibility:'shared'}
 ].map(r=>({...r,systemId:'dnd2024',locator:'fixture/'+r.id,data:{synthetic:true}}))};
 const r=inspectHubJson(h);assert.equal(r.valid,true);assert.equal(r.importAllowed,false);
 const rows=r.preview.records, ids=filters=>filterCatalog(rows,filters).map(x=>x.id);
 assert.deepEqual(ids({query:' ACAO '}),['a','b','c']);
 assert.deepEqual(ids({systemId:'dnd2024',publicationId:'xphb',category:'talentos',query:'acao'}),['b']);
 assert.deepEqual(ids({publicationId:'xmm',category:'magias'}),[]);
 assert.deepEqual(ids({query:'inexistente'}),[]);
 assert.deepEqual(ids({}),['a','b','c','d']);
 assert.deepEqual(filterCatalog([],{}),[]);
 assert.equal(rows[0].visibility,'master');assert.equal(rows[1].visibility,'shared');
 assert.equal(rows.some(x=>Object.hasOwn(x,'data')),false);
 assert.equal(r.counts.magias,1);assert.equal(r.counts.talentos,1);assert.equal(r.counts.regras,1);assert.equal(r.counts.criaturas,1);
});
test('auditoria final: pacote inválido não apresenta prévia parcial',()=>{
 const h=hub('1.1',['magias','talentos']);h.records[1].publicationId='inexistente';
 const r=inspectHubJson(h);assert.equal(r.valid,false);assert.equal(r.preview,null);assert.equal(r.importAllowed,false);
});
test('auditoria final: candidatos e dependências permanecem distintos nos três perfis',async()=>{
 for(const publication of ['XPHB','XDMG','XMM']){
  const r=await inspectExtractorFiles(fixture({publication,dependency:true}),opts);
  assert.equal(r.importAllowed,false);assert.equal(r.scope.publication,publication);
  assert.equal(r.preview.records[0].partition,'principal');assert.equal(r.preview.pending[0].partition,'dependencia');
  assert.equal(r.preview.records[0].category,'magias');
  assert.deepEqual(filterCatalog(r.preview.records,{category:'criaturas'}),[]);
  assert.equal(filterCatalog(r.preview.records,{category:'magias',query:'synthetic'}).length,1);
  assert.equal(r.preview.publications.every(p=>p.rights==='Não verificados'),true);
 }
});

// Etapa 5: registro central de rotas; não substitui Auth ou regras Firestore.
test('auditoria final: matriz de navegação sem visitante e administração exclusiva do Mestre',async()=>{
 const {homeArea,hubRoutes,hubAreas,visibleHubAreas,visibleHubChildren,visibleHubNavigation}=await import('../assets/hub-areas.js');
 assert.equal(new Set(hubRoutes.map(r=>r.path)).size,hubRoutes.length);
 const admin=hubAreas.find(r=>r.path==='/usuarios');
 const library=hubAreas.find(r=>r.path==='/compendio');
 assert.ok(admin&&library);
 assert.equal(visibleHubChildren(library,'dm').length,20);
 assert.equal(visibleHubChildren(library,'player').length,20);
 assert.deepEqual(visibleHubChildren(admin,'player'),[]);
 assert.equal(visibleHubChildren(admin,'dm').length,4);
 for(const r of hubRoutes.filter(r=>r.path==='/usuarios'||r.path.startsWith('/usuarios/')))assert.deepEqual(r.allowedRoles,['dm']);
 for(const role of [null,undefined,'','visitor','guest','unknown']){
  assert.equal(homeArea.allowedRoles.includes(role),false);
  assert.deepEqual(visibleHubAreas(role),[]);
  assert.deepEqual(visibleHubNavigation(role),[]);
  assert.deepEqual(visibleHubChildren(library,role),[]);
  assert.deepEqual(visibleHubChildren(admin,role),[]);
  assert.equal(hubRoutes.some(r=>r.allowedRoles.includes(role)),false);
 }
 assert.equal(visibleHubNavigation('dm').some(r=>r.path==='/usuarios'),true);
 assert.equal(visibleHubNavigation('player').some(r=>r.path==='/usuarios'),false);
});
