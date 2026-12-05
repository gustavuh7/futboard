"""Serviço de validação, upload e remoção de imagens da Biblioteca no Cloudinary."""

import logging
import os

from django.core.exceptions import ValidationError

logger = logging.getLogger(__name__)

TAMANHO_MAXIMO_IMAGEM_BYTES = 5 * 1024 * 1024  # 5 MB
FORMATOS_IMAGEM_PERMITIDOS = frozenset({"JPEG", "PNG", "WEBP"})


def _garantir_cloudinary_configurado():
    if not os.environ.get("CLOUDINARY_URL", "").strip():
        raise ValidationError(
            "O armazenamento de imagens (CLOUDINARY_URL) não está configurado no servidor."
        )


def validar_imagem_upload(arquivo):
    """Valida tamanho máximo (5 MB) e formato real (JPEG, PNG, WebP) via Pillow."""
    if arquivo is None:
        raise ValidationError("Selecione uma imagem para enviar.")

    tamanho = getattr(arquivo, "size", None)
    if tamanho is not None and tamanho > TAMANHO_MAXIMO_IMAGEM_BYTES:
        raise ValidationError("A imagem deve ter no máximo 5 MB.")

    from PIL import Image, UnidentifiedImageError

    try:
        arquivo.seek(0)
        with Image.open(arquivo) as img:
            formato = (img.format or "").upper()
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError) as erro:
        raise ValidationError(
            "Arquivo inválido. Envie uma imagem JPEG, PNG ou WebP válida."
        ) from erro
    finally:
        try:
            arquivo.seek(0)
        except Exception:
            pass

    if formato not in FORMATOS_IMAGEM_PERMITIDOS:
        raise ValidationError(
            "Formato não permitido. Envie apenas imagens JPEG, PNG ou WebP."
        )


def enviar_imagem_biblioteca(arquivo):
    """Valida e envia uma imagem para o Cloudinary, retornando (secure_url, public_id)."""
    _garantir_cloudinary_configurado()
    validar_imagem_upload(arquivo)

    import cloudinary.uploader

    try:
        resultado = cloudinary.uploader.upload(
            arquivo,
            folder="futboard/biblioteca",
            resource_type="image",
            format="webp",
            transformation=[{"width": 1600, "crop": "limit", "quality": "auto"}],
        )
    except Exception as erro:
        logger.warning("Falha ao enviar imagem para o Cloudinary: %s", erro)
        raise ValidationError(
            "Não foi possível enviar a imagem para o armazenamento em nuvem."
        ) from erro

    secure_url = resultado.get("secure_url") or resultado.get("url") or ""
    public_id = resultado.get("public_id") or ""
    if not secure_url or not public_id:
        raise ValidationError(
            "Resposta inválida do armazenamento de imagens ao enviar o arquivo."
        )
    return secure_url, public_id


def remover_imagem_cloudinary(public_id):
    """Remove uma imagem do Cloudinary sem interromper o fluxo caso já não exista."""
    chave = (public_id or "").strip()
    if not chave or not os.environ.get("CLOUDINARY_URL", "").strip():
        return

    try:
        import cloudinary.uploader

        cloudinary.uploader.destroy(chave, resource_type="image")
    except Exception as erro:
        logger.warning("Falha ao remover imagem %s do Cloudinary: %s", chave, erro)
