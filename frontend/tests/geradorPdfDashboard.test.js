import assert from "node:assert/strict";
import test from "node:test";

import {
  calcularLotesPaginados,
  gerarNomeArquivoPdfDashboard,
  montarResumoFiltrosDashboard,
  normalizarDadosRelatorioDashboard,
} from "../src/services/relatorioDashboardService.js";

test("calcularLotesPaginados retorna lista vazia quando não há itens", () => {
  assert.deepEqual(calcularLotesPaginados([], 800, 1400), []);
});

test("calcularLotesPaginados mantém lista curta em um único lote quando há espaço", () => {
  const itens = Array.from({ length: 5 }, (_, i) => ({ nome: `Item ${i + 1}` }));
  const lotes = calcularLotesPaginados(itens, 500, 1400, {
    alturaHeaderCard: 68,
    alturaLinha: 38,
    paddingCard: 34,
    minimoItensPorBloco: 3,
  });

  assert.equal(lotes.length, 1);
  assert.equal(lotes[0].pulaPaginaAntes, false);
  assert.equal(lotes[0].continuaNaProxima, false);
  assert.equal(lotes[0].inicio, 1);
  assert.equal(lotes[0].fim, 5);
  assert.equal(lotes[0].total, 5);
});

test("calcularLotesPaginados pula para a próxima página quando cabem menos de 3 itens", () => {
  const itens = Array.from({ length: 10 }, (_, i) => ({ nome: `Comportamento ${i + 1}` }));
  // Espaço inicial de 170px comporta apenas 1 linha (< 3)
  const lotes = calcularLotesPaginados(itens, 170, 1400, {
    alturaHeaderCard: 68,
    alturaLinha: 38,
    paddingCard: 34,
    minimoItensPorBloco: 3,
  });

  assert.equal(lotes.length, 1);
  assert.equal(lotes[0].pulaPaginaAntes, true);
  assert.equal(lotes[0].itens.length, 10);
});

test("calcularLotesPaginados distribui 45 comportamentos em múltiplos lotes sem perda nem duplicação", () => {
  const itens = Array.from({ length: 45 }, (_, i) => ({
    nome: `Princípio Tático ${i + 1}`,
    minutos: 45 - i,
  }));

  const lotes = calcularLotesPaginados(itens, 600, 1000, {
    alturaHeaderCard: 68,
    alturaLinha: 38,
    paddingCard: 34,
    minimoItensPorBloco: 3,
  });

  assert.ok(lotes.length >= 2);
  assert.equal(lotes[0].continuaNaProxima, true);
  assert.equal(lotes[lotes.length - 1].continuaNaProxima, false);

  const nomesExportados = lotes.flatMap((lote) => lote.itens.map((it) => it.nome));
  assert.equal(nomesExportados.length, 45);
  assert.equal(new Set(nomesExportados).size, 45);
  assert.deepEqual(
    nomesExportados,
    itens.map((it) => it.nome)
  );
});

test("montarResumoFiltrosDashboard e gerarNomeArquivoPdfDashboard refletem filtros e unidade", () => {
  const filtros = {
    macrociclo: "1",
    macrocicloNome: "Temporada 2026",
    mesociclo: "2",
    mesocicloNome: "Pré-Temporada",
    unidadeTempo: "percentual",
    comparativos: {
      tipologia: "Rondo",
      atributo_tecnico: "Passe Curto",
    },
  };

  const chips = montarResumoFiltrosDashboard(filtros);
  const mapa = Object.fromEntries(chips.map((c) => [c.chave, c.valor]));

  assert.equal(mapa.macrociclo, "Temporada 2026");
  assert.equal(mapa.mesociclo, "Pré-Temporada");
  assert.equal(mapa.comp_tipologia, "Rondo");
  assert.equal(mapa.comp_atributo, "Passe Curto");
  assert.equal(mapa.unidade, "Percentual (%)");

  const nome = gerarNomeArquivoPdfDashboard(filtros, new Date(2026, 11, 5));
  assert.equal(nome, "futboard-dashboard-pre-temporada-2026-12-05.pdf");

  const chipsPadrao = montarResumoFiltrosDashboard({});
  assert.equal(chipsPadrao[0].valor, "Todos os treinos");
  assert.equal(
    gerarNomeArquivoPdfDashboard({}, new Date(2026, 11, 5)),
    "futboard-dashboard-geral-2026-12-05.pdf"
  );
});

test("normalizarDadosRelatorioDashboard preserva 100% dos itens sem truncamento", () => {
  const comportamentos = Array.from({ length: 30 }, (_, i) => ({
    nome: `Comp ${i + 1}`,
    minutos: 10 + i,
  }));

  const normalizado = normalizarDadosRelatorioDashboard({
    unidadeTempo: "minutos",
    indicadores: {
      numero_sessoes: 6,
      minutos_totais: 370,
      minutos_por_sessao: 61.7,
      numero_execucoes: 12,
      minutos_por_execucao: 30.8,
      atividades_distintas: 8,
      variabilidade: 66.7,
    },
    comportamentos: { comportamentos },
  });

  assert.equal(normalizado.comportamentos.length, 30);
  assert.equal(normalizado.indicadores.numero_sessoes, 6);
  assert.equal(normalizado.indicadores.minutos_por_sessao, 61.7);
  assert.equal(normalizado.indicadores.minutos_por_execucao, 30.8);
  assert.equal(normalizado.indicadores.variabilidade, 66.7);
  assert.equal(normalizado.minutosReferencia, 370);

  // Fallback quando a API não envia os campos derivados
  const fallback = normalizarDadosRelatorioDashboard({
    indicadores: {
      numero_sessoes: 6,
      minutos_totais: 370,
      numero_execucoes: 12,
      atividades_distintas: 8,
    },
  });
  assert.equal(fallback.indicadores.minutos_por_sessao, 61.7);
  assert.equal(fallback.indicadores.minutos_por_execucao, 30.8);
  assert.equal(fallback.indicadores.variabilidade, 66.7);
});
