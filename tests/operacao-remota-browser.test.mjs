import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {ambiente,A,B,DM,PA,PC,PB,dados,cmd,preparar} from '../library-operational/remoto/harness.mjs';
const browser=await chromium.launch({headless:true,executablePath:process.env.HUB_CHROMIUM_EXECUTABLE||undefined,args:['--disable-background-networking']});
test.after(()=>browser.close());
const visible=l=>l.waitFor({state:'visible',timeout:15000});
const lab=p=>p.getByRole('region',{name:'Operação persistente experimental'});
const ficha=p=>p.getByRole('region',{name:'Criação experimental PT-BR'});
const combate=p=>p.getByRole('region',{name:'Organizador experimental PT-BR'});
const casa=p=>p.getByRole('region',{name:'Regras da Casa experimentais'});
const lib=p=>p.getByRole('region',{name:'Biblioteca experimental PT-BR'});
const click=(l,n)=>l.getByRole('button',{name:n,exact:true}).click();
const fill=(l,n,v)=>l.getByLabel(n,{exact:true}).fill(String(v));
const select=(l,n,v)=>l.getByLabel(n,{exact:true}).selectOption(v);
async function go(x,p,route){await p.goto(x.http.origin+'/teias-de-anansi/#'+route,{waitUntil:'domcontentloaded'});await visible(lab(p))}
async function use(fn,conjuracao=false,trilhas=false){const x=await ambiente(process.env.REMOTO_STAGE,{conjuracao,trilhas}),contexts=[],errors=[];try{
 async function page(uid){const c=await browser.newContext({serviceWorkers:'block'});contexts.push(c);if(uid)await c.addCookies([x.http.emitir(uid)]);await c.route('**/*',route=>new URL(route.request().url()).origin===x.http.origin?route.continue():route.abort());const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.error('Console remoto:',m.text().slice(0,600))});return p}
 await fn(x,page);assert.deepEqual(errors,[]);
 }catch(e){console.error('Erros da página:',JSON.stringify(errors));for(const c of contexts)for(const p of c.pages())console.error('Diagnóstico remoto',p.url(),(await p.locator('[aria-label="Operação persistente experimental"]').innerText({timeout:1000}).catch(()=>'' )).slice(0,4000));throw e}finally{for(const c of contexts)await c.close();await x.fechar()}}
async function nova(p,n){const f=ficha(p);await visible(f);await fill(f,'Nome fictício',n);await click(f,'Criar rascunho');await select(f,'Entidade da Biblioteca',{label:'Vínculo fictício · m06'});await click(f,'Vincular entidade')}
async function save(p){await click(ficha(p),'Guardar ficha no servidor');await visible(ficha(p).getByText('Ficha gravada no servidor.'))}
test('Chromium HTTP: rota protegida e consulta dinâmica de catálogo, filtros e layout',()=>use(async(x,page)=>{
 const anon=await page(null);await anon.goto(x.http.origin+'/teias-de-anansi/#/compendio');await visible(anon.getByRole('region',{name:'Área protegida do Hub'}));assert.equal(await lab(anon).count(),0);
 await preparar(x);const p=await page(PA);await go(x,p,'/compendio');await visible(lib(p).getByText('7 registros na consulta experimental'));assert.equal(await p.locator('.hub-sidebar').count(),1);assert.equal(await p.locator('.hub-topbar').count(),1);await visible(p.getByRole('navigation',{name:'Categorias da Biblioteca'}));
 await select(lib(p),'Módulo','m08');await visible(lib(p).getByText('1 registros na consulta experimental'));await visible(lib(p).getByText('Criatura fictícia',{exact:true}));await select(lib(p),'Módulo','');await visible(lib(p).getByText('7 registros na consulta experimental'));await fill(lib(p),'Busca','Revisão fictícia atualizada');await visible(lib(p).getByText('0 registros na consulta experimental'));x.revisar();await click(lab(p),'Atualizar do servidor');await visible(lib(p).getByText('1 registros na consulta experimental'));await visible(lib(p).getByText('Revisão fictícia atualizada',{exact:true}));assert.equal(await lib(p).count(),1);assert.equal(await p.getByRole('region',{name:'Histórico persistente'}).count(),1);
}));
test('Chromium HTTP: dois jogadores da mesma campanha, recuperação sem armazenamento por aba e edição concorrente',()=>use(async(x,page)=>{
 await preparar(x);const a=await page(PA),c=await page(PC);await go(x,a,'/personagens/criacao');await nova(a,'Ficha A');await go(x,c,'/personagens/criacao');await nova(c,'Ficha C');await save(a);
 await click(ficha(c),'Guardar ficha no servidor');await visible(lab(c).getByRole('alert').filter({hasText:'Conflito de geração'}).first());await click(lab(c),'Atualizar do servidor');await save(c);
 const a2=await page(PA);await go(x,a2,'/personagens/fichas');await visible(ficha(a2));await select(ficha(a2),'Recuperar ficha',{label:'Ficha A'});await visible(ficha(a2).getByText('Revisão em edição: 1'));assert.equal(await ficha(a2).getByLabel('Recuperar ficha').locator('option').count(),2);assert.equal(await a2.evaluate(()=>sessionStorage.getItem('hub-ficha-fixture-v1')),null);
 await click(ficha(a2),'Identificação');await fill(ficha(a2),'Nome do rascunho','Ficha A revisada');await save(a2);await visible(ficha(a2).getByText('Revisão em edição: 2'));
 await go(x,c,'/personagens/fichas');await select(ficha(c),'Recuperar ficha',{label:'Ficha C'});assert.equal(await ficha(c).getByLabel('Recuperar ficha').locator('option').count(),2);
}));
test('Chromium HTTP: Mestre cria contexto, regra, ficha transferida e combate recuperado após reinício',()=>use(async(x,page)=>{
 const dm=await page(DM);await go(x,dm,'/compendio');await select(lab(dm),'Escopo do novo contexto',{label:'dnd5e · 2024'});await click(lab(dm),'Abrir contexto');await visible(casa(dm));
 await fill(casa(dm),'Título fictício','Regra fictícia');await fill(casa(dm),'Texto fictício da regra','Sem efeito');await fill(casa(dm),'Chave de conflito','teste-alvo');await click(casa(dm),'Cadastrar regra');await visible(casa(dm).getByText('Regra fictícia',{exact:true}));await click(casa(dm),'Ativar Regra fictícia');await visible(casa(dm).getByText('1 regras consultivas ativas'));
 const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha transferida');const inv=ficha(p).getByRole('region',{name:'Inventário informado'});await select(inv,'Referência de inventário (opcional)',{label:'Equipamento fictício · m11'});await fill(inv,'Quantidade informada',3);await click(inv,'Adicionar item ao inventário');await visible(inv.getByText('Equipamento fictício × 3'));await click(ficha(p),'Atributos');await fill(ficha(p),'Iniciativa de mesa',12);await fill(ficha(p),'PV total de mesa',20);await fill(ficha(p),'PV atual de mesa',21);await click(ficha(p),'Registrar valores de mesa');await visible(ficha(p).getByRole('alert').filter({hasText:'PV atual excede PV total'}));await fill(ficha(p),'PV atual de mesa',13);await fill(ficha(p),'CA de mesa (opcional)',17);await click(ficha(p),'Registrar valores de mesa');await visible(ficha(p).getByRole('status').filter({hasText:'Valores informados registrados'}));await click(ficha(p),'Progressão');const rec=ficha(p).getByRole('region',{name:'Recursos informados'});await fill(rec,'Nome do recurso','Contador fictício');await fill(rec,'Saldo informado',1);await fill(rec,'Capacidade informada',3);await click(rec,'Adicionar recurso informado');await visible(rec.getByText('Contador fictício · 1/3'));await save(p);await go(x,dm,'/ferramentas/combate');await visible(combate(dm));await click(combate(dm),'Preparar sessão');await visible(combate(dm).getByRole('table'));await click(combate(dm),'Adicionar combatente');await select(combate(dm),'Origem','ficha');await select(combate(dm),'Ficha persistida',{label:'Ficha transferida'});assert.equal(await combate(dm).getByLabel('PVs totais',{exact:true}).inputValue(),'');await click(combate(dm),'Copiar valores informados da ficha');assert.equal(await combate(dm).getByLabel('Iniciativa informada',{exact:true}).inputValue(),'12');assert.equal(await combate(dm).getByLabel('PVs totais',{exact:true}).inputValue(),'20');assert.equal(await combate(dm).getByLabel('PVs atuais',{exact:true}).inputValue(),'13');assert.equal(await combate(dm).getByLabel('CA informada (opcional)').inputValue(),'17');assert.equal(await combate(dm).getByRole('table').locator('tbody tr').count(),0);await click(combate(dm),'Confirmar combatente');await visible(combate(dm).getByRole('button',{name:'Ficha transferida',exact:true}));await click(combate(dm),'Iniciar combate');await visible(combate(dm).getByText(/Rodada 1 · Ficha transferida/));await click(combate(dm),'Ficha transferida');await visible(combate(dm).getByText('Equipamento fictício × 3'));await visible(combate(dm).getByText('Contador fictício · 1/3'));const painel=combate(dm).getByRole('region',{name:'Recursos do combatente'});await select(painel,'Recurso para ajuste',{label:'Contador fictício'});await fill(painel,'Novo saldo informado',0);await click(painel,'Registrar saldo de recurso');await visible(painel.getByText('Contador fictício · 0/3'));await fill(combate(dm),'PV atual adjudicado',7);await click(combate(dm),'Registrar PV informado');await visible(combate(dm).getByRole('table').getByText('7',{exact:true}));
 await x.reiniciar();const dm2=await page(DM);await go(x,dm2,'/ferramentas/combate');await visible(combate(dm2));const sel=combate(dm2).getByLabel('Recuperar combate');await visible(sel);await sel.selectOption({index:1});await visible(combate(dm2).getByText(/Rodada 1 · Ficha transferida/));assert.equal(await combate(dm2).getByRole('progressbar',{name:'PV de Ficha transferida'}).evaluate(e=>e.value),7);await visible(combate(dm2).getByRole('table').getByText('17',{exact:true}));await click(combate(dm2),'Ficha transferida');await visible(combate(dm2).getByText('Equipamento fictício × 3'));await visible(combate(dm2).getByText('Contador fictício · 0/3'));await visible(combate(dm2).getByText(/Revisão 1 · Somente consulta/));const painel2=combate(dm2).getByRole('region',{name:'Recursos do combatente'});await click(painel2,'Desfazer último ajuste de recurso');await visible(painel2.getByText('Contador fictício · 1/3'));await painel2.getByText('Histórico de ajustes de recursos',{exact:true}).click();await visible(painel2.getByText('Desfeito: Contador fictício · 0 → 1'));assert.equal(await combate(dm2).getByRole('progressbar',{name:'PV de Ficha transferida'}).evaluate(e=>e.value),7);await visible(combate(dm2).getByText('Regras consultivas fixadas: 1 · Aplicação bloqueada'));
}));
test('Chromium HTTP: revogação e campanha alheia bloqueiam consulta, sem expor outras fichas',()=>use(async(x,page)=>{
 const dm=await preparar(x),a=await page(PA),c=await page(PC);await go(x,a,'/compendio');await visible(lib(a).getByText('7 registros na consulta experimental'));await select(lab(a),'Campanha autorizada','teste-campanha-b');await visible(lab(a).getByRole('alert'));assert.equal(await lib(a).count(),0);await select(lab(a),'Campanha autorizada','teste-campanha-a');await visible(lib(a).getByText('7 registros na consulta experimental'));await cmd(x,dm,{tipo:'revogar',uid:PA});await click(lab(a),'Atualizar do servidor');await visible(lab(a).getByRole('alert'));assert.equal(await lib(a).count(),0);
 await go(x,c,'/compendio');await visible(lib(c).getByText('7 registros na consulta experimental'));
}));

test('Chromium HTTP: histórico navegável, revisão completa, teclado e layout estreito',()=>use(async(x,page)=>{
 const dm=await preparar(x),pa=x.http.emitir(PA);await cmd(x,pa,{tipo:'ficha',id:'hist',contexto:'contexto-a',revisao_esperada:0,ficha:x.ficha('Primeira versão')});await cmd(x,pa,{tipo:'ficha',id:'hist',contexto:'contexto-a',revisao_esperada:1,ficha:x.ficha('Segunda versão')});
 const p=await page(PA);await p.setViewportSize({width:390,height:844});await go(x,p,'/personagens/fichas');
 const area=p.getByRole('region',{name:'Histórico persistente'});await select(area,'Tipo de histórico','fichas');await visible(area.getByText('2 registros históricos'));
 const summary=area.locator('summary').filter({hasText:'Primeira versão'});await summary.focus();await p.keyboard.press('Enter');assert.equal(await summary.evaluate(e=>e.parentElement.open),true);
 await visible(area.locator('pre').filter({hasText:'Primeira versão'}));assert.equal(await area.getByLabel('Tipo de histórico').locator('option[value="operacoes"]').count(),0);
 assert.equal(await p.locator('.hub-sidebar').count(),1);assert.equal(await p.locator('.hub-topbar').count(),1);
 const dimensions=await area.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));assert.ok(dimensions.scroll<=dimensions.width+2,JSON.stringify(dimensions));
 const m=await page(DM);await go(x,m,'/compendio');const ma=m.getByRole('region',{name:'Histórico persistente'});await select(ma,'Tipo de histórico','operacoes');await visible(ma.getByText('3 registros históricos'));await ma.locator('summary').filter({hasText:'Auditoria transacional da campanha'}).click();await visible(ma.locator('pre').filter({hasText:'operacao.ficha'}));
}));

test('Chromium HTTP: auditoria automatizada de acessibilidade do histórico e layout global',()=>use(async(x,page)=>{
 const dm=await preparar(x);await cmd(x,dm,{tipo:'sessao',id:'auditada',contexto:'contexto-a'});
 const p=await page(DM);await go(x,p,'/compendio');const area=p.getByRole('region',{name:'Histórico persistente'});await select(area,'Tipo de histórico','operacoes');await visible(area.getByText('2 registros históricos'));
 await area.locator('summary').first().click();await visible(area.locator('pre').first());
 for(const width of [1440,390]){
  await p.setViewportSize({width,height:900});
  const scan=await new AxeBuilder({page:p}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  const findings=scan.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}));console.log('AUDITORIA_GLOBAL '+width+' '+JSON.stringify(findings));
  const target=await new AxeBuilder({page:p}).include('[aria-label="Histórico persistente"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  const local=target.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}));console.log('AUDITORIA_HISTORICO '+width+' '+JSON.stringify(local));
  assert.equal(local.filter(v=>v.impact==='critical'||v.impact==='serious').length,0,JSON.stringify(local));
  const dimensions=await area.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));assert.ok(dimensions.scroll<=dimensions.width+2,JSON.stringify(dimensions));
 }
}));

test('Chromium HTTP: conjunto 03 registra escolha livre, rejeita repetição e recupera revisão sem aplicar bônus',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha RC03');await click(ficha(p),'Escolhas');
 const a=ficha(p).getByRole('region',{name:'Conjunto 03 — bônus de antecedente'});await visible(a);
 await select(a,'Atributo +2','Força');await select(a,'Atributo +1','Força');await click(a,'Registrar escolha do conjunto 03');await visible(ficha(p).getByRole('alert').filter({hasText:'dois atributos distintos'}));
 await select(a,'Atributo +1','Destreza');await click(a,'Registrar escolha do conjunto 03');await visible(a.getByText('Registrado: Força +2 · Destreza +1'));const pv=a.getByRole('region',{name:'Prévia aritmética do conjunto 03'});await fill(pv,'Base de Força',10);await fill(pv,'Base de Destreza',8);await click(pv,'Conferir soma do conjunto 03');await visible(pv.getByText('Força: 10 + 2 = 12'));await visible(pv.getByText('Destreza: 8 + 1 = 9'));await save(p);
 const p2=await page(PA);await go(x,p2,'/personagens/fichas');await select(ficha(p2),'Recuperar ficha',{label:'Ficha RC03'});await click(ficha(p2),'Escolhas');const a2=ficha(p2).getByRole('region',{name:'Conjunto 03 — bônus de antecedente'});await visible(a2.getByText('Registrado: Força +2 · Destreza +1'));assert.equal(await a2.getByLabel('Base de Força').inputValue(),'');assert.equal(await a2.getByText('Força: 10 + 2 = 12').count(),0);await click(a2,'Remover escolha do conjunto 03');await visible(a2.getByText('Registrado: nenhuma escolha'));
}));

test('Chromium HTTP: inventário manual guarda revisões e permite alterar ou remover quantidade sem efeitos',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha inventário');
 let inv=ficha(p).getByRole('region',{name:'Inventário informado'});
 await fill(inv,'Nome do item manual','Objeto fictício');await fill(inv,'Quantidade informada',0);await click(inv,'Adicionar item ao inventário');await visible(ficha(p).getByRole('alert').filter({hasText:'Quantidade de inventário'}));
 await fill(inv,'Quantidade informada',2);await click(inv,'Adicionar item ao inventário');await visible(inv.getByText('Objeto fictício × 2'));await save(p);
 const p2=await page(PA);await go(x,p2,'/personagens/fichas');await select(ficha(p2),'Recuperar ficha',{label:'Ficha inventário'});await click(ficha(p2),'Entidades');inv=ficha(p2).getByRole('region',{name:'Inventário informado'});
 await visible(inv.getByText('Objeto fictício × 2'));await click(inv,'Editar item Objeto fictício');await fill(inv,'Quantidade informada',5);await click(inv,'Confirmar alteração de item');await visible(inv.getByText('Objeto fictício × 5'));await save(p2);
 await click(inv,'Remover item Objeto fictício');assert.equal(await inv.getByText('Objeto fictício × 5').count(),0);await save(p2);
 const c=await page(PC);await go(x,c,'/personagens/fichas');const sel=ficha(c).getByLabel('Recuperar ficha');await visible(sel);assert.equal(await sel.locator('option').filter({hasText:'Ficha inventário'}).count(),0);
 const p3=await page(PA);await go(x,p3,'/personagens/fichas');await select(ficha(p3),'Recuperar ficha',{label:'Ficha inventário'});await click(ficha(p3),'Entidades');assert.equal(await ficha(p3).getByText('Objeto fictício × 5').count(),0);
}));

test('Chromium HTTP: evolução consultiva fixa referência e preserva registro manual',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha evolução');await click(ficha(p),'Progressão');
 await select(ficha(p),'Referência de progressão (opcional)',{label:'Vínculo fictício · m06'});await fill(ficha(p),'Patamar informado','3 informado');await fill(ficha(p),'Notas de progressão','Sem aplicar efeitos');
 await click(ficha(p),'Adicionar progressão');await visible(ficha(p).getByText('3 informado · Sem aplicar efeitos'));await save(p);
 const p2=await page(PA);await go(x,p2,'/personagens/fichas');await select(ficha(p2),'Recuperar ficha',{label:'Ficha evolução'});await click(ficha(p2),'Progressão');
 await visible(ficha(p2).getByText('3 informado · Sem aplicar efeitos'));await visible(ficha(p2).getByText(/Referência m06 · Revisão .* · Não aplicada/));
 await fill(ficha(p2),'Nome do registro','Marco fictício');await fill(ficha(p2),'Patamar informado','Manual');await fill(ficha(p2),'Notas de progressão','Nota');await click(ficha(p2),'Adicionar progressão');
 await visible(ficha(p2).getByText('Manual · Nota'));await save(p2);
}));

test('Chromium HTTP: recursos informados validam saldo, recuperam revisão e preservam edição manual',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha recursos');await click(ficha(p),'Progressão');
 let r=ficha(p).getByRole('region',{name:'Recursos informados'});
 await fill(r,'Nome do recurso','Contador fictício');await fill(r,'Saldo informado',4);await fill(r,'Capacidade informada',3);
 await click(r,'Adicionar recurso informado');await visible(ficha(p).getByRole('alert').filter({hasText:'Saldo informado'}));
 await fill(r,'Saldo informado',0);await click(r,'Adicionar recurso informado');await visible(r.getByText('Contador fictício · 0/3'));await save(p);
 const p2=await page(PA);await go(x,p2,'/personagens/fichas');await select(ficha(p2),'Recuperar ficha',{label:'Ficha recursos'});await click(ficha(p2),'Progressão');
 r=ficha(p2).getByRole('region',{name:'Recursos informados'});await visible(r.getByText('Contador fictício · 0/3'));
 await click(r,'Editar recurso Contador fictício');await fill(r,'Saldo informado',2);await click(r,'Confirmar alteração de recurso');await visible(r.getByText('Contador fictício · 2/3'));await save(p2);
 await click(r,'Remover recurso Contador fictício');assert.equal(await r.getByText('Contador fictício · 2/3').count(),0);await save(p2);
 const p3=await page(PA);await go(x,p3,'/personagens/fichas');await select(ficha(p3),'Recuperar ficha',{label:'Ficha recursos'});await visible(ficha(p3).getByText(/Recursos informados: 0/));
}));

test('Chromium HTTP: gravação em andamento impede trocar revisão, contexto ou editar rascunho',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha bloqueio');
 let release,arrived;const gate=new Promise(resolve=>{release=resolve}),seen=new Promise(resolve=>{arrived=resolve});
 await p.route('**/api/comando',async route=>{arrived();await gate;await route.continue()});
 try{
  await click(ficha(p),'Guardar ficha no servidor');await seen;
  for(const name of ['Guardar ficha no servidor','Descartar edição','Progressão','Vincular entidade'])assert.equal(await ficha(p).getByRole('button',{name,exact:true}).isDisabled(),true,name);
  assert.equal(await ficha(p).getByLabel('Recuperar ficha',{exact:true}).isDisabled(),true);
  assert.equal(await lab(p).getByLabel('Contexto persistente',{exact:true}).isDisabled(),true);
  assert.equal(await lab(p).getByLabel('Campanha autorizada',{exact:true}).isDisabled(),true);
 }finally{release()}
 await visible(ficha(p).getByText('Ficha gravada no servidor.'));await visible(ficha(p).getByText('Revisão em edição: 1'));
 assert.equal(await ficha(p).getByRole('button',{name:'Descartar edição',exact:true}).isEnabled(),true);
}));

test('Chromium HTTP: conjuração consultiva associa progressão e recurso, persiste e mostra saldo do combate',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha magia');await click(ficha(p),'Progressão');
 await select(ficha(p),'Referência de progressão (opcional)',{label:'Magia fictícia · m17'});await fill(ficha(p),'Patamar informado','Informado');await fill(ficha(p),'Notas de progressão','Sem efeito');await click(ficha(p),'Adicionar progressão');
 const rec=ficha(p).getByRole('region',{name:'Recursos informados'});await fill(rec,'Nome do recurso','Contador fictício');await fill(rec,'Saldo informado',2);await fill(rec,'Capacidade informada',3);await click(rec,'Adicionar recurso informado');
 const conj=ficha(p).getByRole('region',{name:'Conjuração consultiva'});await select(conj,'Magia da progressão',{label:'Magia fictícia · Informado'});await select(conj,'Recurso associado',{label:'Contador fictício'});await click(conj,'Associar magia e recurso');await visible(conj.getByText('Magia fictícia · Contador fictício',{exact:true}));
 await click(rec,'Remover recurso Contador fictício');await visible(ficha(p).getByRole('alert').filter({hasText:'remova a associação'}));await save(p);
 const p2=await page(PA);await go(x,p2,'/personagens/fichas');await select(ficha(p2),'Recuperar ficha',{label:'Ficha magia'});await click(ficha(p2),'Progressão');await visible(ficha(p2).getByRole('region',{name:'Conjuração consultiva'}).getByText('Magia fictícia · Contador fictício',{exact:true}));
 const dm=await page(DM);await go(x,dm,'/ferramentas/combate');await click(combate(dm),'Preparar sessão');await visible(combate(dm).getByRole('table'));await click(combate(dm),'Adicionar combatente');await select(combate(dm),'Origem','ficha');await select(combate(dm),'Ficha persistida',{label:'Ficha magia'});await fill(combate(dm),'Iniciativa informada',12);await fill(combate(dm),'PVs totais',20);await fill(combate(dm),'PVs atuais',13);await click(combate(dm),'Confirmar combatente');await visible(combate(dm).getByRole('button',{name:'Ficha magia',exact:true}));await click(combate(dm),'Iniciar combate');await visible(combate(dm).getByText(/Rodada 1 · Ficha magia/));await click(combate(dm),'Ficha magia');
 const mc=combate(dm).getByRole('region',{name:'Conjuração do combatente'});await visible(mc.getByText(/Magia fictícia · Contador fictício · 2\/3/));
 const rc=combate(dm).getByRole('region',{name:'Recursos do combatente'});await select(rc,'Recurso para ajuste',{label:'Contador fictício'});await fill(rc,'Novo saldo informado',1);await click(rc,'Registrar saldo de recurso');await visible(mc.getByText(/Magia fictícia · Contador fictício · 1\/3/));
 await click(rc,'Desfazer último ajuste de recurso');await visible(mc.getByText(/Magia fictícia · Contador fictício · 2\/3/));
},true));

test('Chromium HTTP: multiclasse informada persiste e consulta saldo compartilhado no combate',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha multiclasse');await click(ficha(p),'Progressão');
 for(const nome of ['Classe fictícia A · m02','Classe fictícia B · m02','Subclasse fictícia · m03','Vínculo fictício · m06']){
  await select(ficha(p),'Referência de progressão (opcional)',{label:nome});await fill(ficha(p),'Patamar informado','Informado');await fill(ficha(p),'Notas de progressão','Sem efeito');await click(ficha(p),'Adicionar progressão');
 }
 const rec=ficha(p).getByRole('region',{name:'Recursos informados'});await fill(rec,'Nome do recurso','Contador fictício');await fill(rec,'Saldo informado',2);await fill(rec,'Capacidade informada',3);await click(rec,'Adicionar recurso informado');
 const t=ficha(p).getByRole('region',{name:'Trilhas de classe informadas'});
 await select(t,'Classe da trilha',{label:'Classe fictícia A'});await fill(t,'Nível informado da classe',3);await select(t,'Subclasse da trilha (opcional)',{label:'Subclasse fictícia'});await select(t,'Talento da trilha',{label:'Vínculo fictício'});await click(t,'Vincular talento à trilha');await select(t,'Recurso da trilha',{label:'Contador fictício'});await click(t,'Vincular recurso à trilha');await click(t,'Registrar trilha de classe');
 await select(t,'Classe da trilha',{label:'Classe fictícia B'});await fill(t,'Nível informado da classe',2);await select(t,'Recurso da trilha',{label:'Contador fictício'});await click(t,'Vincular recurso à trilha');await click(t,'Registrar trilha de classe');await visible(t.getByText('Soma dos níveis informados: 5 · Classes registradas: 2'));
 await click(t,'Editar trilha Classe fictícia B');await fill(t,'Nível informado da classe',4);await click(t,'Confirmar alteração de trilha');await visible(t.getByText('Soma dos níveis informados: 7 · Classes registradas: 2'));
 await click(rec,'Remover recurso Contador fictício');await visible(ficha(p).getByRole('alert').filter({hasText:'remova o vínculo'}));await save(p);
 const p2=await page(PA);await go(x,p2,'/personagens/fichas');await select(ficha(p2),'Recuperar ficha',{label:'Ficha multiclasse'});await click(ficha(p2),'Progressão');await visible(ficha(p2).getByRole('region',{name:'Trilhas de classe informadas'}).getByText('Soma dos níveis informados: 7 · Classes registradas: 2'));
 const dm=await page(DM);await go(x,dm,'/ferramentas/combate');await click(combate(dm),'Preparar sessão');await visible(combate(dm).getByRole('table'));await click(combate(dm),'Adicionar combatente');await select(combate(dm),'Origem','ficha');await select(combate(dm),'Ficha persistida',{label:'Ficha multiclasse'});await fill(combate(dm),'Iniciativa informada',12);await fill(combate(dm),'PVs totais',20);await fill(combate(dm),'PVs atuais',13);await click(combate(dm),'Confirmar combatente');await visible(combate(dm).getByRole('button',{name:'Ficha multiclasse',exact:true}));await click(combate(dm),'Iniciar combate');await visible(combate(dm).getByText(/Rodada 1 · Ficha multiclasse/));await click(combate(dm),'Ficha multiclasse');
 const tc=combate(dm).getByRole('region',{name:'Trilhas do combatente'});await visible(tc.getByText('Soma dos níveis informados: 7 · Sem efeitos automáticos.'));assert.equal(await tc.getByText('Recursos da sessão: Contador fictício · 2/3',{exact:true}).count(),2);
 const rc=combate(dm).getByRole('region',{name:'Recursos do combatente'});await select(rc,'Recurso para ajuste',{label:'Contador fictício'});await fill(rc,'Novo saldo informado',1);await click(rc,'Registrar saldo de recurso');await visible(tc.getByText('Recursos da sessão: Contador fictício · 1/3',{exact:true}).first());assert.equal(await tc.getByText('Recursos da sessão: Contador fictício · 1/3',{exact:true}).count(),2);
},false,true));

test('Chromium HTTP: condições e efeitos e recuperação manual na ficha e na sessão',()=>use(async(x,page)=>{
 await preparar(x);const p=await page(PA);await go(x,p,'/personagens/criacao');await nova(p,'Ficha marcadores');await click(ficha(p),'Progressão');
 const rec=ficha(p).getByRole('region',{name:'Recursos informados'});await fill(rec,'Nome do recurso','Contador fictício');await fill(rec,'Saldo informado',1);await fill(rec,'Capacidade informada',4);await click(rec,'Adicionar recurso informado');
 const recuperacao=ficha(p).getByRole('region',{name:'Recuperação manual na ficha'});await select(recuperacao,'Recurso para recuperação na ficha',{label:'Contador fictício'});await fill(recuperacao,'Quantidade a recuperar na ficha',1);await click(recuperacao,'Registrar recuperação na ficha');await visible(rec.getByText('Contador fictício · 2/4'));
 const m=ficha(p).getByRole('region',{name:'Condições e efeitos informados'});await fill(m,'Nome do marcador na ficha','Condição fictícia');await fill(m,'Descrição do marcador na ficha','Nota de mesa');await click(m,'Registrar marcador na ficha');await visible(m.getByText('Condição fictícia',{exact:true}));await save(p);
 const dm=await page(DM);await go(x,dm,'/ferramentas/combate');await click(combate(dm),'Preparar sessão');await visible(combate(dm).getByRole('table'));await click(combate(dm),'Adicionar combatente');await select(combate(dm),'Origem','ficha');await select(combate(dm),'Ficha persistida',{label:'Ficha marcadores'});await fill(combate(dm),'Iniciativa informada',12);await fill(combate(dm),'PVs totais',20);await fill(combate(dm),'PVs atuais',13);await click(combate(dm),'Confirmar combatente');await visible(combate(dm).getByRole('button',{name:'Ficha marcadores',exact:true}));await click(combate(dm),'Iniciar combate');await visible(combate(dm).getByText(/Rodada 1 · Ficha marcadores/));await click(combate(dm),'Ficha marcadores');
 const mc=combate(dm).getByRole('region',{name:'Condições e efeitos do combatente'});await visible(mc.getByText('Condição fictícia',{exact:true}));await select(mc,'Tipo de marcador no combate','efeito');await fill(mc,'Nome do marcador no combate','Efeito fictício');await fill(mc,'Descrição do marcador no combate','Sem cálculo');await click(mc,'Registrar marcador no combate');await visible(mc.getByText('Efeito fictício',{exact:true}));await click(mc,'Retirar marcador Condição fictícia');await mc.getByText('Condição fictícia',{exact:true}).waitFor({state:'hidden'});
 await click(combate(dm),'Encerrar combate');await visible(combate(dm).getByText('dnd5e · 2024 · Rodada 0 · Sem turno ativo',{exact:true}));
 const rc=combate(dm).getByRole('region',{name:'Recursos do combatente'});await select(rc,'Recurso para recuperação',{label:'Contador fictício'});await fill(rc,'Quantidade a recuperar',1);await fill(rc,'Motivo da recuperação','Decisão de mesa');await click(rc,'Registrar recuperação manual');await visible(rc.getByText('Contador fictício · 3/4'));await click(rc,'Desfazer último ajuste de recurso');await visible(rc.getByText('Contador fictício · 2/4'));
 assert.equal(await combate(dm).getByRole('progressbar',{name:'PV de Ficha marcadores'}).evaluate(e=>e.value),13);
 const pr=combate(dm).getByRole('region',{name:'Reconciliação pós-combate'});await click(pr,'Conferir prévia da reconciliação');
 await visible(pr.getByText('PV total de mesa',{exact:true}));await visible(pr.getByText('Não informado → 20',{exact:true}));await visible(pr.getByText('Ausente → Efeito: Efeito fictício · Sem cálculo',{exact:true}));
 await click(pr,'Cancelar prévia');assert.equal(await pr.getByRole('button',{name:'Confirmar reconciliação e criar revisão'}).count(),0);
 await click(pr,'Conferir prévia da reconciliação');await click(pr,'Confirmar reconciliação e criar revisão');await visible(pr.getByText('Reconciliação concluída · Revisão 1 → 2',{exact:true}));
 assert.equal(await combate(dm).getByRole('button',{name:'Iniciar combate',exact:true}).isDisabled(),true);
 const p2=await page(PA);await go(x,p2,'/personagens/fichas');await select(ficha(p2),'Recuperar ficha',{label:'Ficha marcadores'});await visible(ficha(p2).getByText('Revisão em edição: 2',{exact:true}));await click(ficha(p2),'Progressão');
 const m2=ficha(p2).getByRole('region',{name:'Condições e efeitos informados'});await visible(m2.getByText('Efeito fictício',{exact:true}));assert.equal(await m2.getByText('Condição fictícia',{exact:true}).count(),0);

}));
