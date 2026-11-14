import {vContaAtiva} from './account-switcher.mjs';
export function vSeletorIntegracoes(S,esc){return vContaAtiva(S,esc);}
export function vIntegracoes(S, esc) {
  const conta = !S.estado?.demo && (S.estado?.contas?.find((c) => c.id === S.contaId && c.ativa) || S.estado?.contas?.find((c) => c.ativa));
  const nomeAtivo = (S.integracoes || []).find((i) => i.id === S.integracaoId)?.nome || "Zernio";
  return `<section class="cartao secao integracoes-card"><div><span class="rotulo">CONTAS E CLIENTES</span><h2>Integrações Zernio</h2><p class="desc">Conecte tokens diferentes e alterne pela conta no menu lateral. Cada conta mantém posts, mensagens, métricas e rascunhos separados.</p>${conta ? `<div class="integracao-destaque"><small>INTEGRAÇÃO ATIVA AGORA</small><b>${esc(nomeAtivo)} · ${esc(conta.rede)} @${esc(conta.usuario)}</b></div>` : ""}</div>
    <div class="integracao-primeiros-passos" aria-label="Como conectar suas redes sociais">
      <h3>Conecte suas redes em 4 passos</h3>
      <ol>
        <li><b>Abra a Zernio e crie sua conta.</b><p><a href="https://zernio.com" target="_blank" rel="noopener noreferrer">Abrir Zernio ↗</a></p></li>
        <li><b>Conecte suas redes sociais na Zernio.</b><p>No painel da Zernio, conecte Instagram, TikTok ou YouTube e autorize as redes que deseja usar. Para Instagram, use uma conta profissional (empresa ou criador).</p></li>
        <li><b>Crie e copie seu token.</b><p>Abra <a href="https://zernio.com/dashboard/api-keys" target="_blank" rel="noopener noreferrer">API Keys na Zernio ↗</a>, crie uma chave com permissão de leitura e escrita para seus perfis e copie o token.</p></li>
        <li><b>Cole o token no Seu Estúdio.</b><p>Volte aqui, dê um nome à integração, cole o token no campo abaixo e clique em <strong>Conectar integração</strong>. Suas contas conectadas aparecerão no Estúdio.</p></li>
      </ol>
    </div>
    <div class="integracoes-lista">${(S.integracoes || []).map((i) => `<article><div><b>${esc(i.nome)}</b><span class="ajuda">${esc(i.chave)} · ${i.contas.length} conta(s)</span><div class="integracao-acoes">${["instagram","tiktok","youtube"].map(rede=>`<button class="btn sm" data-acao="conectarIntegracaoRede" data-integracao="${esc(i.id)}" data-rede="${rede}">Conectar ${rede==="youtube"?"YouTube":rede==="tiktok"?"TikTok":"Instagram"}</button>`).join("")}<button class="btn sm" data-acao="atualizarIntegracao" data-integracao="${esc(i.id)}">Atualizar contas</button><button class="btn sm perigo" data-acao="removerIntegracao" data-integracao="${esc(i.id)}" aria-label="Remover integração ${esc(i.nome)}">Remover integração</button></div></div><div>${i.contas.map((c) => `<button class="btn sm" data-acao="trocarIntegracao" data-integracao="${esc(i.id)}" data-conta="${esc(c.id)}" ${!c.ativa ? "disabled" : ""}>${S.integracaoId === i.id && S.contaId === c.id ? "✓ " : ""}@${esc(c.usuario)} · ${esc(c.rede)}</button>`).join("") || '<span class="ajuda">Use os botões acima para conectar Instagram, TikTok ou YouTube.</span>'}</div></article>`).join("") || '<p class="ajuda">Nenhuma integração conectada. Siga os passos acima para começar.</p>'}</div>
    <div class="integracao-form"><div class="campo"><label for="integracaoNome">Nome para identificar a integração</label><input id="integracaoNome" type="text" autocomplete="organization" placeholder="Ex.: Cleidson · Instagram" maxlength="80"></div><div class="campo"><label for="integracaoToken">Token do Zernio</label><input id="integracaoToken" type="password" autocomplete="off" placeholder="Cole o token desta integração"></div><button class="btn prim" data-acao="criarIntegracao">Conectar integração</button></div></section>`;
}

export function vConfirmarRemocaoIntegracao(integracao, esc) {
  return `<h2 id="removerIntegracaoTitulo">Remover integração?</h2><p>A chave salva de <strong>${esc(integracao.nome)}</strong> (${esc(integracao.chave)}) e os dados dessa integração no estúdio serão excluídos. Para conectar novamente, será necessário informar o token.</p><p>Publicações e mensagens no Instagram permanecem. Publicações já agendadas no Zernio continuam agendadas.</p><div class="integracao-acoes"><button class="btn" data-acao="cancelarRemocaoIntegracao">Cancelar</button><button class="btn perigo" data-acao="confirmarRemocaoIntegracao" data-integracao="${esc(integracao.id)}">Remover integração e chave</button></div>`;
}
