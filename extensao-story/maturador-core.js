(() => {
  const etapas = {cadastro:'Criar conta',foto:'Foto de perfil',bio:'Biografia',profissional:'Conta profissional',story:'Publicar Story com link + destaque',dm:'Mensagem para você',navegacao:'Navegar e interagir',seguir:'Seguir perfis escolhidos',usuario:'Nome de usuário',nome:'Nome do perfil',zernio:'Conectar dupla à Zernio',testador:'Conectar API oficial'};
  const perfis=texto=>[...new Set(String(texto||'').split(/[\s,;]+/).map(p=>p.replace(/^@/,'').toLowerCase()).filter(Boolean))];
  const comentarios=texto=>String(texto||'').split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
  const finalizados = ['concluido','concluido-com-erros','cancelado'];
  const terminada=s=>['concluido','erro'].includes(s.status);
  // One date per account, stored in its job so retry/resume never changes it.
  function nascimentoAdulto(agora=Date.now(),sorteio=Math.random){
    const hoje=new Date(agora),mes=hoje.getUTCMonth(),dia=hoje.getUTCDate(),ano=hoje.getUTCFullYear(),DIA=86400000;
    const aniversario=y=>Date.UTC(y,mes,Math.min(dia,new Date(Date.UTC(y,mes+1,0)).getUTCDate()));
    const primeiro=aniversario(ano-46)+DIA,ultimo=aniversario(ano-19);
    const n=Math.floor((ultimo-primeiro)/DIA)+1,r=Math.max(0,Math.min(1-Number.EPSILON,Number(sorteio())||0));
    return new Date(primeiro+Math.floor(r*n)*DIA).toISOString().slice(0,10);
  }
  function validar(input = {}) {
    if(!input || typeof input!=='object')throw Error('Escolha as opções da preparação.');
    const c = {modo:input.modo === 'nova' ? 'nova' : 'existente', username:String(input.username || '').trim().replace(/^@/, '').toLowerCase(), bio:String(input.bio || ''), foto:input.foto || '', profissional:!!input.profissional, tipo:input.tipo === 'business' ? 'business' : 'creator', categoria:String(input.categoria || 'Blog pessoal').trim(), navegar:!!input.navegar, seguir:!!input.seguir, destino:input.destino === 'reels' ? 'reels' : input.destino === 'explorar' ? 'explorar' : 'feed', regiao:typeof input.regiao==='string'&&/^[a-z]{2}$/.test(input.regiao)?input.regiao:'global', minutos:Number(input.minutos ?? 5), intervalo:Number(input.intervalo ?? 5),segundoPlano:input.segundoPlano!==false,ritmoHumano:input.ritmoHumano!==false,curtir:!!input.curtir,salvarPosts:!!input.salvarPosts,limiteCurtidas:Number(input.limiteCurtidas??3),limiteSalvos:Number(input.limiteSalvos??3),dm:!!input.dm,dmTexto:String(input.dmTexto||'Olá! Esta é uma mensagem de teste para minha própria conta.').trim(),publicarStory:!!input.publicarStory,novoUsuario:String(input.novoUsuario||'').trim().replace(/^@/,'').toLowerCase()};
    if(input.fotosFeed!==undefined){if(!Array.isArray(input.fotosFeed)||input.fotosFeed.length>20||input.fotosFeed.some(f=>typeof f!=='string'||!/^data:image\/(jpeg|png);base64,[a-z0-9+/]+=*$/i.test(f)||f.length>7000000))throw Error('As fotos do feed precisam ser imagens JPG/PNG válidas.');if(input.fotosFeed.length){c.fotosFeed=input.fotosFeed;c.indiceFoto=Math.max(0,Math.floor(Number(input.indiceFoto)||0));c.foto=c.fotosFeed[c.indiceFoto%c.fotosFeed.length];}}
    // Rotação do Story: uma base por conta, no mesmo índice da foto de perfil.
    if(input.storyFotos!==undefined){if(!Array.isArray(input.storyFotos)||input.storyFotos.length>20||input.storyFotos.some(f=>typeof f!=='string'||!/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(f)||f.length>15*1024*1024))throw Error('As fotos do Story precisam ser JPEG válidas.');if(input.storyFotos.length){c.storyFotos=input.storyFotos;c.indiceFoto=Math.max(0,Math.floor(Number(input.indiceFoto)||0));}}
    c.dispositivo=['ios','macbook','android'].includes(input.dispositivo)?input.dispositivo:'android';c.limparMetadados=input.limparMetadados!==false;c.sirius=input.sirius===true;c.travarUsuario=input.travarUsuario===true;c.fallbackReels=input.fallbackReels!==false;
    // Aquecimento antes do Story: conta recém-criada publicando nos primeiros
    // segundos é descartada com frequência. 0 desliga; o padrão são 20 minutos.
    const esperaPedida=Number(input.esperaStoryMin);
    c.esperaStoryMin=c.publicarStory?Math.min(60,Math.max(0,Math.round(Number.isFinite(esperaPedida)?esperaPedida:(c.modo==='nova'?20:0)))):0;
    // Capa do destaque: uma foto por conta, sempre diferente da imagem do Story.
    if(input.capaDestaques!==undefined){
      const capas=Array.isArray(input.capaDestaques)?input.capaDestaques:[];
      c.capaDestaques=capas.slice(0,20).map(x=>typeof x==='string'&&/^data:image\/jpeg;base64,/.test(x)&&x.length<2*1024*1024?x:'');
    }
    // Rota de exploração vinda do painel (país escolhido na Rotina). Só caminho interno.
    c.rotaNavegacao=typeof input.rotaNavegacao==='string'&&/^\/[a-z0-9][a-z0-9/_-]{0,80}$/i.test(input.rotaNavegacao.trim())?input.rotaNavegacao.trim():'';
    if (!/^[a-z0-9._]{1,30}$/.test(c.username)) throw Error('Informe o @usuário do Instagram que será preparado.');
    c.comentar=!!input.comentar;c.comentariosTexto=String(input.comentariosTexto||'').trim();c.limiteComentarios=Number(input.limiteComentarios??2);
    c.seguir=!!input.seguir;c.perfisSeguir=perfis(input.perfisSeguir).join('\n');
    if(!Number.isInteger(c.limiteComentarios)||c.limiteComentarios<1||c.limiteComentarios>5)throw Error('Escolha de 1 a 5 comentários por rotina.');
    if(c.comentar){const textos=comentarios(c.comentariosTexto);if(!c.navegar)throw Error('Ative a navegação para comentar posts.');if(!textos.length||textos.length>20||textos.some(t=>[...t].length>220||/[\u0000-\u001f\u007f]/.test(t)))throw Error('Informe de 1 a 20 comentários, um por linha, com até 220 caracteres cada.');}
    if(c.seguir){const alvos=perfis(c.perfisSeguir);if(!alvos.length||alvos.length>10||alvos.some(p=>! /^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(p)||p.includes('..')||p===c.username))throw Error('Informe até 10 perfis válidos para seguir, diferentes da própria conta.');}
    // Criar conta: nome e @ vão no próprio formulário de cadastro; depois só foto e bio mudam no perfil.
    if (c.modo === 'nova') c.novoUsuario = '';
    c.nomePerfil = c.modo === 'nova' ? '' : String(input.nomePerfil || '').replace(/\s+/g, ' ').trim().slice(0, 80); // nome de exibição do perfil existente (etapa "Nome do perfil")
    if (c.novoUsuario && (!/^[a-z0-9._]{3,30}$/.test(c.novoUsuario) || /^\.|\.$|\.\./.test(c.novoUsuario))) throw Error('O novo @ deve ter de 3 a 30 letras, números, ponto ou _ (sem ponto no começo/fim).');
    if ([...c.bio].length > 150) throw Error('A bio deve ter até 150 caracteres.');
    if (c.foto && (!/^data:image\/(jpeg|png);base64,[a-z0-9+/]+=*$/i.test(c.foto) || c.foto.length > 7 * 1024 * 1024)) throw Error('Escolha uma foto JPG ou PNG de até 5 MB.');
    if (!c.categoria || c.categoria.length > 80) throw Error('Informe uma categoria de até 80 caracteres.');
    if (!Number.isInteger(c.minutos) || c.minutos < 1 || c.minutos > 30 || !Number.isInteger(c.intervalo) || c.intervalo < 2 || c.intervalo > 60) throw Error('Use 1 a 30 minutos, com intervalo de 2 a 60 segundos.');
    for(const n of [c.limiteCurtidas,c.limiteSalvos])if(!Number.isInteger(n)||n<1||n>5)throw Error('Escolha de 1 a 5 posts por ação nesta rotina.');
    if((c.curtir||c.salvarPosts)&&!c.navegar)throw Error('Ative a navegação para curtir ou salvar posts.');
    if(c.dm&&(!c.dmTexto||c.dmTexto.length>400))throw Error('A mensagem para você deve ter de 1 a 400 caracteres.');
    if(c.publicarStory){const s=input.story;if(input.confirmarStory!==true||!s||!/^data:image\/jpeg;base64,/.test(s.imageDataUrl||'')||s.imageDataUrl.length>15*1024*1024)throw Error('Escolha um rascunho de Story e confirme sua publicação na revisão.');let u;try{u=new URL(s.link);}catch{}if(!u||u.protocol!=='https:'||u.username||u.password||!s.buttonText?.trim()||s.buttonText.length>30)throw Error('Complete o link HTTPS e o texto do Story salvo antes de usar na rotina.');const destaque=String(s.highlight||'').trim().slice(0,16);c.story={imageDataUrl:s.imageDataUrl,link:s.link,buttonText:s.buttonText,style:s.style||{},mention:s.mention||null,linkNativo:['auto','sempre','nunca'].includes(s.linkNativo)?s.linkNativo:'auto',...(destaque?{highlight:destaque}:{})};c.repetirHoras=Math.min(168,Math.max(0,Math.round(Number(input.repetirHoras)||0)));const geo=s.geometry;if(s.stickerPng===true&&geo&&[geo.x,geo.y,geo.width,geo.height].every(n=>Number.isFinite(Number(n))&&Number(n)>0&&Number(n)<=1)){c.story.stickerPng=true;c.story.geometry={x:Number(geo.x),y:Number(geo.y),width:Number(geo.width),height:Number(geo.height)};}if(c.storyFotos?.length){c.story.imageDataUrl=c.storyFotos[c.indiceFoto%c.storyFotos.length];}}
    if (c.modo === 'nova') {
      c.email = String(input.email || '').trim().toLowerCase(); c.nome = String(input.nome || '').trim(); c.nascimento = String(input.nascimento || '');
      // Número comprado no SMS Bear (55 + DDD + número): o telefone entra no lugar do
      // e-mail e o código chega por SMS, entregue pelo painel.
      const numero = c.email.replace(/\D/g, '');
      c.sms = /^55\d{10,11}$/.test(numero);
      if (c.sms) c.email = numero;
      if (!c.sms && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) || c.email.length > 254)) throw Error('Informe o e-mail que receberá a confirmação.');
      if (!c.nome || c.nome.length > 80) throw Error('Informe seu nome para o cadastro.');
      const d = new Date(c.nascimento + 'T12:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c.nascimento) || !Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== c.nascimento || d > new Date() || d.getUTCFullYear() < 1900) throw Error('Informe uma data de nascimento válida.');
    }
    c.aceitarTestador=input.aceitarTestador===true;
    // O link de autorização ainda é opcional: só a aceitação do convite depende
    // apenas da sessão da própria conta.
    c.oauthInstagram=String(input.oauthInstagram||'').trim().slice(0,600);
    if(c.oauthInstagram&&!/^https:\/\//i.test(c.oauthInstagram))c.oauthInstagram='';
    c.conectarZernio=c.modo==='nova'&&input.conectarZernio===true;
    if(c.conectarZernio&&c.novoUsuario)throw Error('Para conectar a dupla Zernio, informe o @ final na lista e deixe a troca de usuário desativada.');
    if(c.conectarZernio)c.profissional=true;
    const plano = Object.keys(etapas).filter(k => k === 'cadastro' ? c.modo === 'nova' : k === 'foto' ? !!c.foto : k === 'bio' ? !!c.bio.trim() : k === 'profissional' ? c.profissional : k==='story'?c.publicarStory:k==='dm'?c.dm:k==='seguir'?c.seguir:k==='usuario'?!!c.novoUsuario:k==='nome'?!!c.nomePerfil:k==='zernio'?c.conectarZernio:k==='testador'?c.aceitarTestador:c.navegar);
    if (!plano.length) throw Error('Escolha foto, bio, novo @, nome, conta profissional ou navegação.');
    return {config:c, etapas:plano.map(id => ({id, nome:etapas[id], status:'pendente'}))};
  }
  // Posts the routine liked or saved, for the console and the report (no secrets involved).
  function postsResumo(j) {
    return (j.interacoes || []).filter(i => i.estado !== 'enviando').slice(-30).map(i => ({acao:i.acao, estado:i.estado, postKey:i.postKey, url:i.url || '', autor:i.autor || '', legenda:i.legenda || '',comentario:i.comentario || ''}));
  }
  function resumo(j) {
    if (!j) return null;
    return {id:j.id, sirius:!!j.config.sirius, acesso:j.acesso?{estado:j.acesso.estado}:null, confirmacaoEmail:j.confirmacaoEmail?{estado:j.confirmacaoEmail.estado,email:j.confirmacaoEmail.email,em:j.confirmacaoEmail.em,recebidoEm:j.confirmacaoEmail.recebidoEm}:null, precisaEmail:j.precisaEmail || null, username:j.config.username, usuarioFinal:j.usuarioFinal || '', email:j.config.email || '', status:j.status, conectarZernio:!!j.config.conectarZernio, nota:j.nota || '', etapas:j.etapas, etapa:j.etapas.find(s => !terminada(s))?.id || null, criadoEm:j.criadoEm, atualizadoEm:j.atualizadoEm, tempoSegundos:j.tempoSegundos || 0, minutos:j.config.minutos, roladas:j.roladas || 0, precisaSenha:!!j.precisaSenha,tabId:j.tabId,eventos:(j.eventos||[]).slice(-100),comentarios:(j.interacoes||[]).filter(i=>i.acao==='comentar'&&i.estado==='confirmado').length,seguidos:(j.seguimentos||[]).filter(i=>i.estado==='confirmado').length,solicitacoes:(j.seguimentos||[]).filter(i=>i.estado==='solicitado').length,seguimentos:(j.seguimentos||[]).map(i=>({username:i.username,estado:i.estado})),curtidas:(j.interacoes||[]).filter(i=>i.acao==='curtir'&&i.estado==='confirmado').length,salvos:(j.interacoes||[]).filter(i=>i.acao==='salvar'&&i.estado==='confirmado').length,segundoPlano:j.config.segundoPlano!==false,intervalo:j.config.intervalo,posts:postsResumo(j),bloqueioInstagram:!!j.bloqueioInstagram,ritmoHumano:j.config.ritmoHumano!==false,precisaCredenciais:!!j.precisaCredenciais,autoRetomar:!!j.autoRetomar,gmailPronto:!!j.gmail?.pronto,cadastroEnviado:!!j.cadastroEnviado,emailPendente:!!j.emailPendente,codigoHydra:!!(j.emailPendente&&(/@(?:mail|email|yandex|icloud)\.com$/.test(j.config?.email||'')||j.lote?.contas?.[j.lote.indice]?.hydra===true)),lote:resumoLote(j.lote)};
  }
  // Only e-mail, @usuário and per-account outcomes leave the worker; never passwords, photo or Story image.
  function resumoLote(l) {
    if (!l) return null;
    return {indice:l.indice, total:l.contas.length, contas:l.contas.map(c => ({email:c.email, username:c.username,...(c.hydra?{hydra:true}:{}), ...(c.nascimento?{nascimento:c.nascimento}:{}), status:c.status, erro:c.erro||'', curtidas:c.resultado?.curtidas ?? null, salvos:c.resultado?.salvos ?? null,comentarios:c.resultado?.comentarios??null,seguidos:c.resultado?.seguidos??null,solicitacoes:c.resultado?.solicitacoes??null,seguimentos:c.resultado?.seguimentos||[], posts:c.resultado?.posts || null, etapas:c.resultado?.etapas || null, eventos:(c.resultado?.eventos || []).slice(-40)}))};
  }
  function codigo(texto) {
    const matches = [...String(texto || '').matchAll(/(?:^|\D)(\d{6})(?=\D|$)/g)].map(m => m[1]);
    const unicos = [...new Set(matches)];
    if (unicos.length !== 1) throw Error('Abra somente a mensagem do Instagram que contém o código de seis dígitos, ou cole o código no Maturador.');
    return unicos[0];
  }
  globalThis.EstudioMaturadorCore = {validar,resumo,codigo,finalizados,terminada,postsResumo,perfis,comentarios,nascimentoAdulto};
})();
