import django.core.validators
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0012_atividadebiblioteca_descricao_atividadesessao_descricao"),
    ]

    operations = [
        migrations.AlterField(
            model_name="atividadebiblioteca",
            name="comprimento",
            field=models.FloatField(
                blank=True,
                null=True,
                validators=[django.core.validators.MaxValueValidator(500.0)],
            ),
        ),
        migrations.AlterField(
            model_name="atividadebiblioteca",
            name="largura",
            field=models.FloatField(
                blank=True,
                null=True,
                validators=[django.core.validators.MaxValueValidator(500.0)],
            ),
        ),
        migrations.AlterField(
            model_name="atividadebiblioteca",
            name="numero_jogadores",
            field=models.PositiveIntegerField(
                blank=True,
                null=True,
                validators=[django.core.validators.MaxValueValidator(200)],
            ),
        ),
        migrations.AlterField(
            model_name="atividadesessao",
            name="comprimento",
            field=models.FloatField(
                blank=True,
                null=True,
                validators=[django.core.validators.MaxValueValidator(500.0)],
            ),
        ),
        migrations.AlterField(
            model_name="atividadesessao",
            name="largura",
            field=models.FloatField(
                blank=True,
                null=True,
                validators=[django.core.validators.MaxValueValidator(500.0)],
            ),
        ),
        migrations.AlterField(
            model_name="atividadesessao",
            name="numero_jogadores",
            field=models.PositiveIntegerField(
                blank=True,
                null=True,
                validators=[django.core.validators.MaxValueValidator(200)],
            ),
        ),
        migrations.AlterField(
            model_name="atividadesessao",
            name="ordem",
            field=models.PositiveIntegerField(
                validators=[
                    django.core.validators.MinValueValidator(1),
                    django.core.validators.MaxValueValidator(500),
                ]
            ),
        ),
        migrations.AlterField(
            model_name="atividadesessao",
            name="tempo",
            field=models.PositiveIntegerField(
                validators=[
                    django.core.validators.MinValueValidator(1),
                    django.core.validators.MaxValueValidator(600),
                ]
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadebiblioteca",
            constraint=models.CheckConstraint(
                condition=models.Q(("comprimento__isnull", True))
                | (models.Q(("comprimento__gt", 0)) & models.Q(("comprimento__lte", 500.0))),
                name="ck_atividade_bib_comprimento_valido",
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadebiblioteca",
            constraint=models.CheckConstraint(
                condition=models.Q(("largura__isnull", True))
                | (models.Q(("largura__gt", 0)) & models.Q(("largura__lte", 500.0))),
                name="ck_atividade_bib_largura_valido",
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadebiblioteca",
            constraint=models.CheckConstraint(
                condition=models.Q(("numero_jogadores__isnull", True))
                | (
                    models.Q(("numero_jogadores__gte", 1))
                    & models.Q(("numero_jogadores__lte", 200))
                ),
                name="ck_atividade_bib_jogadores_valido",
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadesessao",
            constraint=models.CheckConstraint(
                condition=models.Q(("comprimento__isnull", True))
                | (models.Q(("comprimento__gt", 0)) & models.Q(("comprimento__lte", 500.0))),
                name="ck_atividade_sessao_comprimento_valido",
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadesessao",
            constraint=models.CheckConstraint(
                condition=models.Q(("largura__isnull", True))
                | (models.Q(("largura__gt", 0)) & models.Q(("largura__lte", 500.0))),
                name="ck_atividade_sessao_largura_valido",
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadesessao",
            constraint=models.CheckConstraint(
                condition=models.Q(("numero_jogadores__isnull", True))
                | (
                    models.Q(("numero_jogadores__gte", 1))
                    & models.Q(("numero_jogadores__lte", 200))
                ),
                name="ck_atividade_sessao_jogadores_valido",
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadesessao",
            constraint=models.CheckConstraint(
                condition=models.Q(("ordem__gte", 1)) & models.Q(("ordem__lte", 500)),
                name="ck_atividade_sessao_ordem_valido",
            ),
        ),
        migrations.AddConstraint(
            model_name="atividadesessao",
            constraint=models.CheckConstraint(
                condition=models.Q(("tempo__gte", 1)) & models.Q(("tempo__lte", 600)),
                name="ck_atividade_sessao_tempo_valido",
            ),
        ),
    ]
