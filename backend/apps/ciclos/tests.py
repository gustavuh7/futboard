"""Testes do módulo de Ciclos e da API de periodização."""

from datetime import date

from django.apps import apps
from django.core.exceptions import ValidationError
from django.test import SimpleTestCase, TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.exceptions import ValidationError as DRFValidationError

from apps.treinos.models import Sessao
from apps.usuarios.test_utils import UsuarioAprovadoMixin

from .models import Macrociclo, Mesociclo, Microciclo
from .serializers import MacrocicloSerializer, MicrocicloSerializer


class MacrocicloUnitTests(SimpleTestCase):
    """Testes unitários puros (em memória) da US01 / RF01 (Cadastrar macrociclo)."""

    def test_us01_unitario_representacao_str_macrociclo(self):
        """Valida unitariamente a formatação textual (__str__) do Macrociclo."""
        macro = Macrociclo(
            codigo="MC-01",
            nome="Temporada 2026.2 - Sub-17",
            data_inicio=date(2026, 8, 3),
            data_termino=date(2026, 12, 20),
        )
        self.assertEqual(str(macro), "MC-01 - Temporada 2026.2 - Sub-17")

    def test_us01_unitario_clean_aceita_datas_validas(self):
        """Valida unitariamente clean() do Macrociclo com datas válidas."""
        macro = Macrociclo(
            nome="Temporada 2026.2",
            data_inicio=date(2026, 8, 3),
            data_termino=date(2026, 12, 20),
        )
        macro.clean()

    def test_us01_unitario_clean_rejeita_data_termino_anterior_a_data_inicio(self):
        """Valida unitariamente que clean() falha se data_termino < data_inicio."""
        macro = Macrociclo(
            nome="Temporada Inválida",
            data_inicio=date(2026, 12, 20),
            data_termino=date(2026, 8, 3),
        )
        with self.assertRaises(ValidationError) as ctx:
            macro.clean()
        self.assertIn("data_termino", ctx.exception.message_dict)

    def test_us01_unitario_serializer_valida_payload_cadastro(self):
        """Valida unitariamente o MacrocicloSerializer com dados válidos."""
        serializer = MacrocicloSerializer(
            data={
                "nome": "Temporada 2026.2 - Sub-17",
                "data_inicio": "2026-08-03",
                "data_termino": "2026-12-20",
            }
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertEqual(serializer.validated_data["nome"], "Temporada 2026.2 - Sub-17")
        self.assertEqual(serializer.validated_data["data_inicio"], date(2026, 8, 3))
        self.assertEqual(serializer.validated_data["data_termino"], date(2026, 12, 20))

    def test_us01_unitario_serializer_rejeita_datas_invertidas_e_campos_ausentes(self):
        """Valida rejeições do MacrocicloSerializer para datas e campos obrigatórios."""
        s_datas = MacrocicloSerializer(
            data={
                "nome": "Temporada 2026",
                "data_inicio": "2026-12-20",
                "data_termino": "2026-08-03",
            }
        )
        self.assertFalse(s_datas.is_valid())
        self.assertIn("data_termino", s_datas.errors)

        s_vazio = MacrocicloSerializer(data={})
        self.assertFalse(s_vazio.is_valid())
        self.assertIn("nome", s_vazio.errors)
        self.assertIn("data_inicio", s_vazio.errors)
        self.assertIn("data_termino", s_vazio.errors)


class MicrocicloEdicaoUnitTests(SimpleTestCase):
    """Testes unitários puros (em memória) da US08 / RF08 (Editar microciclo)."""

    def _mesociclo_em_memoria(self, meso_id=10, nome="ME1 - Preparatório"):
        macro = Macrociclo(
            id=1,
            codigo="MC-01",
            nome="Temporada 2026.2",
            data_inicio=date(2026, 8, 1),
            data_termino=date(2026, 12, 20),
        )
        return Mesociclo(
            id=meso_id,
            macrociclo=macro,
            nome=nome,
            data_inicio=date(2026, 8, 1),
            data_termino=date(2026, 8, 31),
        )

    def _microciclo_em_memoria(self, meso=None):
        meso_pai = meso or self._mesociclo_em_memoria()
        return Microciclo(
            id=100,
            mesociclo=meso_pai,
            nome="Semana 1 - Aclimação",
            data_inicio=date(2026, 8, 2),
            data_termino=date(2026, 8, 8),
        )

    def test_us08_unitario_cenario1_edita_microciclo_preservando_vinculo_pai_e_sessao(self):
        """Cenário 1 / RN04: Edita microciclo mantendo mesociclo pai e sessão vinculada íntegros."""
        meso = self._mesociclo_em_memoria()
        microciclo = self._microciclo_em_memoria(meso)
        sessao = Sessao(
            id=200,
            microciclo=microciclo,
            sequencia=1,
            nome="Treino Tático 01",
            data=date(2026, 8, 5),
        )

        serializer = MicrocicloSerializer(
            instance=microciclo,
            data={
                "nome": "Semana 1 - Carga Intensa",
                "data_inicio": "2026-08-03",
                "data_termino": "2026-08-09",
            },
            partial=True,
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        self.assertEqual(serializer.validated_data["nome"], "Semana 1 - Carga Intensa")
        self.assertEqual(serializer.validated_data["data_inicio"], date(2026, 8, 3))
        self.assertEqual(serializer.validated_data["data_termino"], date(2026, 8, 9))

        microciclo.nome = serializer.validated_data["nome"]
        microciclo.data_inicio = serializer.validated_data["data_inicio"]
        microciclo.data_termino = serializer.validated_data["data_termino"]
        microciclo.clean()
        sessao.clean()

        self.assertEqual(microciclo.mesociclo_id, meso.id)
        self.assertEqual(sessao.microciclo_id, microciclo.id)
        self.assertEqual(str(microciclo), "Semana 1 - Carga Intensa (2026-08-03 - 2026-08-09)")

    def test_us08_unitario_rn04_impede_alterar_ou_desvincular_mesociclo_pai(self):
        """RN04: Impede trocar ou desvincular o mesociclo pai durante a edição."""
        meso_original = self._mesociclo_em_memoria(meso_id=10, nome="ME1 - Original")
        outro_meso = self._mesociclo_em_memoria(meso_id=11, nome="ME2 - Outro")
        microciclo = self._microciclo_em_memoria(meso_original)

        with self.assertRaises(DRFValidationError) as ctx:
            MicrocicloSerializer(instance=microciclo).validate({"mesociclo": outro_meso})
        self.assertIn("mesociclo", ctx.exception.detail)

        for valor_invalido in (None, ""):
            with self.subTest(mesociclo=valor_invalido):
                serializer = MicrocicloSerializer(
                    instance=microciclo,
                    data={"mesociclo": valor_invalido},
                    partial=True,
                )
                self.assertFalse(serializer.is_valid())
                self.assertIn("mesociclo", serializer.errors)

    def test_us08_unitario_rn04_rejeita_edicao_com_datas_fora_do_mesociclo_ou_invertidas(self):
        """RN04: Impede edição com datas fora do mesociclo pai ou término < início."""
        microciclo = self._microciclo_em_memoria()

        casos = [
            ("data_inicio", {"data_inicio": "2026-07-25"}),
            ("data_termino", {"data_termino": "2026-09-05"}),
            ("data_termino", {"data_inicio": "2026-08-10", "data_termino": "2026-08-03"}),
        ]
        for campo_erro, payload in casos:
            with self.subTest(payload=payload):
                serializer = MicrocicloSerializer(
                    instance=microciclo,
                    data=payload,
                    partial=True,
                )
                self.assertFalse(serializer.is_valid())
                self.assertIn(campo_erro, serializer.errors)

    def test_us08_unitario_rn04_valida_integridade_temporal_da_sessao_vinculada(self):
        """RN04: Garante validação da sessão atrelada frente ao intervalo do microciclo."""
        microciclo = self._microciclo_em_memoria()
        sessao = Sessao(
            id=201,
            microciclo=microciclo,
            sequencia=1,
            nome="Sessão de Campo",
            data=date(2026, 8, 5),
        )
        sessao.clean()

        microciclo.data_inicio = date(2026, 8, 6)
        with self.assertRaises(ValidationError) as ctx:
            sessao.clean()
        self.assertIn("data", ctx.exception.message_dict)

    def test_us08_unitario_rejeita_edicao_com_nome_vazio_ou_espacos(self):
        """Cenário 1: Impede salvar edição de microciclo com nome vazio ou em branco."""
        microciclo = self._microciclo_em_memoria()
        for nome_invalido in ("", "   "):
            with self.subTest(nome=nome_invalido):
                serializer = MicrocicloSerializer(
                    instance=microciclo,
                    data={"nome": nome_invalido},
                    partial=True,
                )
                self.assertFalse(serializer.is_valid())
                self.assertIn("nome", serializer.errors)


class CiclosInfraTests(TestCase):
    """Valida o registro da aplicação ciclos e os endpoints de infraestrutura da API."""

    def test_app_ciclos_registered(self):
        app_config = apps.get_app_config("ciclos")
        self.assertEqual(app_config.name, "apps.ciclos")

    def test_api_root_endpoint(self):
        response = self.client.get(reverse("api-root"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("endpoints", response.json())

    def test_api_health_endpoint(self):
        response = self.client.get(reverse("api-health"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json()["status"], "healthy")


class MacrocicloApiTests(UsuarioAprovadoMixin, TestCase):
    """Valida o cadastro, a edição e as regras de macrociclos."""

    list_url = "/api/ciclos/macrociclos/"

    def dados_validos(self):
        return {
            "nome": "Temporada 2026.2 - Sub-17",
            "data_inicio": "2026-08-03",
            "data_termino": "2026-12-20",
        }

    def test_cadastra_macrociclo_com_dados_validos(self):
        response = self.client.post(
            self.list_url,
            self.dados_validos(),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Macrociclo.objects.count(), 1)
        self.assertEqual(response.json()["codigo"], "MC-01")
        self.assertEqual(
            response.json()["nome"],
            "Temporada 2026.2 - Sub-17",
        )

    def test_edita_macrociclo_existente(self):
        macrociclo = Macrociclo.objects.create(**self.dados_validos())

        response = self.client.patch(
            f"{self.list_url}{macrociclo.id}/",
            {"nome": "Temporada 2026.2 atualizada"},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        macrociclo.refresh_from_db()
        self.assertEqual(macrociclo.nome, "Temporada 2026.2 atualizada")
        self.assertEqual(response.json()["codigo"], macrociclo.codigo)

    def test_rejeita_data_de_termino_anterior_a_data_de_inicio(self):
        dados = self.dados_validos()
        dados["data_inicio"] = "2026-12-20"
        dados["data_termino"] = "2026-08-03"

        response = self.client.post(
            self.list_url,
            dados,
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("data_termino", response.json())
        self.assertEqual(Macrociclo.objects.count(), 0)


class MesocicloApiTests(UsuarioAprovadoMixin, TestCase):
    list_url = "/api/ciclos/mesociclos/"

    def setUp(self):
        super().setUp()
        self.macrociclo = Macrociclo.objects.create(
            nome="Temporada 2026",
            data_inicio="2026-01-01",
            data_termino="2026-12-31",
        )

    def dados_validos(self):
        return {
            "macrociclo": self.macrociclo.id,
            "nome": "Preparação física",
            "data_inicio": "2026-02-01",
            "data_termino": "2026-03-31",
        }

    def test_cadastra_mesociclo_associado_ao_macrociclo(self):
        response = self.client.post(
            self.list_url,
            self.dados_validos(),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Mesociclo.objects.count(), 1)
        self.assertEqual(response.json()["macrociclo"], self.macrociclo.id)

    def test_edita_nome_sem_alterar_macrociclo(self):
        mesociclo = Mesociclo.objects.create(
            **{**self.dados_validos(), "macrociclo": self.macrociclo}
        )

        response = self.client.patch(
            f"{self.list_url}{mesociclo.id}/",
            {"nome": "Preparação física atualizada"},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        mesociclo.refresh_from_db()
        self.assertEqual(mesociclo.nome, "Preparação física atualizada")
        self.assertEqual(mesociclo.macrociclo_id, self.macrociclo.id)

    def test_rejeita_mesociclo_fora_do_macrociclo(self):
        dados = self.dados_validos()
        dados["data_termino"] = "2027-01-01"

        response = self.client.post(
            self.list_url,
            dados,
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("data_termino", response.json())


class MicrocicloApiTests(UsuarioAprovadoMixin, TestCase):
    list_url = "/api/ciclos/microciclos/"

    def setUp(self):
        super().setUp()
        self.macrociclo = Macrociclo.objects.create(
            nome="Temporada 2026",
            data_inicio="2026-01-01",
            data_termino="2026-12-31",
        )
        self.mesociclo = Mesociclo.objects.create(
            macrociclo=self.macrociclo,
            nome="Preparação Geral",
            data_inicio="2026-02-01",
            data_termino="2026-03-31",
        )

    def dados_validos(self):
        return {
            "mesociclo": self.mesociclo.id,
            "nome": "Semana 1 - Aclimação",
            "data_inicio": "2026-02-02",
            "data_termino": "2026-02-08",
        }

    def test_cadastra_microciclo_associado_ao_mesociclo(self):
        response = self.client.post(
            self.list_url,
            self.dados_validos(),
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Microciclo.objects.count(), 1)
        self.assertEqual(response.json()["mesociclo"], self.mesociclo.id)
        self.assertEqual(response.json()["nome"], "Semana 1 - Aclimação")

    def test_lista_microciclos(self):
        Microciclo.objects.create(**{**self.dados_validos(), "mesociclo": self.mesociclo})

        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.json()), 1)

    def test_edita_microciclo_sem_alterar_mesociclo(self):
        microciclo = Microciclo.objects.create(
            **{**self.dados_validos(), "mesociclo": self.mesociclo}
        )

        response = self.client.patch(
            f"{self.list_url}{microciclo.id}/",
            {"nome": "Semana 1 - Carga Intensa"},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        microciclo.refresh_from_db()
        self.assertEqual(microciclo.nome, "Semana 1 - Carga Intensa")
        self.assertEqual(microciclo.mesociclo_id, self.mesociclo.id)

    def test_rejeita_microciclo_fora_do_mesociclo(self):
        dados = self.dados_validos()
        dados["data_termino"] = "2026-04-05"  # Mesociclo termina em 2026-03-31

        response = self.client.post(
            self.list_url,
            dados,
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("data_termino", response.json())

    def test_rejeita_microciclo_com_data_termino_anterior_a_data_inicio(self):
        dados = self.dados_validos()
        dados["data_inicio"] = "2026-02-08"
        dados["data_termino"] = "2026-02-02"

        response = self.client.post(
            self.list_url,
            dados,
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("data_termino", response.json())

    def test_rejeita_alteracao_do_mesociclo_associado(self):
        outro_meso = Mesociclo.objects.create(
            macrociclo=self.macrociclo,
            nome="Outro Mesociclo",
            data_inicio="2026-04-01",
            data_termino="2026-04-30",
        )
        microciclo = Microciclo.objects.create(
            **{**self.dados_validos(), "mesociclo": self.mesociclo}
        )

        response = self.client.patch(
            f"{self.list_url}{microciclo.id}/",
            {"mesociclo": outro_meso.id},
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("mesociclo", response.json())

    def test_us08_api_cenario1_edita_microciclo_sem_desconectar_sessoes_vinculadas(self):
        """Cenário 1 / RN04 (API): Atualiza microciclo preservando sessões vinculadas."""
        microciclo = Microciclo.objects.create(
            **{**self.dados_validos(), "mesociclo": self.mesociclo}
        )
        sessao_1 = Sessao.objects.create(
            microciclo=microciclo,
            nome="Treino Técnico 01",
            data="2026-02-04",
        )
        sessao_2 = Sessao.objects.create(
            microciclo=microciclo,
            nome="Treino Tático 02",
            data="2026-02-06",
        )

        response = self.client.patch(
            f"{self.list_url}{microciclo.id}/",
            {
                "nome": "Semana 1 - Ajustada",
                "data_inicio": "2026-02-03",
                "data_termino": "2026-02-10",
            },
            content_type="application/json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        body = response.json()
        self.assertEqual(body["nome"], "Semana 1 - Ajustada")
        self.assertEqual(body["data_inicio"], "2026-02-03")
        self.assertEqual(body["data_termino"], "2026-02-10")

        microciclo.refresh_from_db()
        sessao_1.refresh_from_db()
        sessao_2.refresh_from_db()
        self.assertEqual(microciclo.mesociclo_id, self.mesociclo.id)
        self.assertEqual(microciclo.sessoes.count(), 2)
        self.assertEqual(sessao_1.microciclo_id, microciclo.id)
        self.assertEqual(sessao_2.microciclo_id, microciclo.id)
        self.assertEqual(sessao_1.sequencia, 1)
        self.assertEqual(sessao_2.sequencia, 2)
        sessao_1.full_clean()
        sessao_2.full_clean()

    def test_us08_api_rn04_impede_edicao_invalida_preservando_microciclo_e_sessao(self):
        """RN04 (API): Rejeita desvincular pai ou datas inválidas mantendo sessão intacta."""
        microciclo = Microciclo.objects.create(
            **{**self.dados_validos(), "mesociclo": self.mesociclo}
        )
        sessao = Sessao.objects.create(
            microciclo=microciclo,
            nome="Treino Preservado",
            data="2026-02-05",
        )

        casos = [
            ("mesociclo", {"mesociclo": None}),
            ("mesociclo", {"mesociclo": ""}),
            ("data_termino", {"data_inicio": "2026-02-10", "data_termino": "2026-02-02"}),
            ("data_termino", {"data_termino": "2026-04-10"}),
        ]

        for campo_erro, payload in casos:
            with self.subTest(payload=payload):
                response = self.client.patch(
                    f"{self.list_url}{microciclo.id}/",
                    payload,
                    content_type="application/json",
                )
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn(campo_erro, response.json())
                microciclo.refresh_from_db()
                sessao.refresh_from_db()
                self.assertEqual(microciclo.mesociclo_id, self.mesociclo.id)
                self.assertEqual(str(microciclo.data_termino), "2026-02-08")
                self.assertEqual(sessao.microciclo_id, microciclo.id)


class MacrocicloExclusaoAPITests(UsuarioAprovadoMixin, TestCase):
    """Testa a exclusão em cascata de macrociclo preservando a biblioteca."""

    def setUp(self):
        super().setUp()
        self.url_macrociclos = "/api/ciclos/macrociclos/"

    def test_editor_exclui_macrociclo_em_cascata_preservando_biblioteca_e_outro_macro(
        self,
    ):
        from apps.treinos.models import AtividadeBiblioteca, AtividadeSessao

        macro_alvo = Macrociclo.objects.create(
            nome="Temporada Alvo",
            data_inicio="2026-01-01",
            data_termino="2026-12-31",
        )
        meso_alvo = Mesociclo.objects.create(
            macrociclo=macro_alvo,
            nome="Meso Alvo",
            data_inicio="2026-02-01",
            data_termino="2026-03-31",
        )
        micro_alvo = Microciclo.objects.create(
            mesociclo=meso_alvo,
            nome="Micro Alvo",
            data_inicio="2026-02-01",
            data_termino="2026-02-07",
        )
        sessao_alvo = Sessao.objects.create(
            microciclo=micro_alvo,
            nome="Sessão Alvo",
            data="2026-02-02",
        )
        bib = AtividadeBiblioteca.objects.create(
            nome="Rondo 4x2 Biblioteca",
            tipologia="Rondo",
            tipo_ssp="Especial",
            imagem_url="https://res.cloudinary.com/demo/image/upload/rondo.webp",
            imagem_public_id="futboard/biblioteca/rondo",
        )
        atv_sessao_vinculada = AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=20,
            comportamentos=["MantPoss"],
        )
        atv_sessao_avulsa = AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=None,
            codigo="AV1",
            nome="Atividade Avulsa",
            tipologia="Situação",
            tipo_ssp="Dirigido",
            ordem=2,
            tempo=15,
        )

        # Outro macrociclo que não deve ser afetado
        macro_preservado = Macrociclo.objects.create(
            nome="Temporada Preservada",
            data_inicio="2027-01-01",
            data_termino="2027-12-31",
        )
        meso_preservado = Mesociclo.objects.create(
            macrociclo=macro_preservado,
            nome="Meso Preservado",
            data_inicio="2027-02-01",
            data_termino="2027-02-28",
        )
        micro_preservado = Microciclo.objects.create(
            mesociclo=meso_preservado,
            nome="Micro Preservado",
            data_inicio="2027-02-01",
            data_termino="2027-02-07",
        )
        sessao_preservada = Sessao.objects.create(
            microciclo=micro_preservado,
            nome="Sessão Preservada",
            data="2027-02-02",
        )
        atv_preservada = AtividadeSessao.objects.create(
            sessao=sessao_preservada,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=30,
        )

        resp_del = self.client.delete(f"{self.url_macrociclos}{macro_alvo.id}/")
        self.assertEqual(resp_del.status_code, status.HTTP_204_NO_CONTENT)

        # Toda a hierarquia do macrociclo alvo foi removida
        self.assertFalse(Macrociclo.objects.filter(pk=macro_alvo.id).exists())
        self.assertFalse(Mesociclo.objects.filter(pk=meso_alvo.id).exists())
        self.assertFalse(Microciclo.objects.filter(pk=micro_alvo.id).exists())
        self.assertFalse(Sessao.objects.filter(pk=sessao_alvo.id).exists())
        self.assertFalse(AtividadeSessao.objects.filter(pk=atv_sessao_vinculada.id).exists())
        self.assertFalse(AtividadeSessao.objects.filter(pk=atv_sessao_avulsa.id).exists())

        # Atividade da biblioteca e outro macrociclo permanecem intactos
        bib.refresh_from_db()
        self.assertEqual(bib.nome, "Rondo 4x2 Biblioteca")
        self.assertEqual(bib.imagem_public_id, "futboard/biblioteca/rondo")
        self.assertTrue(Macrociclo.objects.filter(pk=macro_preservado.id).exists())
        self.assertTrue(Mesociclo.objects.filter(pk=meso_preservado.id).exists())
        self.assertTrue(Microciclo.objects.filter(pk=micro_preservado.id).exists())
        self.assertTrue(Sessao.objects.filter(pk=sessao_preservada.id).exists())
        self.assertTrue(AtividadeSessao.objects.filter(pk=atv_preservada.id).exists())

        # Dashboard reflete imediatamente a remoção dos dados do macrociclo excluído
        resp_ind = self.client.get(f"/api/treinos/indicadores/?macrociclo={macro_alvo.id}")
        self.assertEqual(resp_ind.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_ind.json()["minutos_totais"], 0)
        self.assertEqual(resp_ind.json()["numero_sessoes"], 0)

        resp_ind_geral = self.client.get("/api/treinos/indicadores/")
        self.assertEqual(resp_ind_geral.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_ind_geral.json()["minutos_totais"], 30)
        self.assertEqual(resp_ind_geral.json()["numero_sessoes"], 1)

    def test_editor_exclui_macrociclo_vazio(self):
        macro_vazio = Macrociclo.objects.create(
            nome="Macro Vazio",
            data_inicio="2026-05-01",
            data_termino="2026-05-31",
        )
        resp = self.client.delete(f"{self.url_macrociclos}{macro_vazio.id}/")
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Macrociclo.objects.filter(pk=macro_vazio.id).exists())

    def test_visualizador_recebe_403_ao_tentar_excluir_macrociclo(self):
        from django.contrib.auth import get_user_model
        from rest_framework_simplejwt.tokens import AccessToken

        from apps.usuarios.models import PerfilAcesso

        viewer = get_user_model().objects.create_user(username="viewer-macro")
        PerfilAcesso.objects.create(
            usuario=viewer,
            nome_completo="Visualizador Macro",
            situacao=PerfilAcesso.Situacao.APROVADA,
            nivel_acesso=PerfilAcesso.NivelAcesso.VISUALIZADOR,
        )
        macro = Macrociclo.objects.create(
            nome="Macro Protegido",
            data_inicio="2026-06-01",
            data_termino="2026-06-30",
        )

        self.client.defaults["HTTP_AUTHORIZATION"] = f"Bearer {AccessToken.for_user(viewer)}"
        resp = self.client.delete(f"{self.url_macrociclos}{macro.id}/")

        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(resp.json()["codigo"], "somente_visualizacao")
        self.assertTrue(Macrociclo.objects.filter(pk=macro.id).exists())


class MesocicloExclusaoAPITests(UsuarioAprovadoMixin, TestCase):
    """Testa a exclusão em cascata de mesociclo preservando macrociclo e biblioteca."""

    def setUp(self):
        super().setUp()
        self.url_mesociclos = "/api/ciclos/mesociclos/"

    def test_editor_exclui_mesociclo_em_cascata_preservando_macrociclo_e_biblioteca(
        self,
    ):
        from apps.treinos.models import AtividadeBiblioteca, AtividadeSessao

        macro = Macrociclo.objects.create(
            nome="Temporada Pai",
            data_inicio="2026-01-01",
            data_termino="2026-12-31",
        )
        meso_alvo = Mesociclo.objects.create(
            macrociclo=macro,
            nome="Meso Alvo",
            data_inicio="2026-02-01",
            data_termino="2026-03-31",
        )
        meso_preservado = Mesociclo.objects.create(
            macrociclo=macro,
            nome="Meso Preservado",
            data_inicio="2026-04-01",
            data_termino="2026-05-31",
        )

        micro_alvo = Microciclo.objects.create(
            mesociclo=meso_alvo,
            nome="Micro Alvo",
            data_inicio="2026-02-01",
            data_termino="2026-02-07",
        )
        micro_preservado = Microciclo.objects.create(
            mesociclo=meso_preservado,
            nome="Micro Preservado",
            data_inicio="2026-04-01",
            data_termino="2026-04-07",
        )

        sessao_alvo = Sessao.objects.create(
            microciclo=micro_alvo,
            nome="Sessão Alvo",
            data="2026-02-02",
        )
        sessao_preservada = Sessao.objects.create(
            microciclo=micro_preservado,
            nome="Sessão Preservada",
            data="2026-04-02",
        )

        bib = AtividadeBiblioteca.objects.create(
            nome="Rondo 4x2 Biblioteca",
            tipologia="Rondo",
            tipo_ssp="Especial",
            imagem_url="https://res.cloudinary.com/demo/image/upload/rondo.webp",
            imagem_public_id="futboard/biblioteca/rondo",
        )
        atv_alvo_vinculada = AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=20,
        )
        atv_alvo_avulsa = AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=None,
            codigo="AV1",
            nome="Atividade Avulsa",
            tipologia="Situação",
            tipo_ssp="Dirigido",
            ordem=2,
            tempo=15,
        )
        atv_preservada = AtividadeSessao.objects.create(
            sessao=sessao_preservada,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=30,
        )

        resp_del = self.client.delete(f"{self.url_mesociclos}{meso_alvo.id}/")
        self.assertEqual(resp_del.status_code, status.HTTP_204_NO_CONTENT)

        # Toda a hierarquia do mesociclo alvo foi removida
        self.assertFalse(Mesociclo.objects.filter(pk=meso_alvo.id).exists())
        self.assertFalse(Microciclo.objects.filter(pk=micro_alvo.id).exists())
        self.assertFalse(Sessao.objects.filter(pk=sessao_alvo.id).exists())
        self.assertFalse(AtividadeSessao.objects.filter(pk=atv_alvo_vinculada.id).exists())
        self.assertFalse(AtividadeSessao.objects.filter(pk=atv_alvo_avulsa.id).exists())

        # Macrociclo pai, outro mesociclo e atividade da biblioteca permanecem intactos
        self.assertTrue(Macrociclo.objects.filter(pk=macro.id).exists())
        self.assertTrue(Mesociclo.objects.filter(pk=meso_preservado.id).exists())
        self.assertTrue(Microciclo.objects.filter(pk=micro_preservado.id).exists())
        self.assertTrue(Sessao.objects.filter(pk=sessao_preservada.id).exists())
        self.assertTrue(AtividadeSessao.objects.filter(pk=atv_preservada.id).exists())
        bib.refresh_from_db()
        self.assertEqual(bib.nome, "Rondo 4x2 Biblioteca")
        self.assertEqual(bib.imagem_public_id, "futboard/biblioteca/rondo")

        # Dashboard reflete imediatamente a remoção dos dados do mesociclo excluído
        resp_ind_meso = self.client.get(f"/api/treinos/indicadores/?mesociclo={meso_alvo.id}")
        self.assertEqual(resp_ind_meso.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_ind_meso.json()["minutos_totais"], 0)
        self.assertEqual(resp_ind_meso.json()["numero_sessoes"], 0)

        resp_ind_macro = self.client.get(f"/api/treinos/indicadores/?macrociclo={macro.id}")
        self.assertEqual(resp_ind_macro.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_ind_macro.json()["minutos_totais"], 30)
        self.assertEqual(resp_ind_macro.json()["numero_sessoes"], 1)

    def test_editor_exclui_mesociclo_vazio(self):
        macro = Macrociclo.objects.create(
            nome="Macro Pai",
            data_inicio="2026-01-01",
            data_termino="2026-12-31",
        )
        meso_vazio = Mesociclo.objects.create(
            macrociclo=macro,
            nome="Meso Vazio",
            data_inicio="2026-05-01",
            data_termino="2026-05-31",
        )
        resp = self.client.delete(f"{self.url_mesociclos}{meso_vazio.id}/")
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Mesociclo.objects.filter(pk=meso_vazio.id).exists())
        self.assertTrue(Macrociclo.objects.filter(pk=macro.id).exists())

    def test_visualizador_recebe_403_ao_tentar_excluir_mesociclo(self):
        from django.contrib.auth import get_user_model
        from rest_framework_simplejwt.tokens import AccessToken

        from apps.usuarios.models import PerfilAcesso

        viewer = get_user_model().objects.create_user(username="viewer-meso")
        PerfilAcesso.objects.create(
            usuario=viewer,
            nome_completo="Visualizador Meso",
            situacao=PerfilAcesso.Situacao.APROVADA,
            nivel_acesso=PerfilAcesso.NivelAcesso.VISUALIZADOR,
        )
        macro = Macrociclo.objects.create(
            nome="Macro Protegido",
            data_inicio="2026-06-01",
            data_termino="2026-06-30",
        )
        meso = Mesociclo.objects.create(
            macrociclo=macro,
            nome="Meso Protegido",
            data_inicio="2026-06-01",
            data_termino="2026-06-15",
        )

        self.client.defaults["HTTP_AUTHORIZATION"] = f"Bearer {AccessToken.for_user(viewer)}"
        resp = self.client.delete(f"{self.url_mesociclos}{meso.id}/")

        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(resp.json()["codigo"], "somente_visualizacao")
        self.assertTrue(Mesociclo.objects.filter(pk=meso.id).exists())


class MicrocicloExclusaoAPITests(UsuarioAprovadoMixin, TestCase):
    """Testa a exclusão em cascata de microciclo preservando mesociclo, macrociclo e biblioteca."""

    def setUp(self):
        super().setUp()
        self.url_microciclos = "/api/ciclos/microciclos/"

    def test_editor_exclui_microciclo_em_cascata_preservando_pais_e_biblioteca(
        self,
    ):
        from apps.treinos.models import AtividadeBiblioteca, AtividadeSessao

        macro = Macrociclo.objects.create(
            nome="Temporada Pai",
            data_inicio="2026-01-01",
            data_termino="2026-12-31",
        )
        meso = Mesociclo.objects.create(
            macrociclo=macro,
            nome="Meso Pai",
            data_inicio="2026-02-01",
            data_termino="2026-03-31",
        )
        micro_alvo = Microciclo.objects.create(
            mesociclo=meso,
            nome="Micro Alvo",
            data_inicio="2026-02-01",
            data_termino="2026-02-07",
        )
        micro_preservado = Microciclo.objects.create(
            mesociclo=meso,
            nome="Micro Preservado",
            data_inicio="2026-02-08",
            data_termino="2026-02-14",
        )

        sessao_alvo = Sessao.objects.create(
            microciclo=micro_alvo,
            nome="Sessão Alvo",
            data="2026-02-02",
        )
        sessao_preservada = Sessao.objects.create(
            microciclo=micro_preservado,
            nome="Sessão Preservada",
            data="2026-02-09",
        )

        bib = AtividadeBiblioteca.objects.create(
            nome="Rondo 4x2 Biblioteca",
            tipologia="Rondo",
            tipo_ssp="Especial",
            imagem_url="https://res.cloudinary.com/demo/image/upload/rondo.webp",
            imagem_public_id="futboard/biblioteca/rondo",
        )
        atv_alvo_vinculada = AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=20,
        )
        atv_alvo_avulsa = AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=None,
            codigo="AV1",
            nome="Atividade Avulsa",
            tipologia="Situação",
            tipo_ssp="Dirigido",
            ordem=2,
            tempo=15,
        )
        atv_preservada = AtividadeSessao.objects.create(
            sessao=sessao_preservada,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=30,
        )

        resp_del = self.client.delete(f"{self.url_microciclos}{micro_alvo.id}/")
        self.assertEqual(resp_del.status_code, status.HTTP_204_NO_CONTENT)

        # Toda a hierarquia do microciclo alvo foi removida
        self.assertFalse(Microciclo.objects.filter(pk=micro_alvo.id).exists())
        self.assertFalse(Sessao.objects.filter(pk=sessao_alvo.id).exists())
        self.assertFalse(
            AtividadeSessao.objects.filter(pk=atv_alvo_vinculada.id).exists()
        )
        self.assertFalse(AtividadeSessao.objects.filter(pk=atv_alvo_avulsa.id).exists())

        # Mesociclo pai, macrociclo, outro microciclo e atividade da biblioteca permanecem intactos
        self.assertTrue(Macrociclo.objects.filter(pk=macro.id).exists())
        self.assertTrue(Mesociclo.objects.filter(pk=meso.id).exists())
        self.assertTrue(Microciclo.objects.filter(pk=micro_preservado.id).exists())
        self.assertTrue(Sessao.objects.filter(pk=sessao_preservada.id).exists())
        self.assertTrue(AtividadeSessao.objects.filter(pk=atv_preservada.id).exists())
        bib.refresh_from_db()
        self.assertEqual(bib.nome, "Rondo 4x2 Biblioteca")
        self.assertEqual(bib.imagem_public_id, "futboard/biblioteca/rondo")

        # Dashboard reflete imediatamente a remoção dos dados do microciclo excluído
        resp_ind_micro = self.client.get(
            f"/api/treinos/indicadores/?microciclo={micro_alvo.id}"
        )
        self.assertEqual(resp_ind_micro.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_ind_micro.json()["minutos_totais_liquidos"], 0)
        self.assertEqual(resp_ind_micro.json()["numero_sessoes"], 0)

        resp_ind_macro = self.client.get(
            f"/api/treinos/indicadores/?macrociclo={macro.id}"
        )
        self.assertEqual(resp_ind_macro.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_ind_macro.json()["minutos_totais_liquidos"], 30)
        self.assertEqual(resp_ind_macro.json()["numero_sessoes"], 1)

    def test_editor_exclui_microciclo_vazio(self):
        macro = Macrociclo.objects.create(
            nome="Macro Pai",
            data_inicio="2026-01-01",
            data_termino="2026-12-31",
        )
        meso = Mesociclo.objects.create(
            macrociclo=macro,
            nome="Meso Pai",
            data_inicio="2026-05-01",
            data_termino="2026-05-31",
        )
        micro_vazio = Microciclo.objects.create(
            mesociclo=meso,
            nome="Micro Vazio",
            data_inicio="2026-05-01",
            data_termino="2026-05-07",
        )
        resp = self.client.delete(f"{self.url_microciclos}{micro_vazio.id}/")
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Microciclo.objects.filter(pk=micro_vazio.id).exists())
        self.assertTrue(Mesociclo.objects.filter(pk=meso.id).exists())
        self.assertTrue(Macrociclo.objects.filter(pk=macro.id).exists())

    def test_visualizador_recebe_403_ao_tentar_excluir_microciclo(self):
        from django.contrib.auth import get_user_model
        from rest_framework_simplejwt.tokens import AccessToken

        from apps.usuarios.models import PerfilAcesso

        viewer = get_user_model().objects.create_user(username="viewer-micro")
        PerfilAcesso.objects.create(
            usuario=viewer,
            nome_completo="Visualizador Micro",
            situacao=PerfilAcesso.Situacao.APROVADA,
            nivel_acesso=PerfilAcesso.NivelAcesso.VISUALIZADOR,
        )
        macro = Macrociclo.objects.create(
            nome="Macro Protegido",
            data_inicio="2026-06-01",
            data_termino="2026-06-30",
        )
        meso = Mesociclo.objects.create(
            macrociclo=macro,
            nome="Meso Protegido",
            data_inicio="2026-06-01",
            data_termino="2026-06-15",
        )
        micro = Microciclo.objects.create(
            mesociclo=meso,
            nome="Micro Protegido",
            data_inicio="2026-06-01",
            data_termino="2026-06-07",
        )

        self.client.defaults["HTTP_AUTHORIZATION"] = (
            f"Bearer {AccessToken.for_user(viewer)}"
        )
        resp = self.client.delete(f"{self.url_microciclos}{micro.id}/")

        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(resp.json()["codigo"], "somente_visualizacao")
        self.assertTrue(Microciclo.objects.filter(pk=micro.id).exists())
