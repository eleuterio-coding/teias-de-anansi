import {canonico,idLogico,revisao,taxonomia} from '../../contrato-livros/validar.mjs';
// Extensão explicitamente fictícia do pacote já validado. Não representa regras de RPG.
export function pacoteCombate(bytes,{conjuracao=false,trilhas=false,todosModulos=false}={}){
 const p=JSON.parse(bytes),base=p.itens.find(i=>i.compatibilidade.edicao==='2024');
 for(const [modulo,nome,sufixo=modulo] of [['m08','Criatura fictícia'],['m10','Arma fictícia'],['m11','Equipamento fictício'],...(conjuracao?[['m17','Magia fictícia']]:[]),...(trilhas?[['m02','Classe fictícia A','m02-a'],['m02','Classe fictícia B','m02-b'],['m03','Subclasse fictícia']]:[]),...(todosModulos?taxonomia.modulos.flatMap(m=>Array.from({length:4},(_,i)=>[m.id.toLowerCase(),'Módulo fictício '+m.id+' '+(i+1),'matriz-'+m.id.toLowerCase()+'-'+(i+1)])):[])]){
  const i=structuredClone(base);i.identidade.ancora_id='teste-combate-'+sufixo;i.identidade.nome=nome;i.identidade.aliases=[];i.identidade.slug='teste-'+sufixo;i.identidade.modulo=modulo;i.identidade.subtipo='teste';i.relacoes=[];i.mecanica.dados_especificos=[];i.identidade.id=idLogico(i);i.identidade.revisao_sha256=revisao(i);p.itens.push(i);
 }
 return canonico(p);
}
