from types import SimpleNamespace

from django.test import SimpleTestCase
from django.urls import reverse
from rest_framework.test import APIClient, APITestCase

from apps.ciclos.models import Macrociclo, Mesociclo, Microciclo
from apps.usuarios.models import PerfilAcesso
from apps.usuarios.test_utils import UsuarioAprovadoMixin

from .analise_comparativa import TempoPeriodo, _normalizar_filtros, _tempos_por_sessao
from .models import AtividadeSessao, Sessao


class AnaliseComparativaTreinoUnitTests(SimpleTestCase):
    def test_normalizacao_direta_aceita_sigla_com_espacos(self):
        esperado = {"tipologia": "jogo condicionante"}
        for tipologia in ("JC", "jc", " JC ", "Jogo Condicionante"):
            with self.subTest(tipologia=tipologia):
                self.assertEqual(_normalizar_filtros({"tipologia": tipologia}), esperado)

    def test_sem_denominador_percentual_e_neutro(self):
        self.assertEqual(
            TempoPeriodo().para_grafico(),
            {
                "minutos_totais_liquidos": 0,
                "minutos_filtrados": 0,
                "percentual_tempo": 0.0,
                "sem_dados": True,
            },
        )

    def test_mesma_ordem_em_sessoes_diferentes_nao_e_simultanea(self):
        registros = [
            SimpleNamespace(sessao_id=1, ordem=1, tempo=12, codigo="JC1"),
            SimpleNamespace(sessao_id=1, ordem=1, tempo=20, codigo="JC1"),
            SimpleNamespace(sessao_id=2, ordem=1, tempo=15, codigo="JC1"),
        ]

        tempos, execucoes, distintas = _tempos_por_sessao(registros, {})

        self.assertEqual((tempos[1].liquido, tempos[2].liquido), (20, 15))
        self.assertEqual((execucoes, distintas), (2, 1))


class AnaliseComparativaTreinoApiTests(UsuarioAprovadoMixin, APITestCase):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.macro = Macrociclo.objects.create(
            nome="Temporada 2026/27", data_inicio="2026-11-20", data_termino="2027-02-05"
        )
        cls.meso1 = cls.criar_meso(cls.macro, "Transição", "2026-12-01", "2027-01-15")
        cls.meso2 = cls.criar_meso(cls.macro, "Desenvolvimento", "2027-01-16", "2027-02-01")
        cls.meso_vazio = cls.criar_meso(cls.macro, "Encerramento", "2027-02-02", "2027-02-05")
        cls.micro1 = cls.criar_micro(cls.meso1, "Dezembro", "2026-12-12", "2026-12-18")
        cls.micro2 = cls.criar_micro(cls.meso1, "Janeiro", "2027-01-02", "2027-01-08")
        cls.micro3 = cls.criar_micro(cls.meso2, "Semana 3", "2027-01-16", "2027-01-22")
        cls.micro_vazio = cls.criar_micro(
            cls.meso_vazio, "Semana final", "2027-02-02", "2027-02-05"
        )

        cls.sessao1 = cls.criar_sessao(cls.micro1, "Treino de dezembro", "2026-12-14")
        cls.sessao2 = cls.criar_sessao(cls.micro2, "Treino de janeiro", "2027-01-03")
        cls.sessao_vazia = cls.criar_sessao(cls.micro2, "Sessão sem atividades", "2027-01-04")
        cls.sessao3 = cls.criar_sessao(cls.micro3, "Treino de desenvolvimento", "2027-01-20")
        cls.criar_atividade(
            cls.sessao1,
            1,
            12,
            "JC1",
            10,
            ["Ataque", "Defesa"],
            ["1ª Construção", "Criação"],
            ["Passe Ruptura", "Pressão Alta"],
        )
        cls.criar_atividade(
            cls.sessao1, 1, 20, "JC1", 30, ["Ataque"], ["Finalização"], ["Passe Ruptura"]
        )
        cls.criar_atividade(
            cls.sessao1, 2, 15, "RD1", 50, ["Defesa"], ["Bola Parada"], ["Contenção"]
        )
        cls.criar_atividade(
            cls.sessao2, 1, 20, "JC1", 30, ["Ataque"], ["Criação"], ["Pressão Alta"]
        )
        cls.criar_atividade(cls.sessao3, 1, 40, "RD1", 10, ["Ataque"])

        cls.outra_macro = Macrociclo.objects.create(
            nome="Outra temporada", data_inicio="2026-12-01", data_termino="2026-12-31"
        )
        meso = cls.criar_meso(cls.outra_macro, "Outro meso", "2026-12-01", "2026-12-31")
        micro = cls.criar_micro(meso, "Outro micro", "2026-12-12", "2026-12-18")
        sessao = cls.criar_sessao(micro, "Outro treino", "2026-12-14")
        cls.criar_atividade(sessao, 1, 60, "RD1", 10, ["Ataque"])

    @staticmethod
    def criar_meso(macro, nome, inicio, fim):
        return Mesociclo.objects.create(
            macrociclo=macro, nome=nome, data_inicio=inicio, data_termino=fim
        )

    @staticmethod
    def criar_micro(meso, nome, inicio, fim):
        return Microciclo.objects.create(
            mesociclo=meso, nome=nome, data_inicio=inicio, data_termino=fim
        )

    @staticmethod
    def criar_sessao(micro, nome, data):
        return Sessao.objects.create(microciclo=micro, nome=nome, data=data)

    @staticmethod
    def criar_atividade(
        sessao,
        ordem,
        tempo,
        codigo,
        comprimento,
        momentos=(),
        fases=(),
        principios=(),
        atributos=(),
    ):
        return AtividadeSessao.objects.create(
            sessao=sessao,
            ordem=ordem,
            tempo=tempo,
            codigo=codigo,
            nome="Exercício de treino",
            tipologia="JC" if codigo.startswith("JC") else "RD",
            tipo_ssp="Dirigido",
            orientacao="Aplicação",
            comprimento=comprimento,
            largura=50,
            numero_jogadores=10,
            momentos_jogo=list(momentos),
            fases_jogo=list(fases),
            comportamentos=list(principios),
            atributos_tecnicos=list(atributos),
        )

    def setUp(self):
        super().setUp()
        self.url = reverse("treinos:analise-comparativa-treino")

    def consultar(self, **filtros):
        resposta = self.client.get(self.url, {"macrociclo": self.macro.pk} | filtros)
        self.assertEqual(resposta.status_code, 200)
        return resposta.json()

    def test_agrupa_mesociclos_e_microciclos_com_periodos_vazios(self):
        comparativos = self.consultar()["comparativos"]

        for grupo, periodos in (
            ("mesociclos", [(self.meso1, 55), (self.meso2, 40), (self.meso_vazio, 0)]),
            (
                "microciclos",
                [(self.micro1, 35), (self.micro2, 20), (self.micro3, 40), (self.micro_vazio, 0)],
            ),
        ):
            with self.subTest(grupo=grupo):
                self.assertEqual(
                    [(item["id"], item["minutos_totais_liquidos"]) for item in comparativos[grupo]],
                    [(periodo.pk, minutos) for periodo, minutos in periodos],
                )
                self.assertTrue(comparativos[grupo][-1]["sem_dados"])

    def test_meses_seguem_data_da_sessao_e_ano_mes_no_intervalo_da_temporada(self):
        meses = self.consultar()["comparativos"]["meses"]

        self.assertEqual(
            [(mes["id"], mes["minutos_filtrados"], mes["sem_dados"]) for mes in meses],
            [
                ("2026-11", 0, True),
                ("2026-12", 35, False),
                ("2027-01", 60, False),
                ("2027-02", 0, True),
            ],
        )
        self.assertEqual(
            (meses[2]["nome"], meses[2]["ano"], meses[2]["mes"]), ("Janeiro/2027", 2027, 1)
        )

    def test_sessoes_preservam_identidade_hierarquia_e_sequencias_repetidas(self):
        sessoes = self.consultar()["comparativos"]["sessoes"]

        self.assertEqual(
            [sessao["id"] for sessao in sessoes],
            [self.sessao1.pk, self.sessao2.pk, self.sessao_vazia.pk, self.sessao3.pk],
        )
        self.assertEqual((sessoes[0]["sequencia"], sessoes[1]["sequencia"]), (1, 1))
        self.assertEqual(sessoes[1]["data"], "2027-01-03")
        self.assertEqual(sessoes[1]["microciclo_id"], self.micro2.pk)
        self.assertEqual(sessoes[1]["mesociclo_id"], self.meso1.pk)
        self.assertTrue(sessoes[2]["sem_dados"])

    def test_minutos_e_percentual_usam_liquido_sem_filtro_e_referencia_individual_com_filtro(self):
        completos = self.consultar()["comparativos"]["sessoes"]
        filtrados = self.consultar(tipologia="jc")["comparativos"]["sessoes"]

        self.assertEqual(completos[0]["minutos_filtrados"], 35)
        self.assertEqual(completos[0]["percentual_tempo"], 100.0)
        self.assertEqual(
            (filtrados[0]["minutos_filtrados"], filtrados[0]["percentual_tempo"]), (32, 91.43)
        )
        self.assertEqual(
            (filtrados[1]["minutos_filtrados"], filtrados[1]["percentual_tempo"]), (20, 100.0)
        )
        self.assertEqual(
            (filtrados[3]["minutos_totais_liquidos"], filtrados[3]["minutos_filtrados"]), (40, 0)
        )
        self.assertTrue(filtrados[3]["sem_dados"])

    def test_atividades_simultaneas_podem_ultrapassar_cem_por_cento_com_filtro(self):
        for minutos in (12, 20):
            self.criar_atividade(self.sessao_vazia, 1, minutos, "JC1", 30)

        sessao = self.consultar(tipologia="JC")["comparativos"]["sessoes"][2]

        self.assertEqual(sessao["id"], self.sessao_vazia.pk)
        self.assertEqual(sessao["minutos_totais_liquidos"], 20)
        self.assertEqual(sessao["minutos_filtrados"], 32)
        self.assertEqual(sessao["percentual_tempo"], 160.0)

    def test_filtros_unitarios_e_normalizacao_por_item_completo(self):
        for filtros, minutos in (
            ({"tipologia": " JÓGO condicionante "}, 52),
            ({"dimensao_espaco": "medio"}, 40),
            ({"dimensao_espaco": "Grande"}, 15),
            ({"momento_jogo": "Defesa"}, 27),
            ({"fase_jogo": "CRIAÇÃO"}, 32),
            ({"principio_tatico": " pressao   alta "}, 32),
            ({"comportamento": "Passe Ruptura"}, 32),
            ({"momento_jogo": "Ata"}, 0),
            ({"fase_jogo": "Cria"}, 0),
            ({"principio_tatico": "Passe"}, 0),
        ):
            with self.subTest(filtros=filtros):
                self.assertEqual(
                    self.consultar(**filtros)["indicadores"]["minutos_filtrados"], minutos
                )

    def test_alias_de_principio_e_o_mesmo_filtro(self):
        self.assertEqual(
            self.consultar(principio_tatico="Pressão Alta"),
            self.consultar(principio_tatico="Pressão Alta", comportamento="pressao alta"),
        )
        resposta = self.client.get(
            self.url,
            {
                "macrociclo": self.macro.pk,
                "principio_tatico": "Pressão Alta",
                "comportamento": "Contenção",
            },
        )
        self.assertEqual(resposta.status_code, 400)
        self.assertIn("principio_tatico", resposta.json())

    def test_filtros_combinados_e_limpeza_atualizam_os_quatro_grupos_e_indicadores(self):
        dados = self.consultar(tipologia="JC", dimensao_espaco="medio", momento_jogo="Ataque")
        self.assertEqual(
            dados["indicadores"],
            {
                "numero_sessoes": 2,
                "minutos_totais_liquidos": 95,
                "minutos_filtrados": 40,
                "numero_execucoes": 2,
                "atividades_distintas": 1,
                "variabilidade": 50.0,
            },
        )
        for itens in dados["comparativos"].values():
            self.assertEqual(sum(item["minutos_filtrados"] for item in itens), 40)

        completos = self.consultar(tipologia="", dimensao_espaco="", momento_jogo="")
        self.assertEqual(completos, self.consultar())
        self.assertEqual(
            completos["indicadores"],
            {
                "numero_sessoes": 3,
                "minutos_totais_liquidos": 95,
                "minutos_filtrados": 95,
                "numero_execucoes": 4,
                "atividades_distintas": 2,
                "variabilidade": 50.0,
            },
        )

    def test_sem_correspondencia_preserva_periodos_e_tempo_de_referencia(self):
        dados = self.consultar(tipologia="JC", dimensao_espaco="Grande")

        self.assertTrue(dados["estado_vazio"])
        self.assertTrue(dados["mensagem"])
        self.assertEqual(
            dados["indicadores"],
            {
                "numero_sessoes": 0,
                "minutos_totais_liquidos": 95,
                "minutos_filtrados": 0,
                "numero_execucoes": 0,
                "atividades_distintas": 0,
                "variabilidade": 0.0,
            },
        )
        for itens in dados["comparativos"].values():
            self.assertTrue(itens)
            self.assertEqual(sum(item["minutos_totais_liquidos"] for item in itens), 95)
            for item in itens:
                self.assertEqual(
                    (item["minutos_filtrados"], item["percentual_tempo"], item["sem_dados"]),
                    (0, 0.0, True),
                )

    def test_temporada_sem_treino_tem_apenas_meses_reais_no_intervalo(self):
        macro = Macrociclo.objects.create(
            nome="Sem treinos", data_inicio="2027-07-31", data_termino="2027-08-01"
        )
        dados = self.consultar(macrociclo=macro.pk)

        self.assertTrue(dados["estado_vazio"])
        self.assertEqual(dados["indicadores"]["minutos_totais_liquidos"], 0)
        self.assertEqual(dados["comparativos"]["sessoes"], [])
        self.assertEqual(
            [item["id"] for item in dados["comparativos"]["meses"]], ["2027-07", "2027-08"]
        )

    def test_temporadas_nao_sao_misturadas_mesmo_com_datas_iguais(self):
        dados = self.consultar(macrociclo=self.outra_macro.pk)

        self.assertEqual(dados["macrociclo"]["id"], self.outra_macro.pk)
        self.assertEqual(dados["indicadores"]["minutos_totais_liquidos"], 60)
        self.assertEqual(len(dados["comparativos"]["sessoes"]), 1)
        self.assertEqual(dados["comparativos"]["meses"][0]["id"], "2026-12")

    def test_ajuste_das_datas_da_temporada_mantem_os_quatro_totais_coerentes(self):
        Macrociclo.objects.filter(pk=self.macro.pk).update(data_inicio="2027-01-03")

        dados = self.consultar()

        self.assertEqual(dados["indicadores"]["minutos_totais_liquidos"], 60)
        for itens in dados["comparativos"].values():
            self.assertEqual(sum(item["minutos_totais_liquidos"] for item in itens), 60)

    def test_macrociclo_obrigatorio_e_validado(self):
        for params in ({}, {"macrociclo": "1.0"}, {"macrociclo": "0"}, {"macrociclo": "9" * 100}):
            with self.subTest(params=params):
                resposta = self.client.get(self.url, params)
                self.assertEqual(resposta.status_code, 400)
                self.assertIn("macrociclo", resposta.json())
        self.assertEqual(self.client.get(self.url, {"macrociclo": 999999}).status_code, 404)

    def test_endpoint_exige_jwt_e_aprovacao(self):
        params = {"macrociclo": self.macro.pk}
        self.assertEqual(APIClient().get(self.url, params).status_code, 401)
        PerfilAcesso.objects.filter(usuario=self.usuario_aprovado).update(
            situacao=PerfilAcesso.Situacao.PENDENTE
        )
        self.assertEqual(self.client.get(self.url, params).status_code, 403)

    def test_consulta_completa_sem_buscas_por_sessao_ou_atividade(self):
        with self.assertNumQueries(7):
            self.consultar(tipologia="JC", principio_tatico="Passe Ruptura")

    def test_formatos_de_tipologia_produzem_a_mesma_resposta(self):
        esperado = self.consultar(tipologia="JC")
        self.assertEqual(esperado["indicadores"]["minutos_filtrados"], 52)
        for tipologia in ("jc", " JC ", "Jogo Condicionante"):
            with self.subTest(tipologia=tipologia):
                self.assertEqual(self.consultar(tipologia=tipologia), esperado)

    def test_filtro_atributo_tecnico_isolado_normalizado_combinado_e_vazio(self):
        macro = Macrociclo.objects.create(
            nome="Temporada Atributos", data_inicio="2026-07-01", data_termino="2026-07-31"
        )
        meso = self.criar_meso(macro, "Meso Atributos", "2026-07-01", "2026-07-31")
        micro = self.criar_micro(meso, "Micro Atributos", "2026-07-01", "2026-07-07")
        sessao_a = self.criar_sessao(micro, "Treino A", "2026-07-02")
        sessao_b = self.criar_sessao(micro, "Treino B", "2026-07-04")

        self.criar_atividade(
            sessao_a,
            1,
            25,
            "JC1",
            30,
            principios=["Passe Ruptura"],
            atributos=["Condução", "Passe Longo"],
        )
        self.criar_atividade(
            sessao_b,
            1,
            35,
            "RD1",
            20,
            principios=["Pressão Alta"],
            atributos=["Condução", "Finalização"],
        )

        # 1. Filtro isolado por atributo_tecnico
        isolado = self.client.get(
            self.url, {"macrociclo": macro.pk, "atributo_tecnico": "Condução"}
        )
        self.assertEqual(isolado.status_code, 200)
        dados_isolado = isolado.json()
        self.assertEqual(dados_isolado["indicadores"]["minutos_totais_liquidos"], 60)
        self.assertEqual(dados_isolado["indicadores"]["minutos_filtrados"], 60)
        self.assertEqual(dados_isolado["indicadores"]["numero_sessoes"], 2)

        # 2. Normalização (case-insensitive, sem acento e com espaços extras)
        normalizado = self.client.get(
            self.url, {"macrociclo": macro.pk, "atributo_tecnico": "  conducao  "}
        )
        self.assertEqual(normalizado.status_code, 200)
        self.assertEqual(normalizado.json(), dados_isolado)

        # 3. Combinação de atributo_tecnico com outro filtro (tipologia / principio_tatico)
        combinado = self.client.get(
            self.url,
            {
                "macrociclo": macro.pk,
                "atributo_tecnico": "Condução",
                "tipologia": "JC",
                "principio_tatico": "Passe Ruptura",
            },
        )
        self.assertEqual(combinado.status_code, 200)
        dados_combinado = combinado.json()
        self.assertEqual(dados_combinado["indicadores"]["minutos_totais_liquidos"], 60)
        self.assertEqual(dados_combinado["indicadores"]["minutos_filtrados"], 25)
        self.assertEqual(dados_combinado["indicadores"]["numero_sessoes"], 1)

        # 4. Cenário sem atividades correspondentes preserva períodos e tempo líquido
        vazio = self.client.get(
            self.url, {"macrociclo": macro.pk, "atributo_tecnico": "Cabeceio"}
        )
        self.assertEqual(vazio.status_code, 200)
        dados_vazio = vazio.json()
        self.assertEqual(dados_vazio["indicadores"]["minutos_totais_liquidos"], 60)
        self.assertEqual(dados_vazio["indicadores"]["minutos_filtrados"], 0)
        self.assertEqual(dados_vazio["indicadores"]["numero_sessoes"], 0)
        self.assertTrue(dados_vazio["estado_vazio"])
        self.assertTrue(dados_vazio["mensagem"])

    def test_filtro_dimensao_nao_definido_com_apenas_numero_jogadores(self):
        macro = Macrociclo.objects.create(
            nome="Temporada ND", data_inicio="2026-08-01", data_termino="2026-08-31"
        )
        meso = self.criar_meso(macro, "Meso ND", "2026-08-01", "2026-08-31")
        micro = self.criar_micro(meso, "Micro ND", "2026-08-01", "2026-08-07")
        sessao = self.criar_sessao(micro, "Treino ND", "2026-08-02")

        AtividadeSessao.objects.create(
            sessao=sessao,
            ordem=1,
            tempo=30,
            codigo="ATV1",
            nome="Exercício Só Jogadores",
            tipologia="Rondo",
            tipo_ssp="Dirigido",
            orientacao="Aquisição",
            numero_jogadores=14,
        )

        resp = self.client.get(
            self.url, {"macrociclo": macro.pk, "dimensao_espaco": "Não Definido"}
        )
        self.assertEqual(resp.status_code, 200)
        dados = resp.json()
        self.assertEqual(dados["indicadores"]["minutos_totais_liquidos"], 30)
        self.assertEqual(dados["indicadores"]["minutos_filtrados"], 30)
        self.assertEqual(dados["indicadores"]["numero_sessoes"], 1)

    def test_filtro_momento_jogo_personalizado_normalizado(self):
        macro = Macrociclo.objects.create(
            nome="Temporada Momento Custom",
            data_inicio="2026-09-01",
            data_termino="2026-09-30",
        )
        meso = self.criar_meso(macro, "Meso MC", "2026-09-01", "2026-09-30")
        micro = self.criar_micro(meso, "Micro MC", "2026-09-01", "2026-09-07")
        sessao = self.criar_sessao(micro, "Treino MC", "2026-09-02")

        self.criar_atividade(
            sessao,
            1,
            25,
            "ATV1",
            20,
            momentos=["Pressão Pós-Perda"],
        )

        resp = self.client.get(
            self.url,
            {"macrociclo": macro.pk, "momento_jogo": "  pressao pos-perda  "},
        )
        self.assertEqual(resp.status_code, 200)
        dados = resp.json()
        self.assertEqual(dados["indicadores"]["minutos_totais_liquidos"], 25)
        self.assertEqual(dados["indicadores"]["minutos_filtrados"], 25)
        self.assertEqual(dados["indicadores"]["numero_sessoes"], 1)

    def test_renomear_principio_tatico_reflete_na_analise_comparativa(self):
        from .models import ComportamentoTatico

        comp = ComportamentoTatico.objects.create(nome="Pressão inicial")
        macro = Macrociclo.objects.create(
            nome="Temporada Renomeacao",
            data_inicio="2026-10-01",
            data_termino="2026-10-31",
        )
        meso = self.criar_meso(macro, "Meso Ren", "2026-10-01", "2026-10-31")
        micro = self.criar_micro(meso, "Micro Ren", "2026-10-01", "2026-10-07")
        sessao = self.criar_sessao(micro, "Treino Ren", "2026-10-02")

        self.criar_atividade(
            sessao,
            1,
            30,
            "ATV1",
            20,
            principios=["Pressão inicial"],
        )

        resp_renomear = self.client.patch(
            f"/api/treinos/comportamentos/{comp.pk}/",
            {"nome": "Pressão Coordenada"},
            format="json",
        )
        self.assertEqual(resp_renomear.status_code, 200)

        novo = self.client.get(
            self.url,
            {"macrociclo": macro.pk, "principio_tatico": "Pressão Coordenada"},
        )
        self.assertEqual(novo.status_code, 200)
        self.assertEqual(novo.json()["indicadores"]["minutos_filtrados"], 30)

        antigo = self.client.get(
            self.url,
            {"macrociclo": macro.pk, "principio_tatico": "Pressão inicial"},
        )
        self.assertEqual(antigo.status_code, 200)
        self.assertEqual(antigo.json()["indicadores"]["minutos_filtrados"], 0)

    def test_excluir_macrociclo_reflete_na_analise_comparativa_e_preserva_biblioteca(
        self,
    ):
        from .models import AtividadeBiblioteca, AtividadeSessao

        macro = Macrociclo.objects.create(
            nome="Temporada Exclusao Macro",
            data_inicio="2026-11-01",
            data_termino="2026-11-30",
        )
        meso = self.criar_meso(macro, "Meso Exc Macro", "2026-11-01", "2026-11-30")
        micro = self.criar_micro(meso, "Micro Exc Macro", "2026-11-01", "2026-11-07")
        sessao = self.criar_sessao(micro, "Treino Exc Macro", "2026-11-02")

        bib = AtividadeBiblioteca.objects.create(
            nome="Rondo Macro Bib",
            tipologia="RD",
            tipo_ssp="Especial",
        )
        AtividadeSessao.objects.create(
            sessao=sessao,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=25,
        )

        antes = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(antes.status_code, 200)
        self.assertEqual(antes.json()["indicadores"]["minutos_totais_liquidos"], 25)

        resp_del = self.client.delete(f"/api/ciclos/macrociclos/{macro.pk}/")
        self.assertEqual(resp_del.status_code, 204)

        depois = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(depois.status_code, 404)
        self.assertTrue(AtividadeBiblioteca.objects.filter(pk=bib.pk).exists())

        # Outro macrociclo continua intacto na análise comparativa
        outra = self.client.get(self.url, {"macrociclo": self.outra_macro.pk})
        self.assertEqual(outra.status_code, 200)
        self.assertEqual(outra.json()["indicadores"]["minutos_totais_liquidos"], 60)

    def test_excluir_atividade_biblioteca_reflete_na_analise_comparativa(self):
        from .models import AtividadeBiblioteca, AtividadeSessao

        macro = Macrociclo.objects.create(
            nome="Temporada Exclusao Bib",
            data_inicio="2026-11-01",
            data_termino="2026-11-30",
        )
        meso = self.criar_meso(macro, "Meso Exc", "2026-11-01", "2026-11-30")
        micro = self.criar_micro(meso, "Micro Exc", "2026-11-01", "2026-11-07")
        sessao = self.criar_sessao(micro, "Treino Exc", "2026-11-02")

        bib = AtividadeBiblioteca.objects.create(
            nome="Jogo Posicional Bib",
            tipologia="JP",
            tipo_ssp="Dirigido",
        )
        AtividadeSessao.objects.create(
            sessao=sessao,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=40,
        )
        self.criar_atividade(sessao, 2, 20, "AV1", 10)

        antes = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(antes.status_code, 200)
        self.assertEqual(antes.json()["indicadores"]["minutos_totais_liquidos"], 60)
        self.assertEqual(antes.json()["indicadores"]["numero_execucoes"], 2)

        resp_del = self.client.delete(f"/api/treinos/biblioteca/{bib.pk}/")
        self.assertEqual(resp_del.status_code, 204)

        depois = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(depois.status_code, 200)
        self.assertEqual(depois.json()["indicadores"]["minutos_totais_liquidos"], 20)
        self.assertEqual(depois.json()["indicadores"]["numero_execucoes"], 1)
        self.assertEqual(depois.json()["indicadores"]["atividades_distintas"], 1)

    def test_excluir_principio_tatico_reflete_na_analise_comparativa(self):
        from .models import ComportamentoTatico

        comp = ComportamentoTatico.objects.create(nome="Saída Sustentada")
        macro = Macrociclo.objects.create(
            nome="Temporada Exclusao Comp",
            data_inicio="2026-12-01",
            data_termino="2026-12-31",
        )
        meso = self.criar_meso(macro, "Meso Exc Comp", "2026-12-01", "2026-12-31")
        micro = self.criar_micro(meso, "Micro Exc Comp", "2026-12-01", "2026-12-07")
        sessao = self.criar_sessao(micro, "Treino Exc Comp", "2026-12-02")

        self.criar_atividade(
            sessao,
            1,
            35,
            "ATV1",
            20,
            principios=["Saída Sustentada"],
        )

        antes = self.client.get(
            self.url,
            {"macrociclo": macro.pk, "principio_tatico": "Saída Sustentada"},
        )
        self.assertEqual(antes.status_code, 200)
        self.assertEqual(antes.json()["indicadores"]["minutos_filtrados"], 35)

        resp_del = self.client.delete(f"/api/treinos/comportamentos/{comp.pk}/")
        self.assertEqual(resp_del.status_code, 204)

        depois_filtro = self.client.get(
            self.url,
            {"macrociclo": macro.pk, "principio_tatico": "Saída Sustentada"},
        )
        self.assertEqual(depois_filtro.status_code, 200)
        self.assertEqual(depois_filtro.json()["indicadores"]["minutos_filtrados"], 0)

        depois_geral = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(depois_geral.status_code, 200)
        self.assertEqual(
            depois_geral.json()["indicadores"]["minutos_totais_liquidos"], 35
        )

    def test_excluir_mesociclo_reflete_na_analise_comparativa_e_preserva_macro_e_biblioteca(
        self,
    ):
        from .models import AtividadeBiblioteca, AtividadeSessao

        macro = Macrociclo.objects.create(
            nome="Temporada Exclusao Meso",
            data_inicio="2026-10-01",
            data_termino="2026-11-30",
        )
        meso_alvo = self.criar_meso(macro, "Meso Alvo", "2026-10-01", "2026-10-31")
        meso_mantido = self.criar_meso(macro, "Meso Mantido", "2026-11-01", "2026-11-30")
        micro_alvo = self.criar_micro(meso_alvo, "Micro Alvo", "2026-10-01", "2026-10-07")
        micro_mantido = self.criar_micro(
            meso_mantido, "Micro Mantido", "2026-11-01", "2026-11-07"
        )
        sessao_alvo = self.criar_sessao(micro_alvo, "Treino Alvo", "2026-10-02")
        sessao_mantida = self.criar_sessao(micro_mantido, "Treino Mantido", "2026-11-02")

        bib = AtividadeBiblioteca.objects.create(
            nome="Rondo Meso Bib",
            tipologia="RD",
            tipo_ssp="Especial",
        )
        AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=40,
        )
        self.criar_atividade(sessao_mantida, 1, 20, "AV1", 10)

        antes = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(antes.status_code, 200)
        self.assertEqual(antes.json()["indicadores"]["minutos_totais_liquidos"], 60)

        resp_del = self.client.delete(f"/api/ciclos/mesociclos/{meso_alvo.pk}/")
        self.assertEqual(resp_del.status_code, 204)

        depois = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(depois.status_code, 200)
        self.assertEqual(depois.json()["indicadores"]["minutos_totais_liquidos"], 20)
        self.assertEqual(depois.json()["indicadores"]["numero_sessoes"], 1)
        self.assertTrue(Macrociclo.objects.filter(pk=macro.pk).exists())
        self.assertTrue(AtividadeBiblioteca.objects.filter(pk=bib.pk).exists())

    def test_excluir_microciclo_reflete_na_analise_comparativa_e_preserva_pais_e_biblioteca(
        self,
    ):
        from .models import AtividadeBiblioteca, AtividadeSessao

        macro = Macrociclo.objects.create(
            nome="Temporada Exclusao Micro",
            data_inicio="2026-10-01",
            data_termino="2026-11-30",
        )
        meso = self.criar_meso(macro, "Meso Pai Micro", "2026-10-01", "2026-10-31")
        micro_alvo = self.criar_micro(
            meso, "Micro Alvo", "2026-10-01", "2026-10-07"
        )
        micro_mantido = self.criar_micro(
            meso, "Micro Mantido", "2026-10-08", "2026-10-14"
        )
        sessao_alvo = self.criar_sessao(micro_alvo, "Treino Alvo", "2026-10-02")
        sessao_mantida = self.criar_sessao(
            micro_mantido, "Treino Mantido", "2026-10-09"
        )

        bib = AtividadeBiblioteca.objects.create(
            nome="Rondo Micro Bib",
            tipologia="RD",
            tipo_ssp="Especial",
        )
        AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=40,
        )
        self.criar_atividade(sessao_mantida, 1, 20, "AV1", 10)

        antes = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(antes.status_code, 200)
        self.assertEqual(antes.json()["indicadores"]["minutos_totais_liquidos"], 60)

        resp_del = self.client.delete(f"/api/ciclos/microciclos/{micro_alvo.pk}/")
        self.assertEqual(resp_del.status_code, 204)

        depois = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(depois.status_code, 200)
        self.assertEqual(depois.json()["indicadores"]["minutos_totais_liquidos"], 20)
        self.assertEqual(depois.json()["indicadores"]["numero_sessoes"], 1)
        self.assertTrue(Macrociclo.objects.filter(pk=macro.pk).exists())
        self.assertTrue(Mesociclo.objects.filter(pk=meso.pk).exists())
        self.assertTrue(AtividadeBiblioteca.objects.filter(pk=bib.pk).exists())

    def test_excluir_sessao_reflete_na_analise_comparativa_e_preserva_ciclos_e_biblioteca(
        self,
    ):
        from .models import AtividadeBiblioteca, AtividadeSessao

        macro = Macrociclo.objects.create(
            nome="Temporada Exclusao Sessao",
            data_inicio="2026-10-01",
            data_termino="2026-11-30",
        )
        meso = self.criar_meso(macro, "Meso Sessao", "2026-10-01", "2026-10-31")
        micro = self.criar_micro(meso, "Micro Sessao", "2026-10-01", "2026-10-07")
        sessao_alvo = self.criar_sessao(micro, "Treino Alvo", "2026-10-02")
        sessao_mantida = self.criar_sessao(micro, "Treino Mantido", "2026-10-03")

        bib = AtividadeBiblioteca.objects.create(
            nome="Rondo Sessao Bib",
            tipologia="RD",
            tipo_ssp="Especial",
        )
        AtividadeSessao.objects.create(
            sessao=sessao_alvo,
            atividade_biblioteca=bib,
            codigo=bib.codigo,
            nome=bib.nome,
            tipologia=bib.tipologia,
            tipo_ssp=bib.tipo_ssp,
            ordem=1,
            tempo=40,
        )
        self.criar_atividade(sessao_mantida, 1, 20, "AV1", 10)

        antes = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(antes.status_code, 200)
        self.assertEqual(antes.json()["indicadores"]["minutos_totais_liquidos"], 60)

        resp_del = self.client.delete(f"/api/treinos/sessoes/{sessao_alvo.pk}/")
        self.assertEqual(resp_del.status_code, 204)

        depois = self.client.get(self.url, {"macrociclo": macro.pk})
        self.assertEqual(depois.status_code, 200)
        self.assertEqual(depois.json()["indicadores"]["minutos_totais_liquidos"], 20)
        self.assertEqual(depois.json()["indicadores"]["numero_sessoes"], 1)
        self.assertTrue(Macrociclo.objects.filter(pk=macro.pk).exists())
        self.assertTrue(Mesociclo.objects.filter(pk=meso.pk).exists())
        self.assertTrue(AtividadeBiblioteca.objects.filter(pk=bib.pk).exists())