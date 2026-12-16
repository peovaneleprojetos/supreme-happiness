import { useCallback, useEffect, useMemo, useState } from 'react'
import { funcionarios as apiFunc, pagamentos as apiPag } from '../lib/api'
import { hoje, intervaloMes, mesAtual, rotuloMes as nomeMes, somarMes } from '../lib/datas'
import { brl, dataBR } from '../lib/format'
import { useSite } from '../site/SiteContext'
import { Botao, Segmentado, useExecutar, useToast, Skeleton, Vazio, BarChart } from '../components/ui'
import { FileDown, FileSpreadsheet } from 'lucide-react'
const FORMAS = { pix: 'PIX', dinheiro: 'Dinheiro', transferencia: 'Transferência', outro: 'Outro' }
const TIPOS = { historico: 'Histórico de pagamentos', por_funcionario: 'Total por funcionário', mensal: 'Gastos mensais', pendentes: 'Pagamentos pendentes' }
const num = (v) => Number(v || 0)
const limpa = (t) => String(t ?? '').replace(/\u00a0/g, ' ')

function montar(tipo, dados) {
  const soma = (arr, st) => arr.filter(p => !st || p.status === st).reduce((s, p) => s + num(p.valor), 0)
  if (tipo === 'historico' || tipo === 'pendentes') {
    const pend = tipo === 'pendentes'
    const arr = pend ? dados.filter(p => p.status === 'pendente') : dados
    const cols = pend
      ? [{ label: 'Data' }, { label: 'Funcionário' }, { label: 'Valor', money: true }, { label: 'Chave PIX' }, { label: 'Descrição' }]
      : [{ label: 'Data' }, { label: 'Funcionário' }, { label: 'Valor', money: true }, { label: 'Forma' }, { label: 'Status' }, { label: 'Descrição' }]
    const rows = arr.map(p => pend
      ? [dataBR(p.data_pagamento), p.funcionarios?.nome_completo, num(p.valor), p.chave_pix_utilizada || '', p.descricao || '']
      : [dataBR(p.data_pagamento), p.funcionarios?.nome_completo, num(p.valor), FORMAS[p.forma_pagamento], p.status === 'pago' ? 'Pago' : 'Pendente', p.descricao || ''])
    return { cols, rows, rodape: ['', 'Total', soma(arr), ...cols.slice(3).map(() => '')] }
  }
  const grupos = new Map()
  for (const p of dados) {
    const chave = tipo === 'mensal' ? p.data_pagamento.slice(0, 7) : p.funcionario_id
    const g = grupos.get(chave) || { nome: tipo === 'mensal' ? chave.split('-').reverse().join('/') : p.funcionarios?.nome_completo, chave, qtd: 0, pago: 0, pend: 0 }
    g.qtd++; if (p.status === 'pago') g.pago += num(p.valor); else g.pend += num(p.valor)
    grupos.set(chave, g)
  }
  const gs = [...grupos.values()].sort((a, b) => tipo === 'mensal' ? a.chave.localeCompare(b.chave) : (a.nome || '').localeCompare(b.nome || ''))
  const cols = [{ label: tipo === 'mensal' ? 'Mês' : 'Funcionário' }, { label: 'Pagamentos' }, { label: 'Total pago', money: true }, { label: 'Total pendente', money: true }, { label: 'Total', money: true }]
  const rows = gs.map(g => [g.nome, g.qtd, g.pago, g.pend, g.pago + g.pend])
  const t = (i) => rows.reduce((s, r) => s + r[i], 0)
  return { cols, rows, rodape: ['Total', t(1), t(2), t(3), t(4)] }
}

export default function Relatorios() {
  const [dados, setDados] = useState([])
  const [funcs, setFuncs] = useState([])
  const [carregando, setCarregando] = useState(true)
  const setAviso = useToast()
  const executar = useExecutar()
  const { cfg } = useSite()
  const [exportando, setExportando] = useState('')
  const [tipo, setTipo] = useState('historico')
  const [fFunc, setFFunc] = useState('')
  const [modo, setModo] = useState('mes') // tudo | mes | custom
  const [ref, setRef] = useState(mesAtual)
  const [dc, setDc] = useState('')
  const [ac, setAc] = useState('')
  const [de, ate] = modo === 'mes' ? intervaloMes(ref) : modo === 'custom' ? [dc, ac] : ['', '']

  useEffect(() => { executar(apiFunc.opcoes).then(r => r.ok && setFuncs(r.dados)) }, [executar])

  const carregar = useCallback(async () => {
    const r = await executar(() => apiPag.relatorio({ func: fFunc, de, ate }))
    if (r.ok) setDados(r.dados)
    setCarregando(false)
  }, [executar, fFunc, de, ate])
  useEffect(() => { carregar() }, [carregar])

  const mover = (n) => { setRef(somarMes(ref, n)); setModo('mes') }
  const rotuloMes = nomeMes(ref)
  const periodoTxt = modo === 'tudo' ? 'Período: todos' : modo === 'mes' ? `Período: ${rotuloMes}` : `Período: ${dc ? dataBR(dc) : 'início'} a ${ac ? dataBR(ac) : 'hoje'}`

  const rel = useMemo(() => montar(tipo, dados), [tipo, dados])
  const graf = useMemo(() => ({
    mes: montar('mensal', dados).rows.map(r => ({ label: r[0], value: r[4] })),
    func: montar('por_funcionario', dados).rows.map(r => ({ label: r[0], value: r[4] })).sort((a, b) => b.value - a.value).slice(0, 8),
  }), [dados])
  const somaSt = (st) => dados.filter(p => p.status === st).reduce((s, p) => s + num(p.valor), 0)
  const fmt = (c, v) => (c.money ? brl(v) : v)
  const nomeArquivo = `relatorio-${tipo}-${hoje()}`
  const titulo = TIPOS[tipo] + (fFunc ? ` - ${funcs.find(f => f.id === fFunc)?.nome_completo || ''}` : '')

  async function exportarPDF() {
    setExportando('pdf')
    try {
      const { default: jsPDF } = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')
      const doc = new jsPDF({ orientation: rel.cols.length > 5 ? 'landscape' : 'portrait' })
      doc.setFontSize(10); doc.setTextColor(120); doc.text(limpa(cfg.nome_empresa || ''), 14, 12)
      doc.setTextColor(20); doc.setFontSize(14); doc.text(titulo, 14, 19)
      doc.setFontSize(10); doc.text(periodoTxt, 14, 26)
      const linha = (r) => r.map((v, i) => limpa(fmt(rel.cols[i], v)))
      autoTable(doc, { startY: 31, head: [rel.cols.map(c => c.label)], body: rel.rows.map(linha), foot: [linha(rel.rodape)], styles: { fontSize: 9 }, headStyles: { fillColor: [20, 20, 20], textColor: [212, 175, 55] }, footStyles: { fillColor: [235, 238, 245], textColor: 20 } })
      doc.save(`${nomeArquivo}.pdf`)
    } catch { setAviso('Erro ao gerar o PDF.', 'erro') }
    setExportando('')
  }

  async function exportarExcel() {
    setExportando('xlsx')
    try {
      const XLSX = await import('xlsx')
      const aoa = [[titulo], [periodoTxt], [], rel.cols.map(c => c.label), ...rel.rows, rel.rodape]
      const ws = XLSX.utils.aoa_to_sheet(aoa)
      for (let r = 4; r < aoa.length; r++) rel.cols.forEach((c, i) => {
        const cel = ws[XLSX.utils.encode_cell({ r, c: i })]
        if (cel && c.money) cel.z = '"R$" #,##0.00'
      })
      ws['!cols'] = rel.cols.map(c => ({ wch: c.money ? 16 : c.label === 'Descrição' || c.label === 'Funcionário' ? 30 : 16 }))
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Relatório')
      XLSX.writeFile(wb, `${nomeArquivo}.xlsx`)
    } catch { setAviso('Erro ao gerar o Excel.', 'erro') }
    setExportando('')
  }

  return (
    <div>
      <div className="topo">
        <div><h2>Relatórios</h2><p>Indicadores e gastos por período, com exportação.</p></div>
        <div className="rapido">
          <Botao variante="ghost" icone={FileDown} disabled={!rel.rows.length} carregando={exportando === 'pdf'} onClick={exportarPDF}>Exportar PDF</Botao>
          <Botao variante="ghost" icone={FileSpreadsheet} disabled={!rel.rows.length} carregando={exportando === 'xlsx'} onClick={exportarExcel}>Exportar Excel</Botao>
        </div>
      </div>

      <div className="periodo">
        <Segmentado rotulo="Tipo de relatório" valor={tipo} onChange={setTipo} opcoes={Object.entries(TIPOS).map(([valor, rotulo]) => ({ valor, rotulo }))} />
      </div>
      <div className="periodo">
        <select value={fFunc} onChange={e => setFFunc(e.target.value)} style={{ width: 'auto' }}>
          <option value="">Todos os funcionários</option>
          {funcs.map(f => <option key={f.id} value={f.id}>{f.nome_completo}</option>)}
        </select>
        <button className={modo === 'tudo' ? 'chip on' : 'chip'} onClick={() => setModo('tudo')}>Todos os períodos</button>
        {modo === 'mes' && (
          <div className="nav-mes">
            <button aria-label="Mês anterior" onClick={() => mover(-1)}>‹</button>
            <span>{rotuloMes}</span>
            <button aria-label="Próximo mês" onClick={() => mover(1)}>›</button>
          </div>
        )}
        {modo !== 'mes' && <button className="chip" onClick={() => { setRef(mesAtual()); setModo('mes') }}>Por mês</button>}
        <button className={modo === 'custom' ? 'chip on' : 'chip'} onClick={() => setModo('custom')}>Período personalizado</button>
        {modo === 'custom' && <>
          <label className="chk">De <input type="date" value={dc} onChange={e => setDc(e.target.value)} /></label>
          <label className="chk">Até <input type="date" value={ac} onChange={e => setAc(e.target.value)} /></label>
        </>}
      </div>

      <div className="resumo">
        <div className="card"><span className="muted">Total pago</span><strong>{brl(somaSt('pago'))}</strong></div>
        <div className="card"><span className="muted">Total pendente</span><strong>{brl(somaSt('pendente'))}</strong></div>
        <div className="card"><span className="muted">Pagamentos no período</span><strong>{dados.length}</strong></div>
      </div>

      <div className="dash-grid" style={{ marginBottom: 16 }}>
        <div className="card"><h3>Gastos por mês</h3>{graf.mes.length ? <BarChart itens={graf.mes} /> : <p className="muted">Sem dados no período.</p>}</div>
        <div className="card"><h3>Gastos por funcionário</h3>{graf.func.length ? <BarChart itens={graf.func} /> : <p className="muted">Sem dados no período.</p>}</div>
      </div>

      <div className="card tabela-wrap">
        {carregando ? <Skeleton /> : rel.rows.length === 0 ? <Vazio titulo="Nenhum dado para este filtro" texto="Escolha outro período ou funcionário." /> : (
          <table>
            <thead><tr>{rel.cols.map(c => <th key={c.label}>{c.label}</th>)}</tr></thead>
            <tbody>
              {rel.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{fmt(rel.cols[j], v)}</td>)}</tr>)}
              <tr className="total">{rel.rodape.map((v, j) => <td key={j}><strong>{fmt(rel.cols[j], v)}</strong></td>)}</tr>
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
