import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Archive, ArchiveRestore, Copy, HandCoins, History, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { funcionarios as api, funcoes as apiFuncoes } from '../lib/api'
import { brl, dataBR, linkWhatsApp, mascaraCPF, mascaraTelefone, soDigitos } from '../lib/format'
import { copiarTexto } from '../lib/util'
import { parseValor, validarFuncionario } from '../lib/validators'
import { Botao, BotaoIcone, MenuAcoes, Modal, Segmentado, Skeleton, Vazio, useConfirm, useExecutar, useToast } from '../components/ui'

const TIPOS_PAG = { diaria: 'Diária', semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' }
const TIPOS_PIX = { cpf: 'CPF', cnpj: 'CNPJ', telefone: 'Telefone', email: 'E-mail', aleatoria: 'Aleatória' }
const VAZIO = { nome_completo: '', cpf: '', telefone: '', funcao_nome: '', valor_pagamento: '', tipo_pagamento: 'mensal', chave_pix: '', tipo_chave_pix: '', status: 'ativo', observacoes: '' }
const POR = 10

export default function Funcionarios() {
  const { ehAdmin } = useAuth()
  const [lista, setLista] = useState([])
  const [funcoes, setFuncoes] = useState([])
  const [carregando, setCarregando] = useState(true)
  const notificar = useToast()
  const executar = useExecutar()
  const confirmar = useConfirm()
  const navigate = useNavigate()
  const [pagina, setPagina] = useState(0)
  const [busca, setBusca] = useState('')
  const [fFuncao, setFFuncao] = useState('')
  const [fStatus, setFStatus] = useState('ativo')
  const [form, setForm] = useState(null)
  const [hist, setHist] = useState(null)
  const loc = useLocation()
  useEffect(() => { if (loc.state?.novo && ehAdmin) { setForm({ ...VAZIO }); window.history.replaceState({}, '') } }, []) // eslint-disable-line

  const carregar = useCallback(async () => {
    const r = await executar(() => Promise.all([api.listar(), apiFuncoes.listar()]))
    if (r.ok) { setLista(r.dados[0]); setFuncoes(r.dados[1]) }
    setCarregando(false)
  }, [executar])
  useEffect(() => { carregar() }, [carregar])

  // "ativo" e "inativo" mostram só quem não está arquivado; "arquivado" mostra os arquivados.
  const base = useMemo(() => lista.filter(f =>
    f.nome_completo.toLowerCase().includes(busca.toLowerCase()) && (!fFuncao || f.funcao_id === fFuncao)), [lista, busca, fFuncao])
  const conta = (fn) => base.filter(fn).length
  const visiveis = useMemo(() => base.filter(f =>
    fStatus === 'arquivado' ? f.arquivado : !f.arquivado && (fStatus === 'todos' || f.status === fStatus)), [base, fStatus])
  useEffect(() => { setPagina(0) }, [busca, fFuncao, fStatus])
  const pagVisiveis = visiveis.slice(pagina * POR, (pagina + 1) * POR)

  const agir = (fn, ok) => async () => { const r = await executar(fn, ok); if (r.ok) carregar() }

  async function excluir(f) {
    if (!(await confirmar(`Excluir ${f.nome_completo}? Esta ação não pode ser desfeita.`))) return
    agir(() => api.excluir(f.id), 'Funcionário excluído.')()
  }

  async function abrirHistorico(f) {
    const r = await executar(() => api.pagamentos(f.id))
    if (r.ok) setHist({ func: f, pagamentos: r.dados })
  }

  async function copiar(t) { notificar((await copiarTexto(t)) ? 'Chave PIX copiada.' : 'Não foi possível copiar a chave.') }

  const editar = (f) => setForm({ ...VAZIO, ...f, funcao_nome: f.funcoes?.nome || '', cpf: f.cpf ? mascaraCPF(f.cpf) : '', telefone: f.telefone || '', chave_pix: f.chave_pix || '', tipo_chave_pix: f.tipo_chave_pix || '', observacoes: f.observacoes || '', valor_pagamento: String(f.valor_pagamento ?? '').replace('.', ',') })

  return (
    <div>
      <div className="topo">
        <div><h2>Funcionários</h2><p>Cadastro, valores de pagamento e chaves PIX.</p></div>
        {ehAdmin && <div className="rapido"><Botao icone={Plus} onClick={() => setForm({ ...VAZIO })}>Novo funcionário</Botao></div>}
      </div>

      <div className="filtros">
        <input type="search" placeholder="Buscar por nome…" aria-label="Buscar por nome" value={busca} onChange={e => setBusca(e.target.value)} />
        <select aria-label="Filtrar por função" value={fFuncao} onChange={e => setFFuncao(e.target.value)}>
          <option value="">Todas as funções</option>
          {funcoes.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
      </div>
      <div className="periodo">
        <Segmentado rotulo="Situação" valor={fStatus} onChange={setFStatus} opcoes={[
          { valor: 'ativo', rotulo: 'Ativos', qtd: conta(f => !f.arquivado && f.status === 'ativo') },
          { valor: 'inativo', rotulo: 'Inativos', qtd: conta(f => !f.arquivado && f.status === 'inativo') },
          { valor: 'todos', rotulo: 'Todos', qtd: conta(f => !f.arquivado) },
          { valor: 'arquivado', rotulo: 'Arquivados', qtd: conta(f => f.arquivado) },
        ]} />
      </div>

      <div className="card tabela-wrap">
        {carregando ? <Skeleton /> : visiveis.length === 0 ? (
          <Vazio titulo="Nenhum funcionário encontrado" texto="Ajuste a busca e os filtros ou cadastre um novo funcionário.">
            {ehAdmin && <Botao icone={Plus} onClick={() => setForm({ ...VAZIO })}>Novo funcionário</Botao>}
          </Vazio>
        ) : (
          <table>
            <thead><tr><th>Nome</th><th>Função</th><th>Telefone</th><th>Pagamento</th><th>PIX</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {pagVisiveis.map(f => {
                const wa = linkWhatsApp(f.telefone)
                return (
                  <tr key={f.id}>
                    <td><button className="link nome-link" onClick={() => abrirHistorico(f)} title="Ver histórico de pagamentos"><strong>{f.nome_completo}</strong></button></td>
                    <td>{f.funcoes?.nome || '—'}</td>
                    <td>{f.telefone ? <span className="com-ico">{f.telefone}{wa && <a className="btn-ico" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Abrir WhatsApp de ${f.nome_completo}`} title="Abrir no WhatsApp"><MessageCircle size={15} /></a>}</span> : '—'}</td>
                    <td>{brl(f.valor_pagamento)}<br /><span className="muted">{TIPOS_PAG[f.tipo_pagamento]}</span></td>
                    <td>{f.chave_pix ? <span className="com-ico"><span><span className="muted">{TIPOS_PIX[f.tipo_chave_pix]}: </span>{f.chave_pix}</span><BotaoIcone icone={Copy} rotulo="Copiar chave PIX" onClick={() => copiar(f.chave_pix)} /></span> : '—'}</td>
                    <td><span className={`badge ${f.status}`}>{f.status === 'ativo' ? 'Ativo' : 'Inativo'}</span></td>
                    <td className="acoes">
                      {ehAdmin && !f.arquivado && f.status === 'ativo' && (
                        <Botao variante="ghost" tamanho="p" icone={HandCoins} className="destaque" onClick={() => navigate('/pagamentos', { state: { novo: true, funcionarioId: f.id } })}>Pagar</Botao>
                      )}
                      <MenuAcoes itens={[
                        { rotulo: 'Ver histórico', icone: History, onClick: () => abrirHistorico(f) },
                        { rotulo: 'Editar', icone: Pencil, onClick: () => editar(f), oculto: !ehAdmin },
                        { rotulo: 'Restaurar', icone: ArchiveRestore, onClick: agir(() => api.restaurar(f.id), 'Funcionário restaurado.'), oculto: !ehAdmin || !f.arquivado },
                        { rotulo: 'Arquivar', icone: Archive, onClick: agir(() => api.arquivar(f.id), 'Funcionário arquivado.'), oculto: !ehAdmin || f.arquivado },
                        { rotulo: 'Excluir', icone: Trash2, perigo: true, onClick: () => excluir(f), oculto: !ehAdmin },
                      ]} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        {visiveis.length > POR && (
          <div className="pager">
            <span>{pagina * POR + 1}–{Math.min((pagina + 1) * POR, visiveis.length)} de {visiveis.length}</span>
            <div>
              <Botao variante="ghost" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Anterior</Botao>
              <Botao variante="ghost" disabled={(pagina + 1) * POR >= visiveis.length} onClick={() => setPagina(pagina + 1)}>Próxima</Botao>
            </div>
          </div>
        )}
      </div>

      {form && <Formulario inicial={form} funcoes={funcoes} onFechar={() => setForm(null)} onSalvo={(m) => { setForm(null); notificar(m); carregar() }} />}
      {hist && <Historico {...hist} onFechar={() => setHist(null)} />}
    </div>
  )
}

function Campo({ k, label, f, set, erros, children, ...p }) {
  return <label>{label}{children || <input value={f[k]} onChange={set(k)} {...p} />}{erros[k] && <span className="erro">{erros[k]}</span>}</label>
}

function Formulario({ inicial, funcoes, onFechar, onSalvo }) {
  const executar = useExecutar()
  const [f, setF] = useState(inicial)
  const [erros, setErros] = useState({})
  const [salvando, setSalvando] = useState(false)
  const set = (k, tratar = (v) => v) => (e) => setF({ ...f, [k]: tratar(e.target.value) })
  const grupos = Object.entries(funcoes.reduce((a, x) => { (a[x.categoria || 'Outras'] ||= []).push(x); return a }, {}))

  // Ao escolher "CPF" ou "Telefone" como tipo da chave, já sugere o valor do cadastro.
  function trocarTipoPix(e) {
    const tipo = e.target.value
    const sugestao = !f.chave_pix && tipo === 'cpf' ? f.cpf : !f.chave_pix && tipo === 'telefone' ? f.telefone : f.chave_pix
    setF({ ...f, tipo_chave_pix: tipo, chave_pix: sugestao })
  }

  async function salvar(e) {
    e.preventDefault()
    const er = validarFuncionario(f)
    setErros(er)
    if (Object.keys(er).length) return
    setSalvando(true)
    const pixNumerico = ['cpf', 'cnpj', 'telefone'].includes(f.tipo_chave_pix)
    const dados = {
      nome_completo: f.nome_completo.trim(),
      cpf: f.cpf ? soDigitos(f.cpf) : null,
      telefone: f.telefone.trim() || null,
      funcao_id: funcoes.find(x => x.nome === f.funcao_nome)?.id ?? null,
      valor_pagamento: parseValor(f.valor_pagamento),
      tipo_pagamento: f.tipo_pagamento,
      chave_pix: f.chave_pix ? (pixNumerico ? soDigitos(f.chave_pix) : f.chave_pix.trim()) : null,
      tipo_chave_pix: f.chave_pix ? f.tipo_chave_pix : null,
      status: f.status,
      observacoes: f.observacoes.trim() || null,
    }
    const r = await executar(() => api.salvar(f.id, dados))
    setSalvando(false)
    if (r.ok) onSalvo(f.id ? 'Funcionário atualizado.' : 'Funcionário cadastrado.')
  }

  return (
    <Modal as="form" titulo={f.id ? 'Editar funcionário' : 'Novo funcionário'} onFechar={onFechar} fundoFecha={false} onSubmit={salvar} noValidate>
      <div className="grade">
        <h4 className="secao">Dados pessoais</h4>
        <Campo f={f} set={set} erros={erros} k="nome_completo" label="Nome completo *" placeholder="Nome e sobrenome" autoFocus autoComplete="off" />
        <label>CPF (opcional)<input value={f.cpf} onChange={set('cpf', mascaraCPF)} inputMode="numeric" placeholder="000.000.000-00" />{erros.cpf && <span className="erro">{erros.cpf}</span>}</label>
        <label>Telefone<input value={f.telefone} onChange={set('telefone', mascaraTelefone)} inputMode="tel" placeholder="(00) 00000-0000" />{erros.telefone && <span className="erro">{erros.telefone}</span>}</label>
        <Campo f={f} set={set} erros={erros} k="funcao_nome" label="Função">
          <select value={f.funcao_nome} onChange={set('funcao_nome')}>
            <option value="">Sem função definida</option>
            {grupos.map(([cat, itens]) => <optgroup key={cat} label={cat}>{itens.map(x => <option key={x.id} value={x.nome}>{x.nome}</option>)}</optgroup>)}
          </select>
        </Campo>
        <h4 className="secao">Remuneração</h4>
        <Campo f={f} set={set} erros={erros} k="valor_pagamento" label="Valor do pagamento (R$) *" inputMode="decimal" placeholder="0,00" />
        <Campo f={f} set={set} erros={erros} k="tipo_pagamento" label="Tipo de pagamento *">
          <select value={f.tipo_pagamento} onChange={set('tipo_pagamento')}>{Object.entries(TIPOS_PAG).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Campo>
        <h4 className="secao">Chave PIX</h4>
        <Campo f={f} set={set} erros={erros} k="tipo_chave_pix" label="Tipo da chave PIX">
          <select value={f.tipo_chave_pix} onChange={trocarTipoPix}><option value="">—</option>{Object.entries(TIPOS_PIX).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Campo>
        <Campo f={f} set={set} erros={erros} k="chave_pix" label="Chave PIX" placeholder="Digite ou cole a chave" autoComplete="off" />
        <h4 className="secao">Situação</h4>
        <Campo f={f} set={set} erros={erros} k="status" label="Status">
          <select value={f.status} onChange={set('status')}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select>
        </Campo>
      </div>
      <label>Observações<textarea rows={3} value={f.observacoes} onChange={set('observacoes')} /></label>
      <div className="modal-botoes">
        <Botao variante="ghost" onClick={onFechar}>Cancelar</Botao>
        <Botao type="submit" carregando={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</Botao>
      </div>
    </Modal>
  )
}

function Historico({ func, pagamentos, onFechar }) {
  const soma = (st) => pagamentos.filter(p => p.status === st).reduce((s, p) => s + Number(p.valor), 0)
  return (
    <Modal titulo={`Histórico: ${func.nome_completo}`} onFechar={onFechar}>
      <p className="muted">Total pago: <strong>{brl(soma('pago'))}</strong> · Pendente: <strong>{brl(soma('pendente'))}</strong></p>
      {pagamentos.length === 0 ? <p className="muted">Nenhum pagamento registrado.</p> : (
        <div className="tabela-wrap"><table>
          <thead><tr><th>Data</th><th>Valor</th><th>Forma</th><th>Status</th><th>Descrição</th></tr></thead>
          <tbody>{pagamentos.map(p => (
            <tr key={p.id}><td>{dataBR(p.data_pagamento)}</td><td>{brl(p.valor)}</td><td>{p.forma_pagamento}</td>
              <td><span className={`badge ${p.status === 'pago' ? 'pago' : 'pendente'}`}>{p.status === 'pago' ? 'Pago' : 'Pendente'}</span></td><td>{p.descricao}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="modal-botoes"><Botao onClick={onFechar}>Fechar</Botao></div>
    </Modal>
  )
}
