// Trusted diagnostic persistence draft. No production writer or import authorization.
import {createHash} from 'node:crypto';
const pubs=new Set(['XPHB','XDMG','XMM']);
const sha=v=>createHash('sha256').update(v).digest('hex');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const require=(ok,msg)=>{if(!ok)throw Error(msg)};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const scopeKeys=['adapter','system','edition','publication'];
export function buildSnapshot({scope,packageSha256,records}){
  require(exact(scope,scopeKeys)&&scope.adapter==='dnd5e-5etools'&&scope.system==='dnd5e'&&scope.edition==='5e-2024-revisada'&&pubs.has(scope.publication),'scope denied');
  require(hex(packageSha256)&&Array.isArray(records)&&records.length>0&&records.length<=10000,'invalid envelope');
  const seen=new Set();
  const entries=records.map(r=>{
    require(exact(r,['logicalId','revisionId','visibility'])&&typeof r.logicalId==='string'&&r.logicalId.length<=2048&&hex(r.revisionId)&&['master','shared'].includes(r.visibility),'invalid metadata');
    let parts;try{parts=JSON.parse(r.logicalId)}catch{throw Error('invalid identity')}
    require(Array.isArray(parts)&&parts.length===6&&parts[0]===scope.adapter&&parts[1]===scope.system&&parts[2]===scope.edition&&parts[3]===scope.publication&&parts[4]==='5etools-mirror-3/5etools-src'&&Array.isArray(parts[5])&&parts[5].length>0,'cross scope identity');
    require(JSON.stringify(parts)===r.logicalId,'noncanonical identity');
    const id=sha(r.logicalId);require(!seen.has(id),'duplicate logical identity');seen.add(id);
    return {id,revisionId:r.revisionId,visibility:r.visibility};
  }).sort((a,b)=>a.id.localeCompare(b.id));
  const body={schema:'hub-library-staging/1.0',publication:scope.publication,edition:scope.edition,packageSha256,entries,importAllowed:false};
  require(Buffer.byteLength(canonical(body))<=600000,'snapshot exceeds conservative size limit');
  return {...body,snapshotId:sha(canonical(body))};
}
const ref=(db,doc,pub,...rest)=>doc(db,'libraryDiagnosticV1',pub,...rest);
export function createEmulatorStore({db,doc,runTransaction,emulatorProjectId}){
  // Explicit demo-only guard; no production adapter, credentials or UI connection.
  require(typeof emulatorProjectId==='string'&&/^demo-[a-z0-9-]+$/.test(emulatorProjectId)&&db.app.options.projectId===emulatorProjectId&&process.env.FIRESTORE_EMULATOR_HOST,'emulator only');
  const same=(a,b)=>canonical(a)===canonical(b);
  return {
    async stage(input,expectedHead=null){
      const s=buildSnapshot(input),p=s.publication,head=ref(db,doc,p),snap=ref(db,doc,p,'snapshots',s.snapshotId);
      return runTransaction(db,async tx=>{
        const h=await tx.get(head),old=await tx.get(snap),current=h.exists()?h.data().current:null;
        require(!h.exists()||h.data().importAllowed===false,'invalid head');
        require(current===expectedHead,'head conflict');
        if(old.exists())require(same(old.data(),s),'immutable snapshot conflict');
        else tx.set(snap,s);
        if(current!==s.snapshotId)tx.set(head,{current:s.snapshotId,previous:current,importAllowed:false});
        return s.snapshotId;
      });
    },
    async rollback(publication,expectedHead){
      require(pubs.has(publication)&&hex(expectedHead),'invalid rollback');
      const head=ref(db,doc,publication);
      return runTransaction(db,async tx=>{
        const h=await tx.get(head);require(h.exists()&&h.data().current===expectedHead&&h.data().importAllowed===false,'head conflict');
        const previous=h.data().previous;require(hex(previous)&&previous!==expectedHead,'no rollback target');
        const s=await tx.get(ref(db,doc,publication,'snapshots',previous));require(s.exists(),'invalid rollback target');
        const {snapshotId,...body}=s.data();require(snapshotId===previous&&sha(canonical(body))===previous&&body.publication===publication&&body.importAllowed===false,'invalid rollback target');
        tx.set(head,{current:previous,previous:null,importAllowed:false});return previous;
      });
    }
  };
}
