import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { tipoArquivo, uploadDireto } from '../public/js/media-upload.mjs';

test('mobile files without MIME types use their extension without relabeling HEIC', () => {
  assert.equal(tipoArquivo({ name: 'CAMERA.MOV', type: '' }), 'video/quicktime');
  assert.equal(tipoArquivo({ name: 'foto.JPG', type: 'application/octet-stream' }), 'image/jpeg');
  assert.equal(tipoArquivo({ name: 'video.m4v', type: 'video/x-m4v' }), 'video/mp4');
  assert.equal(tipoArquivo({ name: 'foto.HEIC', type: 'image/heic' }), 'image/heic');
  assert.equal(tipoArquivo({ name: 'foto.HEIC', type: '' }), '');
});

test('upload works without AbortSignal.timeout and signs the same MIME used for PUT', async t => {
  const oldDocument = globalThis.document;
  const oldFetch = globalThis.fetch;
  const oldTimeout = AbortSignal.timeout;
  t.after(() => { globalThis.document = oldDocument; globalThis.fetch = oldFetch; AbortSignal.timeout = oldTimeout; });
  AbortSignal.timeout = undefined;
  globalThis.document = { createElement(tag) {
    assert.equal(tag, 'video');
    return {
      videoWidth: 1080, videoHeight: 1920, duration: 10,
      removeAttribute() {}, load() {},
      set src(value) { queueMicrotask(() => this.onloadedmetadata?.()); },
    };
  } };
  const file = new File([await readFile(new URL('../demo/exemplo-reels-5-minutos/video.mp4',import.meta.url))], 'CAMERA.MOV');
  let signed;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://storage.example/upload');
    assert.equal(options.headers['Content-Type'], signed.tipo);
    assert.ok(options.body instanceof File);
    assert.equal(options.body.size,file.size);
    assert.notEqual(options.body,file);
    assert.ok(options.signal instanceof AbortSignal);
    return { ok: true };
  };
  const result = await uploadDireto({ arquivo: file, nome: file.name, urlLocal: 'blob:camera', tipoMidia: 'imagem' }, async (path, options) => {
    assert.equal(path, 'publicacao-upload');
    signed = options.corpo;
    return { uploadUrl: 'https://storage.example/upload', publicUrl: 'https://storage.example/video' };
  });
  assert.equal(signed.tipo, 'video/quicktime');
  assert.equal(result.tipo, 'video');
  assert.equal(result.dur, 10);
});

test('unsupported iPhone photos fail before upload with an actionable message', async () => {
  await assert.rejects(uploadDireto({ arquivo: { name: 'foto.heic', type: 'image/heic' } }, () => assert.fail('must not request upload')), /HEIC.*JPG/);
});
