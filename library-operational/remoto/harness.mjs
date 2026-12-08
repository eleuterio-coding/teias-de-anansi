import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {S} from '../../extractor-pinned/organizador-combate/src/schema.js';
import {E} from '../../extractor-pinned/organizador-combate/src/engine.js';
import {canonico,revisao} from '../../contrato-livros/validar.mjs';
import {abrirConjunto} from '../operacao/conjunto.mjs';
import {pacoteCombate} from '../combate/fixture.mjs';
import {escopos,novaFicha} from '../personagens/core.mjs';
import {servirLaboratorio} from './servidor.mjs';
export const A='teste-campanha-a',B='teste-campanha-b',DM='teste-mestre',PA='teste-jogador-a',PB='teste-jogador-b',PC='teste-jogador-c';
export async function ambiente(stage,{conjuracao=false,trilhas=false}={}){
 const root=mkdtempSync(join(tmpdir(),'hub-http-')),f=join(root,'fixture'),run=spawnSync('python3',['extractor-pinned/contrato-livros/gerar_fixture.py',f],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
 const raw=readFileSync(join(f,'pacote.json')),p=JSON.parse(raw),docs=new Map(p.fontes.map(x=>[x.id,readFileSync(join(f,x.id+'.bin'))])),bytes=pacoteCombate(raw,{conjuracao,trilhas}),pkg=JSON.parse(bytes);
 const dir=join(root,'conjunto');let storage=abrirConjunto(dir,{S,E,criar:true}),biblioteca=storage.biblioteca; biblioteca.registrar(bytes,docs,0);
 const catalogo=biblioteca.catalogoCriacao(),escopo=escopos(catalogo).find(x=>x.edicao==='2024');
 let op=storage.op,http=await servirLaboratorio(stage,op);
 const ref=m=>{const i=biblioteca.catalogoCriacao().itens.find(x=>x.modulo===m&&x.edicao==='2024');return {id:i.id,revisao:i.revisao}};
 const x={escopo,get biblioteca(){return biblioteca},get storage(){return storage},dir,ref, get http(){return http},get op(){return op},ficha(nome){const f=novaFicha(escopo,nome);f.entidades=[ref('m06')];return f},revisar(){const q=structuredClone(pkg),i=q.itens.find(i=>i.identidade.id===ref('m06').id);i.identidade.nome='Revisão fictícia atualizada';i.identidade.revisao_sha256=revisao(i);biblioteca.registrar(canonico(q),docs,biblioteca.consulta().geracao)},async reiniciar(){await http.fechar();storage.fechar();storage=abrirConjunto(dir,{S,E});biblioteca=storage.biblioteca;op=storage.op;http=await servirLaboratorio(stage,op)},async fechar(){await http.fechar();storage.fechar();rmSync(root,{recursive:true,force:true})}};
 return x;
}
export const manual=()=>({origem:'manual',nome:'Combatente fictício',papel:'Inimigo',criatura:null,tamanho:'',deslocamento:'',iniciativa:12,pv_total:20,pv_atual:13,atributos:'',armas:[],equipamentos:[],habilidades:'',condicoes:'',recursos:''});
export async function request(x,cookie,path,data,origin=x.http.origin){
 const r=await fetch(x.http.origin+'/api/'+path,{method:data===undefined?'GET':'POST',headers:{...(cookie?{cookie:cookie.name+'='+cookie.value}:{}),...(data!==undefined?{'content-type':'application/json',origin}: {})},body:data===undefined?undefined:JSON.stringify(data)});return {status:r.status,body:await r.json()};
}
export async function dados(x,cookie,campanha=A){const r=await request(x,cookie,'dados',{campanha});assert.equal(r.status,200,JSON.stringify(r.body));return r.body}
export async function cmd(x,cookie,comando,campanha=A){const d=await dados(x,cookie,campanha),r=await request(x,cookie,'comando',{campanha,geracao:d.estado.geracao,comando});assert.equal(r.status,200,JSON.stringify(r.body));return r.body}
export async function preparar(x){const dm=x.http.emitir(DM);await cmd(x,dm,{tipo:'contexto',id:'contexto-a',escopo:x.escopo});await cmd(x,dm,{tipo:'contexto',id:'contexto-b',escopo:x.escopo},B);return dm}
