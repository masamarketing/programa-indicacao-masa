import { resposta, lerCorpo, emailValido, normalizarEmail, configuracaoOk, loja, conferirSenha, criarSessao, chamarN8n, tentativasEsgotadas, zerarTentativas } from './_lib/comum.js';

export default async (req) => {
  if (!configuracaoOk()) return resposta({ ok: false, erro_tecnico: true, error: 'configuracao_pendente' });
  const c = await lerCorpo(req);
  if (!c) return resposta({ ok: false, error: 'Pedido inválido.' }, 400);
  const email = normalizarEmail(c.email);
  const senha = String(c.senha || '');
  if (!emailValido(email) || !senha) return resposta({ ok: false, error: 'E-mail ou senha incorretos.' });
  if (await tentativasEsgotadas('login:' + email))
    return resposta({ ok: false, error: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' });

  const u = await loja('indicadores').get(email, { type: 'json' });
  if (!u) {
    // Sem conta: diz se é cliente (e precisa criar a conta) ou se não é cliente
    const v = await chamarN8n('testems-valida-cliente', { email });
    if (v.erro) return resposta({ ok: false, erro_tecnico: true, error: v.erro });
    if (!v.dados || !v.dados.cliente) return resposta({ ok: false, motivo: 'nao_cliente' });
    return resposta({ ok: false, error: 'Você ainda não criou sua conta. Clique em Criar conta.' });
  }
  if (!conferirSenha(senha, u.sal, u.hash)) return resposta({ ok: false, error: 'E-mail ou senha incorretos.' });
  await zerarTentativas('login:' + email);
  return resposta({ ok: true, email, token: criarSessao(email, 'indicador') });
};
