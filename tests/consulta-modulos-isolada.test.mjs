import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prepararModulosConsultivos} from '../library-operational/consulta-modulos-isolada.mjs';
const row=(modulo='m14',i=0)=>({livro:'XDMG',modulo,categoria:'item',nome:'Exemplo fictício '+i,ancora_id:createHash('sha256').update('XDMG|data/fixture.json|/item/'+i).digest('hex'),referencia_historica:'data/fixture.json#/item/'+i,valido_contrato_oficial:false,bloquear_importacao:true});
const make=(rows=[row('m14',1),row('m23',2)])=>({formato:'hub-consulta-consultiva-privada/1.0',total_linhas_validadas:100,total_correspondencias:rows.length,offset:0,limite:25,retornados:rows,sha256_conferido:true,bloquear_importacao:true,homologacao_tecnica:false,persistencia:false,execucao_mecanica:false});
test('todos os 25 módulos candidatos estão representados sem conteúdo editorial',()=>{const r=prepararModulosConsultivos(make());assert.equal(r.modulos.length,25);assert.equal(r.modulos.find(x=>x.id==='m14').nome,'Comércio e Despesas');assert.equal(r.modulos.find(x=>x.id==='m23').quantidade_na_pagina,1);assert.equal(r.itens.length,2);assert.equal(r.itens[0].modulo_nome,'Comércio e Despesas');assert.equal(r.itens[0].bloquear_importacao,true);assert.equal('referencia_historica' in r.itens[0],false);});
test('paginação vazia e 25 módulos não concedem persistência',()=>{const r=prepararModulosConsultivos(make([]));assert.equal(r.itens.length,0);assert.equal(r.importacao,false);assert.equal(r.persistencia,false);assert.equal(r.execucao_mecanica,false);assert.equal(r.modulos.every(m=>m.quantidade_na_pagina===0),true)});
test('rejeita flags de promoção e inserção de informação de livro',()=>{for(const patch of [{bloquear_importacao:false},{homologacao_tecnica:true},{persistencia:true},{execucao_mecanica:true}])assert.throws(()=>prepararModulosConsultivos({...make(),...patch}),/Gate/);assert.throws(()=>prepararModulosConsultivos(make([{...row('m14',1),descricao:'não publicar'}])),/não consultivo/);});
test('rejeita módulo inexistente e identidade duplicada',()=>{assert.throws(()=>prepararModulosConsultivos(make([row('m26',2)])),/módulo desconhecido/);assert.throws(()=>prepararModulosConsultivos(make([row('m14',1),row('m14',1)])),/Duplicidade/)});
test('rejeita paginação, rastreio e conteúdo excedente',()=>{assert.throws(()=>prepararModulosConsultivos({...make(),limite:0}),/Paginação/);assert.throws(()=>prepararModulosConsultivos(make([{...row('m14',1),referencia_historica:'https://externo.invalid/arquivo'}])),/Rastreio/);assert.throws(()=>prepararModulosConsultivos(make([{...row('m14',1),nome:'x'.repeat(513)}])),/Campos/)});

test('rejeita consulta sem SHA verificado e âncora adulterada',()=>{
 assert.throws(()=>prepararModulosConsultivos({...make(),sha256_conferido:false}),/SHA-256/);
 assert.throws(()=>prepararModulosConsultivos(make([{...row('m14',1),ancora_id:'0'.repeat(64)}])),/Âncora/);
});
test('rejeita página que excede quantidade total',()=>{
 assert.throws(()=>prepararModulosConsultivos({...make(),offset:100}),/Página excede/);
});
