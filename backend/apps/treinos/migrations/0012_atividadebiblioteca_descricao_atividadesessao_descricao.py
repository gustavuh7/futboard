from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0011_atividadebiblioteca_imagem"),
    ]

    operations = [
        migrations.AddField(
            model_name="atividadebiblioteca",
            name="descricao",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="atividadesessao",
            name="descricao",
            field=models.TextField(blank=True, default=""),
        ),
    ]
