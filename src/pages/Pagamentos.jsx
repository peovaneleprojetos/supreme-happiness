import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CalendarPlus, CheckCheck, Copy, Pencil, Plus, RotateCcw, Trash2, Check } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { funcionarios as apiFunc, pagamentos as api } from '../lib/api'
import { hoje, intervaloMes, mesAtual, rotuloMes, somarMes } from '../lib/datas'
import { brl, dataBR } from '../lib/format'
import { copiarTexto } from '../lib/util'
import { parseValor, validarPagamento } from '../lib/validators'
import { Botao, MenuAcoes, Modal, Segmentado, Skeleton, Vazio, useConfirm, useExecutar, useToast } from '../components/ui'

const FORMAS = { pix: 'PIX', dinheiro: 'Dinheiro', transferencia: 'Transferência', outro: 'Outro' }
const POR = 20
const novo = (funcionarioId = '') => ({ funcionario_id: funcionarioId, valor: '', data_pagamento: hoje(), forma_pagamento: 'pix', chave_pix_utilizada: '', status: 'pendente', descricao: '' })
const vencido = (p) => p.status === 'pendente' && p.data_pagamento < hoje()

export default function Pagamentos() {
  const { ehAdmin } = useAuth()
  const loc = useLocation()
  const [lista, setLista] = useState([])
  const [funcs, setFuncs] = useState([])
  const [carregando, setCarregando] = useState(true)
  const notificar = useToast()
  const executar = useExecutar()
  const confirmar = useConfirm()
  const [busca, setBusca] = useState('')
  const [fFunc, setFFunc] = useState('')
  const [fStatus, setFStatus] = useState(loc.state?.status || 'todos') // todos | pendente | vencido | pago
  const [modo, setModo] = useState('tudo') // tudo | mes | custom
  const [ref, setRef] = useState(mesAtual)
  const [dc, setDc] = useState('')
  const [ac, setAc] = useState('')
  const [de, ate] = modo === 'mes' ? intervaloMes(ref) : modo === 'custom' ? [dc, ac] : ['', '']
  const [form, setForm] = useState(null)
  const [gerar, setGerar] = useState(false)
  const [marcados, setMarcados] = useState(() => new Set())
  const [pagina, setPagina] = useState(0)

  useEffect(() => {
    if (loc.state?.novo && ehAdmin) { setForm(novo(loc.state.funcionarioId)); }
    if (loc.state) window.history.replaceState({}, '')
  }, []) // eslint-disable-line

  useEffect(() => { executar(apiFunc.opcoes).then(r => r.ok && setFuncs(r.dados)) }, [executar])

  const carregar = useCallback(async () => {
    const r = await executar(() => api.listar({ func: fFunc, de, ate }))
    if (r.ok) setLista(r.dados)
    setCarregando(false)
  }, [executar, fFunc, de, ate])
  useEffect(() => { carregar() }, [carregar])

  // Busca e período valem para tudo; o filtro de situação só afeta a tabela (os totais e contagens ficam visíveis).
  const b = busca.toLowerCase()
  const base = useMemo(() => lista.filter(p => !b || (p.funcionarios?.nome_completo || '').toLowerCase().includes(b) || (p.descricao || '').toLowerCase().includes(b)), [lista, b])
  const soma = (arr) => arr.reduce((s, p) => s + Number(p.valor), 0)
  const pagos = base.filter(p => p.status === 'pago'), pend = base.filter(p => p.status === 'pendente'), venc = base.filter(vencido)
  const exibidos = fStatus === 'pago' ? pagos : fStatus === 'pendente' ? pend : fStatus === 'vencido' ? venc : base
  const paginados = exibidos.slice(pagina * POR, (pagina + 1) * POR)
  useEffect(() => { setPagina(0); setMarcados(new Set()) }, [busca, fFunc, fStatus, modo, ref, dc, ac])

  const pendentesVisiveis = exibidos.filter(p => p.status === 'pendente')
  const selecionados = lista.filter(p => marcados.has(p.id) && p.status === 'pendente')
  const alternar = (id) => setMarcados(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const todosMarcados = pendentesVisiveis.length > 0 && pendentesVisiveis.every(p => marcados.has(p.id))
  const marcarTodos = () => setMarcados(todosMarcados ? new Set() : new Set(pendentesVisiveis.map(p => p.id)))

  const desfazer = (ids) => ({ rotulo: 'Desfazer', fazer: async () => { const r = await executar(() => api.reabrir(ids), 'Pagamento voltou para pendente.'); if (r.ok) carregar() } })

  async function pagar(ids, msg) {
    const r = await executar(() => api.marcarPagos(ids), msg, (feitos) => desfazer(feitos))
    if (r.ok) { setMarcados(new Set()); carregar() }
  }
  async function reabrir(p) {
    const r = await executar(() => api.reabrir([p.id]), 'Pagamento voltou para pendente.')
    if (r.ok) carregar()
  }
  async function excluir(p) {
    if (!(await confirmar('Excluir este pagamento? Esta ação não pode ser desfeita.'))) return
    const r = await executar(() => api.excluir(p.id), 'Pagamento excluído.')
    if (r.ok) carregar()
  }
  async function copiar(t) { notificar((await copiarTexto(t)) ? 'Chave PIX copiada.' : 'Não foi possível copiar a chave.') }

  const mover = (n) => { setRef(somarMes(ref, n)); setModo('mes') }

  return (
    <div>
      <div className="topo">
        <div><h2>Pagamentos</h2><p>Registro, situação e histórico dos pagamentos.</p></div>
        {ehAdmin && (
          <div className="rapido">
            <Botao variante="ghost" icone={CalendarPlus} onClick={() => setGerar(true)}>Gerar pagamentos do mês</Botao>
            <Botao icone={Plus} onClick={() => setForm(novo())}>Registrar pagamento</Botao>
          </div>
        )}
      </div>

      <div className="filtros">
        <input type="search" placeholder="Buscar por funcionário ou descrição…" aria-label="Buscar" value={busca} onChange={e => setBusca(e.target.value)} />
        <select aria-label="Filtrar por funcionário" value={fFunc} onChange={e => setFFunc(e.target.value)}>
          <option value="">Todos os funcionários</option>
          {funcs.map(f => <option key={f.id} value={f.id}>{f.nome_completo}</option>)}
        </select>
      </div>

      <div className="periodo">
        <Segmentado rotulo="Situação" valor={fStatus} onChange={setFStatus} opcoes={[
          { valor: 'todos', rotulo: 'Todos', qtd: base.length },
          { valor: 'pendente', rotulo: 'Pendentes', qtd: pend.length },
          { valor: 'vencido', rotulo: 'Vencidos', qtd: venc.length },
          { valor: 'pago', rotulo: 'Pagos', qtd: pagos.length },
        ]} />
      </div>

      <div className="periodo">
        <button className={modo === 'tudo' ? 'chip on' : 'chip'} onClick={() => setModo('tudo')}>Todos os períodos</button>
        <button className={modo === 'mes' && ref === mesAtual() ? 'chip on' : 'chip'} onClick={() => { setRef(mesAtual()); setModo('mes') }}>Este mês</button>
        {modo === 'mes' && (
          <div className="nav-mes">
            <button aria-label="Mês anterior" onClick={() => mover(-1)}>‹</button>
            <span>{rotuloMes(ref)}</span>
            <button aria-label="Próximo mês" onClick={() => mover(1)}>›</button>
          </div>
        )}
        <button className={modo === 'custom' ? 'chip on' : 'chip'} onClick={() => setModo('custom')}>Período personalizado</button>
        {modo === 'custom' && <>
          <label className="chk">De <input type="date" value={dc} onChange={e => setDc(e.target.value)} /></label>
          <label className="chk">Até <input type="date" value={ac} onChange={e => setAc(e.target.value)} /></label>
        </>}
      </div>

      <div className="resumo">
        <div className="card"><span className="muted">Total pago</span><strong>{brl(soma(pagos))}</strong></div>
        <div className="card"><span className="muted">Pendente</span><strong>{brl(soma(pend))}</strong>{venc.length > 0 && <small className="aviso-venc">{venc.length} vencido(s): {brl(soma(venc))}</small>}</div>
        <div className="card"><span className="muted">Total do período</span><strong>{brl(soma(base))}</strong></div>
      </div>

      <div className="card tabela-wrap">
        {carregando ? <Skeleton /> : exibidos.length === 0 ? (
          <Vazio titulo="Nenhum pagamento encontrado" texto="Ajuste os filtros ou registre um novo pagamento.">
            {ehAdmin && <Botao icone={Plus} onClick={() => setForm(novo())}>Registrar pagamento</Botao>}
          </Vazio>
        ) : (
          <table>
            <thead><tr>
              {ehAdmin && <th className="col-chk"><input type="checkbox" aria-label="Selecionar todos os pendentes" checked={todosMarcados} disabled={!pendentesVisiveis.length} onChange={marcarTodos} /></th>}
              <th>Data</th><th>Funcionário</th><th>Valor</th><th>Forma / PIX</th><th>Status</th><th></th>
            </tr></thead>
            <tbody>
              {paginados.map(p => (
                <tr key={p.id} className={p.status === 'pendente' ? 'linha-pend' : ''}>
                  {ehAdmin && <td className="col-chk">{p.status === 'pendente' && <input type="checkbox" aria-label={`Selecionar pagamento de ${p.funcionarios?.nome_completo}`} checked={marcados.has(p.id)} onChange={() => alternar(p.id)} />}</td>}
                  <td>{dataBR(p.data_pagamento)}</td>
                  <td><strong>{p.funcionarios?.nome_completo}</strong>{p.descricao && <><br /><span className="muted">{p.descricao}</span></>}</td>
                  <td>{brl(p.valor)}</td>
                  <td>{FORMAS[p.forma_pagamento]}{p.chave_pix_utilizada && <><br /><span className="muted">{p.chave_pix_utilizada}</span></>}</td>
                  <td><span className={`badge ${p.status === 'pago' ? 'pago' : 'pendente'}`}>{p.status === 'pago' ? 'Pago' : vencido(p) ? 'Pendente (vencido)' : 'Pendente'}</span></td>
                  <td className="acoes">
                    {ehAdmin && p.status === 'pendente' && <Botao variante="ghost" tamanho="p" icone={Check} className="destaque" onClick={() => pagar([p.id], 'Pagamento marcado como pago.')}>Pagar</Botao>}
                    {ehAdmin && <MenuAcoes itens={[
                      { rotulo: 'Editar', icone: Pencil, onClick: () => setForm({ ...p, valor: String(p.valor).replace('.', ','), chave_pix_utilizada: p.chave_pix_utilizada || '', descricao: p.descricao || '' }) },
                      { rotulo: 'Copiar chave PIX', icone: Copy, onClick: () => copiar(p.chave_pix_utilizada), oculto: !p.chave_pix_utilizada },
                      { rotulo: 'Voltar para pendente', icone: RotateCcw, onClick: () => reabrir(p), oculto: p.status !== 'pago' },
                      { rotulo: 'Excluir', icone: Trash2, perigo: true, onClick: () => excluir(p) },
                    ]} />}
                    {!ehAdmin && p.chave_pix_utilizada && <Botao variante="ghost" tamanho="p" icone={Copy} onClick={() => copiar(p.chave_pix_utilizada)}>Copiar PIX</Botao>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {exibidos.length > POR && (
          <div className="pager">
            <span>{pagina * POR + 1}–{Math.min((pagina + 1) * POR, exibidos.length)} de {exibidos.length}</span>
            <div>
              <Botao variante="ghost" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Botao>
              <Botao variante="ghost" disabled={(pagina + 1) * POR >= exibidos.length} onClick={() => setPagina(pagina + 1)}>Próxima</Botao>
            </div>
          </div>
        )}
      </div>

      {selecionados.length > 0 && (
        <div className="barra-selecao" role="region" aria-label="Ações para os pagamentos selecionados">
          <span><strong>{selecionados.length}</strong> selecionado(s) · {brl(soma(selecionados))}</span>
          <div>
            <Botao variante="ghost" onClick={() => setMarcados(new Set())}>Limpar</Botao>
            <Botao icone={CheckCheck} onClick={() => pagar(selecionados.map(p => p.id), `${selecionados.length} pagamento(s) marcado(s) como pago(s).`)}>Marcar como pagos</Botao>
          </div>
        </div>
      )}

      {form && <Formulario inicial={form} funcs={funcs} onFechar={() => setForm(null)} onSalvo={(m) => { setForm(null); notificar(m); carregar() }} />}
      {gerar && <GerarMes onFechar={() => setGerar(false)} onGerado={(mes) => { setGerar(false); setRef(mes); setModo('mes'); setFStatus('pendente'); carregar() }} />}
    </div>
  )
}

function GerarMes({ onFechar, onGerado }) {
  const executar = useExecutar()
  const notificar = useToast()
  const [mes, setMes] = useState(mesAtual)
  const [data, setData] = useState(() => hoje())
  const [gerando, setGerando] = useState(false)

  function trocarMes(v) { setMes(v); if (v) setData(v === mesAtual() ? hoje() : `${v}-05`) }

  async function enviar(e) {
    e.preventDefault()
    if (!mes || !data) return
    setGerando(true)
    const r = await executar(() => api.gerarMes(mes, data))
    setGerando(false)
    if (!r.ok) return
    notificar(r.dados > 0 ? `${r.dados} pagamento(s) criado(s) como pendente.` : 'Nenhum pagamento novo: todos já foram gerados para este mês.', 'ok')
    onGerado(mes)
  }

  return (
    <Modal as="form" pequeno titulo="Gerar pagamentos do mês" onFechar={onFechar} onSubmit={enviar}>
      <p>Cria um pagamento <strong>pendente</strong> para cada funcionário ativo com pagamento mensal, usando o valor e a chave PIX do cadastro. Quem já tem pagamento gerado neste mês é ignorado.</p>
      <label style={{ marginTop: 14 }}>Mês de referência<input type="month" required value={mes} onChange={e => trocarMes(e.target.value)} /></label>
      <label>Data do pagamento<input type="date" required value={data} onChange={e => setData(e.target.value)} /></label>
      <div className="modal-botoes">
        <Botao variante="ghost" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" icone={CalendarPlus} carregando={gerando}>{gerando ? 'Gerando…' : 'Gerar pagamentos'}</Botao>
      </div>
    </Modal>
  )
}

function Formulario({ inicial, funcs, onFechar, onSalvo }) {
  const executar = useExecutar()
  const confirmar = useConfirm()
  const [f, setF] = useState(inicial)
  const [erros, setErros] = useState({})
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const opcoes = funcs.filter(x => (x.status === 'ativo' && !x.arquivado) || x.id === f.funcionario_id)

  // Se o funcionário já veio escolhido (botão "Pagar" da lista), completa valor e PIX uma vez que a lista carregar.
  useEffect(() => {
    if (f.id || !f.funcionario_id || f.valor || !funcs.length) return
    const func = funcs.find(x => x.id === f.funcionario_id)
    if (func) setF(a => ({ ...a, valor: String(func.valor_pagamento).replace('.', ','), chave_pix_utilizada: func.chave_pix || '' }))
  }, [funcs]) // eslint-disable-line

  function escolherFuncionario(e) {
    const func = funcs.find(x => x.id === e.target.value)
    if (!f.id && func) setF({ ...f, funcionario_id: func.id, valor: String(func.valor_pagamento).replace('.', ','), chave_pix_utilizada: func.chave_pix || '' })
    else setF({ ...f, funcionario_id: e.target.value })
  }

  async function salvar(e) {
    e.preventDefault()
    const er = validarPagamento(f)
    setErros(er)
    if (Object.keys(er).length) return
    const valor = parseValor(f.valor)
    setSalvando(true)
    const r = await executar(async () => {
      if (!f.id && await api.repetido({ funcionario_id: f.funcionario_id, data_pagamento: f.data_pagamento, valor })) {
        const nome = funcs.find(x => x.id === f.funcionario_id)?.nome_completo
        if (!(await confirmar(`Já existe um pagamento de ${brl(valor)} para ${nome} em ${dataBR(f.data_pagamento)}. Registrar mesmo assim?`, 'Registrar mesmo assim', { titulo: 'Pagamento repetido', perigo: false }))) return false
      }
      await api.salvar(f.id, {
        funcionario_id: f.funcionario_id, valor, data_pagamento: f.data_pagamento,
        forma_pagamento: f.forma_pagamento, chave_pix_utilizada: f.chave_pix_utilizada.trim() || null,
        status: f.status, descricao: f.descricao.trim() || null,
      })
      return true
    })
    setSalvando(false)
    if (r.ok && r.dados) onSalvo(f.id ? 'Pagamento atualizado.' : 'Pagamento registrado.')
  }

  const Erro = ({ k }) => (erros[k] ? <span className="erro">{erros[k]}</span> : null)

  return (
    <Modal as="form" titulo={f.id ? 'Editar pagamento' : 'Registrar pagamento'} onFechar={onFechar} fundoFecha={false} onSubmit={salvar} noValidate>
      <div className="grade">
        <label>Funcionário *
          <select value={f.funcionario_id} onChange={escolherFuncionario} autoFocus={!f.funcionario_id}>
            <option value="">Selecione…</option>
            {opcoes.map(x => <option key={x.id} value={x.id}>{x.nome_completo}</option>)}
          </select><Erro k="funcionario_id" />
        </label>
        <label>Valor pago (R$) *<input value={f.valor} onChange={set('valor')} inputMode="decimal" placeholder="0,00" autoFocus={!!f.funcionario_id} /><Erro k="valor" /></label>
        <label>Data do pagamento *<input type="date" value={f.data_pagamento} onChange={set('data_pagamento')} /><Erro k="data_pagamento" /></label>
        <label>Forma de pagamento
          <select value={f.forma_pagamento} onChange={set('forma_pagamento')}>{Object.entries(FORMAS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        {(f.forma_pagamento === 'pix' || f.chave_pix_utilizada) && <label>Chave PIX utilizada<input value={f.chave_pix_utilizada} onChange={set('chave_pix_utilizada')} placeholder="Preenchida a partir do cadastro" autoComplete="off" /></label>}
        <label>Status
          <select value={f.status} onChange={set('status')}><option value="pendente">Pendente</option><option value="pago">Pago</option></select>
        </label>
      </div>
      <label>Descrição / observação<textarea rows={2} placeholder="Ex.: referente à semana 12" value={f.descricao} onChange={set('descricao')} /></label>
      <div className="modal-botoes">
        <Botao variante="ghost" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Botao>
      </div>
    </Modal>
  )
}
