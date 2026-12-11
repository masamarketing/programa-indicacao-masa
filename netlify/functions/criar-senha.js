import { resposta, lerCorpo, emailValido, normalizarEmail, configuracaoOk, loja, gerarHash, criarSessao, chamarN8n, tentativasEsgotadas } from './_lib/comum.js';

export default async (req) => {
  if (!configuracaoOk()) return resposta({ ok: false, erro_tecnico: true, error: 'configuracao_pendente' });
  const c = await lerCorpo(req);
  if (!c) return resposta({ ok: false, error: 'Pedido inválido.' }, 400);
  const nome = String(c.nome || '').trim().slice(0, 120);
  const email = normalizarEmail(c.email);
  const senha = String(c.senha || '');
  if (!nome || !emailValido(email) || senha.length < 8 || senha.length > 200)
    return resposta({ ok: false, error: 'Confira nome, e-mail e senha (mínimo de 8 caracteres).' });
  if (await tentativasEsgotadas('cadastro:' + email))
    return resposta({ ok: false, error: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' });

  const usuarios = loja('indicadores');
  if (await usuarios.get(email)) return resposta({ ok: false, error: 'Este e-mail já tem conta. Use a opção Entrar.' });

  const v = await chamarN8n('testems-valida-cliente', { email });
  if (v.erro) return resposta({ ok: false, erro_tecnico: true, error: v.erro });
  if (!v.dados || !v.dados.cliente) return resposta({ ok: false, motivo: 'nao_cliente' });

  const { sal, hash } = gerarHash(senha);
  await usuarios.setJSON(email, { nome, email, sal, hash, criado_em: new Date().toISOString() });
  return resposta({ ok: true, email, token: criarSessao(email, 'indicador') });
};
