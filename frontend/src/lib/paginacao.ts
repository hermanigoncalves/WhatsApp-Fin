export async function lerTodasPaginas<T>(
  buscar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  tamanho = 1000,
): Promise<T[]> {
  const todas: T[] = [];
  for (let de = 0; ; de += tamanho) {
    const { data, error } = await buscar(de, de + tamanho - 1);
    if (error) throw error;
    todas.push(...(data || []));
    if (!data || data.length < tamanho) break;
  }
  return todas;
}
