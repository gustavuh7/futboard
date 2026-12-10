import axios from "axios";

const TIMEOUT_PADRAO_MS = 65000;
const MAX_TENTATIVAS_COLD_START = 2;
const ATRASO_RETRY_PADRAO_MS = 2500;
const STATUS_TRANSITORIOS = new Set([502, 503, 504]);

const opcoes = {
  baseURL: import.meta.env?.VITE_API_BASE_URL || "http://localhost:8000/api",
  timeout: TIMEOUT_PADRAO_MS,
  headers: {
    "Content-Type": "application/json",
  },
};

function erroTransitorioServidor(erro) {
  if (!erro || erro.code === "ERR_CANCELED") return false;
  if (!erro.response) return Boolean(erro.isAxiosError);
  return STATUS_TRANSITORIOS.has(erro.response.status);
}

function aguardar(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function instalarRetryColdStart(instancia) {
  instancia.interceptors.response.use(undefined, async (erro) => {
    const config = erro?.config;
    if (!config || !erroTransitorioServidor(erro)) {
      throw erro;
    }

    const tentativas = config._tentativasColdStart || 0;
    const maxTentativas = config.maxTentativasColdStart ?? MAX_TENTATIVAS_COLD_START;
    if (tentativas >= maxTentativas) {
      throw erro;
    }

    config._tentativasColdStart = tentativas + 1;
    const atraso = config.retryDelayMs ?? instancia.defaults.retryDelayMs ?? ATRASO_RETRY_PADRAO_MS;
    await aguardar(atraso);
    return instancia.request(config);
  });
}

const api = axios.create(opcoes);
export const apiPublica = axios.create(opcoes);
instalarRetryColdStart(apiPublica);
instalarRetryColdStart(api);

export default api;
