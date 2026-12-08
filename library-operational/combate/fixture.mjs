import {canonico,idLogico,revisao} from '../../contrato-livros/validar.mjs';
// Extensão explicitamente fictícia do pacote já validado. Não representa regras de RPG.
export function pacoteCombate(bytes,{conjuracao=false}={}){
 const p=JSON.parse(bytes),base=p.itens.find(i=>i.compatibilidade.edicao==='2024');
 for(const [modulo,nome] of [['m08','Criatura fictícia'],['m10','Arma fictícia'],['m11','Equipamento fictício'],...(conjuracao?[['m17','Magia fictícia']]:[])]){
  const i=structuredClone(base);i.identidade.ancora_id='teste-combate-'+modulo;i.identidade.nome=nome;i.identidade.aliases=[];i.identidade.slug='teste-'+modulo;i.identidade.modulo=modulo;i.identidade.subtipo='teste';i.relacoes=[];i.mecanica.dados_especificos=[];i.identidade.id=idLogico(i);i.identidade.revisao_sha256=revisao(i);p.itens.push(i);
 }
 return canonico(p);
}
