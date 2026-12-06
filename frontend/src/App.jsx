import React, { useEffect, useState } from "react";
import AutenticacaoLayout from "./components/AutenticacaoLayout.jsx";
import { AuthProvider } from "./contexts/AuthContext.jsx";
import AtributosTecnicosPage from "./pages/AtributosTecnicosPage.jsx";
import BibliotecaPage from "./pages/BibliotecaPage.jsx";
import ComportamentosPage from "./pages/ComportamentosPage.jsx";
import CriarContaPage from "./pages/CriarContaPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import MacrociclosPage from "./pages/MacrociclosPage.jsx";
import MesociclosPage from "./pages/MesociclosPage.jsx";
import MicrociclosPage from "./pages/MicrociclosPage.jsx";
import SessoesPage from "./pages/SessoesPage.jsx";
import {
  observarFimDaAutenticacao,
  observarSomenteVisualizacao,
  obterMensagemErro,
  sair,
  verificarAutenticacao,
} from "./services/autenticacao.js";

const paginasInternas = {
  dashboard: DashboardPage,
  comportamentos: ComportamentosPage,
  "atributos-tecnicos": AtributosTecnicosPage,
  macrociclos: MacrociclosPage,
  mesociclos: MesociclosPage,
  microciclos: MicrociclosPage,
  sessoes: SessoesPage,
  biblioteca: BibliotecaPage,
};

export default function App() {
  const [pagina, setPagina] = useState("dashboard");
  const [contextoNavegacao, setContextoNavegacao] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const [verificando, setVerificando] = useState(true);
  const [aviso, setAviso] = useState(null);
  const [avisoSomenteVisualizacao, setAvisoSomenteVisualizacao] = useState("");

  useEffect(() => {
    let ativo = true;
    const cancelarObservacao = observarFimDaAutenticacao((mensagem) => {
      setUsuario(null);
      setAvisoSomenteVisualizacao("");
      setPagina("login");
      setAviso(mensagem ? { mensagem, erro: true } : null);
    });
    const cancelarVisualizacao = observarSomenteVisualizacao((mensagem) => {
      setUsuario((anterior) =>
        anterior
          ? {
              ...anterior,
              nivel_acesso: "VISUALIZADOR",
              pode_editar: false,
            }
          : anterior
      );
      setAvisoSomenteVisualizacao(mensagem);
    });

    verificarAutenticacao()
      .then((usuarioAtual) => {
        if (ativo) setUsuario(usuarioAtual);
      })
      .catch((erro) => {
        if (ativo && ![400, 401, 403].includes(erro.response?.status)) {
          setAviso({
            mensagem: obterMensagemErro(erro, "Não foi possível verificar seu acesso."),
            erro: true,
          });
        }
      })
      .finally(() => {
        if (ativo) setVerificando(false);
      });

    return () => {
      ativo = false;
      cancelarObservacao();
      cancelarVisualizacao();
    };
  }, []);

  async function selecionarPagina(destino, opcoes = null) {
    if (destino !== "sair") {
      setContextoNavegacao(opcoes);
      setPagina(destino);
      return;
    }
    try {
      await sair();
    } catch {
      setAviso({
        mensagem: "Você saiu deste navegador. Não foi possível confirmar o logout no servidor.",
        erro: true,
      });
    }
  }

  if (verificando) {
    return <AutenticacaoLayout titulo="Verificando acesso" />;
  }

  if (!usuario) {
    if (pagina === "criar-conta") {
      return (
        <CriarContaPage
          onSelectNav={setPagina}
          onCadastroConcluido={(mensagem) => {
            setAviso({ mensagem, erro: false });
            setPagina("login");
          }}
        />
      );
    }
    return (
      <LoginPage
        aviso={aviso}
        onSelectNav={setPagina}
        onAutenticado={(usuarioAtual) => {
          setUsuario(usuarioAtual);
          setAviso(null);
          setPagina("macrociclos");
        }}
      />
    );
  }

  const podeEditar = usuario?.pode_editar ?? true;
  const PaginaInterna = paginasInternas[pagina] ?? DashboardPage;
  return (
    <AuthProvider usuario={usuario} podeEditar={podeEditar}>
      {avisoSomenteVisualizacao && (
        <div
          role="alert"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-[#E4DFD2] bg-[#10281E] px-4 py-3 text-xs font-medium text-white shadow-xl"
        >
          <span>{avisoSomenteVisualizacao}</span>
          <button
            type="button"
            onClick={() => setAvisoSomenteVisualizacao("")}
            className="text-[#C6E96B] hover:underline"
          >
            Fechar
          </button>
        </div>
      )}
      <PaginaInterna
        onSelectNav={selecionarPagina}
        contextoNavegacao={contextoNavegacao}
        usuario={usuario}
        podeEditar={podeEditar}
      />
    </AuthProvider>
  );
}
