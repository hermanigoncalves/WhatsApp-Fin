// Compra real (2026-11-28): checkout_phone_code veio com o DDD ("33"), nao o DDI.
const CAMPOS_TELEFONE = ['checkout_phone', 'phone'];
const CAMPO_CODIGO = 'checkout_phone_code';

// Espelha a funcao SQL normalizar_telefone_br: so digitos, sem zeros de tronco, DDI 55 e
// 9o digito acrescentado em celular de 8 digitos (55 + DDD + [6-9]xxxxxxx). Invalido retorna null.
export function normalizarTelefone(entrada: unknown): string | null {
  if (typeof entrada !== 'string' && typeof entrada !== 'number') return null;
  let d = String(entrada).replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (d.length === 12 && d.startsWith('55') && /[6-9]/.test(d[4])) d = `${d.slice(0, 4)}9${d.slice(4)}`;
  return (d.length === 12 || d.length === 13) && d.startsWith('55') ? d : null;
}

export function telefoneDoComprador(
  buyer: Record<string, unknown> | undefined,
): string | null {
  if (!buyer) return null;
  const codigo = String(buyer[CAMPO_CODIGO] ?? '').replace(/\D/g, '');
  for (const campo of CAMPOS_TELEFONE) {
    const valor = buyer[campo];
    if (typeof valor !== 'string' && typeof valor !== 'number') continue;
    const digitos = String(valor).replace(/\D/g, '');
    const normalizado =
      normalizarTelefone(digitos) ?? (codigo ? normalizarTelefone(codigo + digitos) : null);
    if (normalizado) return normalizado;
  }
  return null;
}
