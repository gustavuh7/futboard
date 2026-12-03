import React from "react";
import GraficoPizzaClassificacao from "./GraficoPizzaClassificacao.jsx";

export default function GraficoBarrasFasesJogo({
  fases = [],
  titulo = "Fases de Jogo",
  estadoVazio = false,
  carregando = false,
  mensagemVazio = "Nenhuma fase de jogo registrada no período.",
  unidadeTempo = "minutos",
  minutosReferencia = 0,
}) {
  return (
    <GraficoPizzaClassificacao
      itens={fases}
      titulo={titulo}
      subtituloCentroPlural="fases"
      subtituloCentroSingular="fase"
      estadoVazio={estadoVazio}
      carregando={carregando}
      mensagemCarregando="Carregando fases de jogo..."
      mensagemVazio={mensagemVazio}
      unidadeTempo={unidadeTempo}
      minutosReferencia={minutosReferencia}
      extratorNome={(item) =>
        item.nome || item.fase_jogo || item.fase || item.rotulo || item.codigo || ""
      }
    />
  );
}
