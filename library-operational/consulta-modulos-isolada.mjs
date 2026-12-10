// PONTE LOCAL: projeta resposta Python da consulta privada nos 25 módulos existentes.
// Não liga ao HTTP/Firebase/bundle, não autoriza importação ou escrita persistente.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const t=JSON.parse(readFileSync(new URL('../contrato-livros/taxonomia.json',import.meta.url),'utf8'));
const modulos=new Map(t.modulos.map(x=>[x.id.toLowerCase(),x.nome]));
const code=new Set(['XPHB','XDMG','XMM','XGE','TCE','MTF']);
const isObj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const only=(o,keys)=>isObj(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const rowkeys=['livro','modulo','categoria','nome','ancora_id','referencia_historica','valido_contrato_oficial','bloquear_importacao'];
function check(cond,msg){if(!cond)throw Error(msg)}
export function prepararModulosConsultivos(consulta){
 check(t.versao==='hub-taxonomia/1.0-candidata'&&modulos.size===25,'Taxonomia M01–M25 incompatível');
 check(isObj(consulta)&&consulta.formato==='hub-consulta-consultiva-privada/1.0', 'Resposta fora do contrato consultivo');
 check(consulta.bloquear_importacao===true&&consulta.homologacao_tecnica===false&&consulta.persistencia===false&&consulta.execucao_mecanica===false,'Gate operacional violado');
 check(consulta.sha256_conferido===true,'SHA-256 da prévia privada não conferido');
 check(Number.isSafeInteger(consulta.total_linhas_validadas)&&consulta.total_linhas_validadas>=0&&consulta.total_linhas_validadas<=10000&&Number.isSafeInteger(consulta.total_correspondencias)&&consulta.total_correspondencias>=0&&consulta.total_correspondencias<=consulta.total_linhas_validadas,'Total de consulta inválido');
 check(Number.isSafeInteger(consulta.offset)&&consulta.offset>=0&&Number.isSafeInteger(consulta.limite)&&consulta.limite>=1&&consulta.limite<=100,'Paginação inválida');
 const items=consulta.retornados;
 check(Array.isArray(items)&&items.length<=consulta.limite&&items.length<=consulta.total_correspondencias,'Itens de consulta inválidos');
 check(consulta.offset+items.length<=consulta.total_correspondencias,'Página excede o total de correspondências');
 const byModule=new Map();const ids=new Set();
 const safe=[];
 for(const r of items){
  check(only(r,rowkeys)&&code.has(r.livro)&&modulos.has(r.modulo)&&r.bloquear_importacao===true&&r.valido_contrato_oficial===false,'Registro não consultivo ou módulo desconhecido');
  check(hex(r.ancora_id)&&typeof r.categoria==='string'&&/^[a-z][A-Za-z0-9]{0,79}$/.test(r.categoria)&&typeof r.nome==='string'&&r.nome.length>0&&r.nome.length<=512,'Campos de registro inválidos');
  check(typeof r.referencia_historica==='string'&&r.referencia_historica.length<=1024&&
        /^data\/[a-zA-Z0-9._/-]+\.json#\/[a-zA-Z0-9_./~%-]+$/.test(r.referencia_historica)&&
        !r.referencia_historica.split('#')[0].split('/').includes('..'), 'Rastreio não confirmado');
  const [path,pointer]=r.referencia_historica.split('#');
  const computed=createHash('sha256').update(r.livro+'|'+path+'|'+pointer).digest('hex');
  check(r.ancora_id===computed, 'Âncora e localizador histórico divergentes');
  check(!ids.has(r.ancora_id),'Duplicidade de âncora');ids.add(r.ancora_id);
  byModule.set(r.modulo,(byModule.get(r.modulo)??0)+1);
  // Não expõe fonte, página PDF, conteúdo mecânico ou revisionId fictícios.
  safe.push(Object.freeze({ancora_id:r.ancora_id,livro:r.livro,modulo:r.modulo,modulo_nome:modulos.get(r.modulo),categoria:r.categoria,nome:r.nome,bloquear_importacao:true}));
 }
 return Object.freeze({formato:'hub-grade-modular-consultiva/1.0',modulos:Object.freeze([...modulos].map(([id,nome])=>Object.freeze({id,nome,quantidade_na_pagina:byModule.get(id)??0}))),itens:Object.freeze(safe),total_correspondencias:consulta.total_correspondencias,retornados:safe.length,importacao:false,persistencia:false,execucao_mecanica:false,homologacao_tecnica:false,escopo:'laboratorio_somente_leitura'});
}
