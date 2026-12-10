import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const policy=JSON.parse(readFileSync('SOURCE-POLICY.json','utf8'));
assert.equal(policy.mode,'user-supplied-books-only');
assert.equal(policy.allowedOrigin,'user-provided-original-book');
assert.equal(policy.allowExternalDownloads,false);
assert.equal(policy.allowPublicBookPayload,false);
assert.equal(policy.importAllowed,false);
assert.equal(policy.homologated,false);
assert.equal(policy.productionAdapter,false);
assert.equal(policy.legacyDiagnosticOnly,true);
assert.deepEqual(policy.approvedSources,[]);
assert.ok(policy.excludedSources.includes('SRD'));
// Private staging exception: never grants normative admission or runtime import.
const reuse=policy.privateCandidateReuse;
assert.equal(reuse.authorized,true);
assert.deepEqual(reuse.allowedCodes,['XPHB','XDMG','XMM','XGE','TCE','MTF']);
assert.equal(reuse.scope,'six user-supplied historical ZIP packages only');
assert.equal(reuse.preserveExistingTranslations,true);
for(const k of ['allowExternalDownloads','allowPublicBookPayload','allowNormativeAdmission','allowImport','allowMechanicalExecution','inheritCertification']) assert.equal(reuse[k],false,k);
assert.equal(reuse.originalBooksRequiredForDocumentaryCertification,false);
for(const k of ['customSuppliedFilesRequiredForDocumentaryValidation','authorizedUsersOnly','declaredCustomContent']) assert.equal(reuse[k],true,k);
for(const k of ['rightsAvailabilityBlocker','officialBooksRequired']) assert.equal(reuse[k],false,k);
assert.equal(reuse.legacyDiagnosticOnly,true);
assert.equal(reuse.rights,'owner-declared custom content; private availability authorized; no independent legal certification');
const walk=p=>readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(p,e.name)):[join(p,e.name)]);
for(const path of ['.github/workflows','tests','library-operational','adapters'].filter(p=>existsSync(p))){
 for(const f of walk(path)){
  assert.ok(!/(^|\/)(srd[^/]*|test_srd[^/]*|audit_srd[^/]*)/i.test(f),'excluded active source path: '+f);
  if(f.startsWith('.github/workflows/'))assert.ok(!/SRD_CC_v|dndbeyond\.com\/compendium-images\/srd|test_srd|srd-source:/i.test(readFileSync(f,'utf8')),'excluded workflow: '+f);
 }
}
console.log('Source policy validated: book admission pending; excluded source absent from active workflow and adapter paths; import blocked.');
