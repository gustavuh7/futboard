/**
 * Núcleo compartilhado de geração de PDF em Canvas A4 (1240 x 1754 px / 150 DPI).
 * Fornece constantes visuais, gerenciador de paginação, primitivos de desenho,
 * empacotador binário %PDF-1.4 e download com limpeza de memória de bitmaps.
 */

export const PAGE_W = 1240;
export const PAGE_H = 1754;
export const MARGIN_X = 68;
export const CONTENT_W = PAGE_W - MARGIN_X * 2;
export const CONTENT_BOTTOM_LIMIT = PAGE_H - 92;

export const CORES = {
  fundoPagina: "#F4ECEA",
  fundoFolha: "#FAF6F5",
  fundoCard: "#FFFFFF",
  fundoDestaque: "#F5F2EA",
  verdeEscuro: "#10281E",
  verdeFloresta: "#0E3A29",
  verdeLima: "#C6E96B",
  cinzaOliva: "#8A8D80",
  bordaBege: "#E4DFD2",
  barraPadrao: "#D9D6CB",
  barraDestaque: "#0E3A29",
  barraSecundaria: "#264A38",
};

export const PALETA_GRAFICOS = [
  "#10281E",
  "#0E3A29",
  "#264A38",
  "#446B56",
  "#688B77",
  "#8A8D80",
  "#C6E96B",
  "#B2B4A8",
  "#5C6052",
  "#D6CEBE",
];

/**
 * Desenha um retângulo com cantos arredondados no contexto 2D do Canvas.
 */
export function desenharRetanguloArredondado(
  ctx,
  x,
  y,
  w,
  h,
  r,
  { fill, stroke, lineWidth = 1.5 } = {}
) {
  const raio = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + raio, y);
  ctx.arcTo(x + w, y, x + w, y + h, raio);
  ctx.arcTo(x + w, y + h, x, y + h, raio);
  ctx.arcTo(x, y + h, x, y, raio);
  ctx.arcTo(x, y, x + w, y, raio);
  ctx.closePath();

  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * Trunca texto caso ultrapasse a largura máxima em pixels no canvas.
 */
export function truncarTextoCanvas(ctx, texto, maxWidth) {
  const str = String(texto ?? "");
  if (!str) return "";
  if (ctx.measureText(str).width <= maxWidth) return str;

  let truncado = str;
  while (
    truncado.length > 1 &&
    ctx.measureText(`${truncado}...`).width > maxWidth
  ) {
    truncado = truncado.slice(0, -1);
  }
  return `${truncado}...`;
}

/**
 * Quebra um texto em múltiplas linhas para caber dentro da largura máxima em pixels.
 */
export function quebrarTextoCanvas(ctx, texto, maxWidth) {
  const str = String(texto ?? "").trim();
  if (!str) return [];

  const palavras = str.split(/\s+/);
  const linhas = [];
  let linhaAtual = "";

  for (const palavra of palavras) {
    const candidata = linhaAtual ? `${linhaAtual} ${palavra}` : palavra;
    if (ctx.measureText(candidata).width <= maxWidth) {
      linhaAtual = candidata;
    } else {
      if (linhaAtual) {
        linhas.push(linhaAtual);
        linhaAtual = palavra;
      } else {
        linhas.push(truncarTextoCanvas(ctx, palavra, maxWidth));
        linhaAtual = "";
      }
    }
  }

  if (linhaAtual) {
    linhas.push(linhaAtual);
  }

  return linhas;
}

/**
 * Cria um gerenciador de páginas Canvas A4 com controle de cursor vertical e rodapé.
 */
export function criarDocumentoCanvas(criarPaginaFn) {
  const paginas = [];
  let paginaAtual = null;

  const novaPagina = (ehPrimeiraPagina = false) => {
    const pagina = criarPaginaFn(ehPrimeiraPagina, paginas.length + 1);
    paginas.push(pagina);
    paginaAtual = pagina;
    return pagina;
  };

  novaPagina(true);

  const espacoRestante = () =>
    paginaAtual ? CONTENT_BOTTOM_LIMIT - paginaAtual.cursorY : 0;

  const garantirEspacoVertical = (alturaNecessaria) => {
    if (!paginaAtual || paginaAtual.cursorY + alturaNecessaria > CONTENT_BOTTOM_LIMIT) {
      novaPagina(false);
    }
    return paginaAtual;
  };

  const desenharRodapePaginas = (textoEsquerda = "FutBoard · Relatório") => {
    const totalPaginas = paginas.length;
    paginas.forEach(({ ctx }, idx) => {
      const footerY = PAGE_H - 64;

      ctx.strokeStyle = CORES.bordaBege;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, footerY - 14);
      ctx.lineTo(PAGE_W - MARGIN_X, footerY - 14);
      ctx.stroke();

      ctx.fillStyle = CORES.cinzaOliva;
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(textoEsquerda, MARGIN_X, footerY + 4);

      ctx.textAlign = "right";
      ctx.fillText(
        `Página ${idx + 1} de ${totalPaginas}`,
        PAGE_W - MARGIN_X,
        footerY + 4
      );
    });
  };

  return {
    paginas,
    get paginaAtual() {
      return paginaAtual;
    },
    novaPagina,
    espacoRestante,
    garantirEspacoVertical,
    desenharRodapePaginas,
    obterCanvases: () => paginas.map((p) => p.canvas),
  };
}

function dataUrlParaUint8Array(dataUrl) {
  const base64 = dataUrl.split(",")[1] || "";
  const stringBinaria = window.atob(base64);
  const len = stringBinaria.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = stringBinaria.charCodeAt(i);
  }
  return bytes;
}

/**
 * Monta um arquivo binário %PDF-1.4 válido a partir de uma lista de páginas Canvas A4.
 */
export function construirBlobPdfDeCanvases(canvases = []) {
  const encoder = new TextEncoder();
  const partes = [];
  let offsetAtual = 0;

  const adicionarTexto = (str) => {
    const bytes = encoder.encode(str);
    partes.push(bytes);
    offsetAtual += bytes.length;
  };

  const adicionarBytes = (bytes) => {
    partes.push(bytes);
    offsetAtual += bytes.length;
  };

  adicionarTexto("%PDF-1.4\n");
  adicionarBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const numPaginas = canvases.length;
  const totalObjetos = 2 + numPaginas * 3;
  const offsets = new Array(totalObjetos + 1).fill(0);

  offsets[1] = offsetAtual;
  adicionarTexto("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  const kidsRefs = canvases.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  offsets[2] = offsetAtual;
  adicionarTexto(
    `2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${numPaginas} >>\nendobj\n`
  );

  const pdfPageW = "595.28";
  const pdfPageH = "841.89";

  canvases.forEach((canvas, i) => {
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imageObjId = 5 + i * 3;

    const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.94);
    const jpegBytes = dataUrlParaUint8Array(jpegDataUrl);

    offsets[pageObjId] = offsetAtual;
    adicionarTexto(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfPageW} ${pdfPageH}] /Resources << /XObject << /Im${i} ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    const comandoStream = `q\n${pdfPageW} 0 0 ${pdfPageH} 0 0 cm\n/Im${i} Do\nQ\n`;
    const comandoBytes = encoder.encode(comandoStream);
    offsets[contentObjId] = offsetAtual;
    adicionarTexto(
      `${contentObjId} 0 obj\n<< /Length ${comandoBytes.length} >>\nstream\n`
    );
    adicionarBytes(comandoBytes);
    adicionarTexto("\nendstream\nendobj\n");

    offsets[imageObjId] = offsetAtual;
    adicionarTexto(
      `${imageObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    adicionarBytes(jpegBytes);
    adicionarTexto("\nendstream\nendobj\n");
  });

  const xrefOffset = offsetAtual;
  adicionarTexto(`xref\n0 ${totalObjetos + 1}\n`);
  adicionarTexto("0000000000 65535 f \n");
  for (let objId = 1; objId <= totalObjetos; objId++) {
    const offsetStr = String(offsets[objId]).padStart(10, "0");
    adicionarTexto(`${offsetStr} 00000 n \n`);
  }

  adicionarTexto(
    `trailer\n<< /Size ${totalObjetos + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return new Blob(partes, { type: "application/pdf" });
}

/**
 * Libera memória de bitmap dos canvases após gerar o Blob PDF.
 */
export function limparCanvases(canvases = []) {
  canvases.forEach((canvas) => {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  });
}

/**
 * Inicia o download de um Blob PDF no navegador.
 */
export function baixarBlobPdf(blob, nomeArquivo) {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 5000);
}
