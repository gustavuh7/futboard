import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "../services/api.js";
import CampoSelecaoMultiplaCriavel from "./CampoSelecaoMultiplaCriavel.jsx";
import { obterUrlsYouTube } from "../utils/youtube.js";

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

export default function AtividadeBibliotecaModal({
  isOpen,
  initialData = null,
  somenteVisualizacao = false,
  onClose,
  onSave,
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
  const [atributosTecnicos, setAtributosTecnicos] = useState([]);
  const [descricao, setDescricao] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [imagemArquivo, setImagemArquivo] = useState(null);
  const [imagemPreviewUrl, setImagemPreviewUrl] = useState("");
  const [imagemRemovida, setImagemRemovida] = useState(false);
  const [arrastandoImagem, setArrastandoImagem] = useState(false);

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
  const [comportamentosCatalogo, setComportamentosCatalogo] = useState([]);
  const [carregandoComportamentos, setCarregandoComportamentos] =
    useState(false);

  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  const containerRef = useRef(null);
  const inputImagemRef = useRef(null);
  const objectUrlRef = useRef("");

  const revogarObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = "";
    }
  }, []);

  const resetForm = useCallback(() => {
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
    setVideoUrl("");
    revogarObjectUrl();
    setImagemArquivo(null);
    setImagemPreviewUrl("");
    setImagemRemovida(false);
    setArrastandoImagem(false);
    if (inputImagemRef.current) {
      inputImagemRef.current.value = "";
    }
    setAbertoDropdown(null);
    setInputTipologia("");
    setInputMomento("");
    setInputFase("");
    setInputComportamento("");
    setInputAtributo("");
    setErro("");
    setSalvando(false);
  }, [revogarObjectUrl]);

  // Toda vez que o modal for aberto, popula com initialData (se edição) ou zera
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setCodigo(initialData.codigo || "");
        setNome(initialData.nome || "");
        setOrdem(
          initialData.ordem !== undefined && initialData.ordem !== null
            ? String(initialData.ordem)
            : "",
        );
        setTipoSsp(initialData.tipo_ssp || initialData.tipoSsp || "");
        setTipologiasSelecionadas(parseTipologias(initialData.tipologia));
        setTempo(
          initialData.tempo !== undefined && initialData.tempo !== null
            ? String(initialData.tempo)
            : "",
        );
        setNumeroJogadores(
          initialData.numero_jogadores !== undefined &&
            initialData.numero_jogadores !== null
            ? String(initialData.numero_jogadores)
            : "",
        );
        setComprimento(
          initialData.comprimento !== undefined &&
            initialData.comprimento !== null
            ? String(initialData.comprimento)
            : "",
        );
        setLargura(
          initialData.largura !== undefined && initialData.largura !== null
            ? String(initialData.largura)
            : "",
        );
        const mapaReverso = {
          "Trans Of": "Transição Ofensiva",
          "Trans Def": "Transição Defensiva",
        };
        setMomentosJogo(
          (initialData.momentos_jogo || []).map((m) => mapaReverso[m] || m),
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
        setVideoUrl(initialData.video_url || "");
        revogarObjectUrl();
        setImagemArquivo(null);
        setImagemPreviewUrl(initialData.imagem_url || "");
        setImagemRemovida(false);
        setArrastandoImagem(false);
        setErro("");
        setSalvando(false);
      } else {
        resetForm();
      }
    }
  }, [isOpen, initialData, resetForm, revogarObjectUrl]);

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

  // Carrega os princípios táticos cadastrados (US10) sempre que o modal abre
  useEffect(() => {
    if (!isOpen) return undefined;

    let ativo = true;
    setCarregandoComportamentos(true);

    api
      .get("/treinos/comportamentos/")
      .then((resposta) => {
        if (!ativo) return;
        const lista = Array.isArray(resposta.data)
          ? resposta.data
              .map((item) => (typeof item === "string" ? item : item?.nome))
              .filter(Boolean)
          : [];
        setComportamentosCatalogo(
          [...new Set(lista)].sort((a, b) => a.localeCompare(b, "pt-BR")),
        );
      })
      .catch(() => {
        if (ativo) {
          setComportamentosCatalogo([]);
        }
      })
      .finally(() => {
        if (ativo) {
          setCarregandoComportamentos(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [isOpen]);

  const opcoesComportamentos = useMemo(() => {
    const mapa = new Map();
    [...comportamentosCatalogo, ...comportamentos].forEach((nomeItem) => {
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
  }, [comportamentosCatalogo, comportamentos]);

  const opcoesComportamentosFiltradas = useMemo(() => {
    const termo = normalizarTexto(inputComportamento);
    if (!termo) return opcoesComportamentos;
    return opcoesComportamentos.filter((item) =>
      normalizarTexto(item).includes(termo),
    );
  }, [opcoesComportamentos, inputComportamento]);

  const comportamentoSelecionado = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    return comportamentos.some((item) => normalizarTexto(item) === chave);
  };

  const toggleComportamento = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    if (comportamentos.some((item) => normalizarTexto(item) === chave)) {
      setComportamentos(
        comportamentos.filter((item) => normalizarTexto(item) !== chave),
      );
    } else {
      setComportamentos([...comportamentos, nomeItem]);
    }
  };

  const adicionarComportamento = () => {
    const texto = inputComportamento.replace(/\s+/g, " ").trim();
    if (!texto) return;

    const chave = normalizarTexto(texto);
    const existente = opcoesComportamentos.find(
      (item) => normalizarTexto(item) === chave,
    );
    const nomeFinal = existente || texto;

    if (!comportamentoSelecionado(nomeFinal)) {
      setComportamentos([...comportamentos, nomeFinal]);
    }

    if (
      !comportamentosCatalogo.some((item) => normalizarTexto(item) === chave)
    ) {
      setComportamentosCatalogo((anterior) =>
        [...anterior, nomeFinal].sort((a, b) => a.localeCompare(b, "pt-BR")),
      );
    }

    setInputComportamento("");
  };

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
        const mapaReverso = {
          "Trans Of": "Transição Ofensiva",
          "Trans Def": "Transição Defensiva",
        };
        const lista = Array.isArray(resposta.data)
          ? resposta.data
              .map((item) => (typeof item === "string" ? item : item?.nome))
              .filter(Boolean)
              .map((nomeItem) => mapaReverso[nomeItem] || nomeItem)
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
    [...tipologiasCatalogo, ...tipologiasSelecionadas].forEach((nomeItem) => {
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
  }, [tipologiasCatalogo, tipologiasSelecionadas]);

  const opcoesMomentos = useMemo(() => {
    const mapa = new Map();
    [...momentosCatalogo, ...momentosJogo].forEach((nomeItem) => {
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
  }, [momentosCatalogo, momentosJogo]);

  const opcoesFases = useMemo(() => {
    const mapa = new Map();
    [...fasesCatalogo, ...fasesJogo].forEach((nomeItem) => {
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
  }, [fasesCatalogo, fasesJogo]);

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
    [...atributosCatalogo, ...atributosTecnicos].forEach((nomeItem) => {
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
  }, [atributosCatalogo, atributosTecnicos]);

  const opcoesAtributosFiltradas = useMemo(() => {
    const termo = normalizarTexto(inputAtributo);
    if (!termo) return opcoesAtributos;
    return opcoesAtributos.filter((item) => normalizarTexto(item).includes(termo));
  }, [opcoesAtributos, inputAtributo]);

  const atributoSelecionado = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    return atributosTecnicos.some((item) => normalizarTexto(item) === chave);
  };

  const toggleAtributo = (nomeItem) => {
    const chave = normalizarTexto(nomeItem);
    if (atributosTecnicos.some((item) => normalizarTexto(item) === chave)) {
      setAtributosTecnicos(
        atributosTecnicos.filter((item) => normalizarTexto(item) !== chave),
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
    const existente = opcoesAtributos.find((item) => normalizarTexto(item) === chave);
    const nomeFinal = existente || texto;

    if (!atributoSelecionado(nomeFinal)) {
      setAtributosTecnicos([...atributosTecnicos, nomeFinal]);
    }

    if (!atributosCatalogo.some((item) => normalizarTexto(item) === chave)) {
      setAtributosCatalogo((anterior) =>
        [...anterior, nomeFinal].sort((a, b) => a.localeCompare(b, "pt-BR")),
      );
    }

    setInputAtributo("");
  };

    const previewVideo = useMemo(() => obterUrlsYouTube(videoUrl), [videoUrl]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = "";
      }
    };
  }, []);

  const selecionarImagem = (arquivo) => {
    if (!arquivo) return;
    const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"];
    if (!tiposPermitidos.includes(arquivo.type)) {
      setErro("Formato inválido. Selecione uma imagem JPEG, PNG ou WebP.");
      return;
    }
    if (arquivo.size > 5 * 1024 * 1024) {
      setErro("A imagem deve ter no máximo 5 MB.");
      return;
    }

    revogarObjectUrl();
    const objUrl = URL.createObjectURL(arquivo);
    objectUrlRef.current = objUrl;
    setImagemArquivo(arquivo);
    setImagemPreviewUrl(objUrl);
    setImagemRemovida(false);
    setErro("");
  };

  const removerImagemSelecionada = () => {
    revogarObjectUrl();
    setImagemArquivo(null);
    setImagemPreviewUrl("");
    setImagemRemovida(Boolean(initialData?.imagem_url));
    if (inputImagemRef.current) {
      inputImagemRef.current.value = "";
    }
    setErro("");
  };

  useEffect(() => {
    if (!isOpen || somenteVisualizacao) return undefined;
    const aoColar = (event) => {
      const itens = event.clipboardData?.items;
      if (!itens) return;
      for (const item of itens) {
        if (item.type && item.type.startsWith("image/")) {
          const arquivo = item.getAsFile();
          if (arquivo) {
            event.preventDefault();
            selecionarImagem(arquivo);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", aoColar);
    return () => window.removeEventListener("paste", aoColar);
  });

  // Validação em tempo real para habilitar o botão "Criar atividade" e deixá-lo verdinho
  const camposObrigatoriosPreenchidos = useMemo(() => {
    if (
      !nome.trim() ||
      !tipoSsp ||
      tipologiasSelecionadas.length === 0
    ) {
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

    const videoUrlLimpa = videoUrl.trim();
    if (videoUrlLimpa && !obterUrlsYouTube(videoUrlLimpa)) {
      setErro("Informe uma URL válida do YouTube (watch, youtu.be, shorts ou embed).");
      return;
    }

    const payload = {
      codigo: codigo.trim() || undefined,
      nome: nome.trim(),
      tipologia: tipologiasSelecionadas.join(", "),
      tipo_ssp: tipoSsp,
      comprimento: c,
      largura: l,
      numero_jogadores: j,
      momentos_jogo: momentosJogo.map((m) => MAPA_MOMENTOS_API[m] || m),
      fases_jogo: fasesJogo,
      comportamentos,
      atributos_tecnicos: atributosTecnicos,
      descricao: descricao.trim(),
      video_url: videoUrlLimpa,
    };

    try {
      setSalvando(true);
      await onSave(payload, initialData?.id, {
        arquivoImagem: imagemArquivo,
        removerImagem: imagemRemovida,
      });
      resetForm();
    } catch (error) {
      setErro(error.message);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-atividade-titulo"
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
                ? "BIBLIOTECA · DETALHES"
                : isEditing
                  ? "BIBLIOTECA · EDITAR"
                  : "BIBLIOTECA · NOVA"}
            </span>
            <h2
              id="modal-atividade-titulo"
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
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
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
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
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
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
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
              selecionados={tipologiasSelecionadas}
              opcoes={opcoesTipologias}
              aberto={abertoDropdown === "tipologias"}
              onToggleAberto={() =>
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
              desabilitado={somenteVisualizacao}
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
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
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
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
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
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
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
                className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-xs text-[#10281E] outline-none transition focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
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
              selecionados={momentosJogo}
              opcoes={opcoesMomentos}
              aberto={abertoDropdown === "momentos"}
              onToggleAberto={() =>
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
              desabilitado={somenteVisualizacao}
            />

            {/* Fases do Jogo */}
            <CampoSelecaoMultiplaCriavel
              idRotulo="rotulo-fases-jogo"
              rotulo="Fases do Jogo"
              selecionados={fasesJogo}
              opcoes={opcoesFases}
              aberto={abertoDropdown === "fases"}
              onToggleAberto={() =>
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
              desabilitado={somenteVisualizacao}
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
                onClick={
                  !somenteVisualizacao
                    ? () =>
                        setAbertoDropdown(
                          abertoDropdown === "comportamentos"
                            ? null
                            : "comportamentos",
                        )
                    : undefined
                }
                className={`flex min-h-[41px] items-center justify-between rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3 py-1.5 transition ${
                  somenteVisualizacao
                    ? "cursor-default opacity-85"
                    : "cursor-pointer hover:border-[#0E3A29]"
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

              {/* Dropdown com princípios cadastrados + cadastro direto */}
              {!somenteVisualizacao && abertoDropdown === "comportamentos" && (
                <div className="absolute top-full left-0 z-30 mt-1.5 w-full min-w-[260px] overflow-hidden rounded-xl border border-[#E4DFD2] bg-white shadow-xl">
                  <div className="border-b border-[#E4DFD2]/70 p-2.5">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={inputComportamento}
                        onChange={(e) => setInputComportamento(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            adicionarComportamento();
                          }
                        }}
                        placeholder="Ex.: CoordLinDef"
                        className="w-full rounded-lg border border-[#E4DFD2] px-2.5 py-1 text-xs text-[#10281E] outline-none focus:border-[#0E3A29]"
                      />
                      <button
                        type="button"
                        onClick={adicionarComportamento}
                        className="rounded-lg bg-[#0E3A29] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#10281E]"
                      >
                        Ok
                      </button>
                    </div>
                  </div>

                  <div className="max-h-40 overflow-y-auto py-1">
                    {carregandoComportamentos ? (
                      <div className="px-3.5 py-2 text-xs text-[#8A8D80]">
                        Carregando princípios táticos...
                      </div>
                    ) : opcoesComportamentosFiltradas.length === 0 ? (
                      <div className="px-3.5 py-2 text-xs text-[#8A8D80]">
                        {inputComportamento.trim()
                          ? "Nenhum princípio encontrado. Clique em Ok para cadastrar."
                          : "Nenhum princípio cadastrado. Digite acima e clique em Ok."}
                      </div>
                    ) : (
                      opcoesComportamentosFiltradas.map((opcao) => {
                        const selecionado = comportamentoSelecionado(opcao);
                        return (
                          <div
                            key={opcao}
                            onClick={() => toggleComportamento(opcao)}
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
                                toggleComportamento(item);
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
                onClick={
                  !somenteVisualizacao
                    ? () =>
                        setAbertoDropdown(
                          abertoDropdown === "atributos" ? null : "atributos",
                        )
                    : undefined
                }
                className={`flex min-h-[41px] items-center justify-between rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3 py-1.5 transition ${
                  somenteVisualizacao
                    ? "cursor-default opacity-85"
                    : "cursor-pointer hover:border-[#0E3A29]"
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

          {/* LINHA 5: Imagem da Atividade (Opcional - Cloudinary) */}
          <div className="space-y-2 border-t border-[#E4DFD2]/60 pt-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="campo-imagem-atividade"
                className="block text-xs font-medium text-[#10281E]"
              >
                Imagem da Atividade{" "}
                <span className="text-[#8A8D80]">(opcional)</span>
              </label>
              {!somenteVisualizacao && imagemPreviewUrl && (
                <button
                  type="button"
                  onClick={removerImagemSelecionada}
                  className="font-mono text-[11px] font-medium text-[#8A8D80] transition hover:text-[#10281E]"
                >
                  Remover imagem
                </button>
              )}
            </div>

            {!somenteVisualizacao && (
              <input
                ref={inputImagemRef}
                id="campo-imagem-atividade"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => selecionarImagem(e.target.files?.[0])}
                className="hidden"
              />
            )}

            {!imagemPreviewUrl ? (
              somenteVisualizacao ? (
                <p className="text-xs text-[#8A8D80]">
                  Nenhuma imagem anexada.
                </p>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => inputImagemRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      inputImagemRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setArrastandoImagem(true);
                  }}
                  onDragLeave={() => setArrastandoImagem(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setArrastandoImagem(false);
                    selecionarImagem(e.dataTransfer?.files?.[0]);
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition ${
                    arrastandoImagem
                      ? "border-[#0E3A29] bg-[#C6E96B]/15"
                      : "border-[#D8D4CA] bg-[#FAF9F5] hover:border-[#0E3A29]/60 hover:bg-[#F5F2EA]/60"
                  }`}
                >
                  <span className="text-xs font-semibold text-[#0E3A29]">
                    Clique para selecionar, arraste uma imagem ou cole (Ctrl+V)
                  </span>
                  <span className="mt-1 text-[11px] text-[#8A8D80]">
                    Formatos aceitos: JPEG, PNG ou WebP (máx. 5 MB)
                  </span>
                </div>
              )
            ) : (
              <div className="flex flex-col gap-3 rounded-xl border border-[#E4DFD2] bg-[#FAF9F5] p-3 sm:flex-row sm:items-center">
                <div className="aspect-video w-full max-w-[200px] shrink-0 overflow-hidden rounded-lg border border-[#E4DFD2] bg-white">
                  <img
                    src={imagemPreviewUrl}
                    alt="Preview da imagem da atividade"
                    className="h-full w-full object-cover"
                  />
                </div>
                {!somenteVisualizacao && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => inputImagemRef.current?.click()}
                      className="rounded-full border border-[#E4DFD2] bg-white px-3 py-1.5 text-xs font-medium text-[#10281E] transition hover:border-[#0E3A29] hover:bg-[#F5F2EA]"
                    >
                      Trocar imagem
                    </button>
                    <button
                      type="button"
                      onClick={removerImagemSelecionada}
                      className="rounded-full border border-[#E4DFD2] bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:border-red-300 hover:bg-red-50"
                    >
                      Remover
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* LINHA 6: Vídeo do YouTube (Opcional) */}
          <div className="space-y-2 border-t border-[#E4DFD2]/60 pt-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="campo-video-url"
                className="block text-xs font-medium text-[#10281E]"
              >
                Vídeo do YouTube <span className="text-[#8A8D80]">(opcional)</span>
              </label>
              {!somenteVisualizacao && videoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setVideoUrl("");
                    setErro("");
                  }}
                  className="font-mono text-[11px] font-medium text-[#8A8D80] transition hover:text-[#10281E]"
                >
                  Limpar vídeo
                </button>
              )}
            </div>

            <input
              id="campo-video-url"
              type="url"
              value={videoUrl}
              disabled={somenteVisualizacao}
              onChange={(e) => {
                setVideoUrl(e.target.value);
                setErro("");
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-xl border border-[#E4DFD2] bg-[#FFFFFF] px-3.5 py-2.5 text-xs text-[#10281E] outline-none transition placeholder:text-[#8A8D80]/70 focus:border-[#0E3A29] focus:ring-1 focus:ring-[#0E3A29] disabled:opacity-80"
            />

            <p className="text-[11px] text-[#8A8D80]">
              Vídeos <strong>Públicos</strong> ou{" "}
              <strong>Não listados (Unlisted)</strong> funcionam no player embutido.
            </p>

            {videoUrl.trim() && !previewVideo && (
              <p className="text-[11px] font-medium text-amber-700">
                URL do YouTube inválida. Use links watch, youtu.be, shorts ou embed.
              </p>
            )}

            {previewVideo && (
              <div className="overflow-hidden rounded-xl border border-[#E4DFD2] bg-[#FAF9F5] p-2.5">
                <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0E3A29]">
                  Preview do vídeo
                </p>
                <div className="aspect-video w-full max-w-sm overflow-hidden rounded-lg bg-black">
                  <iframe
                    src={`${previewVideo.embedUrl}?rel=0`}
                    title={nome.trim() || "Preview do vídeo da atividade"}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Rodapé Fixo */}
        <div className="flex shrink-0 items-center justify-end gap-4 border-t border-[#E4DFD2]/60 bg-[#FAF7F0]/60 px-7 py-4 rounded-b-2xl">
          {somenteVisualizacao ? (
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center justify-center rounded-full bg-[#0E3A29] px-6 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#10281E]"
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
                    ? isEditing
                      ? "Salvando..."
                      : "Criando..."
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
