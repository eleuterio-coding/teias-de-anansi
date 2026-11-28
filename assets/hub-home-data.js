// Painel inicial: leitura de registros autorizados. Sem gravações ou dados de exemplo.
const clean = value => typeof value === "string" ? value.trim() : "";
const segment = value => typeof value === "string" && value.length > 0 && !value.includes("/") && value !== "." && value !== "..";
const unique = values => [...new Set(values.filter(segment))].sort();
const array = value => Array.isArray(value) ? value : [];
const statusKey = value => clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[\s_-]+/g,"");
const activeStatus = new Set(["active","current","inprogress","ongoing","ativo","ativa","emandamento","atual"]);
const nextStatus = new Set(["upcoming","scheduled","planned","proxima","proximo","agendada","agendado","planejada","planejado"]);
const completeStatus = new Set(["completed","complete","finished","done","concluida","concluido","finalizada","finalizado","encerrada","encerrado","archived","arquivada","arquivado"]);
export function toMillis(value) {
  if(value == null) return null;
  try {
    const n = typeof value.toMillis === "function" ? value.toMillis() :
      value instanceof Date ? value.getTime() :
      typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) ? Date.parse(value) :
      typeof value === "object" && Number.isFinite(value.seconds) ? value.seconds*1000 + (Number(value.nanoseconds)||0)/1e6 : NaN;
    return Number.isFinite(n) && Math.abs(n)<=8640000000000000 ? n : null;
  } catch { return null; }
}
const firstTime = (...values) => values.map(toMillis).find(value=>value!==null) ?? null;
function record(doc,kind,campaignId=null) {
  const d=doc.data;
  return {id:doc.id,campaignId,kind,title:clean(d.name)||clean(d.title)||null,
    status:statusKey(d.status),updatedAt:firstTime(d.serverUpdatedAt,d.updatedAt),
    scheduledAt:firstTime(d.scheduledAt,d.startAt,d.date,d.startDate),
    adventureId:segment(d.adventureId)?d.adventureId:null,
    currentAdventureId:segment(d.currentAdventureId)?d.currentAdventureId:null,
    currentSessionId:segment(d.currentSessionId)?d.currentSessionId:null,
    setting:clean(d.setting)||clean(d.world)||null};
}
function bucket() {return {records:[],complete:true};}
function merge(b,docs,kind,campaignId) {
  for(const doc of docs) if(segment(doc.id)&&doc.data&&typeof doc.data==="object") b.records.push(record(doc,kind,campaignId));
  else b.complete=false;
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
  const byPointer=(records,field)=>choice(records,r=>c.some(campaign=>campaign.id===r.campaignId&&campaign[field]===r.id));
  const select=(records,field)=>{const explicit=byPointer(records,field);return explicit.state==="unknown"?choice(records,r=>activeStatus.has(r.status)):explicit;};
  const currentSession=select(s,"currentSessionId"),currentAdventure=select(a,"currentAdventureId");
  let currentCampaign=choice(c,r=>activeStatus.has(r.status));
  if(currentCampaign.state==="unknown"&&currentSession.record)currentCampaign=choice(c,r=>r.id===currentSession.record.campaignId);
  if(currentCampaign.state==="unknown"&&currentAdventure.record)currentCampaign=choice(c,r=>r.id===currentAdventure.record.campaignId);
  const future=s.filter(r=>r.scheduledAt!==null&&r.scheduledAt>=now&&nextStatus.has(r.status)&&r!==currentSession.record).sort((x,y)=>x.scheduledAt-y.scheduledAt||x.id.localeCompare(y.id));
  const nextSession=future.length?(future.length>1&&future[0].scheduledAt===future[1].scheduledAt?{record:null,state:"multiple"}:{record:future[0],state:"found"}):choice(s,r=>nextStatus.has(r.status)&&!completeStatus.has(r.status)&&r!==currentSession.record&&(r.scheduledAt===null||r.scheduledAt>=now));
  const recent=[...c,...a,...s,...characters.records].filter(r=>r.updatedAt!==null).sort((x,y)=>y.updatedAt-x.updatedAt||x.id.localeCompare(y.id)).slice(0,5);
  return {currentCampaign,currentAdventure,currentSession,nextSession,recent};
}
// api fornece consultas server-only. Nunca aceita um papel vindo da interface sem nova verificação.
export async function loadHomeDashboard(api,expectedUid,expectedRole) {
  const assertSession=()=>{if(api.identity()?.uid!==expectedUid)throw Error("session-changed");};
  assertSession();
  const access=await api.verify(expectedUid);
  assertSession();
  if(access.status!=="verified"||access.role!==expectedRole||!["dm","player"].includes(access.role))throw Error("access-denied");
  const identity=api.identity();
  const email=clean(identity.email).toLowerCase();
  if(!email)throw Error("access-denied");
  const role=access.role;
  const memberships=await api.query(["memberships"],"email",email);
  assertSession();
  if(role==="dm") memberships.push(...await api.query(["memberships"],"uid",expectedUid));
  assertSession();
  const groups=new Map();
  for(const {data:m} of memberships) {
    if(m.active!==true||m.role!==role||!segment(m.campaignId))continue;
    if(clean(m.uid)&&m.uid!==expectedUid)continue;
    if(clean(m.email).toLowerCase()!==email&&!(role==="dm"&&m.uid===expectedUid))continue;
    const group=groups.get(m.campaignId)||{adventures:[],sessions:[],characters:[],known:{adventures:true,sessions:true,characters:true}};
    if(role==="player"){group.known.adventures&&=Array.isArray(m.adventureIds);group.known.sessions&&=Array.isArray(m.sessionIds);group.known.characters&&=Object.prototype.hasOwnProperty.call(m,"characterId")&&(m.characterId===null||segment(m.characterId));}
    group.adventures.push(...array(m.adventureIds));group.sessions.push(...array(m.sessionIds));
    if(segment(m.characterId))group.characters.push(m.characterId);
    groups.set(m.campaignId,group);
  }
  if(groups.size===0)throw Error("membership-unavailable");
  const data={campaigns:bucket(),adventures:bucket(),sessions:bucket(),characters:bucket()};
  // Apenas campanhas dos vínculos verificados; não lê private/shared nem subcoleções desconhecidas.
  for(const [campaignId,group] of groups) {
    assertSession();
    let campaign;
    try {campaign=await api.get(["campaigns",campaignId]);}
    catch {for(const b of Object.values(data))b.complete=false;continue;}
    assertSession();
    if(!campaign || (role==="dm"&&campaign.data.ownerId!==expectedUid)) {for(const b of Object.values(data))b.complete=false;continue;}
    merge(data.campaigns,[campaign],"campaign",null);
    for(const [key,collection,kind] of [["adventures","adventureViews","adventure"],["sessions","sessions","session"],["characters","characters","character"]]) {
      assertSession();
      const b=data[key],path=["campaigns",campaignId,collection];
      if(role==="dm") {
        try {merge(b,await api.list(path),kind,campaignId);}catch{b.complete=false;}
      } else {
        // Jogador: apenas IDs explícitos concedidos no vínculo. Sem varrer subcoleções.
        if(!group.known[key]||group[key].some(id=>!segment(id)))b.complete=false;
        for(const id of unique(group[key])) {
          assertSession();
          try {const doc=await api.get([...path,id]);if(doc)merge(b,[doc],kind,campaignId);else b.complete=false;}catch{b.complete=false;}
        }
      }
    }
  }
  assertSession();
  const finalAccess=await api.verify(expectedUid);
  assertSession();
  if(finalAccess.status!=="verified"||finalAccess.role!==role)throw Error("access-denied");
  for(const b of Object.values(data))b.records=uniqueRecords(b.records);
  return {data,summary:summarizeDashboard(data),role,displayName:finalAccess.displayName||null,loadedAt:Date.now()};
}
