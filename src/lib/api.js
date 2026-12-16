// Camada de dados: todas as chamadas ao Supabase passam por aqui.
// Vantagens: mensagens de erro em português num só lugar, paginação automática
// (o Supabase corta em 1000 linhas por consulta) e conferência de "nada foi alterado".
import { supabase } from './supabase'
import { hoje, intervaloMes, mesAtual } from './datas'

export class ErroApi extends Error {
  constructor(mensagem, codigo) { super(mensagem); this.name = 'ErroApi'; this.codigo = codigo }
}

const SEM_FUNCAO = 'Esta função ainda não foi instalada no banco. Rode o arquivo supabase/melhorias.sql no SQL Editor do Supabase.'
const GERAIS = {
  '42501': 'Você não tem permissão para fazer isso.',
  '23505': 'Já existe um registro com esses dados.',
  '23503': 'Este registro está ligado a outros dados e não pode ser alterado assim.',
  '23514': 'Algum valor informado não é aceito. Confira os campos.',
  '22P02': 'Algum valor informado está em formato inválido.',
  PGRST202: SEM_FUNCAO,
  '42883': SEM_FUNCAO,
}

function traduzir(error, padrao, extras = {}) {
  const msg = error.message || ''
  if (extras[error.code]) return extras[error.code]
  if (error.code === 'PGRST301' || /jwt expired/i.test(msg)) return 'Sua sessão expirou. Entre novamente.'
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
  return GERAIS[error.code] || padrao
}

async function rodar(consulta, padrao, extras) {
  const { data, error } = await consulta
  if (error) throw new ErroApi(traduzir(error, padrao, extras), error.code)
  return data
}

// update/delete que não acham nenhuma linha não dão erro no Supabase (RLS ou id inexistente).
// Aqui isso vira erro de verdade, para a tela não mostrar "salvo" quando nada mudou.
async function alterar(consulta, padrao, extras) {
  const data = await rodar(consulta, padrao, extras)
  if (!data?.length) throw new ErroApi('Nada foi alterado. O registro pode ter sido removido ou você não tem permissão.')
  return data
}

// Busca todas as linhas, de 1000 em 1000. `montar` precisa devolver uma consulta NOVA a cada chamada
// e ordenar por uma coluna única (id) no fim, para as páginas não se repetirem.
export async function buscarTudo(montar, padrao = 'Não foi possível carregar os dados.') {
  const TAM = 1000, todos = []
  for (let de = 0; ; de += TAM) {
    const { data, error } = await montar().range(de, de + TAM - 1)
    if (error) throw new ErroApi(traduzir(error, padrao), error.code)
    todos.push(...data)
    if (data.length < TAM) return todos
  }
}

const noPeriodo = (q, { func, de, ate }) => {
  if (func) q = q.eq('funcionario_id', func)
  if (de) q = q.gte('data_pagamento', de)
  if (ate) q = q.lte('data_pagamento', ate)
  return q
}

export const funcoes = {
  listar: () => rodar(supabase.from('funcoes').select('id, nome, categoria').order('categoria', { nullsFirst: false }).order('nome'), 'Não foi possível carregar as funções.'),
}

export const funcionarios = {
  listar: () => buscarTudo(() => supabase.from('funcionarios').select('*, funcoes(nome)').order('nome_completo').order('id'), 'Não foi possível carregar os funcionários.'),
  opcoes: () => buscarTudo(() => supabase.from('funcionarios').select('id, nome_completo, valor_pagamento, chave_pix, tipo_chave_pix, status, arquivado').order('nome_completo').order('id'), 'Não foi possível carregar os funcionários.'),

  async nomeDoCpf(cpf, ignorarId) {
    if (!cpf) return null
    let q = supabase.from('funcionarios').select('nome_completo').eq('cpf', cpf).limit(1)
    if (ignorarId) q = q.neq('id', ignorarId)
    return (await rodar(q, 'Não foi possível verificar o CPF.'))[0]?.nome_completo || null
  },

  async salvar(id, dados) {
    const dono = await funcionarios.nomeDoCpf(dados.cpf, id)
    if (dono) throw new ErroApi(`Este CPF já está cadastrado para ${dono}.`)
    const padrao = 'Não foi possível salvar. Verifique os dados e tente novamente.'
    return id ? alterar(supabase.from('funcionarios').update(dados).eq('id', id).select('id'), padrao) : rodar(supabase.from('funcionarios').insert(dados), padrao)
  },
  arquivar: (id) => alterar(supabase.from('funcionarios').update({ arquivado: true, status: 'inativo' }).eq('id', id).select('id'), 'Não foi possível arquivar.'),
  restaurar: (id) => alterar(supabase.from('funcionarios').update({ arquivado: false, status: 'ativo' }).eq('id', id).select('id'), 'Não foi possível restaurar.'),
  excluir: (id) => alterar(supabase.from('funcionarios').delete().eq('id', id).select('id'), 'Não foi possível excluir.',
    { '23503': 'Este funcionário tem pagamentos registrados. Arquive-o em vez de excluir.' }),
  pagamentos: (id) => buscarTudo(() => supabase.from('pagamentos').select('*').eq('funcionario_id', id).order('data_pagamento', { ascending: false }).order('id'), 'Não foi possível carregar o histórico.'),
}

const em_lotes = (ids, n = 100) => Array.from({ length: Math.ceil(ids.length / n) }, (_, i) => ids.slice(i * n, (i + 1) * n))

async function mudarStatus(ids, de, para) {
  const feitos = []
  for (const lote of em_lotes(ids)) {
    feitos.push(...(await rodar(supabase.from('pagamentos').update({ status: para }).in('id', lote).eq('status', de).select('id'), 'Não foi possível atualizar os pagamentos.')))
  }
  if (!feitos.length) throw new ErroApi('Nenhum pagamento foi alterado. Eles já estavam nesta situação ou você não tem permissão.')
  return feitos.map(x => x.id)
}

export const pagamentos = {
  listar: (filtro) => buscarTudo(() => noPeriodo(supabase.from('pagamentos').select('*, funcionarios(nome_completo)')
    .order('data_pagamento', { ascending: false }).order('criado_em', { ascending: false }).order('id'), filtro), 'Não foi possível carregar os pagamentos.'),
  relatorio: (filtro) => buscarTudo(() => noPeriodo(supabase.from('pagamentos')
    .select('id, valor, status, data_pagamento, forma_pagamento, chave_pix_utilizada, descricao, funcionario_id, funcionarios(nome_completo)')
    .order('data_pagamento', { ascending: false }).order('id'), filtro), 'Não foi possível carregar o relatório.'),

  async repetido({ funcionario_id, data_pagamento, valor }, ignorarId) {
    let q = supabase.from('pagamentos').select('id').eq('funcionario_id', funcionario_id).eq('data_pagamento', data_pagamento).eq('valor', valor).limit(1)
    if (ignorarId) q = q.neq('id', ignorarId)
    return (await rodar(q, 'Não foi possível verificar pagamentos repetidos.')).length > 0
  },
  salvar: (id, dados) => id
    ? alterar(supabase.from('pagamentos').update(dados).eq('id', id).select('id'), 'Não foi possível salvar. Verifique os dados e tente novamente.')
    : rodar(supabase.from('pagamentos').insert(dados), 'Não foi possível salvar. Verifique os dados e tente novamente.'),
  excluir: (id) => alterar(supabase.from('pagamentos').delete().eq('id', id).select('id'), 'Não foi possível excluir o pagamento.'),
  marcarPagos: (ids) => mudarStatus(ids, 'pendente', 'pago'),
  reabrir: (ids) => mudarStatus(ids, 'pago', 'pendente'),
  // Cria um pagamento pendente por funcionário mensal ativo. Seguro rodar de novo: ignora quem já tem.
  gerarMes: (mes, data) => rodar(supabase.rpc('gerar_pagamentos_mes', { p_mes: `${mes}-01`, p_data: data || null }), 'Não foi possível gerar os pagamentos.'),
}

export const painel = {
  async carregar(ehAdmin) {
    const [ini, fim] = intervaloMes(mesAtual())
    const [func, mes, proximos, vencidos, meses, atividades] = await Promise.all([
      buscarTudo(() => supabase.from('funcionarios').select('id, status, arquivado').order('id')),
      buscarTudo(() => supabase.from('pagamentos').select('id, valor, status').gte('data_pagamento', ini).lte('data_pagamento', fim).order('id')),
      rodar(supabase.from('pagamentos').select('id, valor, data_pagamento, funcionarios(nome_completo)').eq('status', 'pendente').order('data_pagamento').limit(5), 'Não foi possível carregar o painel.'),
      buscarTudo(() => supabase.from('pagamentos').select('id, valor').eq('status', 'pendente').lt('data_pagamento', hoje()).order('id')),
      rodar(supabase.from('gasto_mensal').select('*').order('mes', { ascending: false }).limit(6), 'Não foi possível carregar o painel.'),
      ehAdmin ? rodar(supabase.from('historico_alteracoes').select('*').order('criado_em', { ascending: false }).limit(8), 'Não foi possível carregar o painel.') : [],
    ])
    return { func, mes, proximos, vencidos, meses, atividades }
  },
}
