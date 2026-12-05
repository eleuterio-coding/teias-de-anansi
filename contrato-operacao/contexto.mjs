// Contrato experimental de contexto. Nenhuma regra ou conteúdo documental.
export const versao='hub-contexto-operacional/1.0';
export function contextoFixado(campanha,escopo,catalogo,regra){
 if(typeof campanha!=='string'||!campanha.startsWith('teste-campanha-')||catalogo?.modo!=='teste_sintetico'||catalogo.homologado!==false||catalogo.bloquear_importacao!==true||!Number.isSafeInteger(catalogo.geracao)||catalogo.geracao<0||!Number.isSafeInteger(regra)||regra<0)throw Error('Contexto experimental inválido');
 const {sistema,ruleset,edicao}=escopo??{};
 if(![sistema,ruleset,edicao].every(x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,79}$/.test(x))||!catalogo.itens.some(i=>i.sistema===sistema&&i.ruleset===ruleset&&i.edicao===edicao))throw Error('Escopo incompatível');
 return {formato:versao,campanha,sistema,ruleset,edicao,geracao_catalogo:catalogo.geracao,geracao_regras:regra,homologado:false,bloquear_importacao:true};
}
export const mesmoContexto=(a,b)=>!!a&&!!b&&['formato','campanha','sistema','ruleset','edicao','geracao_catalogo','geracao_regras','homologado','bloquear_importacao'].every(k=>a[k]===b[k]);
