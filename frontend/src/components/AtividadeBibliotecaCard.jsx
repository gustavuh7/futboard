import React, { useEffect, useState } from "react";

function otimizarUrlImagemCloudinary(url) {
  const texto = String(url || "").trim();
  if (!texto) return "";
  if (
    texto.includes("res.cloudinary.com") &&
    texto.includes("/upload/") &&
    !texto.includes("/upload/f_auto,q_auto,w_600/")
  ) {
    return texto.replace("/upload/", "/upload/f_auto,q_auto,w_600/");
  }
  return texto;
}

const SSP_BADGE_STYLES = {
  Especial: "bg-[#C6E96B] text-[#10281E]",
  Dirigido: "bg-[#0E3A29]/15 text-[#0E3A29]",
  Competitivo: "bg-[#10281E] text-[#FFFFFF]",
};

const DIMENSAO_STYLES = {
  Pequeno: "text-[#0E3A29] bg-[#C6E96B]/30",
  Médio: "text-[#10281E] bg-[#E4DFD2]",
  Grande: "text-[#0E3A29] bg-[#C6E96B]/60",
  "Não Definido": "text-[#8A8D80] bg-[#E4DFD2]/40",
};

export default function AtividadeBibliotecaCard({
  atividade,
  onEdit,
  onView,
  onDelete,
}) {
  const [arquivosAberto, setArquivosAberto] = useState(false);
  const [lightboxAberto, setLightboxAberto] = useState(false);

  useEffect(() => {
    if (!lightboxAberto) return undefined;
    const aoPressionarTecla = (event) => {
      if (event.key === "Escape") {
        setLightboxAberto(false);
      }
    };
    window.addEventListener("keydown", aoPressionarTecla);
    return () => window.removeEventListener("keydown", aoPressionarTecla);
  }, [lightboxAberto]);

  const badgeSsp =
    SSP_BADGE_STYLES[atividade.tipo_ssp] || "bg-[#E4DFD2] text-[#10281E]";
  const estiloDimensao =
    DIMENSAO_STYLES[atividade.dimensao_espaco] ||
    "text-[#8A8D80] bg-[#E4DFD2]/40";

  const temMedidas =
    Boolean(atividade.comprimento) &&
    Boolean(atividade.largura) &&
    Boolean(atividade.numero_jogadores);

  const temImagem = Boolean(atividade.imagem_url);
  const temVideo = Boolean(atividade.video_embed_url);
  const descricaoTexto = (atividade.descricao || "").trim();
  const temDescricao = Boolean(descricaoTexto);
  const temArquivos = temImagem || temVideo || temDescricao;

  return (
    <article className="fb-card overflow-hidden border-[#E4DFD2] bg-[#FFFFFF] p-5 transition-all hover:border-[#0E3A29]/30 sm:p-6">
      {/* Topo do Card com Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${badgeSsp}`}
          >
            {atividade.tipo_ssp}
          </span>

          <span className="rounded-full bg-[#0E3A29]/10 px-2.5 py-0.5 text-xs font-medium text-[#0E3A29]">
            {atividade.tipologia}
          </span>

          {atividade.orientacao && (
            <span className="rounded-full bg-[#E4DFD2]/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#10281E]">
              {atividade.orientacao}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {atividade.dimensao_espaco && (
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${estiloDimensao}`}
            >
              {atividade.dimensao_espaco}
            </span>
          )}

          {onEdit ? (
            <button
              type="button"
              onClick={() => onEdit(atividade)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DFD2] bg-white px-3 py-1 text-xs font-medium text-[#10281E] transition hover:border-[#0E3A29] hover:bg-[#F5F2EA]"
              aria-label="Editar atividade"
            >
              <svg
                className="h-3.5 w-3.5 text-[#0E3A29]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
                />
              </svg>
              <span>Editar</span>
            </button>
          ) : (
            onView && (
              <button
                type="button"
                onClick={() => onView(atividade)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DFD2] bg-white px-3 py-1 text-xs font-medium text-[#10281E] transition hover:border-[#0E3A29] hover:bg-[#F5F2EA]"
                aria-label="Visualizar atividade"
              >
                <span>Visualizar</span>
              </button>
            )
          )}

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(atividade)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E4DFD2] bg-white text-[#8A8D80] transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
              aria-label="Excluir atividade"
              title="Excluir atividade"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Título / Nome da Atividade SSP */}
      <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-[#10281E] sm:text-[22px]">
        {atividade.nome || atividade.atividade_ssp}
      </h2>

      {/* Bloco de Espaço e Métricas */}
      <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-[#F5F2EAB2]/80 bg-[#F5F2EAB2]/70 p-3.5 sm:grid-cols-3">
        <div>
          <span className="block font-sans text-[10px] uppercase tracking-wider text-[#8A8D80]">
            ESPAÇO
          </span>
          <span className="mt-0.5 block font-mono text-xs font-semibold text-[#10281E]">
            {temMedidas
              ? `${atividade.comprimento}m × ${atividade.largura}m`
              : "Não delimitado"}
          </span>
        </div>

        <div>
          <span className="block font-sans text-[10px] uppercase tracking-wider text-[#8A8D80]">
            JOGADORES
          </span>
          <span className="mt-0.5 block font-mono text-xs font-semibold text-[#10281E]">
            {atividade.numero_jogadores
              ? `${atividade.numero_jogadores} atletas`
              : "—"}
          </span>
        </div>

        <div>
          <span className="block font-sans text-[10px] uppercase tracking-wider text-[#8A8D80]">
            ÁREA / JOGADOR
          </span>
          <span className="mt-0.5 block font-mono text-xs font-semibold text-[#0E3A29]">
            {atividade.area_por_jogador
              ? `${Number(atividade.area_por_jogador).toFixed(1)} m²/jog`
              : "Não calculada"}
          </span>
        </div>
      </div>

      {/* Tags de Contexto do Jogo (Momentos, Fases, Comportamentos e Atributos) */}
      {(atividade.momentos_jogo?.length > 0 ||
        atividade.fases_jogo?.length > 0 ||
        atividade.comportamentos?.length > 0 ||
        atividade.atributos_tecnicos?.length > 0) && (
        <div className="mt-4 space-y-2 border-t border-[#E4DFD2]/60 pt-3.5">
          {/* Momentos e Fases */}
          {(atividade.momentos_jogo?.length > 0 ||
            atividade.fases_jogo?.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#8A8D80]">
                Jogo:
              </span>
              {atividade.momentos_jogo?.map((m) => (
                <span
                  key={m}
                  className="rounded-md bg-[#0E3A29]/10 px-2 py-0.5 text-[11px] font-medium text-[#0E3A29]"
                >
                  {m}
                </span>
              ))}
              {atividade.fases_jogo?.map((f) => (
                <span
                  key={f}
                  className="rounded-md bg-[#E4DFD2]/90 px-2 py-0.5 text-[11px] font-medium text-[#10281E]"
                >
                  {f}
                </span>
              ))}
            </div>
          )}

          {/* Comportamentos e Atributos */}
          {(atividade.comportamentos?.length > 0 ||
            atividade.atributos_tecnicos?.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#8A8D80]">
                Tática/Técnica:
              </span>
              {atividade.comportamentos?.map((c) => (
                <span
                  key={c}
                  className="rounded-md border border-[#E4DFD2] bg-white px-2 py-0.5 font-mono text-[11px] text-[#10281E]"
                >
                  {c}
                </span>
              ))}
              {atividade.atributos_tecnicos?.map((a) => (
                <span
                  key={a}
                  className="rounded-md border border-[#C6E96B]/80 bg-[#C6E96B]/20 px-2 py-0.5 font-mono text-[11px] text-[#0E3A29]"
                >
                  {a}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dropdown Arquivos (fechado por padrão) com imagem à esquerda e vídeo à direita */}
      {temArquivos && (
        <div className="mt-4 border-t border-[#E4DFD2]/60 pt-3.5">
          <button
            type="button"
            onClick={() => setArquivosAberto((anterior) => !anterior)}
            aria-expanded={arquivosAberto}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DFD2] bg-white px-3 py-1 text-xs font-medium text-[#10281E] transition hover:border-[#0E3A29] hover:bg-[#F5F2EA]"
          >
            <svg
              className={`h-3.5 w-3.5 text-[#0E3A29] transition-transform duration-200 ${
                arquivosAberto ? "rotate-180" : ""
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 9l-7 7-7-7"
              />
            </svg>
            <span>Arquivos</span>
          </button>

          {arquivosAberto && (
            <div className="mt-3 space-y-3">
              {(temImagem || temVideo) && (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {temImagem && (
                    <button
                      type="button"
                      onClick={() => setLightboxAberto(true)}
                      className="group relative aspect-video w-full max-w-md overflow-hidden rounded-xl border border-[#E4DFD2] bg-[#FAF9F5] transition hover:border-[#0E3A29]/60"
                      aria-label={`Ampliar imagem da atividade ${atividade.nome || atividade.atividade_ssp}`}
                    >
                      <img
                        src={otimizarUrlImagemCloudinary(atividade.imagem_url)}
                        alt={atividade.nome || atividade.atividade_ssp}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                      />
                      <span className="absolute right-2 bottom-2 rounded-full bg-[#10281E]/75 px-2.5 py-0.5 font-mono text-[10px] font-medium text-white opacity-90 transition group-hover:opacity-100">
                        Ampliar
                      </span>
                    </button>
                  )}

                  {temVideo && (
                    <div className="aspect-video w-full max-w-md overflow-hidden rounded-xl bg-black">
                      <iframe
                        src={`${atividade.video_embed_url}?rel=0`}
                        title={atividade.nome || atividade.atividade_ssp}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                      />
                    </div>
                  )}
                </div>
              )}

              {temDescricao && (
                <div className="rounded-xl border border-[#E4DFD2]/80 bg-[#FAF9F5] p-3.5">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8A8D80]">
                    Descrição
                  </span>
                  <p className="mt-1.5 whitespace-pre-line break-words text-xs leading-relaxed text-[#10281E]">
                    {descricaoTexto}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Lightbox para visualização em resolução completa */}
      {lightboxAberto && temImagem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Imagem ampliada de ${atividade.nome || atividade.atividade_ssp}`}
        >
          <div
            className="fixed inset-0 bg-[#10281E]/80 backdrop-blur-xs"
            onClick={() => setLightboxAberto(false)}
          />
          <div className="relative z-10 max-h-[90vh] max-w-5xl overflow-hidden rounded-2xl border border-[#E4DFD2] bg-white p-2 shadow-2xl sm:p-3">
            <button
              type="button"
              onClick={() => setLightboxAberto(false)}
              className="absolute top-4 right-4 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[#E4DFD2] bg-white/95 text-sm font-bold text-[#10281E] shadow-sm transition hover:bg-[#F5F2EA]"
              aria-label="Fechar imagem"
            >
              ×
            </button>
            <img
              src={atividade.imagem_url}
              alt={atividade.nome || atividade.atividade_ssp}
              className="max-h-[82vh] w-auto max-w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </article>
  );
}

