import { resposta, lerCorpo, configuracaoOk, lerSessao, loja, chamarN8n } from './_lib/comum.js';

export default async (req) => {
  if (!configuracaoOk()) return resposta({ erro_tecnico: true, error: 'configuracao_pendente' });
  const c = await lerCorpo(req);
  const s = lerSessao(c && c.sessao, 'indicador');
  if (s.erro) return resposta({ ok: false, motivo: s.erro });

  const r = await chamarN8n('testems-consulta-indicador', { email: s.email });
  if (r.erro) return resposta({ erro_tecnico: true, error: r.erro });
  const u = await loja('indicadores').get(s.email, { type: 'json' });
  return resposta(Object.assign({}, r.dados, { encontrado: true, nome: (u && u.nome) || '' }));
};
