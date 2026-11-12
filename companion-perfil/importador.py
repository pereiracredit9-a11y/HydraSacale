"""Importador local do Seu Estudio. Credenciais e sessoes nunca entram no ZIP."""
import json, os, re, secrets, sys, threading, time, webbrowser, zipfile
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parent
PORT = 4769
NONCE = secrets.token_urlsafe(32)
JOBS = {}
LOCK = threading.Lock()
LOADER = None

def target_value(value):
    value = str(value).strip()
    if value.startswith(('https://', 'http://')):
        u = urlparse(value)
        if u.scheme != 'https' or u.hostname not in ('www.instagram.com', 'instagram.com'):
            raise ValueError('Use um perfil ou link HTTPS do Instagram.')
        parts = u.path.strip('/').split('/')
        if len(parts) == 2 and parts[0] in ('p', 'reel', 'tv') and re.fullmatch(r'[A-Za-z0-9_-]+', parts[1]):
            return ('post', parts[1])
        value = parts[0] if len(parts) == 1 else ''
    value = value.lstrip('@')
    if not re.fullmatch(r'[A-Za-z0-9._]{1,30}', value) or value.lower() in ('accounts', 'explore', 'direct', 'stories'):
        raise ValueError('Informe o usuario do perfil ou o link de um post.')
    return ('perfil', value)

def manifest(root, profile, options, complete, error=''):
    posts, used = [], set()
    for f in sorted(root.rglob('*.json')):
        if f.name == 'perfil-estudio.json':
            continue
        try:
            data = json.loads(f.read_text(encoding='utf-8'))
            node, kind = data.get('node', {}), data.get('instaloader', {}).get('node_type')
            if kind not in ('Post', 'StoryItem'):
                continue
            assets = sorted((p for p in f.parent.iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.mp4') and (p.stem == f.stem or p.stem.startswith(f.stem + '_'))), key=lambda p: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', p.name)])
            assets = [p for p in assets if not (p.suffix.lower() in ('.jpg', '.jpeg') and p.with_suffix('.mp4').exists())]
            if not assets:
                continue
            paths = [str(p.relative_to(root)).replace(os.sep, '/') for p in assets]
            if tuple(paths) in used:
                continue
            used.add(tuple(paths))
            edges = node.get('edge_media_to_caption', {}).get('edges', [])
            caption = edges[0].get('node', {}).get('text', '') if edges else node.get('caption', '')
            if isinstance(caption, dict):
                caption = caption.get('text', '')
            group = f.parent.name if kind == 'StoryItem' else ''
            posts.append({'id': str(node.get('shortcode') or node.get('id') or f.stem), 'shortcode': node.get('shortcode', ''), 'legenda': caption or '', 'data': node.get('taken_at_timestamp') or node.get('taken_at'), 'tipo': 'destaque' if kind == 'StoryItem' else 'post', 'destaque': group, 'midias': paths})
        except (ValueError, OSError, TypeError) as exc:
            error = (error + '\nMetadados ignorados: ' + f.name + ': ' + str(exc)).strip()
    photos = list(root.rglob('*profile_pic*.jpg'))
    avatar = str(photos[0].relative_to(root)).replace(os.sep, '/') if options.get('foto') and photos else ''
    return {'formato': 'seu-estudio-perfil', 'versao': 1, 'concluido': complete, 'avisos': [error] if error else [], 'perfil': {'usuario': profile.username, 'nome': profile.full_name or profile.username, 'bio': profile.biography if options.get('bio') else '', 'foto': avatar}, 'posts': posts}

def execute(job_id, request):
    import instaloader
    job = JOBS[job_id]
    root = ROOT / 'exportacoes' / job_id
    root.mkdir(parents=True, exist_ok=True)
    profile = None
    error = ''
    try:
        mode, value = target_value(request.get('perfil', ''))
        options = request.get('opcoes', {})
        options = {k: options.get(k) is True for k in ('foto', 'bio', 'posts', 'reels', 'destaques')}
        if not any(options.values()):
            raise ValueError('Escolha o que baixar.')
        LOADER.dirname_pattern = str(root / '{target}')
        if mode == 'post':
            post = instaloader.Post.from_shortcode(LOADER.context, value)
            profile = post.owner_profile
        else:
            profile = instaloader.Profile.from_username(LOADER.context, value)
        job['mensagem'] = 'Baixando @' + profile.username + '. Aguarde; o ritmo e controlado pelo Instaloader.'
        if options['destaques'] and not LOADER.context.is_logged_in:
            raise ValueError('Destaques exigem login. Feche o importador e abra Entrar-no-Instagram.bat primeiro.')
        if mode == 'post':
            LOADER.download_post(post, target=profile.username)
            if options['foto']:
                LOADER.download_profilepic(profile)
        else:
            LOADER.download_profiles({profile}, profile_pic=options['foto'], posts=options['posts'], reels=options['reels'], highlights=options['destaques'], raise_errors=True)
    except Exception as exc:
        error = str(exc)
        job['estado'] = 'parcial' if profile else 'erro'
        job['mensagem'] = 'O download parou: ' + error + ' Nao ha repeticao automatica de tentativas.'
    finally:
        if profile:
            try:
                data = manifest(root, profile, request.get('opcoes', {}), not error, error)
                (root / 'perfil-estudio.json').write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
                files = {'perfil-estudio.json'}
                if data['perfil']['foto']:
                    files.add(data['perfil']['foto'])
                for post in data['posts']:
                    files.update(post['midias'])
                with zipfile.ZipFile(root.with_suffix('.zip'), 'w', zipfile.ZIP_STORED, allowZip64=True) as archive:
                    for name in sorted(files):
                        archive.write(root / name, name)
                job['arquivo'] = str(root.with_suffix('.zip'))
                job['bio'] = data['perfil']['bio']
                job['posts'] = len(data['posts'])
                if not error:
                    job.update(estado='pronto', mensagem='Download concluido. Importe o ZIP ou a pasta exportada no Seu Estudio.')
            except Exception as exc:
                job.update(estado='erro', mensagem='Falha ao montar o arquivo: ' + str(exc))
        job['ativo'] = False

class Handler(BaseHTTPRequestHandler):
    def host_ok(self):
        return self.headers.get('Host') in ('127.0.0.1:' + str(PORT), 'localhost:' + str(PORT))
    def send_json(self, value, status=200, health=False):
        body = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        if health:
            self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if not self.host_ok():
            return self.send_json({'erro': 'Host invalido.'}, 403)
        path = urlparse(self.path).path
        if path == '/health':
            return self.send_json({'ok': True, 'versao': '1.0.0', 'logado': bool(LOADER and LOADER.context.is_logged_in)}, health=True)
        if path == '/':
            body = (ROOT / 'interface.html').read_text(encoding='utf-8').replace('__NONCE__', NONCE).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Frame-Options', 'DENY')
            self.end_headers()
            return self.wfile.write(body)
        match = re.fullmatch(r'/(job|download)/([a-f0-9]{32})', path)
        if match and match[2] in JOBS:
            job = JOBS[match[2]]
            if match[1] == 'job':
                return self.send_json({k: v for k, v in job.items() if k != 'arquivo'})
            if job.get('arquivo'):
                f = Path(job['arquivo'])
                self.send_response(200)
                self.send_header('Content-Type', 'application/zip')
                self.send_header('Content-Disposition', 'attachment; filename=Seu-Estudio-Perfil.zip')
                self.send_header('Content-Length', str(f.stat().st_size))
                self.end_headers()
                with f.open('rb') as stream:
                    while chunk := stream.read(1024 * 1024):
                        self.wfile.write(chunk)
                return
        return self.send_json({'erro': 'Nao encontrado.'}, 404)
    def do_POST(self):
        origin = self.headers.get('Origin', '')
        if not self.host_ok() or origin not in ('http://127.0.0.1:' + str(PORT), 'http://localhost:' + str(PORT)) or self.headers.get('X-Importador') != NONCE:
            return self.send_json({'erro': 'Pedido bloqueado.'}, 403)
        if self.path != '/baixar':
            return self.send_json({'erro': 'Nao encontrado.'}, 404)
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length < 1 or length > 16000:
                raise ValueError('Pedido invalido.')
            request = json.loads(self.rfile.read(length))
            target_value(request.get('perfil', ''))
            with LOCK:
                if any(j.get('ativo') for j in JOBS.values()):
                    raise ValueError('Ja existe um download em andamento. Aguarde.')
                key = secrets.token_hex(16)
                JOBS[key] = {'estado': 'baixando', 'ativo': True, 'mensagem': 'Conectando ao Instagram...'}
                threading.Thread(target=execute, args=(key, request), daemon=True).start()
            return self.send_json({'id': key})
        except (ValueError, TypeError) as exc:
            return self.send_json({'erro': str(exc)}, 400)

def main():
    global LOADER
    import instaloader
    LOADER = instaloader.Instaloader(compress_json=False, download_video_thumbnails=False, max_connection_attempts=1, request_timeout=45, fatal_status_codes=[429], sanitize_paths=True)
    session = ROOT / '.sessao-instagram'
    if '--login' in sys.argv:
        username = input('Seu usuario do Instagram (sem @): ').strip().lstrip('@')
        target_value(username)
        LOADER.interactive_login(username)
        LOADER.save_session_to_file(str(session))
        (ROOT / '.usuario-instagram').write_text(username, encoding='utf-8')
        print('Sessao salva somente neste computador. Ela nunca entra no ZIP.')
        return
    if session.exists() and (ROOT / '.usuario-instagram').exists():
        LOADER.load_session_from_file((ROOT / '.usuario-instagram').read_text(encoding='utf-8').strip(), str(session))
    print('Importador em http://127.0.0.1:' + str(PORT) + ' - mantenha esta janela aberta.')
    webbrowser.open('http://127.0.0.1:' + str(PORT))
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()

if __name__ == '__main__':
    main()
