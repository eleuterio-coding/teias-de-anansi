// Unifica apenas montagem descartável; não modifica assets rastreados.
import {writeFile} from 'node:fs/promises';
import {resolve,join,sep} from 'node:path';
import assert from 'node:assert/strict';
import {abrirBiblioteca} from '../livros/store.mjs';
import {taxonomia} from '../../contrato-livros/validar.mjs';
const [out,dir]=process.argv.slice(2).map(x=>resolve(x)),root=process.cwd();
assert.ok(process.argv.length===4&&out!==root&&!out.startsWith(root+sep)&&dir!==root&&!dir.startsWith(root+sep));
const b=abrirBiblioteca(dir),projection=b.consulta({limite:100}),catalogo=b.catalogoCriacao();
assert.equal(projection.total,projection.itens.length);assert.equal(projection.geracao,catalogo.geracao);assert.deepEqual(projection.itens.map(i=>[i.id,i.revisao]).sort(),catalogo.itens.map(i=>[i.id,i.revisao]).sort());
const assets=join(out,'assets');
await writeFile(join(assets,'catalogo-unico.mjs'),'export const dados='+JSON.stringify({projection,taxonomia}).replace(/</g,'\\u003c')+';\nexport const catalogo='+JSON.stringify(catalogo).replace(/</g,'\\u003c')+';\n');
await writeFile(join(assets,'biblioteca-dados.mjs'),'export {dados} from "./catalogo-unico.mjs";\n');
for(const f of ['ficha-catalogo.mjs','combate-catalogo.mjs'])await writeFile(join(assets,f),'export {catalogo} from "./catalogo-unico.mjs";\n');
console.log('Catálogo único: '+catalogo.itens.length+' registros, geração '+catalogo.geracao+' em todas as áreas.');
