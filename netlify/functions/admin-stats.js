import { resposta, lerCorpo, configuracaoOk, lerSessao, adminsPermitidos, chamarN8n } from './_lib/comum.js';

export default async (req) => {
  if (!configuracaoOk()) return resposta({ ok: false, error: 'configuracao_pendente' });
  const c = await lerCorpo(req);
  const s = lerSessao(c && c.token, 'admin');
  if (s.erro) return resposta({ ok: false, error: s.erro });
  if (!adminsPermitidos().includes(s.email)) return resposta({ ok: false, error: 'nao_autorizado' });

  const r = await chamarN8n('testems-painel-adm', {});
  if (r.erro) return resposta({ ok: false, error: r.erro });
  return resposta(Object.assign({ ok: true }, r.dados));
};
