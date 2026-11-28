// Server-side diagnostic bridge ONLY. Never authorizes import or stores book content.
import {createHash} from 'node:crypto';
import {inspectExtractorFiles,readStoredZip,MAX_ZIP_BYTES} from '../assets/hub-library.js';
import {buildSnapshot} from '../firebase-library/diagnostic-store.mjs';
const encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function prepareDiagnosticSnapshot(input){
  if(!(input instanceof Uint8Array)||input.byteLength===0||input.byteLength>MAX_ZIP_BYTES)throw Error('invalid ZIP bytes');
  // Own immutable copy: never accept browser reports or claimed external digests.
  const bytes=Buffer.from(input),packageSha256=digest(bytes);
  const report=await inspectExtractorFiles(readStoredZip(bytes,decode),{decode,encode,digest});
  if(report.valid!==true||report.importAllowed!==false||report.interopVersion!=='hub-extractor-diagnostic/1.0'||report.scope.system!=='dnd5e')throw Error('diagnostic scope denied');
  const records=report.preview.records.map(r=>({logicalId:r.id,revisionId:r.revisionId,visibility:'master'}));
  const snapshot=buildSnapshot({scope:report.scope,packageSha256,records});
  return {snapshot,counts:{...report.counts},importAllowed:false,homologated:false};
}
