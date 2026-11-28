import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,collection,getDocs,query,where,limit,orderBy,startAfter} from 'firebase/firestore';
test('isolated persisted fixture records: backend read, query, ownership, revocation and client denial',async()=>{
 const projectId='demo-hub-library';
 assert.ok(process.env.FIRESTORE_EMULATOR_HOST,'emulator required');
 const env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('./operational-fixture.rules',import.meta.url),'utf8')}});
 const record=(db,c,id)=>doc(db,'fixtureCampaigns',c,'records',id),profile=(db,uid)=>doc(db,'fixtureProfiles',uid),member=(db,c,uid)=>doc(db,'fixtureCampaigns',c,'members',uid);
 const list=(db,c,...clauses)=>query(collection(db,'fixtureCampaigns',c,'records'),where('fixtureOnly','==',true),where('campaignId','==',c),...clauses);
 try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();
   for(const [uid,role] of [['dm','dm'],['player','player'],['otherdm','dm'],['revoked','player'],['unknown','other']]){
    await setDoc(profile(db,uid),{uid,role,active:true});
    await setDoc(member(db,'c1',uid),{role,active:uid!=='revoked'});
   }
   await setDoc(doc(db,'fixtureCampaigns','c1'),{ownerId:'dm'});
   await setDoc(doc(db,'fixtureCampaigns','c2'),{ownerId:'otherdm'});
   for(const [c,id,visibility] of [['c1','r1','shared'],['c1','r2','master'],['c1','r3','shared'],['c2','r1','shared']]){
    await setDoc(record(db,c,id),{fixtureOnly:true,campaignId:c,visibility,title:'Fixture '+id,description:'Texto sintético original'});
   }
  });
  const dm=env.authenticatedContext('dm').firestore(),p=env.authenticatedContext('player').firestore();
  await assertSucceeds(getDoc(record(dm,'c1','r2')));
  await assertSucceeds(getDoc(record(p,'c1','r1')));
  await assertFails(getDoc(record(p,'c1','r2')));
  await assertFails(getDoc(record(p,'c2','r1')));
  for(const uid of ['otherdm','revoked','unknown','unlinked'])await assertFails(getDoc(record(env.authenticatedContext(uid).firestore(),'c1','r1')));
  await assertFails(getDoc(record(env.unauthenticatedContext().firestore(),'c1','r1')));
  const shared=where('visibility','==','shared');
  const dmAll=await assertSucceeds(getDocs(list(dm,'c1',limit(100))));assert.equal(dmAll.size,3);
  const first=await assertSucceeds(getDocs(list(p,'c1',shared,orderBy('title'),limit(1))));assert.equal(first.docs[0].id,'r1');
  const next=await assertSucceeds(getDocs(list(p,'c1',shared,orderBy('title'),startAfter(first.docs[0]),limit(1))));assert.equal(next.docs[0].id,'r3');
  await assertFails(getDocs(list(p,'c1',limit(100))));
  await assertFails(getDocs(list(p,'c1',shared)));
  await assertFails(getDocs(list(p,'c1',shared,limit(101))));
  for(const db of [dm,p]){
   await assertFails(setDoc(record(db,'c1','new'),{fixtureOnly:true,campaignId:'c1',visibility:'shared'}));
   await assertFails(updateDoc(record(db,'c1','r1'),{title:'modified'}));
   await assertFails(deleteDoc(record(db,'c1','r1')));
  }
  await assertFails(updateDoc(profile(p,'player'),{role:'dm'}));
  await assertFails(updateDoc(member(p,'c1','player'),{role:'dm'}));
  await env.withSecurityRulesDisabled(async ctx=>updateDoc(member(ctx.firestore(),'c1','player'),{active:false}));
  await assertFails(getDoc(record(p,'c1','r1')));
  await assertFails(getDocs(list(p,'c1',shared,limit(1))));
 }finally{await env.cleanup()}
});
