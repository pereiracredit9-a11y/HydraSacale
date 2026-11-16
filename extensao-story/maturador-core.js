(() => {
  const etapas = {cadastro:'Criar conta',foto:'Foto de perfil',bio:'Biografia',profissional:'Conta profissional',navegacao:'Navegar no Instagram'};
  const finalizados = ['concluido','cancelado'];
  function validar(input = {}) {
    if(!input || typeof input!=='object')throw Error('Escolha as opções da preparação.');
    const c = {modo:input.modo === 'nova' ? 'nova' : 'existente', username:String(input.username || '').trim().replace(/^@/, '').toLowerCase(), bio:String(input.bio || ''), foto:input.foto || '', profissional:!!input.profissional, tipo:input.tipo === 'business' ? 'business' : 'creator', categoria:String(input.categoria || 'Criador de conteúdo').trim(), navegar:!!input.navegar, destino:input.destino === 'reels' ? 'reels' : 'feed', minutos:Number(input.minutos ?? 5), intervalo:Number(input.intervalo ?? 12)};
    if (!/^[a-z0-9._]{1,30}$/.test(c.username)) throw Error('Informe o @usuário do Instagram que será preparado.');
    if ([...c.bio].length > 150) throw Error('A bio deve ter até 150 caracteres.');
    if (c.foto && (!/^data:image\/(jpeg|png);base64,[a-z0-9+/]+=*$/i.test(c.foto) || c.foto.length > 7 * 1024 * 1024)) throw Error('Escolha uma foto JPG ou PNG de até 5 MB.');
    if (!c.categoria || c.categoria.length > 80) throw Error('Informe uma categoria de até 80 caracteres.');
    if (!Number.isInteger(c.minutos) || c.minutos < 1 || c.minutos > 30 || !Number.isInteger(c.intervalo) || c.intervalo < 5 || c.intervalo > 60) throw Error('Use 1 a 30 minutos, com intervalo de 5 a 60 segundos.');
    if (c.modo === 'nova') {
      c.email = String(input.email || '').trim().toLowerCase(); c.nome = String(input.nome || '').trim(); c.nascimento = String(input.nascimento || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) || c.email.length > 254) throw Error('Informe o e-mail que receberá a confirmação.');
      if (!c.nome || c.nome.length > 80) throw Error('Informe seu nome para o cadastro.');
      const d = new Date(c.nascimento + 'T12:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c.nascimento) || !Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== c.nascimento || d > new Date() || d.getUTCFullYear() < 1900) throw Error('Informe uma data de nascimento válida.');
    }
    const plano = Object.keys(etapas).filter(k => k === 'cadastro' ? c.modo === 'nova' : k === 'foto' ? !!c.foto : k === 'bio' ? !!c.bio.trim() : k === 'profissional' ? c.profissional : c.navegar);
    if (!plano.length) throw Error('Escolha foto, bio, conta profissional ou navegação.');
    return {config:c, etapas:plano.map(id => ({id, nome:etapas[id], status:'pendente'}))};
  }
  function resumo(j) {
    if (!j) return null;
    return {id:j.id, username:j.config.username, email:j.config.email || '', status:j.status, nota:j.nota || '', etapas:j.etapas, etapa:j.etapas.find(s => s.status !== 'concluido')?.id || null, criadoEm:j.criadoEm, atualizadoEm:j.atualizadoEm, tempoSegundos:j.tempoSegundos || 0, minutos:j.config.minutos, roladas:j.roladas || 0, precisaSenha:!!j.precisaSenha,tabId:j.tabId,eventos:(j.eventos||[]).slice(-40)};
  }
  function codigo(texto) {
    const matches = [...String(texto || '').matchAll(/(?:^|\D)(\d{6})(?=\D|$)/g)].map(m => m[1]);
    const unicos = [...new Set(matches)];
    if (unicos.length !== 1) throw Error('Abra somente a mensagem do Instagram que contém o código de seis dígitos, ou cole o código no Maturador.');
    return unicos[0];
  }
  globalThis.EstudioMaturadorCore = {validar,resumo,codigo,finalizados};
})();
