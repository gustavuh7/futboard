import unicodedata

from django.db import migrations, models

TIPOLOGIAS_PADRAO = (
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
)

FASES_JOGO_PADRAO = (
    "1ª Construção",
    "2ª Construção",
    "Criação",
    "Finalização",
    "Bola Parada",
)


def _normalizar(valor):
    texto = " ".join(str(valor or "").split())
    decomposto = unicodedata.normalize("NFD", texto)
    return "".join(c for c in decomposto if not unicodedata.combining(c)).casefold()


def popular_tipologias_e_fases(apps, schema_editor):
    alias = schema_editor.connection.alias
    TipologiaAtividade = apps.get_model("treinos", "TipologiaAtividade")
    FaseJogo = apps.get_model("treinos", "FaseJogo")

    tipologias = {}
    for nome in TIPOLOGIAS_PADRAO:
        chave = _normalizar(nome)
        tipologias.setdefault(chave, nome)

    fases = {}
    for nome in FASES_JOGO_PADRAO:
        chave = _normalizar(nome)
        fases.setdefault(chave, nome)

    for modelo in ("AtividadeBiblioteca", "AtividadeSessao"):
        Atividade = apps.get_model("treinos", modelo)
        for tip in Atividade.objects.using(alias).values_list("tipologia", flat=True):
            for parte in str(tip or "").split(","):
                texto = " ".join(parte.split())
                if texto:
                    chave = _normalizar(texto)
                    tipologias.setdefault(chave, texto[:100])

        for lista in Atividade.objects.using(alias).values_list("fases_jogo", flat=True):
            if not isinstance(lista, list):
                continue
            for item in lista:
                texto = " ".join(str(item or "").split())
                if texto:
                    chave = _normalizar(texto)
                    fases.setdefault(chave, texto[:100])

    TipologiaAtividade.objects.using(alias).bulk_create(
        [
            TipologiaAtividade(nome=nome, nome_normalizado=chave[:100])
            for chave, nome in sorted(tipologias.items())
        ],
        ignore_conflicts=True,
    )
    FaseJogo.objects.using(alias).bulk_create(
        [
            FaseJogo(nome=nome, nome_normalizado=chave[:100])
            for chave, nome in sorted(fases.items())
        ],
        ignore_conflicts=True,
    )


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0007_comportamentotatico_descricao"),
    ]

    operations = [
        migrations.CreateModel(
            name="TipologiaAtividade",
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
                        blank=True, editable=False, max_length=100, unique=True
                    ),
                ),
            ],
            options={
                "verbose_name": "tipologia de atividade",
                "verbose_name_plural": "tipologias de atividade",
                "ordering": ["nome"],
            },
        ),
        migrations.CreateModel(
            name="FaseJogo",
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
                        blank=True, editable=False, max_length=100, unique=True
                    ),
                ),
            ],
            options={
                "verbose_name": "fase do jogo",
                "verbose_name_plural": "fases do jogo",
                "ordering": ["nome"],
            },
        ),
        migrations.AlterField(
            model_name="atividadebiblioteca",
            name="tipologia",
            field=models.CharField(max_length=255),
        ),
        migrations.AlterField(
            model_name="atividadesessao",
            name="tipologia",
            field=models.CharField(max_length=255),
        ),
        migrations.RunPython(popular_tipologias_e_fases, migrations.RunPython.noop),
    ]
