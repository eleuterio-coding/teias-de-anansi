// Painel inicial: leitura de registros autorizados. Sem gravações ou dados de exemplo.
const clean = value => typeof value === "string" ? value.trim() : "";
const segment = value => typeof value === "string" && value.length > 0 && !value.includes("/") && value !== "." && value !== "..";
const unique = values => [...new Set(values.filter(segment))].sort();
const array = value => Array.isArray(value) ? value : [];
const statusKey = value => clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[\s_-]+/g,"");
const activeStatus = new Set(["active","current","inprogress","ongoing","ativo","ativa","emandamento","atual"]);
const nextStatus = new Set(["upcoming","scheduled","planned","proxima","proximo","agendada","agendado","planejada","planejado"]);
const completeStatus = new Set(["completed","complete","finished","done","concluida","concluido","finalizada","finalizado","encerrada","encerrado","archived","arquivada","arquivado","cancelled","canceled","cancelada","cancelado"]);
export function toMillis(value) {
  if(value == null) return null;
  try {
    const n = typeof value.toMillis === "function" ? value.toMillis() :
      value instanceof Date ? value.getTime() :
      typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) ? Date.parse(value) :
      typeof value === "object" && Number.isFinite(value.seconds) ? value.seconds*1000 + (Number(value.nanoseconds)||0)/1e6 : NaN;
    if(typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==value))return null;
    return Number.isFinite(n) && Math.abs(n)<=8640000000000000 ? n : null;
  } catch { return null; }
}
const firstTime = (...values) => values.map(toMillis).find(value=>value!==null) ?? null;
function imageSource(value) {
  // Apenas imagens raster embutidas no registro autorizado. Não carrega hosts externos.
  return typeof value==="string"&&value.length<=1400000&&/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:null;
}
function record(doc,kind,campaignId=null) {
  const d=doc.data;
  const scheduled=[d.scheduledAt,d.startAt,d.date,d.startDate].find(v=>toMillis(v)!==null);
  return {id:doc.id,campaignId,kind,title:clean(d.name)||clean(d.title)||null,
    image:[d.coverDataUrl,d.imageDataUrl,d.avatarDataUrl].map(imageSource).find(Boolean)||null,status:statusKey(d.status),updatedAt:firstTime(d.serverUpdatedAt,d.updatedAt),
    scheduledAt:toMillis(scheduled),
    dateOnly:typeof scheduled==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(scheduled)?scheduled:null,
    adventureId:segment(d.adventureId)?d.adventureId:null,
    currentAdventureId:segment(d.currentAdventureId)?d.currentAdventureId:null,
    currentSessionId:segment(d.currentSessionId)?d.currentSessionId:null,
    setting:clean(d.setting)||clean(d.world)||null};
}
function bucket() {return {records:[],complete:true,issues:[]};}
function incomplete(b,reason){b.complete=false;if(!b.issues.includes(reason))b.issues.push(reason);}
function errorKind(error){return String(error?.code||"").endsWith("permission-denied")?"permission-denied":"read-unavailable";}
function merge(b,docs,kind,campaignId) {
  for(const doc of docs) if(doc&&segment(doc.id)&&doc.data&&typeof doc.data==="object"&&!Array.isArray(doc.data)) b.records.push(record(doc,kind,campaignId));
  else incomplete(b,"invalid-record");
}
function uniqueRecords(records) {
  return [...new Map(records.map(r=>[JSON.stringify([r.campaignId,r.id]),r])).values()];
}
function choice(records,predicate) {
  const matches=records.filter(predicate);
  return matches.length===1?{record:matches[0],state:"found"}:{record:null,state:matches.length?"multiple":"unknown"};
}
export function summarizeDashboard(data,now=Date.now()) {
  const {campaigns,adventures,sessions,characters}=data;
  const c=campaigns.records,a=adventures.records,s=sessions.records;
  const select=(records,field,campaignId=null)=>{
    const relevant=c.filter(x=>!campaignId||x.id===campaignId);
    const pointers=relevant.filter(x=>x[field]);
    const candidates=records.filter(r=>!campaignId||r.campaignId===campaignId);
    if(pointers.length){
      if(pointers.some(x=>!candidates.some(r=>r.campaignId===x.id&&r.id===x[field]&&!completeStatus.has(r.status))))return {record:null,state:"unresolved"};
      const explicit=choice(candidates,r=>pointers.some(x=>x.id===r.campaignId&&x[field]===r.id)&&!completeStatus.has(r.status));
      return explicit.state==="unknown"?{record:null,state:"unresolved"}:explicit;
    }
    return choice(candidates,r=>activeStatus.has(r.status));
  };
  let currentCampaign=choice(c,r=>activeStatus.has(r.status));
  if(currentCampaign.record)currentCampaign.source="status";
  let currentSession=select(s,"currentSessionId",currentCampaign.record?.id);
  let currentAdventure=select(a,"currentAdventureId",currentCampaign.record?.id);
  if(currentCampaign.state==="unknown"){
    const ids=[...new Set([currentSession.record?.campaignId,currentAdventure.record?.campaignId].filter(Boolean))];
    if(ids.length===1)currentCampaign=choice(c,r=>r.id===ids[0]&&!completeStatus.has(r.status));
    else if(ids.length>1)currentCampaign={record:null,state:"multiple"};
  }
  if(currentCampaign.state==="multiple"){
    currentSession={record:null,state:"multiple"};currentAdventure={record:null,state:"multiple"};
  }
  if(currentSession.record?.adventureId){
    const linked=choice(a,r=>r.campaignId===currentSession.record.campaignId&&r.id===currentSession.record.adventureId&&!completeStatus.has(r.status));
    if(currentAdventure.state==="unknown"&&linked.record)currentAdventure=linked;
    else if(currentAdventure.record&&(currentAdventure.record.id!==currentSession.record.adventureId||currentAdventure.record.campaignId!==currentSession.record.campaignId))currentAdventure={record:null,state:"conflict"};
  }
  const today=new Date(now);const day=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
  const future=s.filter(r=>r.scheduledAt!==null&&(r.dateOnly?r.dateOnly>=day:r.scheduledAt>=now)&&nextStatus.has(r.status)&&r!==currentSession.record&&(!currentCampaign.record||r.campaignId===currentCampaign.record.id)).sort((x,y)=>x.scheduledAt-y.scheduledAt||x.id.localeCompare(y.id));
  const nextSession=future.length?(future.length>1&&future[0].scheduledAt===future[1].scheduledAt?{record:null,state:"multiple"}:{record:future[0],state:"found"}):{record:null,state:"unknown"};
  const recent=[...c,...a,...s,...characters.records].filter(r=>r.updatedAt!==null&&r.updatedAt<=now).sort((x,y)=>y.updatedAt-x.updatedAt||x.id.localeCompare(y.id)).slice(0,5);
  return {currentCampaign,currentAdventure,currentSession,nextSession,recent};
}
// Escopo derivado exclusivamente da verificação de acesso do aplicativo.
export function buildHomeScope(access) {
  if(!Array.isArray(access.memberships)||!access.memberships.length)throw Error("membership-unavailable");
  const groups=new Map();
  for(const m of access.memberships){
    if(!m||!segment(m.campaignId))throw Error("membership-invalid");
    const grant={adventures:unique(array(m.adventureIds)),sessions:unique(array(m.sessionIds)),characters:segment(m.characterId)?[m.characterId]:[],
      known:{adventures:Array.isArray(m.adventureIds)&&m.adventureIds.every(segment),sessions:Array.isArray(m.sessionIds)&&m.sessionIds.every(segment),characters:m.characterId===null||segment(m.characterId)}};
    if(access.role==="dm"){groups.set(m.campaignId,{adventures:[],sessions:[],characters:[],known:{adventures:true,sessions:true,characters:true}});continue;}
    const existing=groups.get(m.campaignId);
    // Vínculos ativos duplicados não ampliam acesso por união de concessões.
    if(existing&&JSON.stringify(existing)!==JSON.stringify(grant))throw Error("membership-conflict");
    groups.set(m.campaignId,grant);
  }
  return [...groups].sort(([a],[b])=>a<b?-1:a>b?1:0);
}
export async function loadHomeDashboard(api,expectedUid,expectedRole) {
  const assertSession=()=>{if(api.identity()?.uid!==expectedUid||api.isCurrent?.()===false)throw Error("session-changed");};
  const verify=async()=>{assertSession();const access=await api.verify(expectedUid);assertSession();if(access.status!=="verified"||access.role!==expectedRole||!["dm","player"].includes(access.role))throw Error(access.status==="unavailable"?"verification-unavailable":"access-denied");return access;};
  const access=await verify(),groups=buildHomeScope(access),role=access.role;
  const data={campaigns:bucket(),adventures:bucket(),sessions:bucket(),characters:bucket()};
  for(const [campaignId,group] of groups) {
    assertSession();
    let campaign;
    try {campaign=await api.get(["campaigns",campaignId]);}
    catch(error){assertSession();for(const b of Object.values(data))incomplete(b,errorKind(error));continue;}
    assertSession();
    if(!campaign||campaign.id!==campaignId||!campaign.data||typeof campaign.data!=="object"||Array.isArray(campaign.data)||(role==="dm"&&campaign.data.ownerId!==expectedUid)){for(const b of Object.values(data))incomplete(b,"campaign-unconfirmed");continue;}
    merge(data.campaigns,[campaign],"campaign",null);
    for(const [key,collection,kind] of [["adventures","adventureViews","adventure"],["sessions","sessions","session"],["characters","characters","character"]]) {
      assertSession();
      const b=data[key],path=["campaigns",campaignId,collection];
      if(role==="dm"){
        try {const docs=await api.list(path);assertSession();merge(b,docs,kind,campaignId);}catch(error){assertSession();incomplete(b,errorKind(error));}
      } else {
        if(!group.known[key])incomplete(b,"grant-unconfirmed");
        for(const id of group[key]){
          assertSession();
          try{const doc=await api.get([...path,id]);assertSession();if(doc&&doc.id===id)merge(b,[doc],kind,campaignId);else incomplete(b,"record-unconfirmed");}catch(error){assertSession();incomplete(b,errorKind(error));}
        }
      }
    }
  }
  const finalAccess=await verify();
  if(JSON.stringify(groups)!==JSON.stringify(buildHomeScope(finalAccess)))throw Error("membership-changed");
  assertSession();
  for(const b of Object.values(data))b.records=uniqueRecords(b.records);
  return {data,summary:summarizeDashboard(data),role,displayName:finalAccess.displayName||null,loadedAt:Date.now()};
}
