from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0010_atividadebiblioteca_video_url"),
    ]

    operations = [
        migrations.AddField(
            model_name="atividadebiblioteca",
            name="imagem_public_id",
            field=models.CharField(blank=True, default="", max_length=255),
        ),
        migrations.AddField(
            model_name="atividadebiblioteca",
            name="imagem_url",
            field=models.URLField(blank=True, default="", max_length=500),
        ),
    ]
