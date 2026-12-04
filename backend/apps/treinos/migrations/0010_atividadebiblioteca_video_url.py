from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("treinos", "0009_momentojogo"),
    ]

    operations = [
        migrations.AddField(
            model_name="atividadebiblioteca",
            name="video_url",
            field=models.URLField(blank=True, default="", max_length=500),
        ),
    ]
