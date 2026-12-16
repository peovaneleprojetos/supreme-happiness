import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { painel, pagamentos as apiPag } from '../lib/api'
import { hoje } from '../lib/datas'
import { brl, dataBR } from '../lib/format'
import './Dashboard.css'
import { Botao, Skeleton, useExecutar } from '../components/ui'
import { useSite } from '../site/SiteContext'
import { Check, Clock, CircleAlert, Info, Plus, UserCheck, Users, Wallet } from 'lucide-react'

const ACAO = { INSERT: 'Cadastrou', UPDATE: 'Alterou', DELETE: 'Excluiu' }

export function descreverAtividade(h) {
  const d = h.dados_novos || h.dados_antigos || {}
  if (h.tabela === 'funcionarios') return `${ACAO[h.acao]} o funcionário ${d.nome_completo || ''}`
  return `${ACAO[h.acao]} um pagamento de ${brl(d.valor)}`
}

export default function Dashboard() {
  const { ehAdmin, perfil } = useAuth()
  const { cfg } = useSite()
  const navigate = useNavigate()
  const executar = useExecutar()
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    try {
      const { func, mes, proximos, vencidos, meses, atividades } = await painel.carregar(ehAdmin)
      const ativos = func.filter(x => !x.arquivado)
      const soma = (st) => mes.filter(p => p.status === st).reduce((s, p) => s + Number(p.valor), 0)
      setD({
        total: ativos.length,
        ativos: ativos.filter(x => x.status === 'ativo').length,
        inativos: ativos.filter(x => x.status === 'inativo').length,
        qtdMes: mes.length, qtdPend: mes.filter(p => p.status === 'pendente').length, pagoMes: soma('pago'), pendMes: soma('pendente'),
        qtdVenc: vencidos.length, totalVenc: vencidos.reduce((s, p) => s + Number(p.valor), 0),
        proximos, meses: [...meses].reverse(), atividades,
      })
      setErro('')
    } catch (e) { setErro(e.message || 'Não foi possível carregar o painel.') }
  }, [ehAdmin])
  useEffect(() => { carregar() }, [carregar])

  async function pagar(id) {
    const r = await executar(() => apiPag.marcarPagos([id]), 'Pagamento marcado como pago.',
      (feitos) => ({ rotulo: 'Desfazer', fazer: async () => { await executar(() => apiPag.reabrir(feitos), 'Pagamento voltou para pendente.'); carregar() } }))
    if (r.ok) carregar()
  }

  if (erro) return <p className="erro">{erro}</p>
  if (!d) return <Skeleton linhas={6} />

  const dataHoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const maxMes = Math.max(1, ...d.meses.map(m => Number(m.total_pago || 0) + Number(m.total_pendente || 0)))
  const mesNome = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  return (
    <div>
      <div className="topo boas-vindas">
        <div><h2>Olá, {perfil?.nome}</h2><p>{dataHoje}</p></div>
        {ehAdmin && <div className="rapido">
          <Botao variante="ghost" icone={Plus} onClick={() => navigate('/funcionarios', { state: { novo: true } })}>Novo funcionário</Botao>
          <Botao icone={Plus} onClick={() => navigate('/pagamentos', { state: { novo: true } })}>Registrar pagamento</Botao>
        </div>}
      </div>

      {cfg.aviso && <div className="card comunicado"><Info size={16} /><span>{cfg.aviso}</span></div>}

      {d.qtdVenc > 0 && (
        <div className="card alerta-venc">
          <CircleAlert size={18} />
          <span><strong>{d.qtdVenc} pagamento(s) vencido(s)</strong> somando {brl(d.totalVenc)}</span>
          <Botao tamanho="p" onClick={() => navigate('/pagamentos', { state: { status: 'vencido' } })}>Ver vencidos</Botao>
        </div>
      )}

      <div className="resumo">
        <Link to="/funcionarios" className="card kpi-link"><Users size={16} className="kpi-ico" /><span>Funcionários</span><strong>{d.total}</strong><small>cadastrados</small></Link>
        <Link to="/funcionarios" className="card kpi-link"><UserCheck size={16} className="kpi-ico" /><span>Ativos</span><strong>{d.ativos}</strong><small>{d.inativos} inativo(s)</small></Link>
        <Link to="/pagamentos" className="card kpi-link"><Wallet size={16} className="kpi-ico" /><span>Gasto no mês</span><strong>{brl(d.pagoMes)}</strong><small>{d.qtdMes} pagamento(s) registrado(s)</small></Link>
        <Link to="/pagamentos" state={{ status: 'pendente' }} className="card kpi-link"><Clock size={16} className="kpi-ico" /><span>Pendente no mês</span><strong>{brl(d.pendMes)}</strong><small>{d.qtdPend} pagamento(s)</small></Link>
      </div>

      <div className="dash-grid">
        <div className="card">
          <h3>Próximos pagamentos</h3>
          {d.proximos.length === 0 ? <p className="muted">Nenhum pagamento pendente.</p> : (
            <ul className="lista">
              {d.proximos.map(p => (
                <li key={p.id}>
                  <div><strong>{p.funcionarios?.nome_completo}</strong><br /><span className={p.data_pagamento < hoje() ? 'erro' : 'muted'}>{dataBR(p.data_pagamento)}{p.data_pagamento < hoje() && ' (vencido)'}</span></div>
                  <span className="com-ico"><strong>{brl(p.valor)}</strong>{ehAdmin && <Botao variante="ghost" tamanho="p" icone={Check} className="destaque" onClick={() => pagar(p.id)}>Pagar</Botao>}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/pagamentos">Ver todos →</Link>
        </div>

        <div className="card">
          <h3>Resumo financeiro mensal</h3>
          {d.meses.length === 0 ? <p className="muted">Ainda sem pagamentos registrados.</p> : d.meses.map(m => {
            const pago = Number(m.total_pago || 0), pend = Number(m.total_pendente || 0)
            return (
              <div className="barra-linha" key={m.mes}>
                <span className="muted">{new Date(m.mes + 'T00:00').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })}</span>
                <div className="barra" title={`Pago ${brl(pago)} · Pendente ${brl(pend)}`}>
                  <i className="b-pago" style={{ width: `${(pago / maxMes) * 100}%` }} />
                  <i className="b-pend" style={{ width: `${(pend / maxMes) * 100}%` }} />
                </div>
                <strong>{brl(pago + pend)}</strong>
              </div>
            )
          })}
          <p className="legenda"><i className="b-pago" /> Pago <i className="b-pend" /> Pendente</p>
        </div>

        {ehAdmin && (
          <div className="card largo">
            <h3>Atividades recentes</h3>
            {d.atividades.length === 0 ? <p className="muted">Nenhuma atividade ainda.</p> : (
              <ul className="lista">
                {d.atividades.map(h => (
                  <li key={h.id}><span>{descreverAtividade(h)}</span>
                    <span className="muted">{new Date(h.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
