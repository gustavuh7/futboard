from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import PerfilAcesso

MENSAGENS_SITUACAO = {
    PerfilAcesso.Situacao.PENDENTE: "Seu cadastro ainda está aguardando aprovação do treinador.",
    PerfilAcesso.Situacao.RECUSADA: "Sua solicitação de acesso não foi aprovada.",
    PerfilAcesso.Situacao.REVOGADA: "Seu acesso ao FutBoard foi revogado.",
}


def motivo_acesso_negado(usuario):
    perfil = getattr(usuario, "perfil_acesso", None)
    if perfil is not None and perfil.situacao != PerfilAcesso.Situacao.APROVADA:
        return MENSAGENS_SITUACAO.get(perfil.situacao, "Sua conta não está autorizada.")
    if not usuario.is_active:
        return "Sua conta está desativada."
    if perfil is None and not usuario.is_superuser:
        return "Sua conta não está autorizada."
    return None


def exigir_acesso(usuario):
    motivo = motivo_acesso_negado(usuario)
    if motivo:
        raise PermissionDenied({"erro": motivo, "codigo": "acesso_revogado"})


def usuario_pode_editar(usuario):
    if getattr(usuario, "is_superuser", False):
        return True
    perfil = getattr(usuario, "perfil_acesso", None)
    if perfil is None:
        return False
    return perfil.nivel_acesso == PerfilAcesso.NivelAcesso.EDITOR


class IsAuthenticatedAndApproved(BasePermission):
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        exigir_acesso(request.user)
        if request.method not in SAFE_METHODS and not usuario_pode_editar(request.user):
            raise PermissionDenied(
                {
                    "erro": "Sua conta possui acesso apenas para visualização.",
                    "codigo": "somente_visualizacao",
                }
            )
        return True
