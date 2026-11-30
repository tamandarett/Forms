/**
 * Configurações centrais da Central de Formulários Tamandaré Tintas
 */

export const STORES = [
  { id: 'morada', shortName: 'Morada', fullName: 'Tamandaré Tintas - Morada', slug: 'Morada' },
  { id: 'visconde', shortName: 'Visconde', fullName: 'Marqui & Venturini - Visconde', slug: 'Visconde' },
  { id: 'paula-leite', shortName: 'Paula Leite', fullName: 'Marqui & Venturini - Paula Leite', slug: 'Paula_Leite' },
  { id: 'salto', shortName: 'Salto', fullName: 'Tamandaré Tintas - Salto', slug: 'Salto' },
  { id: 'vinhedo', shortName: 'Vinhedo', fullName: 'Marqui & Venturini - Vinhedo', slug: 'Vinhedo' },
  { id: 'conceicao', shortName: 'Conceição', fullName: 'Marqui & Venturini - Conceição', slug: 'Conceicao' },
  { id: 'elias-fausto', shortName: 'Elias Fausto', fullName: 'Tamandaré Tintas - Elias Fausto', slug: 'Elias_Fausto' },
  { id: 'maria-jose', shortName: 'Maria José', fullName: 'Tamandaré Tintas - Maria José', slug: 'Maria_Jose' },
  { id: 'itu', shortName: 'Itu', fullName: 'Tamandaré Tintas - Itu', slug: 'Itu' },
];

export function getStoreById(id) {
  return STORES.find((s) => s.id === id) || null;
}

export const FORMS_CATALOG = [
  {
    id: 'protocolo-nfs',
    title: 'Protocolo de NFs de Entrada',
    category: 'Fiscal / Recebimento',
    description: 'Registre notas fiscais de entrada, controle PIX, boleto, frete, NFs lançadas e boletos avulsos.',
    href: 'forms/protocolo-nfs.html',
    icon: 'file-text',
  },
  {
    id: 'pagamento-pix',
    title: 'Protocolo de Pagamento PIX',
    category: 'Financeiro',
    description: 'Solicitação de pagamento bancário via PIX com cálculo automático de vencimento em 5 dias úteis.',
    href: 'forms/pagamento-pix.html',
    icon: 'qr-code',
  },
  {
    id: 'pagamento-faxina',
    title: 'Pagamento de Diarista',
    category: 'Despesas Loja',
    description: 'Recibos de pagamento de diarista com cálculo de total e folha com vários recibos para recorte.',
    href: 'forms/pagamento-faxina.html',
    icon: 'receipt',
  },
  {
    id: 'despesas-viagem',
    title: 'Relatório de Despesas de Viagem',
    category: 'Prestação de Contas',
    description: 'Controle de combustível, manutenção, pedágio, refeição e outros gastos com soma automática.',
    href: 'forms/despesas-viagem.html',
    icon: 'car',
  },
  {
    id: 'uso-loja',
    title: 'Materiais de Uso Loja',
    category: 'Estoque Interno',
    description: 'Requisição de materiais para consumo interno da loja com busca inteligente por código.',
    href: 'forms/uso-loja.html',
    icon: 'package',
  },
];
