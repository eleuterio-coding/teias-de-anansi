import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {indexarConsultaModularIsolada} from '../library-operational/indice-consultivo-isolado.mjs';
const hash = x => createHash('sha256').update(x).digest('hex');
const linha = (i, modulo='m01', livro='XPHB') => ({
  livro,modulo,categoria:'item',nome:'Teste sintetico '+i,
  ancora_id:hash(livro+'|data/sintetico.json|/item/'+i),
  referencia_historica:'data/sintetico.json#/item/'+i,
  valido_contrato_oficial:false,bloquear_importacao:true
});
const pagina = (linhas,offset=0,total=linhas.length,outros={}) => ({
  formato:'hub-consulta-consultiva-privada/1.0',
  total_linhas_validadas:100,total_correspondencias:total,
  offset,limite:25,retornados:linhas,sha256_conferido:true,
  consulta_id:'a'.repeat(64),
  bloquear_importacao:true,homologacao_tecnica:false,
  persistencia:false,execucao_mecanica:false,...outros
});
test('25 modulos, nomes de itens nunca vazam para o indice',()=>{
  const rows=Array.from({length:25},(_,i)=>linha(i,'m'+String(i+1).padStart(2,'0')));
  const out=indexarConsultaModularIsolada([pagina(rows)]);
  assert.equal(out.modulos.length,25);
  assert.equal(out.modulos_com_registros,25);
  assert.equal(out.candidatos_indexados,25);
  assert.equal(out.candidatos_restantes,0);
  assert.equal(out.completo_na_consulta,true);
  assert.equal(out.livros.find(x=>x.codigo==='XPHB').quantidade,25);
  assert.deepEqual([out.importacao,out.persistencia,out.execucao_mecanica,out.homologacao_tecnica],[false,false,false,false]);
  assert.equal(JSON.stringify(out).includes('Teste sintetico'),false);
  assert.equal(JSON.stringify(out).includes('ancora_id'),false);
});
test('paginas consecutivas e cobertura parcial',()=>{
  const out=indexarConsultaModularIsolada([pagina([linha(1,'m01')],0,3),pagina([linha(2,'m25')],1,3)]);
  assert.equal(out.candidatos_indexados,2);
  assert.equal(out.candidatos_restantes,1);
  assert.equal(out.completo_na_consulta,false);
  assert.equal(out.proximo_offset,2);
  assert.equal(out.modulos.find(x=>x.id==='m18').quantidade,0);
  assert.equal(out.modulos.find(x=>x.id==='m25').quantidade,1);
});
test('consulta vazia nao equivale a cobertura documental',()=>{
  const out=indexarConsultaModularIsolada([pagina([],0,0)]);
  assert.equal(out.modulos_com_registros,0);
  assert.equal(out.completo_na_consulta,true);
});
test('rejeita lacunas, ordem, vazios indevidos e duplicidades',()=>{
  const a=pagina([linha(1)],0,3);
  for(const b of [pagina([linha(2)],2,3),pagina([linha(2)],0,3),
    pagina([],1,3),pagina([linha(1)],1,3)]){
    assert.throws(()=>indexarConsultaModularIsolada([a,b]));
  }
});
test('rejeita metadados, SHA e flags permissivas',()=>{
  const a=pagina([linha(1)],0,2);
  for(const b of [pagina([linha(2)],1,3),pagina([linha(2)],1,2,{total_linhas_validadas:101}),
    pagina([linha(2)],1,2,{sha256_conferido:false}),pagina([linha(2)],1,2,{persistencia:true})]){
    assert.throws(()=>indexarConsultaModularIsolada([a,b]));
  }
});
test('nao mistura filtros e previas diferentes com contagens iguais',()=>{
  const a=pagina([linha(1)],0,2);
  const b=pagina([linha(2)],1,2,{consulta_id:'b'.repeat(64)});
  assert.throws(()=>indexarConsultaModularIsolada([a,b]),/consultas ou filtros/);
  assert.throws(()=>indexarConsultaModularIsolada([pagina([linha(1)],0,1,{consulta_id:null})]),/Identidade/);
  assert.throws(()=>indexarConsultaModularIsolada([pagina([linha(1)],0,1,{consulta_id:'x'.repeat(64)})]),/Identidade/);
});
test('rejeita payload editorial e entradas excessivas',()=>{
  assert.throws(()=>indexarConsultaModularIsolada([pagina([{...linha(1),texto_integral:'privado'}])]),/não consultivo/);
  assert.throws(()=>indexarConsultaModularIsolada([pagina([linha(1)],0,10001)]),/Total/);
  assert.throws(()=>indexarConsultaModularIsolada([]),/Lote/);
});
