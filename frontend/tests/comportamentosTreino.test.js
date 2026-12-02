import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import api from "../src/services/api.js";
import {
  MENSAGEM_COMPORTAMENTO_VAZIO,
  ESTADO_VAZIO_COMPORTAMENTOS,
  calcularDadosComportamentosLocais,
  buscarComportamentosTreino,
  distribuirTempoClassificacoes,
} from "../src/services/comportamentosTreinoService.js";

beforeEach(() => {
  api.interceptors.request.clear();
  api.interceptors.response.clear();
});

test("ESTADO_VAZIO_COMPORTAMENTOS possui a mensagem e estrutura padrão corretas (Cenário 2)", () => {
  assert.equal(ESTADO_VAZIO_COMPORTAMENTOS.estado_vazio, true);
  assert.equal(
    ESTADO_VAZIO_COMPORTAMENTOS.mensagem,
    "Sem atividades com comportamento no período."
  );
  assert.equal(ESTADO_VAZIO_COMPORTAMENTOS.total_comportamentos_distintos, 0);
  assert.equal(ESTADO_VAZIO_COMPORTAMENTOS.minutos_totais_comportamentos, 0);
  assert.deepEqual(ESTADO_VAZIO_COMPORTAMENTOS.comportamentos, []);
});

test("Cenário 2 (Resultado Vazio): lista de sessões vazia retorna estado neutro e mensagem correta", () => {
  const resultado = calcularDadosComportamentosLocais([]);

  assert.equal(resultado.estado_vazio, true);
  assert.equal(resultado.mensagem, MENSAGEM_COMPORTAMENTO_VAZIO);
  assert.equal(resultado.total_comportamentos_distintos, 0);
  assert.equal(resultado.minutos_totais_comportamentos, 0);
  assert.deepEqual(resultado.comportamentos, []);
});

test("Cenário 2 (Resultado Vazio): sessões sem nenhum comportamento associado retornam estado neutro", () => {
  const sessoes = [
    {
      id: 1,
      data: "2026-08-03",
      microciclo: 1,
      atividades: [
        {
          id: 101,
          nome: "Aquecimento Geral",
          tempo: 15,
          ordem: 1,
          comportamentos: [],
        },
        {
          id: 102,
          nome: "Finalização ao Gol",
          tempo: 20,
          ordem: 2,
          comportamentos: [],
        },
      ],
    },
  ];

  const resultado = calcularDadosComportamentosLocais(sessoes);

  assert.equal(resultado.estado_vazio, true);
  assert.equal(resultado.mensagem, MENSAGEM_COMPORTAMENTO_VAZIO);
  assert.equal(resultado.total_comportamentos_distintos, 0);
  assert.equal(resultado.minutos_totais_comportamentos, 0);
  assert.deepEqual(resultado.comportamentos, []);
});

test("Cenário 1: distribui a duração entre múltiplos comportamentos sem duplicar o tempo total", () => {
  // Atividade única de 20 minutos com 3 comportamentos: Cobertura, Contenção, Reação pós-perda
  const sessoes = [
    {
      id: 1,
      data: "2026-08-04",
      microciclo: 1,
      atividades: [
        {
          id: 201,
          nome: "1v1 Setorial com Transição",
          tempo: 20,
          ordem: 1,
          comportamentos: ["Cobertura", "Contenção", "Reação pós-perda"],
        },
      ],
    },
  ];

  const resultado = calcularDadosComportamentosLocais(sessoes);

  assert.equal(resultado.estado_vazio, false);
  assert.equal(resultado.mensagem, null);
  assert.equal(resultado.total_comportamentos_distintos, 3);
  // Soma distribuída preserva exatamente os 20 minutos da atividade
  assert.equal(resultado.minutos_totais_comportamentos, 20);
  // RN03: tempo líquido da sessão/atividade é 20 minutos
  assert.equal(resultado.minutos_totais_liquidos, 20);

  const mapa = Object.fromEntries(
    resultado.comportamentos.map((c) => [c.nome, c])
  );
  assert.equal(mapa["Cobertura"].minutos, 7);
  assert.equal(mapa["Contenção"].minutos, 7);
  assert.equal(mapa["Reação pós-perda"].minutos, 6);
  for (const comp of resultado.comportamentos) {
    assert.equal(comp.execucoes, 1);
  }
});

test("distribuirTempoClassificacoes preserva 100% para 1 item e distribui equilibradamente para 2+", () => {
  assert.deepEqual(distribuirTempoClassificacoes(20, ["A"]), [
    { item: "A", minutos: 20 },
  ]);
  assert.deepEqual(distribuirTempoClassificacoes(20, ["A", "B"]), [
    { item: "A", minutos: 10 },
    { item: "B", minutos: 10 },
  ]);
  assert.deepEqual(distribuirTempoClassificacoes(20, ["A", "B", "C"]), [
    { item: "A", minutos: 7 },
    { item: "B", minutos: 7 },
    { item: "C", minutos: 6 },
  ]);
  assert.deepEqual(distribuirTempoClassificacoes(20, []), []);
});

test("Cenário 1: ordena comportamentos em ordem decrescente de minutagem", () => {
  const sessoes = [
    {
      id: 1,
      data: "2026-08-05",
      microciclo: 1,
      atividades: [
        {
          id: 301,
          tempo: 30,
          ordem: 1,
          comportamentos: ["Amplitude", "Quebrar Linha"],
        },
        {
          id: 302,
          tempo: 15,
          ordem: 2,
          comportamentos: ["Amplitude", "Abrir o Campo"],
        },
      ],
    },
  ];

  const resultado = calcularDadosComportamentosLocais(sessoes);

  assert.equal(resultado.estado_vazio, false);
  assert.equal(resultado.total_comportamentos_distintos, 3);
  // 30 min -> Amplitude (15) + Quebrar Linha (15)
  // 15 min -> Amplitude (8) + Abrir o Campo (7)
  // Amplitude = 15 + 8 = 23 min | Quebrar Linha = 15 min | Abrir o Campo = 7 min
  assert.equal(resultado.comportamentos[0].nome, "Amplitude");
  assert.equal(resultado.comportamentos[0].minutos, 23);

  assert.equal(resultado.comportamentos[1].nome, "Quebrar Linha");
  assert.equal(resultado.comportamentos[1].minutos, 15);

  assert.equal(resultado.comportamentos[2].nome, "Abrir o Campo");
  assert.equal(resultado.comportamentos[2].minutos, 7);
});

test("RN03: simultaneidade calcula tempo líquido considerando o maior tempo da mesma ordem", () => {
  // Duas atividades executadas simultaneamente na mesma ordem (ordem 1):
  // Atividade A: 25 min (comportamento "Pressionar Alto")
  // Atividade B: 15 min (comportamento "Cobertura Defensiva")
  const sessoes = [
    {
      id: 1,
      data: "2026-08-06",
      microciclo: 1,
      atividades: [
        {
          id: 401,
          tempo: 25,
          ordem: 1,
          comportamentos: ["Pressionar Alto"],
        },
        {
          id: 402,
          tempo: 15,
          ordem: 1,
          comportamentos: ["Cobertura Defensiva"],
        },
      ],
    },
  ];

  const resultado = calcularDadosComportamentosLocais(sessoes);

  assert.equal(resultado.estado_vazio, false);
  // Minutos brutos de comportamentos somados: 25 + 15 = 40
  assert.equal(resultado.minutos_totais_comportamentos, 40);
  // RN03: tempo líquido da ordem 1 é max(25, 15) = 25 min
  assert.equal(resultado.minutos_totais_liquidos, 25);

  const compPress = resultado.comportamentos.find(
    (c) => c.nome === "Pressionar Alto"
  );
  const compCob = resultado.comportamentos.find(
    (c) => c.nome === "Cobertura Defensiva"
  );

  assert.equal(compPress.minutos, 25);
  assert.equal(compPress.percentual_tempo, 100.0);

  assert.equal(compCob.minutos, 15);
  assert.equal(compCob.percentual_tempo, 60.0);
});

test("Filtros de ciclo e período (RN07): isola apenas os dados do ciclo selecionado", () => {
  const sessoes = [
    {
      id: 1,
      data: "2026-08-01",
      macrociclo: 1,
      mesociclo: 10,
      microciclo: 100,
      mes: 8,
      atividades: [
        { id: 1, tempo: 30, comportamentos: ["Contenção"] },
      ],
    },
    {
      id: 2,
      data: "2026-09-02",
      macrociclo: 1,
      mesociclo: 20,
      microciclo: 200,
      mes: 9,
      atividades: [
        { id: 2, tempo: 40, comportamentos: ["Cobertura"] },
      ],
    },
  ];

  // Filtra por microciclo 100
  const porMicro = calcularDadosComportamentosLocais(sessoes, { microciclo: 100 });
  assert.equal(porMicro.total_comportamentos_distintos, 1);
  assert.equal(porMicro.comportamentos[0].nome, "Contenção");
  assert.equal(porMicro.comportamentos[0].minutos, 30);

  // Filtra por microciclo 200
  const porMicro2 = calcularDadosComportamentosLocais(sessoes, { microciclo: 200 });
  assert.equal(porMicro2.total_comportamentos_distintos, 1);
  assert.equal(porMicro2.comportamentos[0].nome, "Cobertura");
  assert.equal(porMicro2.comportamentos[0].minutos, 40);

  // Filtra por mês 9
  const porMes = calcularDadosComportamentosLocais(sessoes, { mes: "9" });
  assert.equal(porMes.total_comportamentos_distintos, 1);
  assert.equal(porMes.comportamentos[0].nome, "Cobertura");

  // Filtro sem correspondência -> Estado vazio estável (RN07)
  const vazio = calcularDadosComportamentosLocais(sessoes, { microciclo: 999 });
  assert.equal(vazio.estado_vazio, true);
  assert.equal(vazio.mensagem, MENSAGEM_COMPORTAMENTO_VAZIO);
  assert.equal(vazio.minutos_totais_comportamentos, 0);
});

test("Consolidação a partir de dados da API", () => {
  const dadosApi = [
    {
      id: 1,
      codigo: "Contenção",
      nome: "Contenção",
      minutos: 50,
      percentual_tempo: 62.5,
      execucoes: 3,
    },
    {
      id: 2,
      codigo: "Cobertura",
      nome: "Cobertura",
      minutos: 30,
      percentual_tempo: 37.5,
      execucoes: 2,
    },
  ];

  const resultado = calcularDadosComportamentosLocais([], {}, dadosApi);

  assert.equal(resultado.estado_vazio, false);
  assert.equal(resultado.total_comportamentos_distintos, 2);
  assert.equal(resultado.minutos_totais_comportamentos, 80);
  assert.equal(resultado.comportamentos[0].nome, "Contenção");
  assert.equal(resultado.comportamentos[0].minutos, 50);
  assert.equal(resultado.comportamentos[0].percentual_tempo, 62.5);
});

test("buscarComportamentosTreino chama rota /treinos/comportamentos-treino/ com os filtros corretos", async () => {
  let endpointChamado = null;
  let paramsEnviados = null;

  api.defaults.adapter = async (config) => {
    endpointChamado = config.url;
    paramsEnviados = config.params;
    return {
      status: 200,
      data: {
        total_comportamentos_distintos: 1,
        total_registros: 1,
        minutos_totais_comportamentos: 35,
        minutos_totais_liquidos: 35,
        comportamentos: [
          {
            id: 1,
            codigo: "Cobertura",
            nome: "Cobertura",
            minutos: 35,
            percentual_tempo: 100.0,
            execucoes: 1,
          },
        ],
        estado_vazio: false,
        mensagem: null,
      },
      headers: {},
      config,
    };
  };

  const dados = await buscarComportamentosTreino({
    macrociclo: "1",
    mesociclo: "2",
    microciclo: "3",
    mes: "8",
    comportamento: "cobertura",
  });

  assert.equal(endpointChamado, "/treinos/comportamentos-treino/");
  assert.deepEqual(paramsEnviados, {
    macrociclo: "1",
    mesociclo: "2",
    microciclo: "3",
    mes: "8",
    comportamento: "cobertura",
  });
  assert.equal(dados.total_comportamentos_distintos, 1);
  assert.equal(dados.comportamentos[0].nome, "Cobertura");
  assert.equal(dados.comportamentos[0].minutos, 35);
});
