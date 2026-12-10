import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0013_limites_dimensoes_atividades"),
    ]

    operations = [
        migrations.AlterField(
            model_name="atividadesessao",
            name="atividade_biblioteca",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="usos_em_sessoes",
                to="treinos.atividadebiblioteca",
            ),
        ),
    ]
