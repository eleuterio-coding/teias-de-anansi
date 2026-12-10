import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,collection,getDocs,runTransaction} from 'firebase/firestore';
import {buildSnapshot,createEmulatorStore} from './diagnostic-store.mjs';
const projectId='demo-hub-library';
const scope={adapter:'dnd5e-5etools',system:'dnd5e',edition:'5e-2024-revisada',publication:'XPHB'};
const row={logicalId:JSON.stringify([scope.adapter,scope.system,scope.edition,scope.publication,'5etools-mirror-3/5etools-src',['spell','synthetic']]),revisionId:'a'.repeat(64),visibility:'master'};
const input={scope,packageSha256:'b'.repeat(64),records:[row]};
test('snapshot deterministic, locked, no raw content',()=>{const a=buildSnapshot(input);assert.deepEqual(a,buildSnapshot(input));assert.equal(a.importAllowed,false);assert.equal(a.entries[0].id.length,64);assert.equal('logicalId' in a.entries[0],false)});
test('duplicate identity denied',()=>assert.throws(()=>buildSnapshot({...input,records:[row,row]}),/duplicate/));
test('noncanonical identity denied',()=>assert.throws(()=>buildSnapshot({...input,records:[{...row,logicalId:JSON.stringify(JSON.parse(row.logicalId),null,2)}]}),/noncanonical/));
test('cross publication denied',()=>assert.throws(()=>buildSnapshot({...input,scope:{...scope,publication:'XMM'}}),/cross scope/));
test('XGE denied',()=>assert.throws(()=>buildSnapshot({...input,scope:{...scope,publication:'XGE'}}),/scope denied/));
test('raw content and unknown visibility denied',()=>{assert.throws(()=>buildSnapshot({...input,records:[{...row,data:{}}]}),/invalid metadata/);assert.throws(()=>buildSnapshot({...input,records:[{...row,visibility:'public'}]}),/invalid metadata/)});
test('production adapter denied',()=>assert.throws(()=>createEmulatorStore({db:{app:{options:{projectId:'production'}}},emulatorProjectId:'production'}),/emulator only/));
test('Firestore emulator: role matrix, immutable revisions, conflict and rollback',async t=>{
 const env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('./emulator.rules',import.meta.url),'utf8')}});
 try{
  await env.clearFirestore();
  let first,second;
  await env.withSecurityRulesDisabled(async c=>{
    const db=c.firestore(), store=createEmulatorStore({db,doc,runTransaction,emulatorProjectId:projectId});
    for(const [uid,role,active] of [['master','dm',true],['player','player',true],['revoked','dm',false],['unknown','other',true],['ungranted','dm',null]]){
      await setDoc(doc(db,'users',uid),{uid,role});
      if(active!==null)await setDoc(doc(db,'libraryDiagnosticGrants',uid),{uid,role,email:uid+'@example.invalid',active});
    }
    first=await store.stage(input);
    assert.equal(await store.stage(input,first),first);
    second=await store.stage({...input,packageSha256:'c'.repeat(64)},first);
    await assert.rejects(store.stage(input,first),/head conflict/);
    await assert.rejects(store.rollback('XPHB',first),/head conflict/);
    assert.equal(await store.rollback('XPHB',second),first);
    await assert.rejects(store.rollback('XPHB',first),/no rollback target/);
    assert.equal((await getDoc(doc(db,'libraryDiagnosticV1','XPHB','snapshots',second))).exists(),true);
    await store.stage({...input,packageSha256:'c'.repeat(64)},first);
    const firstRef=doc(db,'libraryDiagnosticV1','XPHB','snapshots',first);
    const original=(await getDoc(firstRef)).data();
    await updateDoc(firstRef,{packageSha256:'d'.repeat(64)});
    await assert.rejects(store.rollback('XPHB',second),/invalid rollback target/);
    await setDoc(firstRef,original);
    assert.equal(await store.rollback('XPHB',second),first);
    assert.equal((await getDoc(doc(db,'libraryDiagnosticV1','XPHB'))).data().importAllowed,false);
  });
  const dbFor=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid'}).firestore();
  const master=dbFor('master'),head=db=>doc(db,'libraryDiagnosticV1','XPHB'),snap=db=>doc(db,'libraryDiagnosticV1','XPHB','snapshots',first);
  await t.test('verified master may get diagnostic only',async()=>{await assertSucceeds(getDoc(head(master)));await assertSucceeds(getDoc(snap(master)));await assertFails(getDocs(collection(master,'libraryDiagnosticV1')));});
  await t.test('player, visitor, revoked, unknown and missing grant denied',async()=>{for(const db of [dbFor('player'),env.unauthenticatedContext().firestore(),dbFor('revoked'),dbFor('unknown'),dbFor('ungranted'),env.authenticatedContext('master',{email:'other@example.invalid'}).firestore()]){await assertFails(getDoc(head(db)));await assertFails(getDoc(snap(db)));}});
  await t.test('no client writes or role escalation even master',async()=>{for(const db of [master,dbFor('player'),env.unauthenticatedContext().firestore()]){await assertFails(setDoc(doc(db,'libraryDiagnosticV1','XMM'),{importAllowed:false}));await assertFails(updateDoc(head(db),{importAllowed:true}));await assertFails(deleteDoc(snap(db)));}await assertFails(updateDoc(doc(dbFor('player'),'users','player'),{role:'dm'}));await assertFails(setDoc(doc(master,'libraryDiagnosticGrants','master'),{active:true}));});
  await t.test('rollback rejects self-consistent but structurally invalid snapshots and malformed heads',async()=>{
    await env.withSecurityRulesDisabled(async c=>{
      const db=c.firestore(), store=createEmulatorStore({db,doc,runTransaction,emulatorProjectId:projectId});
      const headRef=head(db), original=(await getDoc(headRef)).data();
      const {snapshotId,...body}=buildSnapshot(input);
      const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
      const variants=[
        {...body,entries:[body.entries[0],body.entries[0]]},
        {...body,entries:[{...body.entries[0],visibility:'public'}]},
        {...body,schema:'unknown'},
        {...body,edition:'nao_confirmada'},
        {...body,entries:[{...body.entries[0],data:'synthetic prohibited field'}]},
        {...body,entries:[]},
        {...body,entries:[{...body.entries[0],id:'f'.repeat(64)},{...body.entries[0],id:'0'.repeat(64)}]}
      ];
      try{
        for(const malformed of variants){
          const id=createHash('sha256').update(canonical(malformed)).digest('hex');
          const target=doc(db,'libraryDiagnosticV1','XPHB','snapshots',id);
          await setDoc(target,{...malformed,snapshotId:id});
          const badHead={current:first,previous:id,importAllowed:false};
          await setDoc(headRef,badHead);
          await assert.rejects(store.rollback('XPHB',first),/invalid rollback target/);
          assert.deepEqual((await getDoc(headRef)).data(),badHead);
          await deleteDoc(target);
        }
        await setDoc(headRef,{...original,previous:first});
        await assert.rejects(store.stage(input,first),/invalid head/);
        await assert.rejects(store.rollback('XPHB',first),/head conflict/);
      }finally{await setDoc(headRef,original)}
    });
  });
  await t.test('stage rejects missing or tampered current snapshot without changing head',async()=>{
    await env.withSecurityRulesDisabled(async c=>{
      const db=c.firestore(),store=createEmulatorStore({db,doc,runTransaction,emulatorProjectId:projectId});
      const headRef=head(db),currentRef=snap(db),originalHead=(await getDoc(headRef)).data(),originalSnapshot=(await getDoc(currentRef)).data();
      const next={...input,packageSha256:'e'.repeat(64)};
      const nextRef=doc(db,'libraryDiagnosticV1','XPHB','snapshots',buildSnapshot(next).snapshotId);
      try{
        await deleteDoc(currentRef);
        await assert.rejects(store.stage(next,first),/invalid current snapshot/);
        await assert.rejects(store.stage(input,first),/invalid current snapshot/);
        assert.deepEqual((await getDoc(headRef)).data(),originalHead);
        assert.equal((await getDoc(currentRef)).exists(),false);
        assert.equal((await getDoc(nextRef)).exists(),false);
        await setDoc(currentRef,{...originalSnapshot,packageSha256:'f'.repeat(64)});
        await assert.rejects(store.stage(next,first),/invalid current snapshot/);
        assert.deepEqual((await getDoc(headRef)).data(),originalHead);
        assert.equal((await getDoc(nextRef)).exists(),false);
      }finally{await setDoc(currentRef,originalSnapshot)}
      assert.equal(await store.stage(input,first),first);
    });
  });
  await t.test('revocation after authorization and snapshot enumeration denied',async()=>{
    await assertFails(getDocs(collection(master,'libraryDiagnosticV1','XPHB','snapshots')));
    await assertSucceeds(getDoc(head(master)));
    await env.withSecurityRulesDisabled(async c=>updateDoc(doc(c.firestore(),'libraryDiagnosticGrants','master'),{active:false}));
    try{
      await assertFails(getDoc(head(master)));
      await assertFails(getDoc(snap(master)));
    }finally{
      await env.withSecurityRulesDisabled(async c=>updateDoc(doc(c.firestore(),'libraryDiagnosticGrants','master'),{active:true}));
    }
    await assertSucceeds(getDoc(head(master)));
  });
 }finally{await env.cleanup()}
});
