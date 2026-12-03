from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0006_popular_atributos_tecnicos"),
    ]

    operations = [
        migrations.AddField(
            model_name="comportamentotatico",
            name="descricao",
            field=models.TextField(blank=True, default=""),
        ),
    ]
