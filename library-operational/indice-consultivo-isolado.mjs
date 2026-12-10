// Indice privado agregado apenas em memoria no laboratorio; nenhum dado editorial sai daqui.
import {prepararModulosConsultivos} from './consulta-modulos-isolada.mjs';
function exigir(ok, mensagem) {
  if (!ok) throw new Error(mensagem);
}
/**
 * Consolida paginas consecutivas de uma unica consulta privada previamente
 * verificada. Exige consulta_id do produtor privado (SHA da previa + filtros).
 * A autenticidade do SHA continua sendo responsabilidade do produtor privado.
 * A saida so possui contagens, nunca nomes de itens, ancoras ou conteudo-fonte.
 */
export function indexarConsultaModularIsolada(paginas) {
  exigir(Array.isArray(paginas) && paginas.length > 0 && paginas.length <= 10000,
    'Lote de paginas invalido');
  const primeira = paginas[0];
  const total = primeira?.total_correspondencias;
  const totalLinhas = primeira?.total_linhas_validadas;
  const consultaId = primeira?.consulta_id;
  exigir(typeof consultaId === 'string' && /^[0-9a-f]{64}$/.test(consultaId),
    'Identidade da consulta ausente ou invalida');
  exigir(Number.isSafeInteger(total) && total >= 0 && total <= 10000,
    'Total de correspondencias invalido');
  const qtdPorModulo = new Map();
  const qtdPorLivro = new Map([['XPHB',0],['XDMG',0],['XMM',0],['XGE',0],['TCE',0],['MTF',0]]);
  const ids = new Set();
  let proximo = 0;
  let catalogo;
  for (const pagina of paginas) {
    exigir(pagina?.offset === proximo, 'Paginas fora de ordem ou com lacuna');
    exigir(pagina.total_correspondencias === total &&
      pagina.total_linhas_validadas === totalLinhas,
      'Metadados incompativeis entre paginas');
    exigir(pagina.consulta_id === consultaId,
      'Paginas pertencem a consultas ou filtros diferentes');
    const projecao = prepararModulosConsultivos(pagina);
    if (!catalogo) catalogo = projecao.modulos;
    exigir(projecao.itens.length > 0 || (total === 0 && proximo === 0),
      'Pagina vazia indevida');
    for (const item of projecao.itens) {
      exigir(!ids.has(item.ancora_id), 'Ancora repetida entre paginas');
      ids.add(item.ancora_id);
      qtdPorModulo.set(item.modulo, (qtdPorModulo.get(item.modulo) ?? 0) + 1);
      qtdPorLivro.set(item.livro, qtdPorLivro.get(item.livro) + 1);
    }
    proximo += projecao.retornados;
    exigir(proximo <= total, 'Paginas excedem o total');
  }
  const modulos = catalogo.map(({id,nome}) => Object.freeze({
    id, nome, quantidade:qtdPorModulo.get(id) ?? 0,
    possui_candidatos:(qtdPorModulo.get(id) ?? 0) > 0
  }));
  const livros = [...qtdPorLivro].map(([codigo,quantidade]) =>
    Object.freeze({codigo,quantidade}));
  return Object.freeze({
    formato:'hub-indice-modular-consultivo-isolado/1.0',
    consulta_id:consultaId,
    modulos:Object.freeze(modulos),
    livros:Object.freeze(livros),
    paginas_recebidas:paginas.length,
    total_linhas_validadas:totalLinhas,
    total_correspondencias:total,
    candidatos_indexados:ids.size,
    candidatos_restantes:total-proximo,
    modulos_com_registros:modulos.filter(x=>x.possui_candidatos).length,
    completo_na_consulta:proximo===total,
    proximo_offset:proximo,
    bloquear_importacao:true,
    importacao:false,
    persistencia:false,
    execucao_mecanica:false,
    homologacao_tecnica:false,
    escopo:'laboratorio_somente_leitura'
  });
}
