import {readFile,writeFile,cp} from 'node:fs/promises';
import {resolve,join,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),out=resolve(process.argv[2]??'');assert.ok(process.argv.length===3&&out!==root&&!out.startsWith(root+sep));
await cp('library-operational/casa/core.mjs',join(out,'assets/casa-core.mjs'));await cp('library-operational/casa/pagina.mjs',join(out,'assets/casa-experimental.mjs'));
const path=join(out,'assets/index-reset20261125.js'),s=await readFile(path,'utf8');
const anchor='function HubAreaContent({area,role}){',library='Q.jsx(BibliotecaExperimental,{})',ficha='Q.jsx(FichaExperimental,{rota:area.path,key:area.path})',combat='Q.jsx(CombateExperimental,{})';
for(const a of [anchor,library,ficha,combat])assert.equal(s.split(a).length,2,'Âncora mudou: '+a);
await writeFile(path,'import {paginaCasa} from "./casa-experimental.mjs";\n'+s.replace(anchor,'const CasaExperimental=paginaCasa(ne);'+anchor).replace(library,'Q.jsx(BibliotecaExperimental,{}),Q.jsx(CasaExperimental,{papel:role,area:"biblioteca"})').replace(ficha,'Q.jsx(FichaExperimental,{rota:area.path,key:area.path,papel:role})').replace(combat,'Q.jsx(CombateExperimental,{papel:role})'));
for(const [file,old,now,anchor,insert] of [
 ['ficha-experimental.mjs','function FichaExperimental({rota})','function FichaExperimental({rota,papel})',"h('h2',null,'Fichas experimentais", "h(Casa,{papel,area:'ficha',escopoAtual:f?.escopo??null}),"],
 ['combate-experimental.mjs','function Combate()','function Combate({papel})',"h('h2',null,'Organizador de Combate experimental')","h(Casa,{papel,area:'combate',escopoAtual:s?.escopo??null}),"]
]){
 const p=join(out,'assets',file),v=await readFile(p,'utf8');assert.equal(v.split(old).length,2);assert.equal(v.split(anchor).length,2);
 // Create component once for the provided React instance; same storage, no mutation of ficha/combate.
 const factory=file.startsWith('ficha')?'export function paginaFicha(R){':'export function paginaCombate(R){';
 await writeFile(p,'import {paginaCasa} from "./casa-experimental.mjs";\n'+v.replace(factory,factory+'\n const Casa=paginaCasa(R);').replace(old,now).replace(anchor,insert+anchor));
}
console.log('Camada consultiva montada em Biblioteca, ficha e combate; sem execução.');
