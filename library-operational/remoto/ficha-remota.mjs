import {etapas,escopos,entidadesDisponiveis,novaFicha,validarFicha,lerValoresMesa,registrarValoresMesa,atributosRC03,escopoRC03,escolhaRC03Reservada,lerEscolhaRC03,registrarEscolhaRC03,removerEscolhaRC03,preverDistribuicaoRC03,itensInventarioDisponiveis,registrarItemInventario,removerItemInventario,entidadesProgressaoDisponiveis,registrarProgressaoVinculada,registrarRecurso,removerRecurso,registrarConjuracao,removerConjuracao,registrarTrilha,removerTrilha,registrarMarcador,removerMarcador,recuperarRecursoFicha} from './ficha-core.mjs';
const key=x=>JSON.stringify(x);
const newId=()=>crypto.randomUUID();
export function paginaFichaRemota(R){
 const h=R.createElement;
 const rawButton=(label,onClick,disabled=false)=>h('button',{type:'button',className:'ds-button ds-button--secondary',onClick,disabled},label);
 const rawInput=(label,value,set,max=200,disabled=false)=>h('label',null,label,h('input',{'aria-label':label,value,disabled,maxLength:max,onChange:e=>set(e.target.value)}));
 const rawSelect=(label,value,set,opts,disabled=false)=>h('label',null,label,h('select',{'aria-label':label,value,disabled,onChange:e=>set(e.target.value)},h('option',{value:''},'Selecione'),...opts.map(([v,l])=>h('option',{key:v,value:v},l))));
 const grid=(...children)=>h('div',{className:'hub-library-filters'},...children);
 return function FichaExperimental({rota,d,x,send,busy}){
  const saving=R.useRef(false);
  const locked=()=>busy||saving.current;
  const guard=fn=>(...args)=>{if(!locked())return fn(...args)};
  const button=(label,fn,disabled=false)=>rawButton(label,guard(fn),disabled||busy);
  const input=(label,value,set,max=200)=>rawInput(label,value,guard(set),max,busy);
  const select=(label,value,set,opts)=>rawSelect(label,value,guard(set),opts,busy);
  const catalogo=d.catalogo,scope={sistema:x.meta.sistema,ruleset:x.meta.ruleset,edicao:x.meta.edicao},scopes=[scope];
  const records=d.estado.fichas.filter(a=>a.revisoes.at(-1).contexto===x.id);
  const [rid,srid]=R.useState(''),[revision,srevision]=R.useState(0);
  const [f,sf]=R.useState(null),[step,st]=R.useState(rota.endsWith('/evolucao')?4:0),[nome,sn]=R.useState(''),[esc,se]=R.useState(''),[erro,ser]=R.useState(''),[msg,sm]=R.useState(''),[ent,sent]=R.useState('');
  const [progRef,sprogRef]=R.useState('');
  const [label,sl]=R.useState(''),[valor,sv]=R.useState(''),[extra,sx]=R.useState('');
  const [mesa,smesa]=R.useState({iniciativa:'',pv_total:'',pv_atual:''});
  const [rc03,src03]=R.useState({mais2:'',mais1:''});
  const [basesRC03,sbasesRC03]=R.useState({mais2:'',mais1:''}),[previaRC03,sprevRC03]=R.useState(null);
  const [invId,sinvId]=R.useState(''),[invNome,sinvNome]=R.useState(''),[invRef,sinvRef]=R.useState(''),[invQtd,sinvQtd]=R.useState('1');
  const [rec,srec]=R.useState({id:'',nome:'',atual:'',maximo:''});
  const [magia,smagia]=R.useState(''),[recurso,srecurso]=R.useState('');
  const trilhaVazia=()=>({classe_id:'',nivel:'',subclasse_id:null,talentos_ids:[],recursos_ids:[]});
  const [trilha,strilha]=R.useState(trilhaVazia),[editTrilha,seditTrilha]=R.useState(false);
  const [talento,stalento]=R.useState(''),[recursoTrilha,srecursoTrilha]=R.useState('');
  const limparTrilha=()=>{strilha(trilhaVazia());seditTrilha(false);stalento('');srecursoTrilha('')};
  const limparConjuracao=()=>{smagia('');srecurso('')};
  const [marcador,smarcador]=R.useState({nome:'',tipo:'condicao',descricao:''});
  const [recuperacao,srecuperacao]=R.useState({id:'',quantidade:''});
  const limparMarcador=()=>smarcador({nome:'',tipo:'condicao',descricao:''});
  const limparRecuperacao=()=>srecuperacao({id:'',quantidade:''});
  const limparRecurso=()=>srec({id:'',nome:'',atual:'',maximo:''});
  const limparInventario=()=>{sinvId('');sinvNome('');sinvRef('');sinvQtd('1')};
  const limparPrevia=()=>{sbasesRC03({mais2:'',mais1:''});sprevRC03(null)};
  const recover=id=>run(()=>{const a=records.find(i=>i.id===id),v=a?.revisoes.at(-1);if(!v)throw Error('Ficha indisponível');srid(id);srevision(v.numero);sf(structuredClone(v.ficha));smesa(lerValoresMesa(v.ficha));src03(lerEscolhaRC03(v.ficha));limparPrevia();limparInventario();sprogRef('');clear();sn(v.ficha.nome);se(key(v.ficha.escopo));st(6)});
  const run=fn=>{ser('');sm('');try{fn()}catch(e){ser(e.message)}};
  const change=fn=>run(()=>{if(!f)throw Error('Crie uma ficha de teste primeiro');const n=structuredClone(f);fn(n);validarFicha(n,catalogo);sf(n)});
  const clear=()=>{sl('');sv('');sx('');sent('');sprogRef('');limparRecurso();limparConjuracao();limparTrilha();limparMarcador();limparRecuperacao()};
  const nav=i=>{clear();st(i);ser('');sm('')};
  const create=()=>run(()=>{if(f)throw Error('Descarte o rascunho antes de trocar o escopo');const n=novaFicha(scope,nome);srid(newId());srevision(0);validarFicha(n,catalogo);sf(n);smesa(lerValoresMesa(n));src03(lerEscolhaRC03(n));limparPrevia();limparInventario();nav(1)});
  const save=async()=>{if(locked())return;saving.current=true;ser('');sm('');try{await send({tipo:'ficha',id:rid,contexto:x.id,revisao_esperada:revision,ficha:structuredClone(f)});srevision(revision+1);sm('Ficha gravada no servidor.')}catch(e){ser(e.message)}finally{saving.current=false}};
  const discard=()=>run(()=>{srid('');srevision(0);sf(null);smesa({iniciativa:'',pv_total:'',pv_atual:''});src03({mais2:'',mais1:''});limparPrevia();limparInventario();sn('');se('');nav(0);sm('Edição local descartada; histórico do servidor preservado.')});
  const add=(kind)=>{change(n=>{const base={id:newId(),nome:label};if(kind==='atributos')n[kind].push({...base,valor,origem:'informado'});if(kind==='escolhas')n[kind].push({...base,opcoes:valor.split('|').map(v=>v.trim()),selecionada:null,origem:'informado'});if(kind==='progressao')n[kind].push({...base,patamar:valor,notas:extra,origem:'informado'});if(kind==='regras_da_casa')n[kind].push({...base,texto:valor,aplicada:false})});clear()};
  const remove=(kind,id)=>change(n=>{n[kind]=n[kind].filter(x=>x.id!==id)});
  const r=f&&!x.desatualizado?validarFicha(f,catalogo):null,disponiveis=f&&!x.desatualizado?entidadesDisponiveis(catalogo,f.escopo):[];
  const itensProg=f&&!x.desatualizado?entidadesProgressaoDisponiveis(catalogo,f.escopo):[];
  const salvarProgressao=()=>run(()=>{const item=itensProg.find(i=>i.id===progRef);if(!item)throw Error('Selecione uma referência válida');sf(registrarProgressaoVinculada(f,catalogo,{id:newId(),patamar:valor,notas:extra,referencia:{id:item.id,revisao:item.revisao}}));clear();sm('Registro consultivo incluído no rascunho. Guarde a ficha no servidor.')});
  const itensInv=f&&!x.desatualizado?itensInventarioDisponiveis(catalogo,f.escopo):[];
  const salvarItem=()=>run(()=>{const item=itensInv.find(i=>i.id===invRef);if(invRef&&!item)throw Error('Selecione referência válida');sf(registrarItemInventario(f,catalogo,{id:invId||newId(),nome:invNome,quantidade:invQtd,referencia:item?{id:item.id,revisao:item.revisao}:null}));limparInventario();sm('Inventário atualizado no rascunho. Guarde a ficha no servidor.')});
  const salvarRecurso=()=>run(()=>{sf(registrarRecurso(f,catalogo,{...rec,id:rec.id||newId()}));limparRecurso();sm('Recurso atualizado no rascunho. Guarde a ficha no servidor.')});
  const rows=(kind,render)=>h('ul',{className:'hub-tile-grid'},...f[kind].filter(x=>kind!=='escolhas'||!escolhaRC03Reservada(x.id)).map(x=>h('li',{key:x.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,x.nome),render(x),button('Remover '+x.nome,()=>remove(kind,x.id))))));
  return h('section',{'aria-label':'Criação experimental PT-BR',className:'hub-panel hub-section'},
   h('h2',null,'Fichas experimentais — '+(rota.endsWith('/evolucao')?'Evolução':rota.endsWith('/fichas')?'Rascunho':'Criação guiada')),
   h('p',{className:'hub-dashboard-notice'},'Somente dados fictícios. Não informe dados pessoais ou regras reais. Edições gravadas no servidor; alterações não salvas ficam apenas em memória. Nenhuma aplicação automática, benefício concedido, progressão automática ou ficha homologada. Prévia aritmética isolada quando disponível.'),
   erro&&h('p',{role:'alert'},erro),msg&&h('p',{role:'status'},msg),
   select('Recuperar ficha',rid,recover,records.map(a=>[a.id,a.revisoes.at(-1).ficha.nome])),h('p',null,'Revisão em edição: '+revision),
   x.desatualizado?h('div',null,...records.map(a=>h('p',{key:a.id},a.revisoes.at(-1).ficha.nome+' · Revisão '+a.revisoes.at(-1).numero+' · Histórico preservado'))):!f?h('div',null,grid(input('Nome fictício',nome,sn,100),select('Sistema e edição',esc,se,scopes.map(x=>[key(x),x.sistema+' · '+x.edicao]))),button('Criar rascunho',create,!nome.trim()),button('Limpar edição',discard)):
   h(R.Fragment,null,h('p',null,f.nome+' · '+f.escopo.sistema+' · '+f.escopo.edicao),
    h('nav',{className:'hub-filter','aria-label':'Etapas da ficha'},...etapas.map((x,i)=>h('button',{key:x,type:'button',className:'ds-button '+(i===step?'ds-button--primary':'ds-button--secondary'),'aria-current':i===step?'step':undefined,disabled:busy,onClick:guard(()=>nav(i))},x))),
    h('h3',null,etapas[step]),
    step===0&&grid(input('Nome do rascunho',f.nome,v=>change(n=>{n.nome=v}),100)),
    step===1&&h(R.Fragment,null,select('Entidade da Biblioteca',ent,sent,disponiveis.filter(i=>!f.entidades.some(e=>e.id===i.id)).map(i=>[i.id,i.nome+' · '+i.modulo])),button('Vincular entidade',()=>change(n=>{const i=disponiveis.find(x=>x.id===ent);if(!i)throw Error('Selecione entidade');n.entidades.push({id:i.id,revisao:i.revisao});sent('')}),!ent),
     h('ul',{className:'hub-tile-grid'},...r.entidades.map(i=>h('li',{key:i.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,i.nome),h('p',null,'Publicação: '+i.publicacao+' · Revisão: '+i.revisao.slice(0,12)),h('p',null,'Página PDF: '+i.localizadores[0].pagina_pdf),...i.dependencias.map((d,j)=>h('p',{key:j},d.tipo+' — '+d.estado+' — '+d.motivo)),button('Desvincular '+i.nome,()=>remove('entidades',i.id))))))),
    step===1&&h('section',{className:'hub-panel','aria-label':'Inventário informado'},h('h4',null,'Inventário informado'),h('p',null,'Registre itens fictícios e quantidades adjudicadas. Referências não concedem equipamento, propriedades, peso ou efeitos.'),
      grid(select('Referência de inventário (opcional)',invRef,v=>{sinvRef(v);sinvNome('')},itensInv.map(i=>[i.id,i.nome+' · '+i.modulo])),!invRef&&input('Nome do item manual',invNome,sinvNome),input('Quantidade informada',invQtd,sinvQtd,6)),
      button(invId?'Confirmar alteração de item':'Adicionar item ao inventário',salvarItem,busy||(!invRef&&!invNome.trim())||!invQtd),invId&&button('Cancelar alteração de item',limparInventario),
      h('ul',{className:'hub-tile-grid'},...(r.inventario??[]).map(i=>h('li',{key:i.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,i.nome+' × '+i.quantidade),h('p',null,i.fonte?'Referência '+i.fonte.modulo+' · Revisão '+i.fonte.revisao.slice(0,12):'Item manual'),button('Editar item '+i.nome,()=>{sinvId(i.id);sinvNome(i.nome);sinvRef(i.referencia?.id??'');sinvQtd(String(i.quantidade))}),button('Remover item '+i.nome,()=>run(()=>{sf(removerItemInventario(f,catalogo,i.id));limparInventario()}),busy)))))),
    step===2&&h(R.Fragment,null,h('p',null,'Atributos informados manualmente, sem modificadores ou limites mecânicos presumidos.'),grid(input('Nome do atributo',label,sl),input('Valor informado',valor,sv,100)),button('Adicionar atributo',()=>add('atributos'),!label.trim()||!valor.trim()),rows('atributos',x=>h('p',null,x.valor+' (informado)')),
     h('section',{className:'hub-panel','aria-label':'Valores manuais de mesa'},
      h('h4',null,'Preparar valores para o combate'),
      h('p',null,'Informe os valores adjudicados. Nenhum cálculo ou transferência automática. Registre e depois guarde a ficha no servidor.'),
      grid(...[['iniciativa','Iniciativa de mesa'],['pv_total','PV total de mesa'],['pv_atual','PV atual de mesa'],['ca_informada','CA de mesa (opcional)']].map(([k,l])=>input(l,mesa[k]??'',v=>smesa(old=>({...old,[k]:v})),8))),
      button('Registrar valores de mesa',()=>run(()=>{const n=registrarValoresMesa(f,catalogo,mesa);sf(n);smesa(lerValoresMesa(n));sm('Valores informados registrados no rascunho. Guarde a ficha para disponibilizá-los ao Mestre.')}),busy))),
    step===3&&h(R.Fragment,null,h('p',null,'Opções fictícias declaradas manualmente; não demonstram elegibilidade.'),
     escopoRC03(f.escopo)&&h('section',{className:'hub-panel','aria-label':'Conjunto 03 — bônus de antecedente'},
      h('h4',null,'Conjunto 03 — escolha livre +2/+1'),
      h('p',null,'Decisão do responsável: dois atributos distintos; sem alternativa +1/+1/+1 ou acumulação com o conjunto 08. Apenas registro de escolha, não altera valores nem aplica efeitos.'),
      grid(select('Atributo +2',rc03.mais2,v=>src03(old=>({...old,mais2:v})),atributosRC03.map(a=>[a,a])),select('Atributo +1',rc03.mais1,v=>src03(old=>({...old,mais1:v})),atributosRC03.map(a=>[a,a]))),
      button('Registrar escolha do conjunto 03',()=>run(()=>{const n=registrarEscolhaRC03(f,catalogo,rc03);sf(n);limparPrevia();sm('Escolha do conjunto 03 registrada no rascunho. Guarde a ficha no servidor.')}),busy||!rc03.mais2||!rc03.mais1),
      h('p',null,'Registrado: '+(lerEscolhaRC03(f).mais2?lerEscolhaRC03(f).mais2+' +2 · '+lerEscolhaRC03(f).mais1+' +1':'nenhuma escolha')),
      button('Remover escolha do conjunto 03',()=>run(()=>{sf(removerEscolhaRC03(f,catalogo));src03({mais2:'',mais1:''});limparPrevia()}),busy||!lerEscolhaRC03(f).mais2),
      lerEscolhaRC03(f).mais2&&h('section',{className:'hub-panel','aria-label':'Prévia aritmética do conjunto 03'},
       h('h5',null,'Prévia aritmética — sem aplicação'),h('p',null,'Use os valores-base fictícios informados por você, antes de qualquer bônus. Não verificamos origem, orçamento, limites mecânicos ou elegibilidade. A prévia não é gravada, não modifica atributos e não acumula outros bônus.'),
       grid(...['mais2','mais1'].map(k=>input('Base de '+lerEscolhaRC03(f)[k],basesRC03[k],v=>{sbasesRC03(old=>({...old,[k]:v}));sprevRC03(null)},8))),
       button('Conferir soma do conjunto 03',()=>run(()=>{sprevRC03(null);sprevRC03(preverDistribuicaoRC03(f,catalogo,basesRC03))}),!basesRC03.mais2||!basesRC03.mais1||busy),
       previaRC03&&h('ul',{'aria-live':'polite'},...previaRC03.map(v=>h('li',{key:v.atributo},v.atributo+': '+v.base+' + '+v.bonus+' = '+v.total))))),
grid(input('Nome da escolha',label,sl),input('Opções separadas por |',valor,sv,1000)),button('Adicionar escolha',()=>add('escolhas'),!label.trim()||!valor.trim()),rows('escolhas',x=>select('Resposta '+x.nome,x.selecionada??'',v=>change(n=>{n.escolhas.find(e=>e.id===x.id).selecionada=v||null}),x.opcoes.map(o=>[o,o])))),
    step===4&&h(R.Fragment,null,h('p',null,'Registro de evolução, sem validar níveis, requisitos, PV ou efeitos. Referências de classes, subclasses, talentos e magias são apenas consultivas.'),
      grid(select('Referência de progressão (opcional)',progRef,sprogRef,itensProg.map(i=>[i.id,i.nome+' · '+i.modulo])),!progRef&&input('Nome do registro',label,sl),input('Patamar informado',valor,sv,100),input('Notas de progressão',extra,sx,1000)),
      button('Adicionar progressão',()=>progRef?salvarProgressao():add('progressao'),(!progRef&&!label.trim())||!valor.trim()||!extra.trim()),
      h('ul',{className:'hub-tile-grid'},...r.progressao.map(p=>h('li',{key:p.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,p.nome),h('p',null,p.patamar+' · '+p.notas),p.fonte&&h('p',null,'Referência '+p.fonte.modulo+' · Revisão '+p.fonte.revisao.slice(0,12)+' · Não aplicada'),button('Remover '+p.nome,()=>remove('progressao',p.id))))))),
    step===4&&h('section',{className:'hub-panel','aria-label':'Recursos informados'},
     h('h4',null,'Recursos informados'),h('p',null,'Contadores fictícios de mesa, como usos de classe e espaços de magia. Informe saldo e capacidade: nenhum consumo, concessão, descanso ou cálculo automático.'),
     grid(input('Nome do recurso',rec.nome,v=>srec(old=>({...old,nome:v}))),input('Saldo informado',rec.atual,v=>srec(old=>({...old,atual:v})),6),input('Capacidade informada',rec.maximo,v=>srec(old=>({...old,maximo:v})),6)),
     button(rec.id?'Confirmar alteração de recurso':'Adicionar recurso informado',salvarRecurso,busy||!rec.nome.trim()||rec.atual===''||rec.maximo===''),
     rec.id&&button('Cancelar alteração de recurso',limparRecurso,busy),
     h('ul',{className:'hub-tile-grid'},...(r.recursos??[]).map(v=>h('li',{key:v.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,v.nome+' · '+v.atual+'/'+v.maximo),h('p',null,'Informado manualmente'),button('Editar recurso '+v.nome,()=>srec({id:v.id,nome:v.nome,atual:String(v.atual),maximo:String(v.maximo)}),busy),button('Remover recurso '+v.nome,()=>run(()=>{sf(removerRecurso(f,catalogo,v.id));limparRecurso()}),busy)))))),
    step===4&&h('section',{className:'hub-panel','aria-label':'Recuperação manual na ficha'},
     h('h4',null,'Recuperação manual na ficha'),h('p',null,'Informe a quantidade a recuperar por decisão de mesa. O saldo não pode exceder a capacidade; não há descanso automático. Guarde a ficha para registrar nova revisão.'),
     grid(select('Recurso para recuperação na ficha',recuperacao.id,v=>srecuperacao(old=>({...old,id:v})),(r.recursos??[]).map(v=>[v.id,v.nome])),input('Quantidade a recuperar na ficha',recuperacao.quantidade,v=>srecuperacao(old=>({...old,quantidade:v})),6)),
     button('Registrar recuperação na ficha',()=>run(()=>{const v=r.recursos?.find(v=>v.id===recuperacao.id);if(!v)throw Error('Selecione um recurso');sf(recuperarRecursoFicha(f,catalogo,{id:v.id,esperado:v.atual,quantidade:recuperacao.quantidade}));limparRecuperacao();sm('Recuperação informada no rascunho. Guarde a ficha no servidor.')}),!recuperacao.id||!recuperacao.quantidade)),
    step===4&&h('section',{className:'hub-panel','aria-label':'Condições e efeitos informados'},
     h('h4',null,'Condições e efeitos informados'),h('p',null,'Anotações manuais de mesa, sem modificadores, duração ou aplicação automática.'),
     grid(select('Tipo de marcador na ficha',marcador.tipo,v=>smarcador(old=>({...old,tipo:v})),[['condicao','Condição'],['efeito','Efeito']]),input('Nome do marcador na ficha',marcador.nome,v=>smarcador(old=>({...old,nome:v})),200),input('Descrição do marcador na ficha',marcador.descricao,v=>smarcador(old=>({...old,descricao:v})),1000)),
     button('Registrar marcador na ficha',()=>run(()=>{sf(registrarMarcador(f,catalogo,{...marcador,id:newId()}));limparMarcador();sm('Marcador informado no rascunho. Guarde a ficha no servidor.')}),!marcador.tipo||!marcador.nome.trim()||!marcador.descricao.trim()),
     h('ul',{className:'hub-tile-grid'},...(r.marcadores??[]).map(v=>h('li',{key:v.id,className:'hub-tile'},h('strong',null,v.nome),h('p',null,(v.tipo==='condicao'?'Condição':'Efeito')+' · '+v.descricao),button('Remover marcador '+v.nome,()=>run(()=>sf(removerMarcador(f,catalogo,v.id)))))))),
    step===4&&h('section',{className:'hub-panel','aria-label':'Trilhas de classe informadas'},
     h('h4',null,'Classes e multiclasse — níveis informados'),h('p',null,'Registre níveis adjudicados por classe e associe referências de subclasse, talentos e recursos. A soma é apenas aritmética: não valida limites de nível, requisitos ou concessões. Vínculos são informados, não relações documentais certificadas.'),
     grid(select('Classe da trilha',trilha.classe_id,v=>{limparTrilha();strilha({...trilhaVazia(),classe_id:v})},r.progressao.filter(p=>p.fonte?.modulo==='m02'&&(p.id===trilha.classe_id||!(r.trilhas??[]).some(t=>t.classe.referencia.id===p.referencia.id))).map(p=>[p.id,p.nome])),
      input('Nível informado da classe',trilha.nivel,v=>strilha(old=>({...old,nivel:v})),4),
      select('Subclasse da trilha (opcional)',trilha.subclasse_id??'',v=>strilha(old=>({...old,subclasse_id:v||null})),r.progressao.filter(p=>p.fonte?.modulo==='m03').map(p=>[p.id,p.nome]))),
     editTrilha&&h('p',null,'Ao selecionar outra classe, o formulário inicia uma nova trilha.'),
     grid(select('Talento da trilha',talento,stalento,r.progressao.filter(p=>p.fonte?.modulo==='m06'&&!trilha.talentos_ids.includes(p.id)).map(p=>[p.id,p.nome])),button('Vincular talento à trilha',()=>{strilha(old=>({...old,talentos_ids:[...old.talentos_ids,talento]}));stalento('')},!talento||!trilha.classe_id),
      select('Recurso da trilha',recursoTrilha,srecursoTrilha,(r.recursos??[]).filter(v=>!trilha.recursos_ids.includes(v.id)).map(v=>[v.id,v.nome])),button('Vincular recurso à trilha',()=>{strilha(old=>({...old,recursos_ids:[...old.recursos_ids,recursoTrilha]}));srecursoTrilha('')},!recursoTrilha||!trilha.classe_id)),
     h('ul',null,...trilha.talentos_ids.map(id=>h('li',{key:'t-'+id},r.progressao.find(p=>p.id===id)?.nome??id,button('Retirar talento da seleção '+(r.progressao.find(p=>p.id===id)?.nome??id),()=>strilha(old=>({...old,talentos_ids:old.talentos_ids.filter(x=>x!==id)}))))),...trilha.recursos_ids.map(id=>h('li',{key:'r-'+id},r.recursos?.find(v=>v.id===id)?.nome??id,button('Retirar recurso da seleção '+(r.recursos?.find(v=>v.id===id)?.nome??id),()=>strilha(old=>({...old,recursos_ids:old.recursos_ids.filter(x=>x!==id)})))))),
     button(editTrilha?'Confirmar alteração de trilha':'Registrar trilha de classe',()=>run(()=>{sf(registrarTrilha(f,catalogo,trilha));limparTrilha();sm('Trilha informada registrada. Guarde a ficha no servidor.')}),!trilha.classe_id||!trilha.nivel),button('Limpar seleção de trilha',limparTrilha),
     h('p',null,'Soma dos níveis informados: '+(r.total_niveis_informados??0)+' · Classes registradas: '+(r.trilhas?.length??0)),
     h('ul',{className:'hub-tile-grid'},...(r.trilhas??[]).map(t=>h('li',{key:t.classe_id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,t.classe.nome+' · Nível '+t.nivel),h('p',null,'Subclasse informada: '+(t.subclasse?.nome??'Não informada')),h('p',null,'Talentos vinculados: '+(t.talentos.map(v=>v.nome).join(', ')||'Nenhum')),h('p',null,'Recursos vinculados: '+(t.recursos_ids.map(id=>r.recursos.find(v=>v.id===id).nome).join(', ')||'Nenhum')),button('Editar trilha '+t.classe.nome,()=>{strilha({classe_id:t.classe_id,nivel:String(t.nivel),subclasse_id:t.subclasse_id,talentos_ids:[...t.talentos_ids],recursos_ids:[...t.recursos_ids]});seditTrilha(true);stalento('');srecursoTrilha('')}),button('Remover trilha '+t.classe.nome,()=>run(()=>{sf(removerTrilha(f,catalogo,t.classe_id));limparTrilha()}))))))),
    step===4&&h('section',{className:'hub-panel','aria-label':'Conjuração consultiva'},
     h('h4',null,'Conjuração consultiva'),h('p',null,'Associe explicitamente uma referência de magia M17 da progressão a um contador informado. Não valida preparo, elegibilidade, custo, espaços ou efeitos.'),
     grid(select('Magia da progressão',magia,smagia,r.progressao.filter(p=>p.fonte?.modulo==='m17').map(p=>[p.id,p.nome+' · '+p.patamar])),select('Recurso associado',recurso,srecurso,(r.recursos??[]).map(v=>[v.id,v.nome]))),
     button('Associar magia e recurso',()=>run(()=>{sf(registrarConjuracao(f,catalogo,{progressao_id:magia,recurso_id:recurso}));limparConjuracao();sm('Associação consultiva registrada no rascunho. Guarde a ficha no servidor.')}),!magia||!recurso),
     h('ul',{className:'hub-tile-grid'},...(r.conjuracao??[]).map(v=>h('li',{key:JSON.stringify([v.progressao_id,v.recurso_id]),className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,v.magia+' · '+r.recursos.find(a=>a.id===v.recurso_id).nome),h('p',null,'M17 · Revisão '+v.referencia.revisao.slice(0,12)+' · Sem efeito'),button('Remover associação '+v.magia+' · '+r.recursos.find(a=>a.id===v.recurso_id).nome,()=>run(()=>{sf(removerConjuracao(f,catalogo,{progressao_id:v.progressao_id,recurso_id:v.recurso_id}));limparConjuracao()}))))))),
    step===5&&h(R.Fragment,null,h('p',null,'Camada de anotações fictícias independente, nunca aplicada às regras oficiais.'),grid(input('Nome da anotação',label,sl),input('Texto fictício',valor,sv,1000)),button('Adicionar anotação',()=>add('regras_da_casa'),!label.trim()||!valor.trim()),rows('regras_da_casa',x=>h('p',null,x.texto+' — não aplicada'))),
    h('p',null,'Regras da Casa consultivas fixadas na revisão gravada: '+(records.find(a=>a.id===rid)?.revisoes.find(v=>v.numero===revision)?.regras.regras.length??0)+' · Aplicação bloqueada'),
    step===6&&h('section',{'aria-label':'Resumo estrutural'},h('p',null,'Entidades: '+f.entidades.length+' · Atributos: '+f.atributos.length+' · Escolhas: '+f.escolhas.length+' · Progressão: '+f.progressao.length+' · Anotações: '+f.regras_da_casa.length+' · Itens de inventário: '+(f.inventario?.length??0)+' · Recursos informados: '+(f.recursos?.length??0)+' · Associações de conjuração: '+(f.conjuracao?.length??0)+' · Soma dos níveis informados: '+(r.total_niveis_informados??0)+' · Marcadores informados: '+(f.marcadores?.length??0)),h('ul',null,...r.pendencias.map((p,i)=>h('li',{key:i},p))),h('p',null,'Validação estrutural apenas. Ficha final bloqueada.')),
    h('div',{className:'hub-filter'},button('Etapa anterior',()=>nav(step-1),step===0),button('Próxima etapa',()=>nav(step+1),step===6),button('Guardar ficha no servidor',save,busy),button('Descartar edição',discard))));
 }
}
