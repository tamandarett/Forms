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
    description: 'Protocolo de conferência e envio de notas fiscais de entrada para lançamento.',
    href: 'forms/protocolo-nfs.html',
    icon: 'file-text',
  },
  {
    id: 'pagamento-pix',
    title: 'Protocolo de Pagamento PIX',
    category: 'Financeiro',
    description: 'Solicitação de pagamento bancário via PIX para fornecedores.',
    href: 'forms/pagamento-pix.html',
    icon: 'qr-code',
  },
  {
    id: 'pagamento-faxina',
    title: 'Pagamento de Diarista',
    category: 'Despesas Loja',
    description: 'Formulário para pagamento e recibo de diarista.',
    href: 'forms/pagamento-faxina.html',
    icon: 'receipt',
  },
  {
    id: 'despesas-viagem',
    title: 'Relatório de Despesas de Viagem',
    category: 'Prestação de Contas',
    description: 'Prestação de contas de combustível, pedágio, refeição e manutenção em viagens.',
    href: 'forms/despesas-viagem.html',
    icon: 'car',
  },
  {
    id: 'uso-loja',
    title: 'Materiais de Uso Loja',
    category: 'Estoque Interno',
    description: 'Formulário para dar baixa nos materiais já utilizados pela loja.',
    href: 'forms/uso-loja.html',
    icon: 'package',
  },
  {
    id: 'transferencia-interna',
    title: 'Relação de Transferência Interna',
    category: 'Malote / Matriz',
    description: 'Relação de documentos enviados via malote para redistribuição a outra unidade.',
    href: 'forms/transferencia-interna.html',
    icon: 'arrow-left-right',
  },
];
