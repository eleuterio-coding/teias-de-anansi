import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avaliarProntidaoPublicacao, REQUISITOS_PUBLICACAO } from '../publication-gate.mjs';
const plano = JSON.parse(readFileSync(new URL('../PLANO-PUBLICACAO.json', import.meta.url), 'utf8'));
const politica = JSON.parse(readFileSync(new URL('../SOURCE-POLICY.json', import.meta.url), 'utf8'));
const copia = x => JSON.parse(JSON.stringify(x));

test('O9 vem depois de O8 e publica somente sob autorização futura', () => {
  assert.equal(plano.etapa_final, 'O9');
  assert.equal(plano.estado, 'bloqueada');
  assert.equal(plano.aprovacao_expressa_do_responsavel, false);
  assert.deepEqual(plano.requisitos.map(x => x.id), REQUISITOS_PUBLICACAO);
  assert.equal(new Set(REQUISITOS_PUBLICACAO).size, REQUISITOS_PUBLICACAO.length);
});
test('Estado e política atuais bloqueiam prontidão e não efetuam publicação', () => {
  const r = avaliarProntidaoPublicacao(plano, politica);
  assert.equal(r.prontoParaSolicitarAutorizacao, false);
  assert.equal(r.publicacaoAutorizada, false);
  assert.equal(r.autorizacaoExternaObrigatoria, true);
  assert.ok(r.bloqueios.includes('homologacao_nao_confirmada'));
  assert.ok(r.bloqueios.includes('adaptador_producao_nao_homologado'));
  assert.equal(politica.importAllowed, false);
  assert.equal(politica.allowPublicBookPayload, false);
});
test('Cada requisito ausente, sem aprovação ou sem evidência falha fechado', () => {
  const pol = {...copia(politica), homologated:true, productionAdapter:true};
  const aprovado = copia(plano);
  for (const r of aprovado.requisitos) {r.estado='aprovado'; r.evidencias=['registro-de-teste'];}
  assert.equal(avaliarProntidaoPublicacao(aprovado, pol).prontoParaSolicitarAutorizacao,true);
  for (const id of REQUISITOS_PUBLICACAO) {
    const caso=copia(aprovado);
    caso.requisitos.find(x=>x.id===id).evidencias=[];
    assert.equal(avaliarProntidaoPublicacao(caso,pol).prontoParaSolicitarAutorizacao,false,id);
  }
  const missing=copia(aprovado);missing.requisitos.pop();
  assert.equal(avaliarProntidaoPublicacao(missing,pol).prontoParaSolicitarAutorizacao,false);
});
test('Nenhum cenário autoriza deploy automático nem alteração dos bloqueios', () => {
  const caso = copia(plano), pol=copia(politica);
  for (const r of caso.requisitos) {r.estado='aprovado';r.evidencias=['exemplo'];}
  pol.homologated=true;pol.productionAdapter=true;
  assert.equal(avaliarProntidaoPublicacao(caso,pol).publicacaoAutorizada,false);
  pol.allowPublicBookPayload=true;
  assert.ok(avaliarProntidaoPublicacao(caso,pol).bloqueios.includes('politica_de_fontes_invalida'));
  pol.allowPublicBookPayload=false;pol.importAllowed=true;
  assert.ok(avaliarProntidaoPublicacao(caso,pol).bloqueios.includes('importacao_nao_bloqueada'));
  assert.equal(caso.operacoes_realizadas.deploy,false);
  assert.equal(caso.operacoes_realizadas.importacao,false);
});
test('Política atual não permite produção, conteúdo público ou importação',()=>{
  assert.equal(politica.productionAdapter,false);
  assert.equal(politica.homologated,false);
  assert.equal(politica.importAllowed,false);
  assert.equal(politica.allowPublicBookPayload,false);
  assert.deepEqual(politica.approvedSources,[]);
});
