import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const load=n=>import(pathToFileURL(join(resolve(process.argv[2]),'assets',n)).href);
const b=(await load('biblioteca-dados.mjs')).dados.projection,f=(await load('ficha-catalogo.mjs')).catalogo,c=(await load('combate-catalogo.mjs')).catalogo;
assert.equal(b.total,7);assert.equal(f.itens.length,7);assert.equal(b.geracao,f.geracao);assert.equal(f,c);
assert.deepEqual(b.itens.map(i=>[i.id,i.revisao]).sort(),c.itens.map(i=>[i.id,i.revisao]).sort());
console.log('Catálogo único confirmado: sete identidades/revisões, uma geração, módulo compartilhado.');
