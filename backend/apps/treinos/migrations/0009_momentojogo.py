import unicodedata

from django.db import migrations, models

MOMENTOS_JOGO_PADRAO = (
    "Ataque",
    "Defesa",
    "Trans Of",
    "Trans Def",
    "Bola Parada",
)


def _normalizar(valor):
    texto = " ".join(str(valor or "").split())
    decomposto = unicodedata.normalize("NFD", texto)
    return "".join(c for c in decomposto if not unicodedata.combining(c)).casefold()


def popular_momentos_jogo(apps, schema_editor):
    alias = schema_editor.connection.alias
    MomentoJogo = apps.get_model("treinos", "MomentoJogo")

    momentos = {}
    for nome in MOMENTOS_JOGO_PADRAO:
        chave = _normalizar(nome)
        momentos.setdefault(chave, nome)

    for modelo in ("AtividadeBiblioteca", "AtividadeSessao"):
        Atividade = apps.get_model("treinos", modelo)
        for lista in Atividade.objects.using(alias).values_list("momentos_jogo", flat=True):
            if not isinstance(lista, list):
                continue
            for item in lista:
                texto = " ".join(str(item or "").split())
                if texto:
                    chave = _normalizar(texto)
                    momentos.setdefault(chave, texto[:100])

    MomentoJogo.objects.using(alias).bulk_create(
        [
            MomentoJogo(nome=nome, nome_normalizado=chave[:100])
            for chave, nome in sorted(momentos.items())
        ],
        ignore_conflicts=True,
    )


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0008_tipologiaatividade_fasejogo"),
    ]

    operations = [
        migrations.CreateModel(
            name="MomentoJogo",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("nome", models.CharField(max_length=100)),
                (
                    "nome_normalizado",
                    models.CharField(
                        blank=True,
                        editable=False,
                        max_length=100,
                        unique=True,
                    ),
                ),
            ],
            options={
                "verbose_name": "momento do jogo",
                "verbose_name_plural": "momentos do jogo",
                "ordering": ["nome"],
            },
        ),
        migrations.RunPython(popular_momentos_jogo, migrations.RunPython.noop),
    ]
