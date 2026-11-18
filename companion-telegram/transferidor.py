"""Importador local: arquivos originais pela conta autorizada, sem encaminhar posts."""
import asyncio
import copy
import getpass
import hmac
import json
import os
import re
import secrets
import tempfile
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PORTA = 4771


class ErroUsuario(Exception):
    pass


def validar_plano(dados):
    origem, destino = str(dados.get("origem", "")), str(dados.get("destino", ""))
    if not re.fullmatch(r"-\d{1,20}", origem) or not re.fullmatch(r"-\d{1,20}", destino) or origem == destino:
        raise ErroUsuario("Escolha grupos diferentes de origem e destino.")
    tipo = dados.get("filtro", "ambos")
    if tipo not in ("imagem", "video", "ambos"):
        raise ErroUsuario("Tipo de mídia inválido.")
    raw = str(dados.get("quantidade", "")).strip()
    if raw and (not re.fullmatch(r"\d+", raw) or int(raw) < 1):
        raise ErroUsuario("Use uma quantidade inteira positiva ou deixe em branco para todas.")
    legenda = str(dados.get("legenda", ""))
    if len(legenda.encode("utf-16-le")) // 2 > 1024:
        raise ErroUsuario("A legenda pode ter até 1024 caracteres (emojis podem ocupar duas posições).")
    return {"origem": origem, "destino": destino, "filtro": tipo, "quantidade": int(raw) if raw else None, "legenda": legenda}


class Transferidor:
    def __init__(self, gateway, pasta):
        self.gateway = gateway
        self.pasta = Path(pasta)
        self.pasta.mkdir(parents=True, exist_ok=True)
        self.marcador = self.pasta / "envio-pendente.json"
        self.tarefa = None
        self.parar = False
        self.ultimo_contato = time.monotonic()
        self.trava = asyncio.Lock()
        self.estado = {"fase": "pronto", "texto": "Importador conectado. Escolha seus grupos.", "encontradas": 0, "escolhidas": 0, "confirmadas": 0, "bytes": 0, "bytesTotal": 0, "job": None, "origemNome": "", "destinoNome": ""}
        if self.marcador.exists():
            self.estado.update(fase="incerto", texto="Existe um envio interrompido. Confira o destino antes de começar outra transferência.")

    def status(self):
        self.ultimo_contato = time.monotonic()
        return copy.deepcopy(self.estado)

    async def grupos(self):
        return await self.gateway.grupos()

    async def contar(self, dados):
        origem = str(dados.get("origem", ""))
        filtro = dados.get("filtro", "ambos")
        if filtro not in ("imagem", "video", "ambos"):
            raise ErroUsuario("Filtro inválido.")
        await self.gateway.validar_origem(origem)
        return {"total": await self.gateway.contar(origem, filtro)}

    async def iniciar(self, dados):
        plano = validar_plano(dados)
        pedido = str(dados.get("pedido", ""))
        try:
            uuid.UUID(pedido)
        except ValueError:
            raise ErroUsuario("Pedido de envio inválido.")
        async with self.trava:
            if self.estado["job"] == pedido:
                return self.status()  # repetição da requisição HTTP não cria outro envio
            if self.tarefa and not self.tarefa.done():
                raise ErroUsuario("Já há uma transferência em andamento. Aguarde ou use Parar.")
            if self.estado["fase"] == "incerto" or self.marcador.exists():
                raise ErroUsuario("Confira o envio incerto no destino antes de iniciar outro.")
            await self.gateway.validar_origem(plano["origem"])
            destino = await self.gateway.destino(plano["destino"])
            total = await self.gateway.contar(plano["origem"], plano["filtro"])
            quantidade = min(total, plano["quantidade"] or total)
            if not quantidade:
                raise ErroUsuario("Nenhuma mídia deste tipo foi encontrada na origem.")
            self.parar = False
            self.ultimo_contato = time.monotonic()
            self.estado.update(fase="baixando", texto="Iniciando cópia dos arquivos originais…", encontradas=total, escolhidas=quantidade, confirmadas=0, bytes=0, bytesTotal=0, job=pedido, origemNome=await self.gateway.nome(plano["origem"]), destinoNome=destino)
            self.tarefa = asyncio.create_task(self._copiar(plano, quantidade))
            return self.status()

    def solicitar_parada(self):
        self.parar = True
        if self.tarefa and not self.tarefa.done():
            self.estado["texto"] = "Parando com segurança. Um upload iniciado será conferido antes de parar."
        return self.status()

    async def limpar(self, conferido=False):
        if self.tarefa and not self.tarefa.done():
            raise ErroUsuario("Use Parar e aguarde o término da operação atual.")
        if self.marcador.exists() and not conferido:
            raise ErroUsuario("Confira o destino antes de liberar um envio incerto.")
        if conferido:
            self.marcador.unlink(missing_ok=True)
        self.estado.update(fase="pronto", texto="Nova transferência.", encontradas=0, escolhidas=0, confirmadas=0, bytes=0, bytesTotal=0, job=None, origemNome="", destinoNome="")
        return self.status()

    def _progresso(self, atual, total):
        self.estado["bytes"], self.estado["bytesTotal"] = int(atual), int(total)

    def _checkpoint(self, plano, mensagem):
        destino = self.marcador.with_suffix(".tmp")
        destino.write_text(json.dumps({"job": self.estado["job"], "origem": plano["origem"], "destino": plano["destino"], "mensagem": mensagem.id, "confirmadas": self.estado["confirmadas"]}), encoding="utf-8")
        os.replace(destino, self.marcador)

    async def _copiar(self, plano, quantidade):
        try:
            async for msg in self.gateway.mensagens(plano["origem"], plano["filtro"], quantidade):
                if self.parar or time.monotonic() - self.ultimo_contato > 30:
                    self.estado.update(fase="parado", texto="Transferência parada. Os arquivos confirmados não foram reenviados.")
                    return
                if getattr(msg, "protegido", False):
                    raise ErroUsuario("Esta mídia possui restrição de salvamento ou encaminhamento; a cópia foi interrompida.")
                self.estado.update(fase="baixando", texto=f"Baixando arquivo {self.estado['confirmadas'] + 1}/{quantidade}…", bytes=0, bytesTotal=0)
                with tempfile.TemporaryDirectory(prefix="midia-", dir=self.pasta) as temp:
                    arquivo = await self.gateway.baixar(msg, Path(temp), self._progresso)
                    if not arquivo or not Path(arquivo).is_file() or not Path(arquivo).resolve().is_relative_to(Path(temp).resolve()):
                        raise ErroUsuario("O Telegram não devolveu um arquivo original válido.")
                    if self.parar or time.monotonic() - self.ultimo_contato > 30:
                        self.estado.update(fase="parado", texto="Parado antes do upload. O arquivo temporário foi removido.")
                        return
                    # Marcar antes da chamada que publica. Nunca repetir automaticamente um upload incerto.
                    self._checkpoint(plano, msg)
                    self.estado.update(fase="enviando", texto=f"Enviando arquivo {self.estado['confirmadas'] + 1}/{quantidade} com sua legenda…", bytes=0, bytesTotal=0)
                    try:
                        recebido = await self.gateway.enviar(plano["destino"], arquivo, plano["legenda"], msg.tipo, self._progresso)
                        if not recebido:
                            raise RuntimeError("Sem confirmação")
                    except Exception:
                        self.estado.update(fase="incerto", texto="O upload não foi confirmado. Confira o destino; este arquivo não será reenviado automaticamente.")
                        return
                    self.estado["confirmadas"] += 1
                    self.marcador.unlink(missing_ok=True)
                if self.parar:
                    self.estado.update(fase="parado", texto="Parado após conferir o último upload.")
                    return
                await asyncio.sleep(1)  # respeita o ritmo da conta; limites do servidor não são contornados
            if self.estado["confirmadas"] < quantidade:
                self.estado.update(fase="erro", texto=f"O histórico mudou ou algumas mídias não estavam disponíveis. {self.estado['confirmadas']}/{quantidade} arquivo(s) confirmado(s).")
            else:
                self.estado.update(fase="concluido", texto=f"Concluído: {self.estado['confirmadas']} arquivo(s) confirmado(s) pelo Telegram.")
        except ErroUsuario as exc:
            self.estado.update(fase="erro", texto=str(exc))
        except Exception as exc:
            self.estado.update(fase="incerto" if self.marcador.exists() else "erro", texto=f"Operação interrompida ({type(exc).__name__}). Nenhum reenvio automático será feito.")


class TelegramGateway:
    def __init__(self, client):
        self.client, self.entidades = client, {}

    async def grupos(self):
        result = []
        async for d in self.client.iter_dialogs():
            if d.is_group or d.is_channel:
                self.entidades[str(d.id)] = d.entity
                result.append({"id": str(d.id), "nome": d.name or "Grupo sem nome", "protegido": bool(getattr(d.entity, "noforwards", False))})
        return sorted(result, key=lambda g: g["nome"].casefold())

    async def _entidade(self, id):
        if id not in self.entidades:
            await self.grupos()
        if id not in self.entidades:
            raise ErroUsuario("Este grupo não está disponível na conta conectada ao importador.")
        return self.entidades[id]

    async def validar_origem(self, id):
        ent = await self.client.get_entity(await self._entidade(id))
        if getattr(ent, "noforwards", False):
            raise ErroUsuario("O Telegram restringe o salvamento/encaminhamento nesta origem. O importador não contorna essa restrição.")

    async def destino(self, id):
        ent = await self._entidade(id)
        if getattr(ent, "broadcast", False) and not (getattr(ent, "creator", False) or getattr(ent, "admin_rights", None)):
            raise ErroUsuario("Sua conta não tem permissão para publicar neste canal.")
        return getattr(ent, "title", "Destino")

    async def nome(self, id):
        return getattr(await self._entidade(id), "title", "Grupo")

    @staticmethod
    def _filtro(tipo):
        from telethon.tl.types import InputMessagesFilterPhotos, InputMessagesFilterVideo, InputMessagesFilterPhotoVideo
        return {"imagem": InputMessagesFilterPhotos, "video": InputMessagesFilterVideo, "ambos": InputMessagesFilterPhotoVideo}[tipo]()

    async def contar(self, origem, tipo):
        lista = await self.client.get_messages(await self._entidade(origem), limit=0, filter=self._filtro(tipo))
        return int(lista.total or 0)

    async def mensagens(self, origem, tipo, quantidade):
        from types import SimpleNamespace
        async for m in self.client.iter_messages(await self._entidade(origem), limit=quantidade, reverse=True, filter=self._filtro(tipo)):
            if not (m.photo or m.video):
                continue
            yield SimpleNamespace(id=m.id, raw=m, tipo="video" if m.video else "imagem", protegido=bool(getattr(m, "noforwards", False) or getattr(m.media, "ttl_seconds", None)))

    async def baixar(self, msg, pasta, progress):
        return await self.client.download_media(msg.raw, file=str(pasta) + os.sep, progress_callback=progress)

    async def enviar(self, destino, arquivo, legenda, tipo, progress):
        m = await self.client.send_file(await self._entidade(destino), str(arquivo), caption=legenda, parse_mode=None, supports_streaming=tipo == "video", progress_callback=progress)
        return getattr(m, "id", None)


def criar_handler(servico, loop, token):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass  # tokens, nomes e dados da conta não vão para logs HTTP

        def _origem(self):
            origin = self.headers.get("Origin", "")
            return not origin or bool(re.fullmatch(r"chrome-extension://[a-p]{32}", origin))

        def _responder(self, status, body):
            raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            origin = self.headers.get("Origin", "")
            if origin and self._origem():
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Vary", "Origin")
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(raw)

        def _permitido(self):
            host = self.headers.get("Host", "")
            if host not in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}") or not self._origem():
                self._responder(403, {"erro": "Origem não permitida."})
                return False
            supplied = self.headers.get("Authorization", "")
            if not supplied.isascii() or not hmac.compare_digest(supplied, "Bearer " + token):
                self._responder(401, {"erro": "Informe a chave exibida na janela do importador local."})
                return False
            return True

        def do_OPTIONS(self):
            if not self._origem():
                return self._responder(403, {"erro": "Origem não permitida."})
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin", ""))
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.end_headers()

        def _aguardar(self, coroutine):
            return asyncio.run_coroutine_threadsafe(coroutine, loop).result(timeout=60)

        def do_GET(self):
            if not self._permitido():
                return
            try:
                route = urlsplit(self.path).path
                if route == "/status":
                    return self._responder(200, {"estado": servico.status()})
                if route == "/grupos":
                    return self._responder(200, {"grupos": self._aguardar(servico.grupos())})
                self._responder(404, {"erro": "Rota inexistente."})
            except Exception as exc:
                self._responder(400, {"erro": str(exc) if isinstance(exc, ErroUsuario) else "O Telegram não respondeu. Confira a janela do importador."})

        def do_POST(self):
            if not self._permitido():
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 16384:
                    raise ErroUsuario("Pedido inválido.")
                dados = json.loads(self.rfile.read(size))
                if not isinstance(dados, dict):
                    raise ErroUsuario("Pedido inválido.")
                route = urlsplit(self.path).path
                if route == "/contagem":
                    return self._responder(200, self._aguardar(servico.contar(dados)))
                if route == "/iniciar":
                    return self._responder(200, {"estado": self._aguardar(servico.iniciar(dados))})
                if route == "/parar":
                    return self._responder(200, {"estado": servico.solicitar_parada()})
                if route == "/novo":
                    return self._responder(200, {"estado": self._aguardar(servico.limpar(dados.get("conferido") is True))})
                self._responder(404, {"erro": "Rota inexistente."})
            except Exception as exc:
                self._responder(400, {"erro": str(exc) if isinstance(exc, ErroUsuario) else "Pedido não concluído. Confira o importador local."})
    return Handler


async def main():
    from telethon import TelegramClient
    pasta = Path(__file__).resolve().parent / "privado"
    pasta.mkdir(exist_ok=True)
    config = pasta / "config.json"
    if config.exists():
        dados = json.loads(config.read_text(encoding="utf-8"))
    else:
        print("Crie suas credenciais em https://my.telegram.org > API development tools.")
        api_id = input("API ID: ").strip()
        api_hash = getpass.getpass("API HASH (não será exibido): ").strip()
        if not api_id.isdigit() or not re.fullmatch(r"[a-fA-F0-9]{32}", api_hash):
            raise ErroUsuario("API ID ou API HASH inválido.")
        dados = {"api_id": int(api_id), "api_hash": api_hash}
        config.write_text(json.dumps(dados), encoding="utf-8")
        try:
            config.chmod(0o600)
        except OSError:
            pass
    client = TelegramClient(str(pasta / "conta"), dados["api_id"], dados["api_hash"], request_retries=0, flood_sleep_threshold=0, device_model="Seu Estúdio Importador", app_version="1.0.0")
    await client.start()
    token = secrets.token_hex(24)
    servico = Transferidor(TelegramGateway(client), pasta)
    server = ThreadingHTTPServer(("127.0.0.1", PORTA), criar_handler(servico, asyncio.get_running_loop(), token))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print("\nImportador conectado em http://127.0.0.1:4771")
    print("Chave local (cole apenas na extensão): " + token)
    print("Mantenha esta janela aberta. Não compartilhe a pasta privado nem a chave local.")
    try:
        await asyncio.Event().wait()
    finally:
        servico.solicitar_parada()
        if servico.tarefa and not servico.tarefa.done():
            await servico.tarefa
        server.shutdown()
        await client.disconnect()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nImportador encerrado.")
    except Exception as exc:
        print("Não foi possível iniciar: " + (str(exc) if isinstance(exc, ErroUsuario) else type(exc).__name__))
