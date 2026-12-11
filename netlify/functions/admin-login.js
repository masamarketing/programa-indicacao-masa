import { resposta, lerCorpo, normalizarEmail, configuracaoOk, loja, conferirSenha, gerarHash, criarSessao, adminsPermitidos, tentativasEsgotadas, zerarTentativas } from './_lib/comum.js';

// Entrada do painel admin. No primeiro acesso de um e-mail autorizado, a senha enviada
// com "definir: true" vira a senha dele. Depois disso, só confere.
export default async (req) => {
  if (!configuracaoOk()) return resposta({ ok: false, error: 'configuracao_pendente' });
  const c = await lerCorpo(req);
  if (!c) return resposta({ ok: false, error: 'Pedido inválido.' }, 400);
  const email = normalizarEmail(c.email);
  const senha = String(c.senha || '');
  if (!adminsPermitidos().includes(email)) return resposta({ ok: false, error: 'nao_autorizado' });
  if (await tentativasEsgotadas('admin:' + email))
    return resposta({ ok: false, mensagem: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' });

  const admins = loja('admins');
  const a = await admins.get(email, { type: 'json' });
  if (!a) {
    if (!c.definir) return resposta({ ok: false, primeiro_acesso: true });
    if (senha.length < 10) return resposta({ ok: false, primeiro_acesso: true, mensagem: 'A senha do painel precisa ter pelo menos 10 caracteres.' });
    const { sal, hash } = gerarHash(senha);
    await admins.setJSON(email, { email, sal, hash, criado_em: new Date().toISOString() });
  } else if (!conferirSenha(senha, a.sal, a.hash)) {
    return resposta({ ok: false, mensagem: 'E-mail ou senha incorretos.' });
  }
  await zerarTentativas('admin:' + email);
  return resposta({ ok: true, email, token: criarSessao(email, 'admin') });
};
