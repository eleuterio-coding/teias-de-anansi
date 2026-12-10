/** Avaliação SOMENTE de prontidão para solicitar autorização humana; jamais efetua release. */
export const REQUISITOS_PUBLICACAO = Object.freeze(["etapas_19_7_a_19_9","escopo_e_fontes","homologacao_tecnica","integracao_autorizada","seguranca_permissoes","testes_reais","privacidade_e_conteudo","reversao","revisao_O8"]);

export function avaliarProntidaoPublicacao(plano, politica) {
  const bloqueios = [];
  if (plano?.formato !== 'hub-publicacao-planejamento/1.0' || plano?.etapa_final !== 'O9') {
    bloqueios.push('formato_ou_etapa_invalida');
  }
  if (!['bloqueada', 'em_revisao'].includes(plano?.estado)) bloqueios.push('estado_invalido');
  if (!Array.isArray(plano?.requisitos)) bloqueios.push('requisitos_ausentes');
  const itens = Array.isArray(plano?.requisitos) ? plano.requisitos : [];
  const ids = itens.map(item => item?.id);
  if (new Set(ids).size !== ids.length || ids.length !== REQUISITOS_PUBLICACAO.length) {
    bloqueios.push('lista_de_requisitos_inconsistente');
  }
  for (const id of REQUISITOS_PUBLICACAO) {
    const item = itens.find(x => x?.id === id);
    if (item?.estado !== 'aprovado' || !Array.isArray(item?.evidencias)
        || item.evidencias.length === 0 || item.evidencias.some(x => typeof x !== 'string' || !x.trim())) {
      bloqueios.push('gate_pendente:' + id);
    }
  }
  if (politica?.mode !== 'user-supplied-books-only'
      || politica?.allowExternalDownloads !== false
      || politica?.allowPublicBookPayload !== false
      || !politica?.excludedSources?.includes('SRD')) bloqueios.push('politica_de_fontes_invalida');
  // O plano de publicação nunca desativa o bloqueio de importação.
  if (politica?.importAllowed !== false) bloqueios.push('importacao_nao_bloqueada');
  if (politica?.homologated !== true) bloqueios.push('homologacao_nao_confirmada');
  if (politica?.productionAdapter !== true) bloqueios.push('adaptador_producao_nao_homologado');
  if (plano?.operacoes_realizadas?.deploy !== false
      || plano?.operacoes_realizadas?.publicacao !== false
      || plano?.operacoes_realizadas?.importacao !== false
      || plano?.operacoes_realizadas?.merge_main !== false
      || plano?.operacoes_realizadas?.alteracao_producao !== false) bloqueios.push('operacao_ja_executada_ou_nao_informada');
  return {
    prontoParaSolicitarAutorizacao: bloqueios.length === 0,
    // Mesmo com tudo verde, só autorização externa e ação manual separada permitem publicar.
    publicacaoAutorizada: false,
    autorizacaoExternaObrigatoria: true,
    bloqueios
  };
}
