import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const PREFIXO_ENC = 'enc:v1:';

export class ErroCifra extends Error {
  codigo: 'SEM_CHAVE' | 'CHAVE_INCORRETA' | 'FORMATO';
  constructor(codigo: ErroCifra['codigo']) {
    super(codigo);
    this.name = 'ErroCifra';
    this.codigo = codigo;
  }
}

export const MENSAGEM_ERRO_CIFRA: Record<ErroCifra['codigo'], string> = {
  SEM_CHAVE: 'CREDENCIAIS_ENCRYPTION_KEY não está configurada no servidor.',
  CHAVE_INCORRETA: 'As credenciais foram cifradas com outra CREDENCIAIS_ENCRYPTION_KEY. Restaure a chave anterior ou salve as credenciais de novo.',
  FORMATO: 'Credencial cifrada em formato inválido no banco.',
};

const derivarChave = (segredo: string) => createHash('sha256').update(segredo, 'utf8').digest();

export function cifrarValor(valor: string, segredo: string | undefined): string {
  if (!segredo) throw new ErroCifra('SEM_CHAVE');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', derivarChave(segredo), iv);
  const cifrado = Buffer.concat([cipher.update(valor, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIXO_ENC}${iv.toString('base64')}:${tag.toString('base64')}:${cifrado.toString('base64')}`;
}

export function decifrarValor(valor: string, segredo: string | undefined): string {
  if (!valor.startsWith(PREFIXO_ENC)) return valor;
  if (!segredo) throw new ErroCifra('SEM_CHAVE');
  const partes = valor.slice(PREFIXO_ENC.length).split(':');
  if (partes.length !== 3) throw new ErroCifra('FORMATO');
  const [ivB64, tagB64, dadosB64] = partes;
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  if (iv.length !== 12 || tag.length !== 16) throw new ErroCifra('FORMATO');
  try {
    const decipher = createDecipheriv('aes-256-gcm', derivarChave(segredo), iv, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(Buffer.from(dadosB64, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    throw new ErroCifra('CHAVE_INCORRETA');
  }
}

export function prepararLeitura(valorBanco: string | undefined, valorEnv: string | undefined, segredo: string | undefined): { valor: string | undefined; recifrar: string | null } {
  const bruto = valorBanco || valorEnv;
  if (!bruto) return { valor: undefined, recifrar: null };
  const valor = decifrarValor(bruto, segredo);
  const recifrar = valorBanco && !valorBanco.startsWith(PREFIXO_ENC) && segredo ? cifrarValor(valorBanco, segredo) : null;
  return { valor, recifrar };
}
