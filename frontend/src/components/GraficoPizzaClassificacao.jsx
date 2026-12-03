import React, { useState } from "react";

const CORES_PALETA = [
  "#10281E",
  "#0E3A29",
  "#264A38",
  "#446B56",
  "#688B77",
  "#8A8D80",
  "#B2B4A8",
  "#C6E96B",
  "#5C6052",
  "#D6CEBE",
];

function formatarMinutos(valor) {
  if (!Number.isFinite(valor) || valor <= 0) return "0 min";
  const formatado = Number.isInteger(valor)
    ? String(valor)
    : valor.toLocaleString("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
  return `${formatado} min`;
}

export default function GraficoPizzaClassificacao({
  itens = [],
  titulo,
  subtituloCentroPlural = "itens",
  subtituloCentroSingular = "item",
  estadoVazio = false,
  carregando = false,
  mensagemCarregando = "Carregando...",
  mensagemVazio = "Nenhum dado registrado no período.",
  unidadeTempo = "minutos",
  minutosReferencia = 0,
  extratorNome,
}) {
  const [itemHover, setItemHover] = useState(null);

  const itensNormalizados = estadoVazio
    ? []
    : (Array.isArray(itens) ? itens : [])
        .map((item, index) => {
          if (!item || typeof item !== "object") return null;

          const minutosBrutos = Number(item.minutos ?? item.tempo ?? 0);
          const minutos =
            Number.isFinite(minutosBrutos) && minutosBrutos > 0
              ? Math.round(minutosBrutos * 10) / 10
              : 0;

          const nomeExibicao = String(
            extratorNome ? extratorNome(item) : item.nome || item.codigo || ""
          ).trim();

          if (!nomeExibicao || minutos <= 0) return null;

          return {
            id: item.id ?? item.codigo ?? `${nomeExibicao}-${index}`,
            codigo: item.codigo ? String(item.codigo).trim() : "",
            nome: nomeExibicao,
            minutos,
            execucoes: Number(item.execucoes) > 0 ? Number(item.execucoes) : 1,
          };
        })
        .filter(Boolean);

  const itensOrdenados = [...itensNormalizados].sort((a, b) => {
    if (b.minutos !== a.minutos) return b.minutos - a.minutos;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });

  const somaMinutosFatias = itensOrdenados.reduce(
    (acc, item) => acc + (item.minutos || 0),
    0
  );

  const exibirPercentual = unidadeTempo === "percentual";
  const referenciaPercentual =
    minutosReferencia > 0 ? minutosReferencia : somaMinutosFatias;

  const calcularPercentual = (minutos) =>
    referenciaPercentual > 0 ? ((minutos || 0) / referenciaPercentual) * 100 : 0;

  const formatarPercentual = (valor) => {
    if (!Number.isFinite(valor) || valor <= 0) return "0%";
    return `${valor.toLocaleString("pt-BR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    })}%`;
  };

  const fatias = itensOrdenados.map((item, index) => ({
    ...item,
    percentualArco:
      somaMinutosFatias > 0 ? (item.minutos / somaMinutosFatias) * 100 : 0,
    percentualExibicao: calcularPercentual(item.minutos),
    cor: CORES_PALETA[index % CORES_PALETA.length],
  }));

  const cx = 135;
  const cy = 135;
  const rExterno = 88;
  const rInterno = 54;

  let anguloAcumulado = -Math.PI / 2;

  const arcos = fatias.map((fatia) => {
    const anguloFatia = Math.min(
      (fatia.percentualArco / 100) * 2 * Math.PI,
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

  return (
    <div className="fb-card flex h-full flex-col justify-between rounded-2xl border border-[#E4DFD2] bg-white p-4 sm:p-5 shadow-2xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A8D80]">
          {titulo}
        </span>
        {!carregando && fatias.length > 0 && (
          <span className="font-mono text-xs font-medium text-[#10281E]">
            {exibirPercentual
              ? `100% = ${formatarMinutos(referenciaPercentual)}`
              : `${formatarMinutos(referenciaPercentual)} totais`}
          </span>
        )}
      </div>

      {carregando ? (
        <div className="flex h-56 flex-col items-center justify-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5F2EA] text-[#0E3A29]">
            <svg
              className="h-5 w-5 animate-spin"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </div>
          <p className="mt-3 text-xs text-[#8A8D80]">{mensagemCarregando}</p>
        </div>
      ) : fatias.length === 0 ? (
        <div className="flex h-56 flex-col items-center justify-center text-center">
          <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-dashed border-[#E4DFD2]">
            <span className="font-mono text-xs text-[#8A8D80]">0 min</span>
          </div>
          <p className="mt-3 text-xs text-[#8A8D80]">{mensagemVazio}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 md:flex-row md:items-center">
          {/* Gráfico Donut / Pizza em SVG */}
          <div className="relative flex w-full max-w-[230px] shrink-0 items-center justify-center sm:max-w-[250px]">
            <svg
              width="270"
              height="270"
              viewBox="0 0 270 270"
              className="h-auto w-full overflow-visible select-none"
              role="img"
              aria-label={titulo}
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
                        opacity: itemHover && !isHovered ? 0.6 : 1,
                      }}
                      onMouseEnter={() => setItemHover(arco)}
                      onMouseLeave={() => setItemHover(null)}
                    >
                      <title>{`${arco.nome}: ${formatarMinutos(arco.minutos)} (${formatarPercentual(arco.percentualExibicao)})`}</title>
                    </path>
                  );
                })}
              </g>

              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                className="font-mono text-lg font-bold fill-[#10281E]"
              >
                {exibirPercentual
                  ? itemHover
                    ? formatarPercentual(itemHover.percentualExibicao)
                    : "100%"
                  : `${itemHover ? itemHover.minutos : referenciaPercentual}m`}
              </text>
              <text
                x={cx}
                y={cy + 14}
                textAnchor="middle"
                className="font-mono text-[10px] font-medium fill-[#8A8D80]"
              >
                {itemHover
                  ? exibirPercentual
                    ? formatarMinutos(itemHover.minutos)
                    : formatarPercentual(itemHover.percentualExibicao)
                  : `${fatias.length} ${fatias.length === 1 ? subtituloCentroSingular : subtituloCentroPlural}`}
              </text>
            </svg>
          </div>

          {/* Legenda Lateral */}
          <div className="flex max-h-[260px] w-full min-w-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
            {fatias.map((fatia) => {
              const isHovered = itemHover?.id === fatia.id;
              return (
                <div
                  key={fatia.id}
                  onMouseEnter={() => setItemHover(fatia)}
                  onMouseLeave={() => setItemHover(null)}
                  className={`flex cursor-pointer items-start justify-between gap-2 rounded-lg px-2 py-1.5 transition ${
                    isHovered ? "bg-[#F5F2EA]" : "hover:bg-[#F5F2EA]/60"
                  }`}
                  title={`${fatia.nome} - ${formatarMinutos(fatia.minutos)} (${formatarPercentual(fatia.percentualExibicao)})`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <span
                      className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: fatia.cor }}
                    />
                    <div className="flex min-w-0 flex-col">
                      <span className="break-words text-xs font-medium leading-snug text-[#10281E]">
                        {fatia.nome}
                      </span>
                      <span className="text-[10px] text-[#8A8D80]">
                        {fatia.execucoes}{" "}
                        {fatia.execucoes === 1 ? "execução" : "execuções"}
                      </span>
                    </div>
                  </div>

                  <span className="shrink-0 whitespace-nowrap font-mono text-[11px] leading-snug text-[#8A8D80]">
                    {exibirPercentual
                      ? formatarPercentual(fatia.percentualExibicao)
                      : `${fatia.minutos} (${formatarPercentual(fatia.percentualExibicao)})`}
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
