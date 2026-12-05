/**
 * Lógica pura de paginação, resumo de filtros e normalização de dados
 * para exportação em PDF do Dashboard (testável em Node sem DOM/Canvas).
 */

function sanitizarSlug(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/**
 * Calcula lotes paginados para listas longas sem cortar barras ao meio.
 * Quando cabem menos itens que `minimoItensPorBloco` no espaço restante,
 * o bloco pula diretamente para a próxima página.
 */
export function calcularLotesPaginados(
  itens = [],
  alturaDisponivelInicial = 0,
  alturaPaginaCheia = 1400,
  {
    alturaHeaderCard = 76,
    alturaLinha = 40,
    paddingCard = 36,
    minimoItensPorBloco = 3,
  } = {}
) {
  if (!Array.isArray(itens) || itens.length === 0) {
    return [];
  }

  const calcularCapacidade = (alturaDisponivel) =>
    Math.floor((alturaDisponivel - alturaHeaderCard - paddingCard) / alturaLinha);

  const lotes = [];
  let indice = 0;
  let primeiroBloco = true;

  while (indice < itens.length) {
    const restantes = itens.length - indice;
    const minimoNecessario = Math.min(minimoItensPorBloco, restantes);
    const alturaAtual = primeiroBloco
      ? alturaDisponivelInicial
      : alturaPaginaCheia;

    let cabem = calcularCapacidade(alturaAtual);
    let pulaPaginaAntes = false;

    if (primeiroBloco && cabem < minimoNecessario) {
      pulaPaginaAntes = true;
      cabem = calcularCapacidade(alturaPaginaCheia);
    }

    if (cabem < 1) {
      cabem = 1;
    }

    const quantidade = Math.min(cabem, restantes);
    const slice = itens.slice(indice, indice + quantidade);

    lotes.push({
      itens: slice,
      inicio: indice + 1,
      fim: indice + slice.length,
      total: itens.length,
      pulaPaginaAntes,
      continuaNaProxima: indice + slice.length < itens.length,
    });

    indice += quantidade;
    primeiroBloco = false;
  }

  return lotes;
}

/**
 * Monta chips legíveis com todos os filtros ativos do Dashboard e Análise Comparativa.
 */
export function montarResumoFiltrosDashboard(filtros = {}) {
  const chips = [];

  const adicionar = (chave, rotulo, valor) => {
    const texto = String(valor || "").trim();
    if (texto) {
      chips.push({ chave, rotulo, valor: texto });
    }
  };

  adicionar("macrociclo", "Macrociclo", filtros.macrocicloNome || filtros.macrociclo);
  adicionar("mesociclo", "Mesociclo", filtros.mesocicloNome || filtros.mesociclo);
  adicionar("microciclo", "Microciclo", filtros.microcicloNome || filtros.microciclo);
  adicionar("sessao", "Sessão", filtros.sessaoNome || filtros.sessao);
  adicionar("mes", "Mês", filtros.mesNome || filtros.mes);
  adicionar("dimensao_espaco", "Espaço", filtros.dimensaoEspaco);
  adicionar("atributo_tecnico", "Atributo Técnico", filtros.atributoTecnico);

  const comp = filtros.comparativos || {};
  adicionar("comp_tipologia", "Comp. Tipologia", comp.tipologia);
  adicionar("comp_espaco", "Comp. Espaço", comp.dimensao_espaco);
  adicionar("comp_momento", "Comp. Momento", comp.momento_jogo);
  adicionar("comp_fase", "Comp. Fase", comp.fase_jogo);
  adicionar("comp_principio", "Comp. Princípio", comp.principio_tatico);
  adicionar("comp_atributo", "Comp. Atributo", comp.atributo_tecnico);

  if (chips.length === 0) {
    chips.push({ chave: "recorte", rotulo: "Recorte", valor: "Todos os treinos" });
  }

  const unidade = filtros.unidadeTempo === "percentual" ? "Percentual (%)" : "Minutos (min)";
  chips.push({ chave: "unidade", rotulo: "Unidade", valor: unidade });

  return chips;
}

/**
 * Gera nome automático do arquivo PDF com recorte e data YYYY-MM-DD.
 */
export function gerarNomeArquivoPdfDashboard(filtros = {}, data = new Date()) {
  const referencia =
    filtros.sessaoNome ||
    filtros.microcicloNome ||
    filtros.mesocicloNome ||
    filtros.macrocicloNome ||
    filtros.mesNome ||
    filtros.dimensaoEspaco ||
    "geral";

  const slug = sanitizarSlug(referencia) || "geral";
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");

  return `futboard-dashboard-${slug}-${ano}-${mes}-${dia}.pdf`;
}

function extrairLista(lista, extratorNome) {
  if (!Array.isArray(lista)) return [];
  return lista
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const nome = String(
        extratorNome ? extratorNome(item) : item.nome || item.rotulo || item.codigo || ""
      ).trim();
      const minutos = Number(item.minutos ?? item.tempo ?? item.minutos_filtrados ?? 0) || 0;
      const execucoes = Number(item.execucoes ?? 0) || 0;
      const percentual =
        item.percentual_tempo !== undefined ? Number(item.percentual_tempo) : null;
      if (!nome) return null;
      return {
        ...item,
        nome,
        minutos,
        execucoes,
        percentual_tempo: Number.isFinite(percentual) ? percentual : null,
      };
    })
    .filter(Boolean);
}

/**
 * Normaliza todos os dados filtrados do Dashboard para renderização em PDF.
 */
export function normalizarDadosRelatorioDashboard(dados = {}) {
  const filtros = dados.filtros || {};
  const unidadeTempo =
    filtros.unidadeTempo === "percentual" || dados.unidadeTempo === "percentual"
      ? "percentual"
      : "minutos";

  const indicadores = dados.indicadores || {};
  const minutosReferencia = Number(indicadores.minutos_totais) || 0;

  const dataGeracao = dados.geradoEmDate instanceof Date ? dados.geradoEmDate : new Date();
  const geradoEm =
    dados.geradoEm ||
    dataGeracao.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const espacoCategorias = extrairLista(
    dados.espaco?.categorias?.length > 0
      ? dados.espaco.categorias
      : dados.espaco?.espacos,
    (it) => it.dimensao_espaco || it.nome || it.rotulo
  ).filter((it) => it.minutos > 0);

  const tipologias = extrairLista(
    dados.tipologias || dados.atividades?.por_tipologia,
    (it) => it.tipologia || it.nome || it.codigo
  );

  const tiposSsp = extrairLista(
    dados.tiposSsp || dados.atividades?.por_tipo_ssp,
    (it) => it.tipo_ssp || it.nome || it.codigo
  );

  const atividades = extrairLista(
    dados.atividades?.atividades,
    (it) => it.nome || it.atividade_ssp || it.codigo
  );

  const momentosJogo = extrairLista(
    dados.momentosJogo?.itens,
    (it) => it.nome || it.codigo
  );

  const fasesJogo = extrairLista(
    dados.fasesJogo?.itens,
    (it) => it.nome || it.codigo
  );

  const comportamentos = extrairLista(
    dados.comportamentos?.comportamentos || dados.comportamentos?.por_comportamento,
    (it) => it.nome || it.codigo
  );

  const atributosTecnicos = extrairLista(
    dados.atributosTecnicos?.atributos,
    (it) => it.nome || it.codigo
  );

  const numeroSessoes = Number(indicadores.numero_sessoes) || 0;
  const numeroExecucoes = Number(indicadores.numero_execucoes) || 0;
  const atividadesDistintas = Number(indicadores.atividades_distintas) || 0;
  const minutosPorSessao =
    Number(indicadores.minutos_por_sessao ?? indicadores.media_minutos_por_sessao) ||
    (numeroSessoes > 0 ? Math.round((minutosReferencia / numeroSessoes) * 10) / 10 : 0);
  const minutosPorExecucao =
    Number(indicadores.minutos_por_execucao ?? indicadores.media_minutos_por_execucao) ||
    (numeroExecucoes > 0 ? Math.round((minutosReferencia / numeroExecucoes) * 10) / 10 : 0);
  const variabilidade =
    Number(indicadores.variabilidade ?? indicadores.variabilidade_percentual) ||
    (numeroExecucoes > 0
      ? Math.round((atividadesDistintas / numeroExecucoes) * 1000) / 10
      : 0);

  return {
    geradoEm,
    nomeArquivo: dados.nomeArquivo || gerarNomeArquivoPdfDashboard(filtros, dataGeracao),
    unidadeTempo,
    minutosReferencia,
    resumoFiltros: montarResumoFiltrosDashboard({ ...filtros, unidadeTempo }),
    indicadores: {
      numero_sessoes: numeroSessoes,
      minutos_totais: minutosReferencia,
      minutos_por_sessao: minutosPorSessao,
      numero_execucoes: numeroExecucoes,
      minutos_por_execucao: minutosPorExecucao,
      atividades_distintas: atividadesDistintas,
      variabilidade,
    },
    espaco: espacoCategorias,
    tipologias,
    tiposSsp,
    atividades,
    momentosJogo,
    fasesJogo,
    comportamentos,
    atributosTecnicos,
    analiseComparativa: dados.analiseComparativa || null,
  };
}
