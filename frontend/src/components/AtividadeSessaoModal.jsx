import React, { useEffect, useMemo, useRef, useState } from "react";
import api from "../services/api.js";
import CampoSelecaoMultiplaCriavel from "./CampoSelecaoMultiplaCriavel.jsx";

function parseTipologias(valor) {
  if (Array.isArray(valor)) {
    return valor
      .map((item) => String(item || "").replace(/\s+/g, " ").trim())
      .filter(Boolean);
  }
  return String(valor || "")
    .split(",")
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function normalizarTexto(valor) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const TIPOLOGIAS_PADRAO = [
  "Confrontos",
  "Jogo Condicionante",
  "Jogo de Posse",
  "Rondo",
  "Jogo Setorial",
  "Situacional",
  "Dinâmica de Passe",
  "Dinâmica de Finalização",
  "Dinâmica ProtDef",
  "Coletivo Direcionado",
  "Jogo de Bola Parada",
];

const TIPOS_SSP = ["Especial", "Dirigido", "Competitivo"];

// Opções com nomes amigáveis conforme o print do usuário
const MOMENTOS_JOGO_OPCOES = [
  "Ataque",
  "Defesa",
  "Transição Ofensiva",
  "Transição Defensiva",
  "Bola Parada",
];

const FASES_JOGO_OPCOES = [
  "Criação",
  "Finalização",
  "Construção",
  "1ª Construção",
  "2ª Construção",
  "Transição Ofensiva",
  "Transição Defensiva",
];

// Compatibilidade transparente com o backend Django
const MAPA_MOMENTOS_API = {
  "Transição Ofensiva": "Trans Of",
  "Transição Defensiva": "Trans Def",
};

const MAPA_MOMENTOS_REVERSO = {
  "Trans Of": "Transição Ofensiva",
  "Trans Def": "Transição Defensiva",
};

export default function AtividadeSessaoModal({
  isOpen,
  initialData = null,
  atividadesDaSessao = [],
  onClose,
  onSave,
  somenteVisualizacao = false,
}) {
  const isEditing = Boolean(initialData);

  const [codigo, setCodigo] = useState("");
  const [nome, setNome] = useState("");
  const [ordem, setOrdem] = useState("");

  const [tipoSsp, setTipoSsp] = useState("");
  const [tipologiasSelecionadas, setTipologiasSelecionadas] = useState([]);
  const [tempo, setTempo] = useState("");
  const [numeroJogadores, setNumeroJogadores] = useState("");

  const [comprimento, setComprimento] = useState("");
  const [largura, setLargura] = useState("");

  const [momentosJogo, setMomentosJogo] = useState([]);
  const [fasesJogo, setFasesJogo] = useState([]);
  const [comportamentos, setComportamentos] = useState([]);
  const [catalogoComportamentos, setCatalogoComportamentos] = useState([]);
  const [atributosTecnicos, setAtributosTecnicos] = useState([]);
  const [descricao, setDescricao] = useState("");

  // Controle do dropdown aberto ('tipologias' | 'momentos' | 'fases' | 'comportamentos' | 'atributos' | null)
  const [abertoDropdown, setAbertoDropdown] = useState(null);
  const [inputTipologia, setInputTipologia] = useState("");
  const [inputMomento, setInputMomento] = useState("");
  const [inputFase, setInputFase] = useState("");
  const [inputComportamento, setInputComportamento] = useState("");
  const [inputAtributo, setInputAtributo] = useState("");
  const [tipologiasCatalogo, setTipologiasCatalogo] = useState([]);
  const [carregandoTipologias, setCarregandoTipologias] = useState(false);
  const [momentosCatalogo, setMomentosCatalogo] = useState([]);
  const [carregandoMomentos, setCarregandoMomentos] = useState(false);
  const [fasesCatalogo, setFasesCatalogo] = useState([]);
  const [carregandoFases, setCarregandoFases] = useState(false);
  // Catálogo de atributos técnicos cadastrados (US32)
  const [atributosCatalogo, setAtributosCatalogo] = useState([]);
  const [carregandoAtributos, setCarregandoAtributos] = useState(false);
  const [erroCatalogoAtributos, setErroCatalogoAtributos] = useState("");

  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  const containerRef = useRef(null);

  const resetForm = () => {
    setCodigo("");
    setNome("");
    setOrdem("");
    setTipoSsp("");
    setTipologiasSelecionadas([]);
    setTempo("");
    setNumeroJogadores("");
    setComprimento("");
    setLargura("");
    setMomentosJogo([]);
    setFasesJogo([]);
    setComportamentos([]);
    setAtributosTecnicos([]);
    setDescricao("");
    setAbertoDropdown(null);
    setInputTipologia("");
    setInputMomento("");
    setInputFase("");
    setInputComportamento("");
    setInputAtributo("");
    setErro("");
    setSalvando(false);
  };

  // Preenche o formulário no modo edição ou reseta no modo criação
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setCodigo(initialData.codigo || "");
        setNome(initialData.nome || "");
        setOrdem(initialData.ordem != null ? String(initialData.ordem) : "");
        setTipoSsp(initialData.tipo_ssp || "");
        setTipologiasSelecionadas(parseTipologias(initialData.tipologia));
        setTempo(initialData.tempo != null ? String(initialData.tempo) : "");
        setNumeroJogadores(
          initialData.numero_jogadores != null
            ? String(initialData.numero_jogadores)
            : "",
        );
        setComprimento(
          initialData.comprimento != null
            ? String(initialData.comprimento)
            : "",
        );
        setLargura(
          initialData.largura != null ? String(initialData.largura) : "",
        );
        setMomentosJogo(
          (initialData.momentos_jogo || []).map(
            (m) => MAPA_MOMENTOS_REVERSO[m] || m,
          ),
        );
        setFasesJogo(initialData.fases_jogo || []);
        setComportamentos(
          Array.isArray(initialData.comportamentos)
            ? [...initialData.comportamentos]
            : [],
        );
        setAtributosTecnicos(
          Array.isArray(initialData.atributos_tecnicos)
            ? [...initialData.atributos_tecnicos]
            : [],
        );
        setDescricao(initialData.descricao || "");
        setAbertoDropdown(null);
        setInputComportamento("");
        setInputAtributo("");
        setErro("");
        setSalvando(false);
      } else {
        resetForm();
      }
    }
  }, [isOpen, initialData]);

  // Busca os princípios táticos cadastrados no backend ao abrir o modal
  useEffect(() => {
    if (isOpen) {
      api
        .get("/treinos/comportamentos/")
        .then((resp) => {
          if (Array.isArray(resp.data)) {
            setCatalogoComportamentos(resp.data);
          }
        })
        .catch((err) => {
          console.warn("Erro ao carregar comportamentos da API:", err);
        });
    }
  }, [isOpen]);

  const handleClose = () => {
    resetForm();
    onClose();
  };

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    const handleClickFora = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setAbertoDropdown(null);
      }
    };
    if (abertoDropdown) {
      document.addEventListener("mousedown", handleClickFora);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickFora);
    };
  }, [abertoDropdown]);

  // Cálculo de Área e Dimensão em tempo real (RN01 e RN02)
  const espacoCalculado = useMemo(() => {
    const c = parseFloat(comprimento);
    const l = parseFloat(largura);
    const j = parseInt(numeroJogadores, 10);

    if (c > 0 && l > 0 && j > 0) {
      const area = (c * l) / j;
      let dimensao = "Grande";
      if (area <= 100) {
        dimensao = "Pequeno";
      } else if (area <= 200) {
        dimensao = "Médio";
      }
      return `${Math.round(area)} m² / ${dimensao}`;
    }

    if (comprimento === "" && largura === "" && j > 0) {
      return "Não Definido";
    }

    return "—";
  }, [comprimento, largura, numeroJogadores]);

  // Carrega tipologias, momentos e fases de jogo cadastradas no backend ao abrir o modal
  useEffect(() => {
    if (!isOpen) return undefined;

    let ativo = true;
    setCarregandoTipologias(true);
    setCarregandoMomentos(true);
    setCarregandoFases(true);

    api
      .get("/treinos/tipologias/")
      .then((resposta) => {
        if (!ativo) return;
        const lista = Array.isArray(resposta.data)
          ? resposta.data
              .map((item) => (typeof item === "string" ? item : item?.nome))
              .filter(Boolean)
          : [];
        const base = lista.length > 0 ? lista : TIPOLOGIAS_PADRAO;
        setTipologiasCatalogo(
          [...new Set(base)].sort((a, b) => a.localeCompare(b, "pt-BR")),
        );
      })
      .catch(() => {
        if (ativo) {
          setTipologiasCatalogo(
            [...TIPOLOGIAS_PADRAO].sort((a, b) => a.localeCompare(b, "pt-BR")),
          );
        }
      })
      .finally(() => {
        if (ativo) setCarregandoTipologias(false);
      });

    api
      .get("/treinos/momentos-jogo/")
      .then((resposta) => {
        if (!ativo) return;
        const lista = Array.isArray(resposta.data)
          ? resposta.data
              .map((item) => (typeof item === "string" ? item : item?.nome))
              .filter(Boolean)
              .map((nomeItem) => MAPA_MOMENTOS_REVERSO[nomeItem] || nomeItem)
          : [];
        const base = lista.length > 0 ? lista : MOMENTOS_JOGO_OPCOES;
        setMomentosCatalogo(
          [...new Set(base)].sort((a, b) => a.localeCompare(b, "pt-BR")),
        );
      })
      .catch(() => {
        if (ativo) {
          setMomentosCatalogo(
            [...MOMENTOS_JOGO_OPCOES].sort((a, b) => a.localeCompare(b, "pt-BR")),
          );
        }
      })
      .finally(() => {
        if (ativo) setCarregandoMomentos(false);
      });

    api
      .get("/treinos/fases-jogo/")
      .then((resposta) => {
        if (!ativo) return;
        const lista = Array.isArray(resposta.data)
          ? resposta.data
              .map((item) => (typeof item === "string" ? item : item?.nome))
              .filter(Boolean)
          : [];
        const base = lista.length > 0 ? lista : FASES_JOGO_OPCOES;
        setFasesCatalogo(
          [...new Set(base)].sort((a, b) => a.localeCompare(b, "pt-BR")),
        );
      })
      .catch(() => {
        if (ativo) {
          setFasesCatalogo(
            [...FASES_JOGO_OPCOES].sort((a, b) => a.localeCompare(b, "pt-BR")),
          );
        }
      })
      .finally(() => {
        if (ativo) setCarregandoFases(false);
      });

    return () => {
      ativo = false;
    };
  }, [isOpen]);

  const opcoesTipologias = useMemo(() => {
    const mapa = new Map();
    const daSessao = (atividadesDaSessao || []).flatMap((atv) =>
      parseTipologias(atv?.tipologia),
    );
    [...tipologiasCatalogo, ...daSessao, ...tipologiasSelecionadas].forEach(
      (nomeItem) => {
        const limpo = String(nomeItem || "")
          .replace(/\s+/g, " ")
          .trim();
        if (!limpo) return;
        const chave = normalizarTexto(limpo);
        if (!mapa.has(chave)) {
          mapa.set(chave, limpo);
        }
      },
    );
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [tipologiasCatalogo, atividadesDaSessao, tipologiasSelecionadas]);

  const opcoesMomentos = useMemo(() => {
    const mapa = new Map();
    const daSessao = (atividadesDaSessao || []).flatMap((atv) =>
      Array.isArray(atv?.momentos_jogo)
        ? atv.momentos_jogo.map((m) => MAPA_MOMENTOS_REVERSO[m] || m)
        : [],
    );
    [...momentosCatalogo, ...daSessao, ...momentosJogo].forEach((nomeItem) => {
      const limpo = String(nomeItem || "")
        .replace(/\s+/g, " ")
        .trim();
      if (!limpo) return;
      const chave = normalizarTexto(limpo);
      if (!mapa.has(chave)) {
        mapa.set(chave, limpo);
      }
    });
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [momentosCatalogo, atividadesDaSessao, momentosJogo]);

  const opcoesFases = useMemo(() => {
    const mapa = new Map();
    const daSessao = (atividadesDaSessao || []).flatMap((atv) =>
      Array.isArray(atv?.fases_jogo) ? atv.fases_jogo : [],
    );
    [...fasesCatalogo, ...daSessao, ...fasesJogo].forEach((nomeItem) => {
      const limpo = String(nomeItem || "")
        .replace(/\s+/g, " ")
        .trim();
      if (!limpo) return;
      const chave = normalizarTexto(limpo);
      if (!mapa.has(chave)) {
        mapa.set(chave, limpo);
      }
    });
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [fasesCatalogo, atividadesDaSessao, fasesJogo]);

  const toggleTipologia = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    setErro("");
    if (tipologiasSelecionadas.some((item) => normalizarTexto(item) === chave)) {
      setTipologiasSelecionadas(
        tipologiasSelecionadas.filter((item) => normalizarTexto(item) !== chave),
      );
    } else {
      setTipologiasSelecionadas([...tipologiasSelecionadas, nomeItem]);
    }
  };

  const adicionarTipologia = () => {
    const texto = inputTipologia.replace(/\s+/g, " ").trim();
    if (!texto) return;

    const chave = normalizarTexto(texto);
    const existente = opcoesTipologias.find(
      (item) => normalizarTexto(item) === chave,
    );
    const nomeFinal = existente || texto;

    if (!tipologiasSelecionadas.some((item) => normalizarTexto(item) === chave)) {
      setTipologiasSelecionadas([...tipologiasSelecionadas, nomeFinal]);
    }

    if (!tipologiasCatalogo.some((item) => normalizarTexto(item) === chave)) {
      setTipologiasCatalogo((anterior) =>
        [...anterior, nomeFinal].sort((a, b) => a.localeCompare(b, "pt-BR")),
      );
      api.post("/treinos/tipologias/", { nome: nomeFinal }).catch(() => null);
    }

    setErro("");
    setInputTipologia("");
  };

  const toggleFase = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    if (fasesJogo.some((item) => normalizarTexto(item) === chave)) {
      setFasesJogo(
        fasesJogo.filter((item) => normalizarTexto(item) !== chave),
      );
    } else {
      setFasesJogo([...fasesJogo, nomeItem]);
    }
  };

  const toggleMomento = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    if (momentosJogo.some((item) => normalizarTexto(item) === chave)) {
      setMomentosJogo(
        momentosJogo.filter((item) => normalizarTexto(item) !== chave),
      );
    } else {
      setMomentosJogo([...momentosJogo, nomeItem]);
    }
  };

  const adicionarMomento = () => {
    const texto = inputMomento.replace(/\s+/g, " ").trim();
    if (!texto) return;

    const chave = normalizarTexto(texto);
    const existente = opcoesMomentos.find(
      (item) => normalizarTexto(item) === chave,
    );
    const nomeFinal = existente || texto;

    if (!momentosJogo.some((item) => normalizarTexto(item) === chave)) {
      setMomentosJogo([...momentosJogo, nomeFinal]);
    }

    if (!momentosCatalogo.some((item) => normalizarTexto(item) === chave)) {
      setMomentosCatalogo((anterior) =>
        [...anterior, nomeFinal].sort((a, b) => a.localeCompare(b, "pt-BR")),
      );
      api
        .post("/treinos/momentos-jogo/", {
          nome: MAPA_MOMENTOS_API[nomeFinal] || nomeFinal,
        })
        .catch(() => null);
    }

    setInputMomento("");
  };

  const adicionarFase = () => {
    const texto = inputFase.replace(/\s+/g, " ").trim();
    if (!texto) return;

    const chave = normalizarTexto(texto);
    const existente = opcoesFases.find(
      (item) => normalizarTexto(item) === chave,
    );
    const nomeFinal = existente || texto;

    if (!fasesJogo.some((item) => normalizarTexto(item) === chave)) {
      setFasesJogo([...fasesJogo, nomeFinal]);
    }

    if (!fasesCatalogo.some((item) => normalizarTexto(item) === chave)) {
      setFasesCatalogo((anterior) =>
        [...anterior, nomeFinal].sort((a, b) => a.localeCompare(b, "pt-BR")),
      );
      api.post("/treinos/fases-jogo/", { nome: nomeFinal }).catch(() => null);
    }

    setInputFase("");
  };

  const toggleItemLista = (lista, setLista, item) => {
    if (lista.includes(item)) {
      setLista(lista.filter((i) => i !== item));
    } else {
      setLista([...lista, item]);
    }
  };

  // Carrega os atributos técnicos cadastrados (US32) sempre que o modal abre
  useEffect(() => {
    if (!isOpen) return undefined;

    let ativo = true;
    setCarregandoAtributos(true);
    setErroCatalogoAtributos("");

    api
      .get("/treinos/atributos-tecnicos/")
      .then((resposta) => {
        if (!ativo) return;
        const lista = Array.isArray(resposta.data)
          ? resposta.data
              .map((item) => (typeof item === "string" ? item : item?.nome))
              .filter(Boolean)
          : [];
        setAtributosCatalogo(
          [...new Set(lista)].sort((a, b) => a.localeCompare(b, "pt-BR")),
        );
      })
      .catch(() => {
        if (ativo) {
          setAtributosCatalogo([]);
          setErroCatalogoAtributos(
            "Não foi possível carregar os atributos técnicos cadastrados.",
          );
        }
      })
      .finally(() => {
        if (ativo) {
          setCarregandoAtributos(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [isOpen]);

  const opcoesAtributos = useMemo(() => {
    const mapa = new Map();
    const daSessao = (atividadesDaSessao || []).flatMap((atv) =>
      Array.isArray(atv?.atributos_tecnicos) ? atv.atributos_tecnicos : []
    );
    [...atributosCatalogo, ...daSessao, ...atributosTecnicos].forEach(
      (nomeItem) => {
        const limpo = String(nomeItem || "")
          .replace(/\s+/g, " ")
          .trim();
        if (!limpo) return;
        const chave = normalizarTexto(limpo);
        if (!mapa.has(chave)) {
          mapa.set(chave, limpo);
        }
      }
    );
    return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [atributosCatalogo, atividadesDaSessao, atributosTecnicos]);

  const opcoesAtributosFiltradas = useMemo(() => {
    const termo = normalizarTexto(inputAtributo);
    if (!termo) return opcoesAtributos;
    return opcoesAtributos.filter((item) =>
      normalizarTexto(item).includes(termo)
    );
  }, [opcoesAtributos, inputAtributo]);

  const atributoSelecionado = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    return atributosTecnicos.some((item) => normalizarTexto(item) === chave);
  };

  const toggleAtributo = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    if (atributosTecnicos.some((item) => normalizarTexto(item) === chave)) {
      setAtributosTecnicos(
        atributosTecnicos.filter((item) => normalizarTexto(item) !== chave)
      );
    } else {
      setAtributosTecnicos([...atributosTecnicos, nomeItem]);
    }
  };

  // Nome novo digitado: entra na atividade e o backend o registra no catálogo ao salvar
  const adicionarAtributo = () => {
    const texto = inputAtributo.replace(/\s+/g, " ").trim();
    if (!texto) return;

    const chave = normalizarTexto(texto);
    const existente = opcoesAtributos.find(
      (item) => normalizarTexto(item) === chave
    );
    const nomeFinal = existente || texto;

    if (!atributoSelecionado(nomeFinal)) {
      setAtributosTecnicos([...atributosTecnicos, nomeFinal]);
    }

    if (!atributosCatalogo.some((item) => normalizarTexto(item) === chave)) {
      setAtributosCatalogo((anterior) =>
        [...anterior, nomeFinal].sort((a, b) => a.localeCompare(b, "pt-BR"))
      );
    }

    setInputAtributo("");
  };

  const listaOpcoesComportamentos = useMemo(() => {
    const mapaNomes = new Map();

    // 1. Princípios já cadastrados em outras atividades da sessão
    (atividadesDaSessao || []).forEach((atv) => {
      (atv.comportamentos || []).forEach((cNome) => {
        const limpo = (cNome || "").trim();
        if (limpo && !mapaNomes.has(limpo.toLowerCase())) {
          mapaNomes.set(limpo.toLowerCase(), {
            id: `sessao-${limpo}`,
            nome: limpo,
          });
        }
      });
    });

    // 3. Princípios cadastrados no banco via API
    catalogoComportamentos.forEach((c) => {
      const limpo = (c.nome || "").trim();
      if (limpo) {
        mapaNomes.set(limpo.toLowerCase(), { id: c.id, nome: limpo });
      }
    });

    // 4. Princípios selecionados na atividade atual
    comportamentos.forEach((cNome) => {
      const limpo = (cNome || "").trim();
      if (limpo && !mapaNomes.has(limpo.toLowerCase())) {
        mapaNomes.set(limpo.toLowerCase(), {
          id: `atual-${limpo}`,
          nome: limpo,
        });
      }
    });

    const todos = Array.from(mapaNomes.values()).sort((a, b) =>
      (a.nome || "").localeCompare(b.nome || "", "pt-BR"),
    );

    const termo = inputComportamento.trim().toLowerCase();
    if (!termo) return todos;
    return todos.filter((c) =>
      (c.nome || "").toLowerCase().includes(termo),
    );
  }, [
    catalogoComportamentos,
    atividadesDaSessao,
    comportamentos,
    inputComportamento,
  ]);

  const handleAdicionarComportamento = async () => {
    const nomeLimpo = inputComportamento.trim();
    if (!nomeLimpo) return;

    // Se já existir na lista combinada, seleciona sem duplicar
    const existente = listaOpcoesComportamentos.find(
      (c) => (c.nome || "").trim().toLowerCase() === nomeLimpo.toLowerCase(),
    );

    if (existente) {
      const nomeReal = existente.nome;
      if (!comportamentos.includes(nomeReal)) {
        setComportamentos((prev) => [...prev, nomeReal]);
      }

      // Se ainda não estiver salvo na API do banco, sincroniza em background
      const noBanco = catalogoComportamentos.some(
        (c) => (c.nome || "").trim().toLowerCase() === nomeLimpo.toLowerCase(),
      );
      if (!noBanco) {
        api
          .post("/treinos/comportamentos/", { nome: nomeReal })
          .then((resp) => {
            if (resp?.data) {
              setCatalogoComportamentos((prev) => [...prev, resp.data]);
            }
          })
          .catch(() => {});
      }

      setInputComportamento("");
      return;
    }

    try {
      const resp = await api.post("/treinos/comportamentos/", { nome: nomeLimpo });
      if (resp?.data) {
        const novo = resp.data;
        setCatalogoComportamentos((prev) => [...prev, novo]);
        const nomeAdicionado = novo.nome || nomeLimpo;
        if (!comportamentos.includes(nomeAdicionado)) {
          setComportamentos((prev) => [...prev, nomeAdicionado]);
        }
      }
    } catch (err) {
      console.warn("Erro ao cadastrar comportamento na API:", err);
      const itemLocal = { id: Date.now(), nome: nomeLimpo };
      setCatalogoComportamentos((prev) => [...prev, itemLocal]);
      if (!comportamentos.includes(nomeLimpo)) {
        setComportamentos((prev) => [...prev, nomeLimpo]);
      }
    }

    setInputComportamento("");
  };

  // Validação em tempo real para habilitar o botão "Criar atividade" e deixá-lo verdinho
  const camposObrigatoriosPreenchidos = useMemo(() => {
    if (!nome.trim() || !tipoSsp || tipologiasSelecionadas.length === 0) {
      return false;
    }

    const c = comprimento !== "" ? parseFloat(comprimento) : null;
    const l = largura !== "" ? parseFloat(largura) : null;
    const j = numeroJogadores !== "" ? parseInt(numeroJogadores, 10) : null;

    const temMedidaQuadra = c !== null || l !== null;
    const todosPreenchidos = c !== null && l !== null && j !== null;

    if (temMedidaQuadra && !todosPreenchidos) {
      return false;
    }

    if (
      (c !== null && (isNaN(c) || c <= 0)) ||
      (l !== null && (isNaN(l) || l <= 0)) ||
      (j !== null && (isNaN(j) || j <= 0))
    ) {
      return false;
    }

    return true;
  }, [
    nome,
    tipoSsp,
    tipologiasSelecionadas,
    comprimento,
    largura,
    numeroJogadores,
  ]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (somenteVisualizacao) return;
    setErro("");

    if (!nome.trim()) {
      setErro("O campo Nome da Atividade (SSP) é obrigatório.");
      return;
    }

    if (!tipoSsp) {
      setErro("Selecione o Tipo SSP.");
      return;
    }

    if (tipologiasSelecionadas.length === 0) {
      setErro("Selecione ao menos uma Tipologia da atividade SSP.");
      return;
    }

    const c = comprimento !== "" ? parseFloat(comprimento) : null;
    const l = largura !== "" ? parseFloat(largura) : null;
    const j = numeroJogadores !== "" ? parseInt(numeroJogadores, 10) : null;

    const temMedidaQuadra = c !== null || l !== null;
    const todosPreenchidos = c !== null && l !== null && j !== null;

    if (temMedidaQuadra && !todosPreenchidos) {
      setErro(
        "Para calcular a área e dimensão, preencha Comprimento, Largura e Nº de jogadores.",
      );
      return;
    }

    if (
      (c !== null && (isNaN(c) || c <= 0)) ||
      (l !== null && (isNaN(l) || l <= 0)) ||
      (j !== null && (isNaN(j) || j <= 0))
    ) {
      setErro("Comprimento, largura e número de jogadores devem ser maiores que zero.");
      return;
    }

    const tipologiaFinal = tipologiasSelecionadas.join(", ");
    const areaPorJogador = todosPreenchidos ? (c * l) / j : null;
    let dimensaoEspaco = "Não Definido";
    if (areaPorJogador !== null) {
      if (areaPorJogador <= 100) dimensaoEspaco = "Pequeno";
      else if (areaPorJogador <= 200) dimensaoEspaco = "Médio";
      else dimensaoEspaco = "Grande";
    }

    const payload = {
      bibliotecaId:
        initialData?.bibliotecaId || initialData?.atividade_biblioteca || null,
      atividade_biblioteca:
        initialData?.atividade_biblioteca || initialData?.bibliotecaId || null,
      codigo: codigo.trim() || "",
      nome: nome.trim(),
      tipologia: tipologiaFinal,
      tipo_ssp: tipoSsp,
      orientacao: (initialData?.orientacao || "").trim(),
      ordem: ordem ? parseInt(ordem, 10) : null,
      tempo: tempo ? parseInt(tempo, 10) : 15,
      comprimento: c,
      largura: l,
      numero_jogadores: j,
      area_por_jogador: areaPorJogador,
      dimensao_espaco: dimensaoEspaco,
      momentos_jogo: momentosJogo.map((m) => MAPA_MOMENTOS_API[m] || m),
      fases_jogo: [...fasesJogo],
      comportamentos: [...comportamentos],
      atributos_tecnicos: [...atributosTecnicos],
      descricao: descricao.trim(),
    };

    try {
      setSalvando(true);
      await onSave(payload);
      resetForm();
    } catch (error) {
      setErro(error.message);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-atividade-sessao-titulo"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#10281E]/60 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      {/* Container Principal do Modal com altura máxima e scrollbar no corpo */}
      <div className="relative z-10 my-auto flex max-h-[85vh] w-full max-w-4xl flex-col rounded-2xl border border-[#E4DFD2] bg-[#FFFFFF] shadow-2xl">
        {/* Cabeçalho Fixo */}
        <div className="flex shrink-0 items-start justify-between border-b border-[#E4DFD2]/50 px-7 pt-5 pb-3">
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#8A8D80]">
              {somenteVisualizacao
                ? "SESSÃO · DETALHES"
                : isEditing
                  ? "BIBLIOTECA · EDIÇÃO"
                  : "BIBLIOTECA · NOVA"}
            </span>
            <h2
              id="modal-atividade-sessao-titulo"
              className="mt-0.5 font-display text-2xl font-bold tracking-tight text-[#10281E]"
            >
              {somenteVisualizacao
                ? "Detalhes da atividade"
                : isEditing
                  ? "Editar atividade"
                  : "Nova atividade"}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-full p-1.5 text-[#8A8D80] transition hover:bg-[#F5F2EA] hover:text-[#10281E]"
            aria-label="Fechar modal"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Formulário com scroll vertical no corpo do modal (fiel ao print) */}
        <form
          ref={containerRef}
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-7 py-5"
          noValidate
        >
          {erro && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {erro}
            </div>
          )}

          {/* LINHA 1 */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="campo-nome"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Nome da Atividade (SSP) <span className="text-red-500">*</span>
              </label>
              <input
                id="campo-nome"
                type="text"
                value={nome}
                disabled={somenteVisualizacao}
                onChange={(e) => {
                  setNome(e.target.value);
                  setErro("");
                }}
                placeholder="Ex.: Jogo de Posse 4x4 + 2"
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
              />
            </div>

            <div>
              <label
                htmlFor="campo-ordem"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Ordem
              </label>
              <input
                id="campo-ordem"
                type="number"
                min="1"
                value={ordem}
                disabled={somenteVisualizacao}
                onChange={(e) => setOrdem(e.target.value)}
                placeholder="1"
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
              />
            </div>
          </div>

          {/* LINHA 2 */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-4">
            <div>
              <label
                htmlFor="campo-tipo-ssp"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Tipo SSP <span className="text-red-500">*</span>
              </label>
              <select
                id="campo-tipo-ssp"
                value={tipoSsp}
                disabled={somenteVisualizacao}
                onChange={(e) => {
                  setTipoSsp(e.target.value);
                  setErro("");
                }}
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
              >
                <option value="">Selecione</option>
                {TIPOS_SSP.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <CampoSelecaoMultiplaCriavel
              idRotulo="rotulo-tipologia"
              rotulo="Tipologia da atividade SSP"
              obrigatorio
              desabilitado={somenteVisualizacao}
              selecionados={tipologiasSelecionadas}
              opcoes={opcoesTipologias}
              aberto={!somenteVisualizacao && abertoDropdown === "tipologias"}
              onToggleAberto={() =>
                !somenteVisualizacao &&
                setAbertoDropdown(
                  abertoDropdown === "tipologias" ? null : "tipologias",
                )
              }
              inputValor={inputTipologia}
              onChangeInput={setInputTipologia}
              onToggleItem={toggleTipologia}
              onAdicionar={adicionarTipologia}
              carregando={carregandoTipologias}
              placeholderInput="Buscar ou cadastrar tipologia..."
              ariaLabelBotao="Selecionar ou cadastrar tipologia da atividade"
              mensagemCarregando="Carregando tipologias..."
              mensagemVazioBusca="Nenhuma tipologia encontrada. Clique em Ok para cadastrar."
              mensagemVazioLista="Nenhuma tipologia cadastrada. Digite acima e clique em Ok."
            />

            <div>
              <label
                htmlFor="campo-tempo"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Tempo(Min)
              </label>
              <input
                id="campo-tempo"
                type="number"
                min="1"
                value={tempo}
                disabled={somenteVisualizacao}
                onChange={(e) => setTempo(e.target.value)}
                placeholder="60"
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
              />
            </div>

            <div>
              <label
                htmlFor="campo-jogadores"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Nº de jogadores
              </label>
              <input
                id="campo-jogadores"
                type="number"
                min="1"
                value={numeroJogadores}
                disabled={somenteVisualizacao}
                onChange={(e) => {
                  setNumeroJogadores(e.target.value);
                  setErro("");
                }}
                placeholder="6"
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
              />
            </div>
          </div>

          {/* LINHA 3 */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-4">
            <div>
              <label
                htmlFor="campo-comprimento"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Comprimento (m)
              </label>
              <input
                id="campo-comprimento"
                type="number"
                step="0.1"
                min="1"
                value={comprimento}
                disabled={somenteVisualizacao}
                onChange={(e) => {
                  setComprimento(e.target.value);
                  setErro("");
                }}
                placeholder="24"
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
              />
            </div>

            <div>
              <label
                htmlFor="campo-largura"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Largura (m)
              </label>
              <input
                id="campo-largura"
                type="number"
                step="0.1"
                min="1"
                value={largura}
                disabled={somenteVisualizacao}
                onChange={(e) => {
                  setLargura(e.target.value);
                  setErro("");
                }}
                placeholder="25"
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                id="rotulo-area-dimensao"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Área / Dimensão
              </label>
              <div
                aria-labelledby="rotulo-area-dimensao"
                className="flex h-[41px] items-center rounded-xl bg-[#EBE7DF] px-3.5 font-mono text-xs font-medium text-[#7A7D70]"
              >
                {espacoCalculado}
              </div>
            </div>
          </div>

          {/* LINHA 4: Dropdowns abrindo para BAIXO com Scrollbar interna (conforme o print do usuário) */}
          <div className="relative grid grid-cols-1 gap-3.5 sm:grid-cols-4">
            {/* Momento do Jogo */}
            <CampoSelecaoMultiplaCriavel
              idRotulo="rotulo-momento-jogo"
              rotulo="Momento do Jogo"
              desabilitado={somenteVisualizacao}
              selecionados={momentosJogo}
              opcoes={opcoesMomentos}
              aberto={!somenteVisualizacao && abertoDropdown === "momentos"}
              onToggleAberto={() =>
                !somenteVisualizacao &&
                setAbertoDropdown(
                  abertoDropdown === "momentos" ? null : "momentos",
                )
              }
              inputValor={inputMomento}
              onChangeInput={setInputMomento}
              onToggleItem={toggleMomento}
              onAdicionar={adicionarMomento}
              carregando={carregandoMomentos}
              placeholderInput="Buscar ou cadastrar momento..."
              ariaLabelBotao="Selecionar ou cadastrar momentos do jogo"
              mensagemCarregando="Carregando momentos do jogo..."
              mensagemVazioBusca="Nenhum momento encontrado. Clique em Ok para cadastrar."
              mensagemVazioLista="Nenhum momento cadastrado. Digite acima e clique em Ok."
            />

            {/* Fases do Jogo */}
            <CampoSelecaoMultiplaCriavel
              idRotulo="rotulo-fases-jogo"
              rotulo="Fases do Jogo"
              desabilitado={somenteVisualizacao}
              selecionados={fasesJogo}
              opcoes={opcoesFases}
              aberto={!somenteVisualizacao && abertoDropdown === "fases"}
              onToggleAberto={() =>
                !somenteVisualizacao &&
                setAbertoDropdown(abertoDropdown === "fases" ? null : "fases")
              }
              inputValor={inputFase}
              onChangeInput={setInputFase}
              onToggleItem={toggleFase}
              onAdicionar={adicionarFase}
              carregando={carregandoFases}
              placeholderInput="Buscar ou cadastrar fase..."
              ariaLabelBotao="Selecionar ou cadastrar fases do jogo"
              mensagemCarregando="Carregando fases do jogo..."
              mensagemVazioBusca="Nenhuma fase encontrada. Clique em Ok para cadastrar."
              mensagemVazioLista="Nenhuma fase cadastrada. Digite acima e clique em Ok."
            />

            {/* Princípios Táticos */}
            <div className="relative">
              <label
                id="rotulo-principios-taticos"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Princípios Táticos
              </label>
              <div
                aria-labelledby="rotulo-principios-taticos"
                onClick={() => {
                  if (somenteVisualizacao) return;
                  setAbertoDropdown(
                    abertoDropdown === "comportamentos"
                      ? null
                      : "comportamentos",
                  );
                }}
                className={`flex min-h-[41px] items-center justify-between rounded-xl border border-[#E4DFD2] px-3 py-1.5 transition ${
                  somenteVisualizacao
                    ? "cursor-default bg-[#FAF7F0]"
                    : "cursor-pointer bg-[#FFFFFF] hover:border-[#0E3A29]"
                }`}
              >
                <div className="flex flex-wrap gap-1 overflow-hidden truncate">
                  {comportamentos.length === 0 ? (
                    <span className="text-xs text-[#8A8D80]">
                      Nenhum selecionado
                    </span>
                  ) : (
                    comportamentos.map((c) => (
                      <span
                        key={c}
                        className="rounded-md border border-[#E4DFD2] bg-[#F5F2EA] px-1.5 py-0.5 text-[10px] font-mono text-[#10281E]"
                      >
                        {c}
                      </span>
                    ))
                  )}
                </div>
                {!somenteVisualizacao && (
                  <button
                    type="button"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E4DFD2]/70 text-xs font-bold text-[#10281E] transition hover:bg-[#C6E96B]"
                    aria-label="Adicionar princípio tático"
                  >
                    +
                  </button>
                )}
              </div>

              {/* Dropdown com busca/filtro e scroll */}
              {!somenteVisualizacao && abertoDropdown === "comportamentos" && (
                <div className="absolute top-full left-0 z-30 mt-1.5 w-full min-w-[240px] overflow-hidden rounded-xl border border-[#E4DFD2] bg-white shadow-xl">
                  <div className="border-b border-[#E4DFD2] p-2.5">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={inputComportamento}
                        onChange={(e) => setInputComportamento(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAdicionarComportamento();
                          }
                        }}
                        placeholder="Buscar ou cadastrar..."
                        className="w-full rounded-lg border border-[#E4DFD2] px-2.5 py-1 text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29]"
                      />
                      <button
                        type="button"
                        onClick={handleAdicionarComportamento}
                        className="shrink-0 rounded-lg bg-[#0E3A29] px-2.5 py-1 text-xs font-medium text-white transition hover:bg-[#10281E]"
                      >
                        Ok
                      </button>
                    </div>
                  </div>

                  <div className="max-h-40 overflow-y-auto py-1">
                    {listaOpcoesComportamentos.length === 0 ? (
                      <div className="px-3.5 py-2 text-xs text-[#8A8D80]">
                        Nenhum princípio encontrado. Clique em "Ok" para cadastrar.
                      </div>
                    ) : (
                      listaOpcoesComportamentos.map((item) => {
                        const selecionado = comportamentos.includes(item.nome);
                        return (
                          <div
                            key={item.id || item.nome}
                            onClick={() =>
                              toggleItemLista(
                                comportamentos,
                                setComportamentos,
                                item.nome,
                              )
                            }
                            className={`flex cursor-pointer items-center justify-between px-3.5 py-2 text-xs transition ${
                              selecionado
                                ? "bg-[#0E3A29]/10 font-semibold text-[#0E3A29]"
                                : "text-[#10281E] hover:bg-[#F5F2EA]"
                            }`}
                          >
                            <span>{item.nome}</span>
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

                  {comportamentos.length > 0 && (
                    <div className="border-t border-[#E4DFD2]/70 bg-[#FAF9F5] p-2">
                      <div className="flex flex-wrap gap-1">
                        {comportamentos.map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E4DFD2] bg-white px-2 py-0.5 text-[11px] text-[#10281E]"
                          >
                            <span className="font-mono text-[10px]">
                              {item}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleItemLista(
                                  comportamentos,
                                  setComportamentos,
                                  item,
                                );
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

            {/* Atributos Técnicos */}
            <div className="relative">
              <label
                id="rotulo-atributos-tecnicos"
                className="mb-1 block text-xs font-medium text-[#10281E]"
              >
                Atributos Técnicos
              </label>
              <div
                aria-labelledby="rotulo-atributos-tecnicos"
                onClick={() => {
                  if (somenteVisualizacao) return;
                  setAbertoDropdown(
                    abertoDropdown === "atributos" ? null : "atributos",
                  );
                }}
                className={`flex min-h-[41px] items-center justify-between rounded-xl border border-[#E4DFD2] px-3 py-1.5 transition ${
                  somenteVisualizacao
                    ? "cursor-default bg-[#FAF7F0]"
                    : "cursor-pointer bg-[#FFFFFF] hover:border-[#0E3A29]"
                }`}
              >
                <div className="flex flex-wrap gap-1 overflow-hidden truncate">
                  {atributosTecnicos.length === 0 ? (
                    <span className="text-xs text-[#8A8D80]">
                      Nenhum selecionado
                    </span>
                  ) : (
                    atributosTecnicos.map((a) => (
                      <span
                        key={a}
                        className="rounded-md border border-[#C6E96B]/80 bg-[#C6E96B]/30 px-1.5 py-0.5 text-[10px] font-mono text-[#0E3A29]"
                      >
                        {a}
                      </span>
                    ))
                  )}
                </div>
                {!somenteVisualizacao && (
                  <button
                    type="button"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E4DFD2]/70 text-xs font-bold text-[#10281E] transition hover:bg-[#C6E96B]"
                    aria-label="Adicionar atributo técnico"
                  >
                    +
                  </button>
                )}
              </div>

              {/* Dropdown com atributos cadastrados (US32) + cadastro direto */}
              {!somenteVisualizacao && abertoDropdown === "atributos" && (
                <div className="absolute top-full right-0 z-30 mt-1.5 w-full min-w-[260px] overflow-hidden rounded-xl border border-[#E4DFD2] bg-white shadow-xl">
                  <div className="border-b border-[#E4DFD2]/70 p-2.5">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={inputAtributo}
                        onChange={(e) => setInputAtributo(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            adicionarAtributo();
                          }
                        }}
                        placeholder="Buscar ou cadastrar (ex.: Domínio orientado)"
                        aria-label="Buscar ou cadastrar atributo técnico"
                        className="w-full rounded-lg border border-[#E4DFD2] px-2.5 py-1 text-xs text-[#10281E] outline-none focus:border-[#0E3A29]"
                      />
                      <button
                        type="button"
                        onClick={adicionarAtributo}
                        className="rounded-lg bg-[#0E3A29] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#10281E]"
                      >
                        Ok
                      </button>
                    </div>
                  </div>

                  <div className="max-h-40 overflow-y-auto py-1">
                    {erroCatalogoAtributos && (
                      <div
                        role="alert"
                        className="mx-2.5 my-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700"
                      >
                        {erroCatalogoAtributos}
                      </div>
                    )}
                    {carregandoAtributos ? (
                      <div className="px-3.5 py-2 text-xs text-[#8A8D80]">
                        Carregando atributos técnicos...
                      </div>
                    ) : opcoesAtributosFiltradas.length === 0 ? (
                      <div className="px-3.5 py-2 text-xs text-[#8A8D80]">
                        {inputAtributo.trim()
                          ? "Nenhum atributo encontrado. Clique em Ok para cadastrar."
                          : "Nenhum atributo cadastrado. Digite acima e clique em Ok."}
                      </div>
                    ) : (
                      opcoesAtributosFiltradas.map((opcao) => {
                        const selecionado = atributoSelecionado(opcao);
                        return (
                          <div
                            key={opcao}
                            role="option"
                            aria-selected={selecionado}
                            onClick={() => toggleAtributo(opcao)}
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

                  {atributosTecnicos.length > 0 && (
                    <div className="border-t border-[#E4DFD2]/70 bg-[#FAF9F5] p-2">
                      <div className="flex flex-wrap gap-1">
                        {atributosTecnicos.map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-md border border-[#C6E96B]/80 bg-[#C6E96B]/30 px-2 py-0.5 text-[11px] text-[#0E3A29]"
                          >
                            <span className="font-mono text-[10px]">
                              {item}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleAtributo(item);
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
          </div>

          {/* Descrição (Opcional) */}
          <div>
            <label
              htmlFor="campo-descricao"
              className="mb-1 block text-xs font-medium text-[#10281E]"
            >
              Descrição <span className="text-[#8A8D80]">(opcional)</span>
            </label>
            <textarea
              id="campo-descricao"
              rows={3}
              value={descricao}
              disabled={somenteVisualizacao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva o objetivo, organização ou regras da atividade..."
              className="w-full resize-y rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:cursor-default disabled:bg-[#FAF7F0] disabled:text-[#5B5F53]"
            />
          </div>
        </form>

        {/* Rodapé Fixo */}
        <div className="flex shrink-0 items-center justify-end gap-4 border-t border-[#E4DFD2]/60 bg-[#FAF7F0]/60 px-7 py-4 rounded-b-2xl">
          {somenteVisualizacao ? (
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center justify-center rounded-full bg-[#0E3A29] px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#10281E] hover:shadow-md cursor-pointer"
            >
              Fechar
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleClose}
                disabled={salvando}
                className="text-xs font-medium text-[#8A8D80] transition hover:text-[#10281E]"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={!camposObrigatoriosPreenchidos || salvando}
                className={`inline-flex items-center justify-center rounded-full px-6 py-2.5 text-xs font-semibold shadow-xs transition-all ${
                  camposObrigatoriosPreenchidos && !salvando
                    ? "bg-[#0E3A29] text-white hover:bg-[#10281E] hover:shadow-md cursor-pointer active:translate-y-0.5"
                    : "bg-[#D8D4CA] text-[#8A8D80] cursor-not-allowed opacity-70"
                }`}
              >
                <span>
                  {salvando
                    ? "Salvando..."
                    : isEditing
                      ? "Salvar alterações"
                      : "Criar atividade"}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
