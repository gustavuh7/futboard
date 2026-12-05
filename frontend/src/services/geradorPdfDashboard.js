/**
 * Motor de geração e download do relatório analítico em PDF do Dashboard (Canvas A4).
 * Renderiza 100% dos itens de listas longas com paginação automática e escala consistente.
 */

import {
  CONTENT_BOTTOM_LIMIT,
  CONTENT_W,
  CORES,
  MARGIN_X,
  PAGE_H,
  PAGE_W,
  PALETA_GRAFICOS,
  baixarBlobPdf,
  construirBlobPdfDeCanvases,
  criarDocumentoCanvas,
  desenharRetanguloArredondado,
  limparCanvases,
  truncarTextoCanvas,
} from "./pdfCanvasCore.js";
import {
  calcularLotesPaginados,
  normalizarDadosRelatorioDashboard,
} from "./relatorioDashboardService.js";

const ALTURA_HEADER_CONTINUACAO = 128;

function formatarNumero(val) {
  const num = Number(val) || 0;
  return Number.isInteger(num)
    ? String(num)
    : num.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formatarValorMetrica(item, unidadeTempo, minutosReferencia, { usarExecucoes = false } = {}) {
  if (usarExecucoes) {
    const exec = Number(item?.execucoes) || 0;
    return `${exec} ${exec === 1 ? "exec." : "execs."}`;
  }
  const min = Number(item?.minutos ?? item?.minutos_filtrados ?? 0) || 0;
  if (unidadeTempo === "percentual") {
    const perc =
      item?.percentual_tempo !== null && item?.percentual_tempo !== undefined
        ? Number(item.percentual_tempo)
        : minutosReferencia > 0
          ? (min / minutosReferencia) * 100
          : 0;
    return `${formatarNumero(Math.round(perc * 10) / 10)}%`;
  }
  return `${formatarNumero(min)} min`;
}

function criarPaginaDashboard(dados, ehPrimeiraPagina = false) {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = CORES.fundoPagina;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  desenharRetanguloArredondado(ctx, 32, 32, PAGE_W - 64, PAGE_H - 64, 24, {
    fill: CORES.fundoFolha,
    stroke: CORES.bordaBege,
    lineWidth: 2,
  });

  let cursorY = 32;

  if (ehPrimeiraPagina) {
    // Faixa superior verde escuro (#10281E)
    desenharRetanguloArredondado(ctx, 32, 32, PAGE_W - 64, 118, 20, {
      fill: CORES.verdeEscuro,
    });
    ctx.fillRect(32, 126, PAGE_W - 64, 24);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 28px "Bricolage Grotesque", "Inter", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Relatório Analítico — Dashboard FutBoard", MARGIN_X, 62);

    ctx.fillStyle = CORES.verdeLima;
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText(`Gerado em ${dados.geradoEm}`, PAGE_W - MARGIN_X, 68);

    ctx.fillStyle = "#D6CEBE";
    ctx.font = '400 13px "Inter", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(
      "Consolidado completo dos indicadores, gráficos e periodização conforme filtros selecionados.",
      MARGIN_X,
      104
    );

    cursorY = 170;
  } else {
    desenharRetanguloArredondado(ctx, 32, 32, PAGE_W - 64, 14, 10, {
      fill: CORES.verdeFloresta,
    });

    ctx.fillStyle = CORES.verdeEscuro;
    ctx.font = '700 18px "Bricolage Grotesque", "Inter", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Relatório Analítico — Dashboard FutBoard", MARGIN_X, 64);

    ctx.fillStyle = CORES.cinzaOliva;
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText(dados.geradoEm, PAGE_W - MARGIN_X, 68);

    ctx.strokeStyle = CORES.bordaBege;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, 98);
    ctx.lineTo(PAGE_W - MARGIN_X, 98);
    ctx.stroke();

    cursorY = ALTURA_HEADER_CONTINUACAO;
  }

  return { canvas, ctx, cursorY };
}

function desenharResumoFiltros(doc, chips) {
  const { ctx } = doc.paginaAtual;
  const startY = doc.paginaAtual.cursorY;
  const padX = 20;
  const gapX = 10;
  const gapY = 10;
  const chipH = 28;

  ctx.save();
  ctx.font = '600 12px "Inter", sans-serif';

  // Pré-calcula linhas de chips para dimensionar o card
  const linhas = [];
  let linhaAtual = [];
  let larguraAtual = 0;
  const maxLinhaW = CONTENT_W - padX * 2;

  chips.forEach((chip) => {
    const textoChip = `${chip.rotulo}: ${chip.valor}`;
    const chipW = Math.min(maxLinhaW, ctx.measureText(textoChip).width + 24);
    if (linhaAtual.length > 0 && larguraAtual + gapX + chipW > maxLinhaW) {
      linhas.push(linhaAtual);
      linhaAtual = [{ textoChip, chipW }];
      larguraAtual = chipW;
    } else {
      linhaAtual.push({ textoChip, chipW });
      larguraAtual += (linhaAtual.length > 1 ? gapX : 0) + chipW;
    }
  });
  if (linhaAtual.length > 0) linhas.push(linhaAtual);

  const alturaCard = 46 + linhas.length * (chipH + gapY);
  desenharRetanguloArredondado(ctx, MARGIN_X, startY, CONTENT_W, alturaCard, 16, {
    fill: CORES.fundoCard,
    stroke: CORES.bordaBege,
    lineWidth: 1.5,
  });

  ctx.fillStyle = CORES.cinzaOliva;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("FILTROS APLICADOS", MARGIN_X + padX, startY + 14);

  let y = startY + 38;
  linhas.forEach((linha) => {
    let x = MARGIN_X + padX;
    linha.forEach(({ textoChip, chipW }) => {
      desenharRetanguloArredondado(ctx, x, y, chipW, chipH, 14, {
        fill: CORES.fundoDestaque,
        stroke: CORES.bordaBege,
        lineWidth: 1,
      });
      ctx.fillStyle = CORES.verdeEscuro;
      ctx.font = '600 12px "Inter", sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(truncarTextoCanvas(ctx, textoChip, chipW - 18), x + 12, y + chipH / 2);
      x += chipW + gapX;
    });
    y += chipH + gapY;
  });

  ctx.restore();
  doc.paginaAtual.cursorY = startY + alturaCard + 18;
}

function desenharGridKpis(doc, indicadores) {
  const kpis = [
    { rotulo: "SESSÕES", valor: String(indicadores.numero_sessoes), destaque: true },
    { rotulo: "MINUTOS TOTAIS", valor: `${formatarNumero(indicadores.minutos_totais)} min` },
    { rotulo: "MIN / SESSÃO", valor: `${formatarNumero(indicadores.media_minutos_por_sessao)} min` },
    { rotulo: "EXECUÇÕES", valor: String(indicadores.numero_execucoes) },
    { rotulo: "MIN / EXECUÇÃO", valor: `${formatarNumero(indicadores.media_minutos_por_execucao)} min` },
    { rotulo: "ATIVIDADES DISTINTAS", valor: String(indicadores.atividades_distintas) },
    { rotulo: "VARIABILIDADE", valor: `${formatarNumero(indicadores.variabilidade_percentual)}%` },
  ];

  const alturaCard = 92;
  const gap = 14;
  const alturaTotal = alturaCard * 2 + gap;
  doc.garantirEspacoVertical(alturaTotal + 18);

  const { ctx } = doc.paginaAtual;
  const startY = doc.paginaAtual.cursorY;

  // Linha 1: 4 cards | Linha 2: 3 cards
  const linhas = [kpis.slice(0, 4), kpis.slice(4, 7)];
  linhas.forEach((grupo, rowIdx) => {
    const cardW = (CONTENT_W - gap * (grupo.length - 1)) / grupo.length;
    const y = startY + rowIdx * (alturaCard + gap);

    grupo.forEach((kpi, colIdx) => {
      const x = MARGIN_X + colIdx * (cardW + gap);
      desenharRetanguloArredondado(ctx, x, y, cardW, alturaCard, 16, {
        fill: kpi.destaque ? CORES.verdeEscuro : CORES.fundoCard,
        stroke: kpi.destaque ? CORES.verdeEscuro : CORES.bordaBege,
        lineWidth: 1.5,
      });

      ctx.fillStyle = kpi.destaque ? CORES.verdeLima : CORES.cinzaOliva;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(kpi.rotulo, x + 18, y + 18);

      ctx.fillStyle = kpi.destaque ? "#FFFFFF" : CORES.verdeEscuro;
      ctx.font = '700 26px "Bricolage Grotesque", "Inter", sans-serif';
      ctx.fillText(truncarTextoCanvas(ctx, kpi.valor, cardW - 36), x + 18, y + 44);
    });
  });

  doc.paginaAtual.cursorY = startY + alturaTotal + 22;
}

function desenharCardVazio(doc, titulo, mensagem) {
  const altura = 140;
  doc.garantirEspacoVertical(altura + 16);
  const { ctx } = doc.paginaAtual;
  const y = doc.paginaAtual.cursorY;

  desenharRetanguloArredondado(ctx, MARGIN_X, y, CONTENT_W, altura, 18, {
    fill: CORES.fundoCard,
    stroke: CORES.bordaBege,
    lineWidth: 1.5,
  });

  ctx.fillStyle = CORES.cinzaOliva;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(String(titulo).toUpperCase(), MARGIN_X + 24, y + 20);

  ctx.fillStyle = CORES.cinzaOliva;
  ctx.font = '500 14px "Inter", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mensagem || "Nenhum registro no período.", PAGE_W / 2, y + 88);

  doc.paginaAtual.cursorY = y + altura + 18;
}

function desenharGraficoRoscaOuPizza(
  doc,
  titulo,
  itens = [],
  { unidadeTempo = "minutos", minutosReferencia = 0, mensagemVazio = "Sem registros no período." } = {}
) {
  const validos = itens.filter((it) => (Number(it.minutos) || 0) > 0);
  if (validos.length === 0) {
    desenharCardVazio(doc, titulo, mensagemVazio);
    return;
  }

  const somaMinutos = validos.reduce((acc, it) => acc + (Number(it.minutos) || 0), 0);
  const basePercentual = minutosReferencia > 0 ? minutosReferencia : somaMinutos;

  const legendaTopo = validos.slice(0, 10);
  const legendaRestante = validos.slice(10);
  const alturaLegendaTopo = Math.max(220, legendaTopo.length * 30 + 24);
  const alturaCardTopo = 72 + alturaLegendaTopo;

  doc.garantirEspacoVertical(alturaCardTopo + 18);
  const { ctx } = doc.paginaAtual;
  const startY = doc.paginaAtual.cursorY;

  desenharRetanguloArredondado(ctx, MARGIN_X, startY, CONTENT_W, alturaCardTopo, 18, {
    fill: CORES.fundoCard,
    stroke: CORES.bordaBege,
    lineWidth: 1.5,
  });

  ctx.fillStyle = CORES.cinzaOliva;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(String(titulo).toUpperCase(), MARGIN_X + 24, startY + 20);

  ctx.fillStyle = CORES.verdeEscuro;
  ctx.textAlign = "right";
  ctx.fillText(`${formatarNumero(somaMinutos)} min`, PAGE_W - MARGIN_X - 24, startY + 20);

  // Rosca nativa via ctx.arc
  const cx = MARGIN_X + 165;
  const cy = startY + 66 + (alturaCardTopo - 66) / 2;
  const raioExterno = 86;
  const raioInterno = 48;
  let angulo = -Math.PI / 2;

  validos.forEach((item, idx) => {
    const fatia = somaMinutos > 0 ? (item.minutos / somaMinutos) * Math.PI * 2 : 0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, raioExterno, angulo, angulo + fatia);
    ctx.closePath();
    ctx.fillStyle = PALETA_GRAFICOS[idx % PALETA_GRAFICOS.length];
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.stroke();
    angulo += fatia;
  });

  ctx.beginPath();
  ctx.arc(cx, cy, raioInterno, 0, Math.PI * 2);
  ctx.fillStyle = CORES.fundoCard;
  ctx.fill();

  ctx.fillStyle = CORES.verdeEscuro;
  ctx.font = '700 18px "Bricolage Grotesque", "Inter", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(validos.length), cx, cy - 8);
  ctx.fillStyle = CORES.cinzaOliva;
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.fillText(validos.length === 1 ? "item" : "itens", cx, cy + 12);

  // Legenda à direita do gráfico
  const legendX = MARGIN_X + 320;
  const legendW = CONTENT_W - 344;
  let legendY = startY + 68;

  legendaTopo.forEach((item, idx) => {
    const cor = PALETA_GRAFICOS[idx % PALETA_GRAFICOS.length];
    const perc =
      item.percentual_tempo !== null && item.percentual_tempo !== undefined
        ? item.percentual_tempo
        : basePercentual > 0
          ? (item.minutos / basePercentual) * 100
          : 0;

    desenharRetanguloArredondado(ctx, legendX, legendY + 4, 12, 12, 3, { fill: cor });

    ctx.fillStyle = CORES.verdeEscuro;
    ctx.font = '600 13px "Inter", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(truncarTextoCanvas(ctx, item.nome, legendW - 170), legendX + 20, legendY + 2);

    ctx.fillStyle = CORES.cinzaOliva;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    const textoValor =
      unidadeTempo === "percentual"
        ? `${formatarNumero(Math.round(perc * 10) / 10)}% (${formatarNumero(item.minutos)}m)`
        : `${formatarNumero(item.minutos)} min (${formatarNumero(Math.round(perc * 10) / 10)}%)`;
    ctx.fillText(textoValor, legendX + legendW, legendY + 3);

    legendY += 30;
  });

  doc.paginaAtual.cursorY = startY + alturaCardTopo + 18;

  // Pagina legenda restante se houver > 10 itens
  if (legendaRestante.length > 0) {
    desenharListaBarrasPaginada(doc, `${titulo} — Detalhamento`, validos, {
      unidadeTempo,
      minutosReferencia: basePercentual,
    });
  }
}

/**
 * Desenha uma lista de barras horizontais paginada automaticamente em múltiplas páginas,
 * mantendo a mesma escala proporcional (maxValor calculado sobre 100% dos itens).
 */
export function desenharListaBarrasPaginada(
  doc,
  titulo,
  itens = [],
  {
    unidadeTempo = "minutos",
    minutosReferencia = 0,
    usarExecucoes = false,
    mensagemVazio = "Nenhum registro encontrado para os filtros aplicados.",
  } = {}
) {
  if (!Array.isArray(itens) || itens.length === 0) {
    desenharCardVazio(doc, titulo, mensagemVazio);
    return;
  }

  const obterValorNumerico = (item) => {
    if (usarExecucoes) return Number(item?.execucoes) || 0;
    if (unidadeTempo === "percentual") {
      if (item?.percentual_tempo !== null && item?.percentual_tempo !== undefined) {
        return Number(item.percentual_tempo) || 0;
      }
      const min = Number(item?.minutos ?? item?.minutos_filtrados ?? 0) || 0;
      return minutosReferencia > 0 ? (min / minutosReferencia) * 100 : min;
    }
    return Number(item?.minutos ?? item?.minutos_filtrados ?? 0) || 0;
  };

  // Escala global calculada ANTES de fatiar
  const maxValor = Math.max(1, ...itens.map(obterValorNumerico));

  const alturaHeaderCard = 68;
  const alturaLinha = 38;
  const paddingCard = 34;
  const alturaPaginaCheia = CONTENT_BOTTOM_LIMIT - ALTURA_HEADER_CONTINUACAO - 18;

  const lotes = calcularLotesPaginados(
    itens,
    doc.espacoRestante() - 18,
    alturaPaginaCheia,
    {
      alturaHeaderCard,
      alturaLinha,
      paddingCard,
      minimoItensPorBloco: 3,
    }
  );

  lotes.forEach((lote, idxLote) => {
    if (lote.pulaPaginaAntes || idxLote > 0) {
      if (lote.pulaPaginaAntes || doc.espacoRestante() < alturaHeaderCard + lote.itens.length * alturaLinha + paddingCard) {
        doc.novaPagina(false);
      }
    }

    const { ctx } = doc.paginaAtual;
    const startY = doc.paginaAtual.cursorY;
    const alturaAvisoContinua = lote.continuaNaProxima ? 24 : 0;
    const alturaCard =
      alturaHeaderCard + lote.itens.length * alturaLinha + paddingCard + alturaAvisoContinua;

    desenharRetanguloArredondado(ctx, MARGIN_X, startY, CONTENT_W, alturaCard, 18, {
      fill: CORES.fundoCard,
      stroke: CORES.bordaBege,
      lineWidth: 1.5,
    });

    const tituloBloco =
      idxLote === 0
        ? String(titulo).toUpperCase()
        : `${String(titulo).toUpperCase()} (CONTINUAÇÃO — ${lote.inicio} A ${lote.fim} DE ${lote.total})`;

    ctx.fillStyle = CORES.cinzaOliva;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(truncarTextoCanvas(ctx, tituloBloco, CONTENT_W - 180), MARGIN_X + 24, startY + 20);

    ctx.fillStyle = CORES.verdeEscuro;
    ctx.textAlign = "right";
    ctx.fillText(`${lote.total} itens`, PAGE_W - MARGIN_X - 24, startY + 20);

    ctx.strokeStyle = CORES.bordaBege;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X + 24, startY + 50);
    ctx.lineTo(PAGE_W - MARGIN_X - 24, startY + 50);
    ctx.stroke();

    const labelW = 260;
    const valueSpace = 110;
    const barStartX = MARGIN_X + 24 + labelW;
    const maxBarW = CONTENT_W - 48 - labelW - valueSpace;
    const barH = 22;

    lote.itens.forEach((item, i) => {
      const rowY = startY + alturaHeaderCard + i * alturaLinha;
      const centerY = rowY + alturaLinha / 2;
      const val = obterValorNumerico(item);
      const barW = maxValor > 0 ? Math.max(6, (val / maxValor) * maxBarW) : 6;

      ctx.fillStyle = CORES.verdeEscuro;
      ctx.font = '600 13px "Inter", sans-serif';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(truncarTextoCanvas(ctx, item.nome, labelW - 14), barStartX - 12, centerY);

      desenharRetanguloArredondado(ctx, barStartX, centerY - barH / 2, barW, barH, 4, {
        fill: CORES.barraPadrao,
        stroke: CORES.verdeEscuro,
        lineWidth: 1,
      });

      ctx.fillStyle = CORES.verdeFloresta;
      ctx.fillRect(barStartX, centerY - barH / 2, Math.min(6, barW), barH);

      ctx.fillStyle = CORES.verdeEscuro;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillText(
        formatarValorMetrica(item, unidadeTempo, minutosReferencia, { usarExecucoes }),
        barStartX + barW + 10,
        centerY
      );
    });

    if (lote.continuaNaProxima) {
      ctx.fillStyle = CORES.cinzaOliva;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        "Continua na próxima página →",
        PAGE_W - MARGIN_X - 24,
        startY + alturaCard - 12
      );
    }

    doc.paginaAtual.cursorY = startY + alturaCard + 18;
  });
}

function desenharAnaliseComparativa(doc, analiseComparativa, unidadeTempo) {
  if (!analiseComparativa || !analiseComparativa.comparativos) {
    return;
  }

  const macroNome = analiseComparativa.macrociclo?.nome || "Macrociclo selecionado";
  const grupos = [
    { chave: "microciclos", titulo: `Análise Comparativa (${macroNome}) — Por Microciclo` },
    { chave: "mesociclos", titulo: `Análise Comparativa (${macroNome}) — Por Mesociclo` },
    { chave: "meses", titulo: `Análise Comparativa (${macroNome}) — Por Mês` },
    { chave: "sessoes", titulo: `Análise Comparativa (${macroNome}) — Por Sessão` },
  ];

  grupos.forEach(({ chave, titulo }) => {
    const lista = Array.isArray(analiseComparativa.comparativos[chave])
      ? analiseComparativa.comparativos[chave].map((it) => ({
          ...it,
          nome: it.nome || `Período ${it.id ?? ""}`,
          minutos: Number(it.minutos_filtrados) || 0,
          percentual_tempo: Number(it.percentual_tempo) || 0,
        }))
      : [];

    if (lista.length > 0) {
      desenharListaBarrasPaginada(doc, titulo, lista, {
        unidadeTempo,
        mensagemVazio: "Nenhum período cadastrado neste macrociclo.",
      });
    }
  });
}

/**
 * Renderiza o relatório do Dashboard em canvases A4, gera o PDF e dispara o download.
 */
export function gerarEBaixarPdfDashboard(dadosBrutos) {
  const dados = normalizarDadosRelatorioDashboard(dadosBrutos);
  const doc = criarDocumentoCanvas((ehPrimeiraPagina) =>
    criarPaginaDashboard(dados, ehPrimeiraPagina)
  );

  // 1. Resumo de filtros na Página 1
  desenharResumoFiltros(doc, dados.resumoFiltros);

  // 2. KPIs
  desenharGridKpis(doc, dados.indicadores);

  // 3. Gráficos de Rosca / Pizza
  desenharGraficoRoscaOuPizza(doc, "Espaços do Treino", dados.espaco, {
    unidadeTempo: dados.unidadeTempo,
    minutosReferencia: dados.minutosReferencia,
    mensagemVazio: "Nenhum dado de espaço registrado no período.",
  });

  desenharGraficoRoscaOuPizza(doc, "Tipologias das Atividades", dados.tipologias, {
    unidadeTempo: dados.unidadeTempo,
    minutosReferencia: dados.minutosReferencia,
    mensagemVazio: "Nenhuma tipologia registrada no período.",
  });

  if (dados.tiposSsp.length > 0) {
    desenharGraficoRoscaOuPizza(doc, "Classificação SSP", dados.tiposSsp, {
      unidadeTempo: dados.unidadeTempo,
      minutosReferencia: dados.minutosReferencia,
    });
  }

  // 4. Listas longas de barras (100% dos itens com paginação automática)
  desenharListaBarrasPaginada(doc, "Volume de Tempo por Atividade", dados.atividades, {
    unidadeTempo: dados.unidadeTempo,
    minutosReferencia: dados.minutosReferencia,
    mensagemVazio: "Nenhuma atividade registrada no período.",
  });

  desenharListaBarrasPaginada(doc, "Execuções por Atividade", dados.atividades, {
    usarExecucoes: true,
    mensagemVazio: "Nenhuma execução registrada no período.",
  });

  desenharListaBarrasPaginada(doc, "Momentos de Jogo no Treino", dados.momentosJogo, {
    unidadeTempo: dados.unidadeTempo,
    minutosReferencia: dados.minutosReferencia,
    mensagemVazio: "Nenhum momento de jogo registrado no período.",
  });

  desenharListaBarrasPaginada(doc, "Fases de Jogo no Treino", dados.fasesJogo, {
    unidadeTempo: dados.unidadeTempo,
    minutosReferencia: dados.minutosReferencia,
    mensagemVazio: "Nenhuma fase de jogo registrada no período.",
  });

  desenharListaBarrasPaginada(
    doc,
    "Comportamentos / Princípios Táticos",
    dados.comportamentos,
    {
      unidadeTempo: dados.unidadeTempo,
      minutosReferencia: dados.minutosReferencia,
      mensagemVazio: "Nenhum princípio tático registrado no período.",
    }
  );

  desenharListaBarrasPaginada(doc, "Atributos Técnicos no Treino", dados.atributosTecnicos, {
    unidadeTempo: dados.unidadeTempo,
    minutosReferencia: dados.minutosReferencia,
    mensagemVazio: "Nenhum atributo técnico registrado no período.",
  });

  // 5. Análise Comparativa
  desenharAnaliseComparativa(doc, dados.analiseComparativa, dados.unidadeTempo);

  // 6. Rodapé padronizado em todas as páginas
  doc.desenharRodapePaginas("FutBoard · Relatório de Dashboard");

  const canvases = doc.obterCanvases();
  const totalPaginas = canvases.length;
  const pdfBlob = construirBlobPdfDeCanvases(canvases);
  limparCanvases(canvases);
  baixarBlobPdf(pdfBlob, dados.nomeArquivo);

  return {
    nomeArquivo: dados.nomeArquivo,
    totalPaginas,
  };
}
