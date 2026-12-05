import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,deleteField,collection,getDocs,query,where,limit,orderBy,startAfter} from 'firebase/firestore';
const projectId='demo-hub-library';
const masterEmail='master@example.invalid',playerEmail='player@example.invalid',secondEmail='second@example.invalid';
test('isolated operational authorization reconciled with observed schema',async t=>{
 assert.ok(process.env.FIRESTORE_EMULATOR_HOST,'emulator required');
 const env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('./operational-fixture.rules',import.meta.url),'utf8')}});
 const record=(db,c,id)=>doc(db,'fixtureCampaigns',c,'records',id),profile=(db,uid)=>doc(db,'fixtureProfiles',uid),member=(db,c,email)=>doc(db,'fixtureMemberships',c+'_'+email),campaign=(db,c)=>doc(db,'fixtureCampaigns',c);
 const list=(db,c,...clauses)=>query(collection(db,'fixtureCampaigns',c,'records'),where('fixtureOnly','==',true),where('campaignId','==',c),...clauses);
 const admin=fn=>env.withSecurityRulesDisabled(ctx=>fn(ctx.firestore()));
 const auth=(uid,email)=>env.authenticatedContext(uid,{email}).firestore();
 const dm=auth('dm',masterEmail),p=auth('p',playerEmail),second=auth('s',secondEmail);
 const grant={campaignId:'c1',email:playerEmail,username:'player-alias',role:'player',active:true,uid:'',characterId:'character-fixture',adventureIds:['adventure-fixture'],sessionIds:['session-fixture']};
 const shared=where('visibility','==','shared');
 try{
 await env.clearFirestore();
 await admin(async db=>{
  await setDoc(profile(db,'dm'),{uid:'dm',username:'master',role:'dm'});
  await setDoc(profile(db,'p'),{uid:'p',username:'player',role:'player'});
  await setDoc(profile(db,'s'),{uid:'s',username:'second',role:'player'});
  await setDoc(profile(db,'otherdm'),{uid:'otherdm',username:'master',role:'dm'});
  await setDoc(campaign(db,'c1'),{ownerId:'dm'});
  await setDoc(campaign(db,'c2'),{ownerId:'otherdm'});
  await setDoc(member(db,'c1',masterEmail),{campaignId:'c1',email:masterEmail,username:'master',role:'dm',active:true,uid:'dm'});
  await setDoc(member(db,'c1',playerEmail),grant);
  await setDoc(member(db,'c1',secondEmail),{...grant,email:secondEmail,username:'second',uid:'s',active:false});
  await setDoc(member(db,'c2',masterEmail),{campaignId:'c2',email:masterEmail,username:'master',role:'dm',active:true,uid:'dm'});
  // Legacy test record with UID-based ID, no email, not canonical.
  await setDoc(doc(db,'fixtureMemberships','c2_p'),{campaignId:'c2',role:'player',active:true,uid:'p'});
  for(const [c,id,visibility] of [['c1','r1','shared'],['c1','r2','master'],['c1','r3','shared'],['c2','r1','shared']])
   await setDoc(record(db,c,id),{fixtureOnly:true,campaignId:c,visibility,title:'Fixture '+id,description:'Synthetic original text'});
 });
 await t.test('master owner with canonical active membership, player shared only',async()=>{
  await assertSucceeds(getDoc(record(dm,'c1','r2')));
  await assertSucceeds(getDoc(record(p,'c1','r1')));
  await assertFails(getDoc(record(p,'c1','r2')));
  await assertFails(getDoc(record(p,'c2','r1')));
  await assertFails(getDoc(record(dm,'c2','r1')));
 });
 await t.test('anonymous, unknown email, wrong uid, inactive and missing profile denied',async()=>{
  await assertFails(getDoc(record(env.unauthenticatedContext().firestore(),'c1','r1')));
  await assertFails(getDoc(record(auth('p','other@example.invalid'),'c1','r1')));
  await assertFails(getDoc(record(auth('otherdm',masterEmail),'c1','r2')));
  await assertFails(getDoc(record(second,'c1','r1')));
  await assertFails(getDoc(record(auth('absent',playerEmail),'c1','r1')));
 });
 await t.test('legacy absent, null, empty and matching UID; conflicting UID denied',async()=>{
  for(const uid of [null,'','p']){await admin(db=>setDoc(member(db,'c1',playerEmail),{...grant,uid}));await assertSucceeds(getDoc(record(p,'c1','r1')))}
  await admin(db=>updateDoc(member(db,'c1',playerEmail),{uid:deleteField()}));
  await assertSucceeds(getDoc(record(p,'c1','r1')));
  await admin(db=>setDoc(member(db,'c1',playerEmail),{...grant,uid:'s'}));
  await assertFails(getDoc(record(p,'c1','r1')));
  await admin(db=>setDoc(member(db,'c1',playerEmail),grant));
 });
 await t.test('canonical path does not substitute for correct email, campaign, role or username',async()=>{
  for(const bad of [{email:secondEmail},{campaignId:'c2'},{role:'dm'},{username:'second'}]){
   await admin(db=>setDoc(member(db,'c1',playerEmail),{...grant,...bad}));
   await assertFails(getDoc(record(p,'c1','r1')));
  }
  await admin(db=>setDoc(member(db,'c1',playerEmail),grant));
 });
 await t.test('profile mismatch and missing campaign denied even with membership',async()=>{
  for(const bad of [{uid:'s'},{role:'dm'},{username:'second'}]){
   await admin(db=>setDoc(profile(db,'p'),{uid:'p',username:'player',role:'player',...bad}));
   await assertFails(getDoc(record(p,'c1','r1')));
  }
  await admin(db=>setDoc(profile(db,'p'),{uid:'p',username:'player',role:'player'}));
  await admin(db=>deleteDoc(campaign(db,'c1')));
  await assertFails(getDoc(record(p,'c1','r1')));
  await admin(db=>setDoc(campaign(db,'c1'),{ownerId:'dm'}));
 });
 await t.test('master empty UID denied and grant cannot substitute for ownership',async()=>{
  await admin(db=>updateDoc(member(db,'c1',masterEmail),{uid:''}));
  await assertFails(getDoc(record(dm,'c1','r2')));
  await admin(db=>updateDoc(member(db,'c1',masterEmail),{uid:'dm'}));
  await admin(db=>updateDoc(campaign(db,'c1'),{ownerId:'otherdm'}));
  await assertFails(getDoc(record(dm,'c1','r2')));
  await admin(db=>updateDoc(campaign(db,'c1'),{ownerId:'dm'}));
 });
 await t.test('query constraints and pagination',async()=>{
  const all=await assertSucceeds(getDocs(list(dm,'c1',limit(100))));assert.equal(all.size,3);
  const first=await assertSucceeds(getDocs(list(p,'c1',shared,orderBy('title'),limit(1))));assert.equal(first.docs[0].id,'r1');
  const next=await assertSucceeds(getDocs(list(p,'c1',shared,orderBy('title'),startAfter(first.docs[0]),limit(1))));assert.equal(next.docs[0].id,'r3');
  await assertFails(getDocs(list(p,'c1',limit(100))));
  await assertFails(getDocs(list(p,'c1',shared)));
  await assertFails(getDocs(list(p,'c1',shared,limit(101))));
 });
 await t.test('clients cannot write records, profiles, memberships or grant themselves access',async()=>{
  for(const db of [dm,p]){
   await assertFails(setDoc(record(db,'c1','new'),{fixtureOnly:true,campaignId:'c1',visibility:'shared'}));
   await assertFails(updateDoc(record(db,'c1','r1'),{title:'modified'}));
   await assertFails(deleteDoc(record(db,'c1','r1')));
  }
  await assertFails(updateDoc(profile(p,'p'),{role:'dm'}));
  await assertFails(updateDoc(member(p,'c1',playerEmail),{role:'dm'}));
  await assertFails(setDoc(doc(p,'fixtureAuthorizedUsers','p'),{active:true,isAdmin:true}));
 });
 await t.test('revocation denies subsequent get and list',async()=>{
  await admin(db=>updateDoc(member(db,'c1',playerEmail),{active:false}));
  await assertFails(getDoc(record(p,'c1','r1')));
  await assertFails(getDocs(list(p,'c1',shared,limit(1))));
 });
 }finally{await env.cleanup()}
});
