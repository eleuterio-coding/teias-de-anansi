// Reuse exact synthetic generator from 1.2 (no protected material).
import {createHash} from 'node:crypto';
import {profiles} from '../assets/hub-library.js';
const encode=s=>new TextEncoder().encode(s);
const digest=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const dh=v=>digest(encode(canonical(v)));
export function fixture({pf=false,alias=false,orphan=false,unblocked=false,badRevision=false,duplicate=false,dependency=false,badScope=false,publication="XPHB",edition=null}={}){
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

// Construct ZIP32 STORE UTF-8 from synthetic files; no package extraction to disk.
export function pack(files){
 const locals=[],centers=[];let offset=0,centralSize=0;
 for(const [name,data] of files){const n=Buffer.from(name),d=Buffer.from(data);let crc=0xffffffff;for(const b of d){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}crc=(crc^0xffffffff)>>>0;
 const l=Buffer.alloc(30),c=Buffer.alloc(46);
 l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(0x800,6);l.writeUInt32LE(crc,14);l.writeUInt32LE(d.length,18);l.writeUInt32LE(d.length,22);l.writeUInt16LE(n.length,26);
 c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt32LE(crc,16);c.writeUInt32LE(d.length,20);c.writeUInt32LE(d.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
 locals.push(l,n,d);centers.push(c,n);offset+=l.length+n.length+d.length;centralSize+=c.length+n.length;
 }
 const e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.size,8);e.writeUInt16LE(files.size,10);e.writeUInt32LE(centralSize,12);e.writeUInt32LE(offset,16);return Buffer.concat([...locals,...centers,e]);
}
