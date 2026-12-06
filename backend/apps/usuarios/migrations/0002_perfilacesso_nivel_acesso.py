from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("usuarios", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="perfilacesso",
            name="nivel_acesso",
            field=models.CharField(
                choices=[
                    ("EDITOR", "Edição completa"),
                    ("VISUALIZADOR", "Somente visualização"),
                ],
                default="EDITOR",
                max_length=16,
            ),
        ),
    ]
