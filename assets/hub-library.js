// Diagnóstico local. Não há importação, persistência ou execução de regras.
import {validateCompendium,categories as legacyCategories,MAX_BYTES} from "./compendio-contract.js";
export const schemaVersion11="hub-compendio/1.1";
export const libraryCategories=Object.freeze([...legacyCategories,"antecedentes","armaduras","armas","bugigangas","comercio","ferramentas","idiomas","itens-magicos","maestrias","montarias-veiculos","subclasses","talentos"]);
export const profiles=Object.freeze([
  Object.freeze({adapter:"dnd5e-5etools",system:"dnd5e",edition:"5e-2024-revisada",publication:"XPHB",label:"D&D 5e — revisão 2024"}),
  Object.freeze({adapter:"pf2e-foundry",system:"pf2e",edition:"remaster",publication:"Pathfinder Player Core",label:"Pathfinder 2e — Remaster"}),
  Object.freeze({adapter:"dnd5e-5etools",system:"dnd5e",edition:"5e-2024-revisada",publication:"XDMG",label:"D&D 5e — XDMG"}),
  Object.freeze({adapter:"dnd5e-5etools",system:"dnd5e",edition:"5e-2024-revisada",publication:"XMM",label:"D&D 5e — XMM"})
]);
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const str=x=>typeof x==="string"&&x.trim().length>0;
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const scopeKeys=["adapter","system","edition","publication"];
const validScope=x=>obj(x)&&Object.keys(x).length===4&&scopeKeys.every(k=>str(x[k]))&&/^[a-z][a-z0-9-]{1,63}$/.test(x.adapter)&&/^[a-z][a-z0-9-]{1,63}$/.test(x.system);
const scopeKey=x=>JSON.stringify(scopeKeys.map(k=>x[k]));
const normalize=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const mapping=Object.freeze({class:"classes",subclass:"subclasses",race:"especies",subrace:"especies",ancestry:"especies",heritage:"especies",spell:"magias",monster:"criaturas",npc:"criaturas",background:"antecedentes",feat:"talentos",language:"idiomas",weapon:"armas",armor:"armaduras",equipment:"equipamentos",vehicle:"montarias-veiculos",action:"regras",condition:"regras",variantrule:"regras"});
export function candidateCategory(kind){return Object.hasOwn(mapping,kind)?mapping[kind]:null;}
export function inspectHubJson(data){
  // 1.0 permanece estrito. 1.1 amplia somente a taxonomia, sem alterar os demais invariantes.
  const is11=data?.schemaVersion===schemaVersion11;
  if(!is11){const report=validateCompendium(data);return {...report,format:data?.schemaVersion==="hub-compendio/1.0"?"hub-compendio/1.0":"JSON incompatível",preview:report.valid?catalog(data):null};}
  const invalid=[];
  const records=Array.isArray(data.records)?data.records.map((r,i)=>{if(!obj(r)||!libraryCategories.includes(r.category)){invalid.push("records["+i+"]: categoria inválida");return r;}return {...r,category:"regras",id:"r"+i};}):data.records;
  // Validação legada dos campos, identidade e referências, com categoria normalizada para o verificador.
  // IDs e duplicatas originais são conferidos separadamente, sem perder a identidade de origem.
  const seen=new Set();
  for(const [i,r] of (Array.isArray(data.records)?data.records:[]).entries()){
    if(!obj(r)||typeof r.id!=="string"||!/^[a-z0-9][a-z0-9._-]{0,127}$/.test(r.id)){invalid.push("records["+i+"]: ID inválido");continue;}
    const key=JSON.stringify([r.systemId,r.publicationId,r.category,r.id]);if(seen.has(key))invalid.push("records["+i+"]: identidade duplicada");seen.add(key);
  }
  const base=validateCompendium({...data,schemaVersion:"hub-compendio/1.0",records});
  const valid=base.valid&&!invalid.length;
  const counts=Object.fromEntries(libraryCategories.map(k=>[k,0]));
  if(valid)for(const r of data.records)counts[r.category]++;
  return {valid,errors:[...invalid,...base.errors].slice(0,100),counts,format:schemaVersion11,preview:valid?catalog(data):null,importAllowed:false};
}
function catalog(data){return {systems:data.systems.map(s=>({...s})),publications:data.publications.map(p=>({...p})),records:data.records.map(r=>({id:r.id,systemId:r.systemId,publicationId:r.publicationId,category:r.category,title:r.title,locator:r.locator,visibility:r.visibility}))};}
export function filterCatalog(records,{systemId="",publicationId="",category="",query=""}={}){
  const q=normalize(query);
  return records.filter(r=>(!systemId||r.systemId===systemId)&&(!publicationId||r.publicationId===publicationId)&&(!category||r.category===category)&&(!q||normalize([r.title,r.id,r.locator,r.kind].join(" ")).includes(q)));
}
const fail=msg=>{throw Error(msg);};
export const MAX_ZIP_BYTES=128*1024*1024;
const MAX_FILES=4096;
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
// ZIP32 STORE, exatamente o formato dos exportadores oficiais consultados.
// Diretório central e cabeçalhos locais devem corresponder, sem sobreposição, anexos ou caminhos perigosos.
export function readStoredZip(bytes,decode){
  if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>MAX_ZIP_BYTES)fail("ZIP fora do limite suportado.");
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true),end=bytes.length-22;
  if(u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+20))fail("ZIP32 sem comentários e de disco único obrigatório.");
  const count=u16(end+10),start=u32(end+16),size=u32(end+12);
  if(!count||count>MAX_FILES||u16(end+8)!==count||start+size!==end)fail("Diretório central inválido.");
  const files=new Map(),ranges=[];
  let p=start;
  for(let i=0;i<count;i++){
    if(p+46>end||u32(p)!==0x02014b50)fail("Entrada central inválida.");
    const flag=u16(p+8),method=u16(p+10),crc=u32(p+16),n=u32(p+20),nameLength=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42);
    if(flag!==0x800||method!==0||n!==u32(p+24)||u16(p+34)||extra||comment||!nameLength||p+46+nameLength>end)fail("Formato ZIP não suportado; use a exportação original.");
    const name=decode(bytes.subarray(p+46,p+46+nameLength));
    if(!name||name.startsWith("/")||name.includes("\\")||/[\x00-\x1f:]/.test(name)||name.split("/").some(x=>!x||x==="."||x==="..")||files.has(name))fail("Caminho inválido ou duplicado.");
    if(offset+30>start||u32(offset)!==0x04034b50||u16(offset+6)!==flag||u16(offset+8)!==method||u32(offset+14)!==crc||u32(offset+18)!==n||u32(offset+22)!==n||u16(offset+26)!==nameLength||u16(offset+28))fail("Cabeçalho local divergente.");
    const begin=offset+30+nameLength,stop=begin+n;
    if(stop>start||decode(bytes.subarray(offset+30,begin))!==name)fail("Entrada local fora do limite.");
    const data=bytes.subarray(begin,stop);if(crc32(data)!==crc)fail("CRC divergente: "+name);
    files.set(name,data);ranges.push([offset,stop]);p+=46+nameLength;
  }
  if(p!==end)fail("Diretório central excedente.");
  ranges.sort((a,b)=>a[0]-b[0]);let last=0;for(const [a,b] of ranges){if(a!==last)fail("Entradas sobrepostas ou dados não declarados.");last=b;}if(last!==start)fail("Dados não declarados.");
  return files;
}
const canonical=v=>Array.isArray(v)?"["+v.map(canonical).join(",")+"]":obj(v)?"{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}":JSON.stringify(v);
// RC1 identity derivation, based on the pinned Extractor rc1.js algorithm.
const exact=(v,keys)=>obj(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const rcKeys="logicalId revisionId legacyId localId scope kind contentSha256 sourceSha commit stability partition".split(" ");
const nativeKeys="id localId scope evidence nativeType partition editionEvidence automation bloquear_importacao".split(" ");
const evidenceKeys="repo commit path pointer sourceSha".split(" ");
const token=x=>typeof x==="string"&&/^[a-z][a-z0-9-]{1,63}$/.test(x);
function rcIdentity(r,n,d){
  const s=r.scope,c=r.kind,e=n.evidence;
  const norm=x=>typeof x==="string"?x.trim().normalize("NFC").toLowerCase():x??null;
  let key=null;
  if(r.partition!=="auxiliar"&&s.edition!=="nao_confirmada"){
    if(s.system==="pf2e"&&typeof d._id==="string"&&d._id)key=[c,d._id];
    if(s.system==="dnd5e"){
      const name=["itemType","itemProperty"].includes(c)?d.abbreviation:d.name;
      const ctx=c==="subclassFeature"?["className","classSource","subclassShortName","subclassSource","level"]:c==="classFeature"?["className","classSource","level"]:c==="subclass"?["className","classSource"]:c==="subrace"?["raceName","raceSource"]:[];
      if(str(name)&&!ctx.some(k=>d[k]===undefined||d[k]===null||d[k]===""))key=[c,norm(name),...ctx.map(k=>norm(d[k]))];
    }
  }
  return {legacyId:JSON.stringify([s.system,s.edition,s.publication,e.repo,e.commit,r.localId]),logicalId:JSON.stringify([s.adapter,s.system,s.edition,s.publication,e.repo,key||["revision-only",e.commit,r.localId]]),stability:key?(s.system==="pf2e"?"chave_nativa":"chave_contextual"):"somente_revisao"};
}
function checkProvenance(r,n,dnd){
  const e=n.evidence,s=r.scope;
  const repo=dnd?"5etools-mirror-3/5etools-src":"foundryvtt/pf2e",commit=dnd?"2512db75eb48ef06f6190b086a82430887906dca":"edd853bd51a735e60477ab9b56536e1b233dd804";
  const prefix=dnd?"data/":"packs/pf2e/";
  if(e.repo!==repo||e.commit!==commit||!e.path.startsWith(prefix)||e.path.split("/").some(x=>!x||x==="."||x==="..")||/[\\\\\x00-\x1f]/.test(e.path)||s.adapter!==(dnd?"dnd5e-5etools":"pf2e-foundry")||s.system!==(dnd?"dnd5e":"pf2e"))fail("Proveniência fora do perfil fixado.");
}
export async function inspectExtractorFiles(files,{decode,encode,digest}){
  const get=n=>{if(!files.has(n))fail("Arquivo obrigatório ausente: "+n);return files.get(n);};
  const json=n=>JSON.parse(decode(get(n)));
  const lines=n=>decode(get(n)).split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x));
  const sealName="proveniencia/hashes-sha256.json",seal=json(sealName);
  if(!obj(seal)||Object.keys(seal).length!==files.size-1||Object.hasOwn(seal,sealName))fail("Manifesto global incompleto.");
  for(const [n,bytes] of files){if(n===sealName)continue;if(!Object.hasOwn(seal,n)||!hash(seal[n])||await digest(bytes)!==seal[n])fail("SHA-256 divergente: "+n);}
  const manifest=json("manifesto.json");
  if(!obj(manifest)||manifest.version!=="2.0.0"||manifest.bloquear_importacao!==true||manifest.integrationStatus!=="bloqueada_sem_contrato_oficial")fail("Versão ou bloqueio de importação incompatível.");
  const multi=json("multissistemas/manifesto.json"),scope=multi.scope;
  if(scope?.system==="dnd5e"&&scope.publication==="XGE")fail("Escopo XGE segregado: edição não confirmada; fora da revisão 2024.");
  if(!validScope(scope)||!profiles.some(p=>scopeKey(p)===scopeKey(scope))||multi.bloquear_importacao!==true||multi.homologacao!=="bloqueada")fail("Escopo do extrator não reconhecido.");
  const diag=json("rc4/diagnostico.json");
  if(diag.official!==false||diag.bloquear_importacao!==true||!validScope(diag.scope)||scopeKey(diag.scope)!==scopeKey(scope)||!["simulado","bloqueado"].includes(diag.planStatus)||canonical(diag)!==canonical(manifest.rc4))fail("Diagnóstico RC4 incompatível.");
  const ids=lines("rc1/identidades.jsonl"),native=lines("multissistemas/identidades.jsonl");
  const dnd=scope.system==="dnd5e",rawRows=dnd?[...lines("registros.jsonl"),...lines("dependencias/materializadas.jsonl")]:lines("registros-nativos.jsonl");
  const rawIndex=new Map();for(const r of rawRows){if(!obj(r)||!str(r.id)||!obj(r.data)||rawIndex.has(r.id))fail("Registro bruto inválido ou duplicado.");rawIndex.set(r.id,r);}
  const digestObject=v=>digest(encode(canonical(v)));
  const nativeIndex=new Map();
  for(const r of native){if(!exact(r,nativeKeys)||!str(r.editionEvidence)||r.automation!=="consultiva"||!str(r.id)||!str(r.localId)||!validScope(r.scope)||!exact(r.evidence,evidenceKeys)||!sha(r.evidence.commit)||!sha(r.evidence.sourceSha)||!str(r.evidence.repo)||!str(r.evidence.path)||typeof r.evidence.pointer!=="string"||! /^(?:\/.*)?$/.test(r.evidence.pointer)||r.bloquear_importacao!==true||nativeIndex.has(r.id))fail("Identidade nativa inválida ou duplicada.");nativeIndex.set(r.id,r);}
  const usedRaw=new Set(),logical=new Set(),revision=new Set(),legacy=new Set(),scopes=new Map(),records=[],pending=[];
  for(const r of ids){
    if(!exact(r,rcKeys)||!str(r.logicalId)||!hash(r.revisionId)||!hash(r.contentSha256)||!str(r.localId)||!str(r.legacyId)||!validScope(r.scope)||!str(r.kind)||!sha(r.commit)||!sha(r.sourceSha)||!["principal","dependencia","auxiliar"].includes(r.partition)||!["chave_nativa","chave_contextual","somente_revisao"].includes(r.stability)||logical.has(r.logicalId)||revision.has(r.revisionId)||legacy.has(r.legacyId))fail("Identidade RC1 inválida ou duplicada.");
    const n=nativeIndex.get(r.legacyId);
    if(!n||n.localId!==r.localId||scopeKey(n.scope)!==scopeKey(r.scope)||n.nativeType!==r.kind||n.partition!==r.partition||n.evidence.commit!==r.commit||n.evidence.sourceSha!==r.sourceSha)fail("Índices nativo e RC1 divergentes.");
    const rawKey=dnd?r.localId:r.legacyId;
    if(usedRaw.has(rawKey))fail("Registro bruto associado a múltiplas identidades.");
    usedRaw.add(rawKey);
    const raw=rawIndex.get(rawKey);
    if(!raw||await digestObject(raw.data)!==r.contentSha256||await digestObject([r.logicalId,r.commit,n.evidence.path,n.evidence.pointer,r.sourceSha,r.contentSha256])!==r.revisionId)fail("Conteúdo ou revisão divergente dos registros brutos.");
    if(dnd&&(raw.path!==n.evidence.path||raw.pointer!==n.evidence.pointer||raw.category!==r.kind))fail("Localizador bruto divergente.");
    if(!dnd){
      const d=raw.data,t=d.system?.publication,u=d.system?.details?.publication,p=t||u;
      if(!str(d._id)||d.type!==r.kind||!str(d.name)||!obj(p)||!str(p.title)||!str(p.license)||typeof p.remaster!=="boolean"||
        (t&&u&&canonical(t)!==canonical(u))||p.title!==r.scope.publication||(p.remaster?"remaster":"legacy")!==r.scope.edition||
        !str(n.evidence.path)||n.evidence.pointer!==""||r.localId!==n.evidence.path+"#"+d._id||
        canonical(raw.source)!==canonical({publication:p.title,edition:p.remaster?"remaster":"legacy",license:p.license,pointer:t?"/system/publication":"/system/details/publication"}))
        fail("Metadados nativos PF2e divergentes.");
    }
    checkProvenance(r,n,dnd);
    const expected=rcIdentity(r,n,raw.data);
    if(r.logicalId!==expected.logicalId||r.legacyId!==expected.legacyId||r.stability!==expected.stability)fail("Identidade RC1 recalculada divergente.");
    logical.add(r.logicalId);revision.add(r.revisionId);legacy.add(r.legacyId);
    const sk=JSON.stringify([r.scope.system,r.scope.edition]),pk=scopeKey(r.scope);
    scopes.set(pk,{...r.scope,id:pk,systemId:sk});
    const category=candidateCategory(r.kind);
    const row={id:r.logicalId,revisionId:r.revisionId,systemId:sk,publicationId:pk,category,kind:r.kind,title:str(raw.data.name)?raw.data.name:r.localId,locator:n.evidence.path+"#"+n.evidence.pointer,partition:r.partition,stability:r.stability};
    if(r.partition==="principal"&&scopeKey(r.scope)===scopeKey(scope)&&category)records.push(row);else pending.push(row);
  }
  if(ids.length!==native.length||usedRaw.size!==rawIndex.size||!ids.length)fail("Cobertura dos índices divergente.");
  const systems=[...new Map([...scopes.values()].map(s=>[s.systemId,{id:s.systemId,name:s.system,edition:s.edition}])).values()];
  const publications=[...scopes.values()].map(s=>({id:s.id,systemId:s.systemId,title:s.publication,source:s.adapter,rights:"Não verificados"}));
  return {valid:true,format:"RPG Extractor 2.0.0",interopVersion:"hub-extractor-diagnostic/1.0",importAllowed:false,errors:[],verifiedFiles:files.size-1,scope,planStatus:diag.planStatus,counts:{candidatos:records.length,segregados:pending.length},preview:{systems,publications,records,pending},limits:["Integridade interna não comprova autenticidade ou homologação.","Índices consultivos apenas; não executa nem importa regras.","Mapeamento provisório; itens genéricos e dependências permanecem segregados."]};
}
export async function inspectLibraryFile(file){
  if(!file||typeof file.arrayBuffer!=="function")fail("Selecione um arquivo.");
  const zip=/\.zip$/i.test(file.name||"");
  if(file.size>(zip?MAX_ZIP_BYTES:MAX_BYTES))fail("Arquivo acima do limite local.");
  const bytes=new Uint8Array(await file.arrayBuffer()),decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
  if(bytes.length>(zip?MAX_ZIP_BYTES:MAX_BYTES))fail("Arquivo acima do limite local após leitura.");
  if(!zip)return inspectHubJson(JSON.parse(decode(bytes)));
  const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
  return inspectExtractorFiles(readStoredZip(bytes,decode),{decode,encode:s=>new TextEncoder().encode(s),digest});
}
