import React, { useState } from "react";

// Paleta institucional do FutBoard alinhada a GraficoRoscaEspaco
const CORES_TIPOLOGIA = [
  "#10281E",
  "#264A38",
  "#688B77",
  "#0E3A29",
  "#446B56",
  "#8A8D80",
  "#B2B4A8",
  "#D6CEBE",
  "#5C6052",
  "#C6E96B",
];

function extrairTipologias(valor) {
  return String(valor || "")
    .split(",")
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export default function GraficoPizzaTipologias({
  porTipologia = [],
  atividades = [],
  unidadeTempo = "minutos", // "minutos" | "percentual"
  estadoVazio = false,
}) {
  const [itemHover, setItemHover] = useState(null);
  const unidade = unidadeTempo === "percentual" ? "percentual" : "minutos";

  // Consolida tipologias a partir de porTipologia (API) ou atividades (fallback)
  const agrupado = new Map();

  if (!estadoVazio) {
    const fonte =
      Array.isArray(porTipologia) && porTipologia.length > 0
        ? porTipologia
        : Array.isArray(atividades)
          ? atividades
          : [];

    fonte.forEach((item) => {
      if (!item || typeof item !== "object") return;
      const minutos = Number(item.minutos ?? item.tempo ?? 0) || 0;
      if (minutos <= 0) return;

      const execucoes = Number(item.execucoes) > 0 ? Number(item.execucoes) : 1;
      const nomes = extrairTipologias(item.tipologia || item.nome || "");
      if (nomes.length === 0) return;

      // Se uma atividade tiver múltiplas tipologias separadas por vírgula, divide de forma equilibrada
      const base = Math.floor(minutos / nomes.length);
      const resto = minutos % nomes.length;

      nomes.forEach((nome, idx) => {
        const chave = nome.toLowerCase();
        const minutosItem =
          nomes.length === 1 ? minutos : base + (idx < resto ? 1 : 0);
        if (minutosItem <= 0) return;

        const atual = agrupado.get(chave);
        if (atual) {
          atual.minutos += minutosItem;
          atual.execucoes += execucoes;
        } else {
          agrupado.set(chave, {
            id: `tipologia-${chave.replace(/\s+/g, "-")}`,
            rotulo: nome,
            minutos: minutosItem,
            execucoes,
          });
        }
      });
    });
  }

  const itensOrdenados = Array.from(agrupado.values()).sort((a, b) => {
    if (b.minutos !== a.minutos) return b.minutos - a.minutos;
    return a.rotulo.localeCompare(b.rotulo, "pt-BR");
  });

  const totalMinutosCalculado = itensOrdenados.reduce(
    (acc, item) => acc + (item.minutos || 0),
    0
  );

  const fatias = itensOrdenados.map((item, index) => {
    const percentual =
      totalMinutosCalculado > 0
        ? (item.minutos / totalMinutosCalculado) * 100
        : 0;
    return {
      ...item,
      percentual,
      cor: CORES_TIPOLOGIA[index % CORES_TIPOLOGIA.length],
    };
  });

  const temDados = totalMinutosCalculado > 0 && fatias.length > 0;

  // Geometria idêntica a GraficoRoscaEspaco (SVG 270x270)
  const cx = 135;
  const cy = 135;
  const rExterno = 88;
  const rInterno = 54;

  let anguloAcumulado = -Math.PI / 2;

  const arcos = fatias.map((fatia) => {
    const anguloFatia = Math.min(
      (fatia.percentual / 100) * 2 * Math.PI,
      2 * Math.PI - 0.0001
    );
    const anguloInicio = anguloAcumulado;
    const anguloFim = anguloAcumulado + anguloFatia;
    anguloAcumulado = anguloFim;

    const x1 = cx + rExterno * Math.cos(anguloInicio);
    const y1 = cy + rExterno * Math.sin(anguloInicio);
    const x2 = cx + rExterno * Math.cos(anguloFim);
    const y2 = cy + rExterno * Math.sin(anguloFim);

    const x3 = cx + rInterno * Math.cos(anguloFim);
    const y3 = cy + rInterno * Math.sin(anguloFim);
    const x4 = cx + rInterno * Math.cos(anguloInicio);
    const y4 = cy + rInterno * Math.sin(anguloInicio);

    const largeArc = anguloFatia > Math.PI ? 1 : 0;

    const d = `
      M ${x1} ${y1}
      A ${rExterno} ${rExterno} 0 ${largeArc} 1 ${x2} ${y2}
      L ${x3} ${y3}
      A ${rInterno} ${rInterno} 0 ${largeArc} 0 ${x4} ${y4}
      Z
    `;

    return {
      ...fatia,
      d,
    };
  });

  const formatarValorLegenda = (fatia) => {
    if (unidade === "percentual") {
      return `${fatia.percentual.toFixed(1).replace(".", ",")}%`;
    }
    return `${fatia.minutos} min`;
  };

  return (
    <div className="fb-card flex h-full flex-col justify-between rounded-2xl border border-[#E4DFD2] bg-white p-5 shadow-2xs">
      {/* Cabeçalho do Card (mesmo padrão de GraficoRoscaEspaco) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A8D80]">
            Tipologias das Atividades
          </span>
          <h3 className="font-display text-base font-bold text-[#10281E]">
            Distribuição por tipologia
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {temDados && (
            <span className="hidden font-mono text-xs font-medium text-[#10281E] sm:inline-block">
              {unidade === "percentual"
                ? `100% = ${totalMinutosCalculado} min`
                : `${totalMinutosCalculado} min totais`}
            </span>
          )}
        </div>
      </div>

      {/* Conteúdo: Gráfico ou Estado Vazio */}
      {!temDados ? (
        <div className="flex h-64 flex-col items-center justify-center text-center">
          <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-dashed border-[#E4DFD2]">
            <span className="font-mono text-xs text-[#8A8D80]">0 min</span>
          </div>
          <p className="mt-3 text-xs text-[#8A8D80]">
            Nenhuma tipologia de atividade registrada para os filtros selecionados.
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-between gap-6 py-2 md:flex-row md:items-center">
          {/* Donut / Pizza SVG */}
          <div className="relative flex w-full max-w-[240px] shrink-0 items-center justify-center sm:max-w-[260px]">
            <svg
              width="270"
              height="270"
              viewBox="0 0 270 270"
              className="h-auto w-full overflow-visible select-none"
              role="img"
              aria-label="Distribuição por tipologia das atividades"
            >
              <g>
                {arcos.map((arco) => {
                  const isHovered = itemHover?.id === arco.id;
                  return (
                    <path
                      key={arco.id}
                      d={arco.d}
                      fill={arco.cor}
                      className="cursor-pointer transition-all duration-200"
                      style={{
                        transformOrigin: `${cx}px ${cy}px`,
                        transform: isHovered ? "scale(1.04)" : "scale(1)",
                        opacity: itemHover && !isHovered ? 0.55 : 1,
                      }}
                      onMouseEnter={() => setItemHover(arco)}
                      onMouseLeave={() => setItemHover(null)}
                    >
                      <title>{`${arco.rotulo}: ${arco.minutos} min (${arco.percentual.toFixed(1)}%)`}</title>
                    </path>
                  );
                })}
              </g>

              {/* Centro com valor em destaque */}
              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                className="font-mono text-xl font-bold fill-[#10281E]"
              >
                {itemHover
                  ? unidade === "percentual"
                    ? `${itemHover.percentual.toFixed(1)}%`
                    : `${itemHover.minutos}m`
                  : unidade === "percentual"
                    ? "100%"
                    : `${totalMinutosCalculado}m`}
              </text>
              <text
                x={cx}
                y={cy + 15}
                textAnchor="middle"
                className="font-mono text-[11px] font-medium fill-[#8A8D80]"
              >
                {itemHover
                  ? itemHover.rotulo.length > 18
                    ? `${itemHover.rotulo.slice(0, 16)}...`
                    : itemHover.rotulo
                  : `${fatias.length} ${fatias.length === 1 ? "tipologia" : "tipologias"}`}
              </text>
            </svg>
          </div>

          {/* Legenda Lateral */}
          <div className="flex max-h-[250px] w-full min-w-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
            {fatias.map((fatia) => {
              const isHovered = itemHover?.id === fatia.id;
              const valorFormatado = formatarValorLegenda(fatia);

              return (
                <div
                  key={fatia.id}
                  onMouseEnter={() => setItemHover(fatia)}
                  onMouseLeave={() => setItemHover(null)}
                  className={`flex cursor-pointer items-start justify-between gap-2 rounded-xl p-2 transition ${
                    isHovered ? "bg-[#F5F2EA]" : "hover:bg-[#F5F2EA]/60"
                  }`}
                  title={`${fatia.rotulo}: ${fatia.minutos} min (${fatia.percentual.toFixed(1)}%)`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className="mt-1 h-3.5 w-3.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: fatia.cor }}
                    />
                    <div className="flex min-w-0 flex-col">
                      <span className="break-words text-xs font-semibold leading-snug text-[#10281E]">
                        {fatia.rotulo}
                      </span>
                      <span className="text-[10px] text-[#8A8D80]">
                        {fatia.execucoes}{" "}
                        {fatia.execucoes === 1 ? "execução" : "execuções"}
                      </span>
                    </div>
                  </div>

                  <span className="ml-2 shrink-0 whitespace-nowrap font-mono text-xs font-medium text-[#10281E]">
                    {valorFormatado}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
