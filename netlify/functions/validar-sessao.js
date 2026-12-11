import { resposta, lerCorpo, configuracaoOk, lerSessao } from './_lib/comum.js';

export default async (req) => {
  if (!configuracaoOk()) return resposta({ valida: false });
  const c = await lerCorpo(req);
  const s = lerSessao(c && c.sessao, 'indicador');
  return resposta(s.erro ? { valida: false, motivo: s.erro } : { valida: true, email: s.email });
};
