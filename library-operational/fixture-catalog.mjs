// Isolated contract candidate. No production client, no Firestore write, no execution of rules.
// Pure projection for synthetic tests. Access object MUST originate from a future trusted verifier.
import {libraryCategories} from '../assets/hub-library.js';
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,127}$/.test(x);
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const pubs=new Set(['XPHB','XDMG','XMM']);
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const exact=(o,ks)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
export function operationalGate(){
  // Not negotiable via client flags: no official contract or authorization in this branch.
  return Object.freeze({importAllowed:false,homologated:false,productionAdapter:false});
}
export function validateFixtureRecord(r){
  return exact(r,['id','publication','category','title','description','visibility','campaignId','revision'])&&id(r.id)&&pubs.has(r.publication)&&libraryCategories.includes(r.category)&&text(r.title,512)&&text(r.description,8192)&&['master','shared'].includes(r.visibility)&&id(r.campaignId)&&typeof r.revision==='string'&&/^[a-f0-9]{64}$/.test(r.revision);
}
function scope(access){
  if(!access||access.status!=='verified'||!id(access.uid)||!['dm','player'].includes(access.role)||!Array.isArray(access.memberships)||!access.memberships.length)throw Error('access denied');
  const m=new Set();
  for(const grant of access.memberships){
    if(!exact(grant,['campaignId','active','role'])||!id(grant.campaignId)||grant.active!==true||grant.role!==access.role||m.has(grant.campaignId))throw Error('membership denied');
    m.add(grant.campaignId);
  }
  return m;
}
export function projectFixtureCatalog(records,access,filters={}){
  const grants=scope(access);
  if(!Array.isArray(records)||records.length>10000)throw Error('invalid records');
  const {publication='',category='',query='',offset=0,limit=25}=filters;
  if((publication&&!pubs.has(publication))||(category&&!libraryCategories.includes(category))||typeof query!=='string'||query.length>256||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('invalid filters');
  const found=[],seen=new Set();
  for(const r of records){
    if(!validateFixtureRecord(r))throw Error('inconsistent record');
    const key=JSON.stringify([r.campaignId,r.publication,r.id]);
    if(seen.has(key))throw Error('duplicate identity');
    seen.add(key);
    if(!grants.has(r.campaignId)||(access.role==='player'&&r.visibility!=='shared'))continue;
    if(publication&&r.publication!==publication||category&&r.category!==category||query&&!norm(r.title).includes(norm(query)))continue;
    found.push({...r});
  }
  found.sort((a,b)=>[a.campaignId,a.publication,a.id].join('/').localeCompare([b.campaignId,b.publication,b.id].join('/'),'en'));
  return {total:found.length,records:found.slice(offset,offset+limit),importAllowed:false,fixtureOnly:true};
}
