"""Views da API de ciclos de periodização."""

from django.db import transaction
from rest_framework import generics

from apps.treinos.models import AtividadeSessao, Sessao

from .models import Macrociclo, Mesociclo, Microciclo
from .serializers import (
    MacrocicloSerializer,
    MesocicloSerializer,
    MicrocicloSerializer,
)


class MacrocicloListCreateView(generics.ListCreateAPIView):
    """Lista macrociclos e permite cadastrar um novo macrociclo."""

    queryset = Macrociclo.objects.all()
    serializer_class = MacrocicloSerializer


class MacrocicloDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Consulta, edita e exclui em cascata um macrociclo existente."""

    queryset = Macrociclo.objects.all()
    serializer_class = MacrocicloSerializer

    def perform_destroy(self, instance):
        """Exclui de baixo para cima preservando atividades da biblioteca."""
        with transaction.atomic():
            AtividadeSessao.objects.filter(
                sessao__microciclo__mesociclo__macrociclo=instance
            ).delete()
            Sessao.objects.filter(microciclo__mesociclo__macrociclo=instance).delete()
            Microciclo.objects.filter(mesociclo__macrociclo=instance).delete()
            Mesociclo.objects.filter(macrociclo=instance).delete()
            instance.delete()


class MesocicloListCreateView(generics.ListCreateAPIView):
    """Lista mesociclos e permite cadastrar um novo mesociclo."""

    queryset = Mesociclo.objects.select_related("macrociclo").all()
    serializer_class = MesocicloSerializer


class MesocicloDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Consulta, edita e exclui em cascata um mesociclo existente."""

    queryset = Mesociclo.objects.select_related("macrociclo").all()
    serializer_class = MesocicloSerializer

    def perform_destroy(self, instance):
        """Exclui de baixo para cima preservando macrociclo pai e biblioteca."""
        with transaction.atomic():
            AtividadeSessao.objects.filter(sessao__microciclo__mesociclo=instance).delete()
            Sessao.objects.filter(microciclo__mesociclo=instance).delete()
            Microciclo.objects.filter(mesociclo=instance).delete()
            instance.delete()


class MicrocicloListCreateView(generics.ListCreateAPIView):
    """Lista microciclos e permite cadastrar um novo microciclo."""

    queryset = Microciclo.objects.select_related("mesociclo__macrociclo").all()
    serializer_class = MicrocicloSerializer


class MicrocicloDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Consulta, edita e exclui em cascata um microciclo existente."""

    queryset = Microciclo.objects.select_related("mesociclo__macrociclo").all()
    serializer_class = MicrocicloSerializer

    def perform_destroy(self, instance):
        """Exclui de baixo para cima preservando mesociclo, macrociclo e biblioteca."""
        with transaction.atomic():
            AtividadeSessao.objects.filter(sessao__microciclo=instance).delete()
            Sessao.objects.filter(microciclo=instance).delete()
            instance.delete()
