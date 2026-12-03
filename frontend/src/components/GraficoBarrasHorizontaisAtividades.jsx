import React from "react";
import GraficoPizzaClassificacao from "./GraficoPizzaClassificacao.jsx";

export default function GraficoBarrasHorizontaisAtividades({
  atividades = [],
  titulo = "Momento de Jogo no Treino",
  estadoVazio = false,
  mensagemVazio = "Sem atividades com momento de jogo registrado no período.",
  unidadeTempo = "minutos",
  minutosReferencia = 0,
}) {
  return (
    <GraficoPizzaClassificacao
      itens={atividades}
      titulo={titulo}
      subtituloCentroPlural="momentos"
      subtituloCentroSingular="momento"
      estadoVazio={estadoVazio}
      mensagemVazio={mensagemVazio}
      unidadeTempo={unidadeTempo}
      minutosReferencia={minutosReferencia}
      extratorNome={(item) =>
        item.nome ||
        item.momento_jogo ||
        item.atividade_ssp ||
        item.rotulo ||
        item.codigo ||
        ""
      }
    />
  );
}
