// Funções compartilhadas pelas funções do Programa de Indicação MASA.
// Variáveis de ambiente (configuradas no Netlify, nunca no código):
//   N8N_CHAVE       segredo enviado ao n8n no cabeçalho x-masa-chave (o mesmo da credencial do n8n)
//   SESSAO_SEGREDO  segredo usado para assinar as sessões
//   ADMIN_EMAILS    e-mails com acesso ao painel admin, separados por vírgula
//   N8N_URL         endereço base do n8n (opcional)
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

const N8N_URL = (process.env.N8N_URL || 'https://n8n-oscgogwok0oo0ockgc0gsc8s.76.13.169.252.sslip.io').replace(/\/$/, '');
const DIAS_SESSAO = 30;

export const resposta = (dados, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

export const lerCorpo = async (req) => {
  if (req.method !== 'POST') return null;
  try { return await req.json(); } catch { return null; }
};

export const emailValido = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 200;
export const normalizarEmail = (v) => String(v || '').trim().toLowerCase();

export const configuracaoOk = () => !!(process.env.N8N_CHAVE && process.env.SESSAO_SEGREDO);

export const loja = (nome) => getStore({ name: nome, consistency: 'strong' });

// ---------- senhas ----------
export const gerarHash = (senha) => {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(senha, sal, 64).toString('hex');
  return { sal, hash };
};
export const conferirSenha = (senha, sal, hash) => {
  if (!sal || !hash) return false;
  const calc = crypto.scryptSync(senha, sal, 64);
  const salvo = Buffer.from(hash, 'hex');
  return salvo.length === calc.length && crypto.timingSafeEqual(salvo, calc);
};

// ---------- sessões assinadas ----------
const assinar = (texto) => crypto.createHmac('sha256', process.env.SESSAO_SEGREDO).update(texto).digest('base64url');

export const criarSessao = (email, papel) => {
  const dados = Buffer.from(JSON.stringify({ e: email, p: papel, x: Date.now() + DIAS_SESSAO * 864e5 })).toString('base64url');
  return dados + '.' + assinar(dados);
};

export const lerSessao = (token, papel) => {
  if (!token || typeof token !== 'string' || token.indexOf('.') < 0) return { erro: 'sessao_invalida' };
  const [dados, assinatura] = token.split('.');
  const esperado = assinar(dados);
  if (!assinatura || assinatura.length !== esperado.length ||
      !crypto.timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperado))) return { erro: 'sessao_invalida' };
  let s;
  try { s = JSON.parse(Buffer.from(dados, 'base64url').toString()); } catch { return { erro: 'sessao_invalida' }; }
  if (s.p !== papel) return { erro: 'sessao_invalida' };
  if (!s.x || s.x < Date.now()) return { erro: 'sessao_expirada' };
  return { email: s.e };
};

// ---------- n8n ----------
export const chamarN8n = async (caminho, corpo) => {
  let r;
  try {
    r = await fetch(`${N8N_URL}/webhook/${caminho}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-masa-chave': process.env.N8N_CHAVE },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(25000)
    });
  } catch {
    return { erro: 'webhook_indisponivel' };
  }
  if (r.status === 404) return { erro: 'webhook_indisponivel' };
  if (!r.ok) return { erro: 'crm_recusou' };
  try {
    const j = await r.json();
    return { dados: Array.isArray(j) ? j[0] : j };
  } catch {
    return { erro: 'resposta_invalida' };
  }
};

// ---------- limite simples de tentativas por e-mail ----------
export const tentativasEsgotadas = async (chave) => {
  const store = loja('tentativas');
  const agora = Date.now();
  const atual = (await store.get(chave, { type: 'json' })) || { n: 0, desde: agora };
  if (agora - atual.desde > 15 * 60e3) { atual.n = 0; atual.desde = agora; }
  atual.n += 1;
  await store.setJSON(chave, atual);
  return atual.n > 8;
};
export const zerarTentativas = (chave) => loja('tentativas').delete(chave);

export const adminsPermitidos = () =>
  String(process.env.ADMIN_EMAILS || 'msaranti@masamarketing.com.br').split(',').map(normalizarEmail).filter(Boolean);
