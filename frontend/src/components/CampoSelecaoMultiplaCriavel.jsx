import React, { useMemo } from "react";

function normalizarTexto(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export default function CampoSelecaoMultiplaCriavel({
  idRotulo,
  rotulo,
  obrigatorio = false,
  selecionados = [],
  opcoes = [],
  aberto = false,
  onToggleAberto,
  inputValor = "",
  onChangeInput,
  onToggleItem,
  onAdicionar,
  carregando = false,
  placeholderInput = "Buscar ou cadastrar...",
  ariaLabelBotao = "Selecionar opções",
  mensagemCarregando = "Carregando opções...",
  mensagemVazioBusca = "Nenhuma opção encontrada. Clique em Ok para cadastrar.",
  mensagemVazioLista = "Nenhuma opção cadastrada. Digite acima e clique em Ok.",
  alinhamentoDropdown = "left",
  desabilitado = false,
}) {
  const opcoesFiltradas = useMemo(() => {
    const termo = normalizarTexto(inputValor);
    if (!termo) return opcoes;
    return opcoes.filter((item) => normalizarTexto(item).includes(termo));
  }, [opcoes, inputValor]);

  const itemSelecionado = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    return selecionados.some((item) => normalizarTexto(item) === chave);
  };

  return (
    <div className="relative">
      <label
        id={idRotulo}
        className="mb-1 block text-xs font-medium text-[#10281E]"
      >
        {rotulo} {obrigatorio && <span className="text-red-500">*</span>}
      </label>
      <div
        aria-labelledby={idRotulo}
        onClick={!desabilitado ? onToggleAberto : undefined}
        className={`flex min-h-[41px] items-center justify-between rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3 py-1.5 transition ${
          desabilitado
            ? "cursor-default opacity-85"
            : "cursor-pointer hover:border-[#0E3A29]"
        }`}
      >
        <div className="flex flex-wrap gap-1 overflow-hidden">
          {selecionados.length === 0 ? (
            <span className="text-xs text-[#8A8D80]">Nenhum selecionado</span>
          ) : (
            selecionados.map((item) => (
              <span
                key={item}
                className="rounded-md bg-[#E4DFD2] px-1.5 py-0.5 text-[10px] font-medium text-[#10281E]"
              >
                {item}
              </span>
            ))
          )}
        </div>
        {!desabilitado && (
          <button
            type="button"
            className="ml-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E4DFD2]/70 text-xs font-bold text-[#10281E] transition hover:bg-[#C6E96B]"
            aria-label={ariaLabelBotao}
          >
            +
          </button>
        )}
      </div>

      {!desabilitado && aberto && (
        <div
          className={`absolute top-full z-30 mt-1.5 w-full min-w-[260px] overflow-hidden rounded-xl border border-[#E4DFD2] bg-white shadow-xl ${
            alinhamentoDropdown === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="border-b border-[#E4DFD2]/70 p-2.5">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={inputValor}
                onChange={(e) => onChangeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAdicionar();
                  }
                }}
                placeholder={placeholderInput}
                aria-label={placeholderInput}
                className="w-full rounded-lg border border-[#E4DFD2] px-2.5 py-1 text-xs text-[#10281E] outline-none focus:border-[#0E3A29]"
              />
              <button
                type="button"
                onClick={onAdicionar}
                className="rounded-lg bg-[#0E3A29] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#10281E]"
              >
                Ok
              </button>
            </div>
          </div>

          <div className="max-h-40 overflow-y-auto py-1">
            {carregando ? (
              <div className="px-3.5 py-2 text-xs text-[#8A8D80]">
                {mensagemCarregando}
              </div>
            ) : opcoesFiltradas.length === 0 ? (
              <div className="px-3.5 py-2 text-xs text-[#8A8D80]">
                {inputValor.trim() ? mensagemVazioBusca : mensagemVazioLista}
              </div>
            ) : (
              opcoesFiltradas.map((opcao) => {
                const selecionado = itemSelecionado(opcao);
                return (
                  <div
                    key={opcao}
                    role="option"
                    aria-selected={selecionado}
                    onClick={() => onToggleItem(opcao)}
                    className={`flex cursor-pointer items-center justify-between px-3.5 py-2 text-xs transition ${
                      selecionado
                        ? "bg-[#0E3A29]/10 font-semibold text-[#0E3A29]"
                        : "text-[#10281E] hover:bg-[#F5F2EA]"
                    }`}
                  >
                    <span className="truncate pr-2">{opcao}</span>
                    {selecionado && (
                      <span className="text-xs font-bold text-[#0E3A29]">
                        ✓
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {selecionados.length > 0 && (
            <div className="border-t border-[#E4DFD2]/70 bg-[#FAF9F5] p-2">
              <div className="flex flex-wrap gap-1">
                {selecionados.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E4DFD2] bg-white px-2 py-0.5 text-[11px] text-[#10281E]"
                  >
                    <span className="font-mono text-[10px]">{item}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleItem(item);
                      }}
                      className="text-red-500 hover:font-bold"
                      aria-label={`Remover ${item}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
