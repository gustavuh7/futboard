"""Utilitários para validação, normalização e extração segura de vídeos do YouTube."""

import re
from urllib.parse import parse_qs, urlparse

from django.core.exceptions import ValidationError

DOMINIOS_YOUTUBE_PERMITIDOS = frozenset(
    {
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "youtu.be",
        "www.youtube-nocookie.com",
    }
)

VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")


def extrair_video_id_youtube(url):
    """Extrai o ID de 11 caracteres de uma URL oficial do YouTube, ou None se inválida."""
    url_limpa = (url or "").strip()
    if not url_limpa:
        return ""

    try:
        parsed = urlparse(url_limpa)
    except ValueError:
        return None

    if parsed.scheme not in ("http", "https"):
        return None

    host = (parsed.hostname or "").lower()
    if host not in DOMINIOS_YOUTUBE_PERMITIDOS:
        return None

    partes = [p for p in parsed.path.split("/") if p]
    video_id = None

    if host == "youtu.be":
        if partes:
            video_id = partes[0]
    else:
        if partes == ["watch"]:
            qs = parse_qs(parsed.query)
            valores = qs.get("v")
            if valores:
                video_id = valores[0]
        elif len(partes) >= 2 and partes[0] in ("shorts", "embed"):
            video_id = partes[1]

    if not video_id or not VIDEO_ID_RE.fullmatch(video_id):
        return None

    return video_id


def normalizar_url_youtube(url):
    """Valida e normaliza uma URL do YouTube para https://www.youtube.com/watch?v=<ID>."""
    url_limpa = (url or "").strip()
    if not url_limpa:
        return ""

    video_id = extrair_video_id_youtube(url_limpa)
    if not video_id:
        raise ValidationError(
            "Informe uma URL válida do YouTube (watch, youtu.be, shorts ou embed)."
        )

    return f"https://www.youtube.com/watch?v={video_id}"


def obter_video_embed_url(url):
    """Retorna a URL de embed youtube-nocookie a partir do ID validado."""
    video_id = extrair_video_id_youtube(url)
    if not video_id:
        return ""
    return f"https://www.youtube-nocookie.com/embed/{video_id}"


def obter_video_thumbnail_url(url):
    """Retorna a URL da thumbnail oficial do YouTube a partir do ID validado."""
    video_id = extrair_video_id_youtube(url)
    if not video_id:
        return ""
    return f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg"
