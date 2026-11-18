"""Testes locais sem conta Telegram, rede externa ou mídia real."""
import asyncio
import http.client
import json
import tempfile
import threading
import unittest
import uuid
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from http.server import ThreadingHTTPServer
from transferidor import Transferidor, ErroUsuario, validar_plano, criar_handler


class GatewayFake:
    def __init__(self):
        self.envios = []
        self.protegido = False
        self.falhar = False
        self.na_baixa = None

    async def validar_origem(self, id):
        if self.protegido:
            raise ErroUsuario("Origem protegida")

    async def destino(self, id):
        return "Meu destino"

    async def nome(self, id):
        return "Minha origem"

    async def contar(self, origem, filtro):
        return 3

    async def mensagens(self, origem, filtro, quantidade):
        for id in range(1, quantidade + 1):
            yield SimpleNamespace(id=id, tipo="video", protegido=False)

    async def baixar(self, msg, pasta, progresso):
        arquivo = pasta / "original.mp4"
        arquivo.write_bytes(b"arquivo original ficticio")
        if self.na_baixa:
            self.na_baixa()
        return arquivo

    async def enviar(self, destino, arquivo, legenda, tipo, progresso):
        self.envios.append((destino, Path(arquivo).read_bytes(), legenda, tipo))
        if self.falhar:
            raise ConnectionError("Resposta perdida depois do envio")
        return 123 + len(self.envios)


class TestTransferidor(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.gateway = GatewayFake()
        self.servico = Transferidor(self.gateway, self.temp.name)
        self.plano = dict(pedido=str(uuid.uuid4()), origem="-1001", destino="-1002", filtro="ambos", quantidade="2", legenda="Minha legenda 💙")
        async def rapido(*args):
            pass
        self.sleep = patch("transferidor.asyncio.sleep", rapido)
        self.sleep.start()

    async def asyncTearDown(self):
        self.sleep.stop()
        self.temp.cleanup()

    async def test_arquivo_original_e_legenda_em_cada_envio(self):
        await self.servico.iniciar(self.plano)
        await self.servico.tarefa
        self.assertEqual(self.servico.status()["confirmadas"], 2)
        self.assertEqual(self.servico.status()["fase"], "concluido")
        self.assertEqual(self.gateway.envios, [("-1002", b"arquivo original ficticio", "Minha legenda 💙", "video")] * 2)
        self.assertEqual(list(Path(self.temp.name).iterdir()), [])

    async def test_pedido_repetido_nao_publica_novamente(self):
        await self.servico.iniciar(self.plano)
        await self.servico.tarefa
        await self.servico.iniciar(self.plano)
        self.assertEqual(len(self.gateway.envios), 2)

    async def test_upload_incerto_bloqueia_novo_envio_apos_reinicio(self):
        self.gateway.falhar = True
        await self.servico.iniciar(self.plano)
        await self.servico.tarefa
        self.assertEqual(self.servico.status()["fase"], "incerto")
        self.assertEqual(self.servico.status()["confirmadas"], 0)
        self.assertEqual(len(self.gateway.envios), 1)
        outro = Transferidor(self.gateway, self.temp.name)
        with self.assertRaises(ErroUsuario):
            await outro.iniciar(dict(self.plano, pedido=str(uuid.uuid4())))
        with self.assertRaises(ErroUsuario):
            await outro.limpar()
        await outro.limpar(conferido=True)
        self.assertFalse(outro.marcador.exists())

    async def test_parar_apos_download_nao_publica_arquivo(self):
        self.gateway.na_baixa = self.servico.solicitar_parada
        await self.servico.iniciar(self.plano)
        await self.servico.tarefa
        self.assertEqual(self.gateway.envios, [])
        self.assertEqual(self.servico.status()["fase"], "parado")
        self.assertEqual(list(Path(self.temp.name).iterdir()), [])

    async def test_sem_contato_nao_inicia_upload(self):
        self.gateway.na_baixa = lambda: setattr(self.servico, "ultimo_contato", 0)
        await self.servico.iniciar(self.plano)
        await self.servico.tarefa
        self.assertEqual(self.gateway.envios, [])

    async def test_origem_protegida_nao_inicia(self):
        self.gateway.protegido = True
        with self.assertRaises(ErroUsuario):
            await self.servico.iniciar(self.plano)
        self.assertIsNone(self.servico.tarefa)

    async def test_quantidade_vazia_copia_todas(self):
        await self.servico.iniciar(dict(self.plano, quantidade="", legenda=""))
        await self.servico.tarefa
        self.assertEqual(len(self.gateway.envios), 3)
        self.assertTrue(all(e[2] == "" for e in self.gateway.envios))

    def test_validacao_legenda_e_quantidade(self):
        for campo, valor in [("quantidade", "0"), ("quantidade", "1.5"), ("quantidade", "-1"), ("legenda", "💙" * 513), ("destino", "-1001")]:
            with self.assertRaises(ErroUsuario):
                validar_plano(dict(self.plano, **{campo: valor}))
        self.assertEqual(validar_plano(dict(self.plano, quantidade="99999999"))["quantidade"], 99999999)


class TestAutenticacaoLocal(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.servico = Transferidor(GatewayFake(), self.temp.name)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), criar_handler(self.servico, None, "chave-ficticia"))
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.temp.cleanup()

    def pedido(self, headers):
        conn = http.client.HTTPConnection("127.0.0.1", self.server.server_port, timeout=3)
        try:
            conn.request("GET", "/status", headers=headers)
            r = conn.getresponse()
            return r.status, json.loads(r.read())
        finally:
            conn.close()

    def test_sem_chave_ou_chave_incorreta_nao_acessa_conta(self):
        for h in ({}, {"Authorization": "Bearer incorreta"}, {"Authorization": "Bearer é"}):
            self.assertEqual(self.pedido(h)[0], 401)

    def test_pagina_web_e_host_externo_nao_acessam(self):
        for h in ({"Origin": "https://example.com"}, {"Host": "example.com"}):
            self.assertEqual(self.pedido(dict(h, Authorization="Bearer chave-ficticia"))[0], 403)

    def test_extensao_com_chave_pode_consultar(self):
        code, body = self.pedido({"Authorization": "Bearer chave-ficticia", "Origin": "chrome-extension://" + "a" * 32})
        self.assertEqual(code, 200)
        self.assertEqual(body["estado"]["fase"], "pronto")


if __name__ == "__main__":
    unittest.main()
