import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { useSite } from '../site/SiteContext'
import { useConfirm, useToast, Skeleton, Vazio } from '../components/ui'
import { Plus } from 'lucide-react'
import { PAPEIS } from '../lib/format'
import { descreverAtividade } from './Dashboard'

const quando = (d) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

export default function Supremo() {
  const [aba, setAba] = useState('usuarios')
  return (
    <div>
      <div className="topo"><div><h2>Painel supremo</h2><p>Acessos, dados do site e auditoria. Visível somente para o admin supremo.</p></div></div>
      <div className="periodo">
        {[['usuarios', 'Usuários'], ['funcoes', 'Funções'], ['site', 'Site'], ['historico', 'Histórico']].map(([k, l]) => (
          <button key={k} className={aba === k ? 'chip on' : 'chip'} onClick={() => setAba(k)}>{l}</button>
        ))}
      </div>
      {aba === 'usuarios' && <Usuarios />}
      {aba === 'funcoes' && <Funcoes />}
      {aba === 'site' && <Site />}
      {aba === 'historico' && <Historico />}
    </div>
  )
}

function Usuarios() {
  const { session } = useAuth()
  const notificar = useToast()
  const confirmar = useConfirm()
  const [lista, setLista] = useState(null)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('usuarios').select('id, nome, papel, criado_em').order('criado_em')
    if (error) notificar('Erro ao carregar os usuários.'); else setLista(data)
  }, [notificar])
  useEffect(() => { carregar() }, [carregar])

  async function mudar(u, papel) {
    if (papel === 'supremo' && !(await confirmar(`Dar acesso supremo a ${u.nome}? Essa pessoa poderá gerenciar todos os acessos e o site.`, 'Confirmar'))) return
    const { error } = await supabase.from('usuarios').update({ papel }).eq('id', u.id)
    notificar(error ? 'Erro ao alterar a permissão.' : `Permissão de ${u.nome} atualizada.`)
    carregar()
  }

  return (
    <>
      <p className="muted">Para criar um acesso novo: Supabase, Authentication, Users, Add user. Ele aparece aqui como "Sem acesso" até você liberar.</p>
      <div className="card tabela-wrap">
        {!lista ? <Skeleton linhas={3} /> : lista.length === 0 ? <Vazio titulo="Nenhum usuário" texto="Crie usuários no painel do Supabase." /> : (
          <table>
            <thead><tr><th>Nome</th><th>Permissão</th><th>Criado em</th></tr></thead>
            <tbody>{lista.map(u => (
              <tr key={u.id}>
                <td><strong>{u.nome}</strong>{u.id === session.user.id && <span className="muted"> (você)</span>}</td>
                <td><select value={u.papel} disabled={u.id === session.user.id} onChange={e => mudar(u, e.target.value)} style={{ margin: 0, width: 190 }}>
                  {Object.entries(PAPEIS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></td>
                <td>{quando(u.criado_em)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  )
}

function Site() {
  const { cfg, recarregar } = useSite()
  const notificar = useToast()
  const [f, setF] = useState({ nome_empresa: cfg.nome_empresa, cor_destaque: cfg.cor_destaque, aviso: cfg.aviso || '' })
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  useEffect(() => { setF({ nome_empresa: cfg.nome_empresa, cor_destaque: cfg.cor_destaque, aviso: cfg.aviso || '' }) }, [cfg])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function salvar(e) {
    e.preventDefault(); setErro('')
    if (f.nome_empresa.trim().length < 2) return setErro('Informe o nome da empresa.')
    if (!/^#[0-9a-fA-F]{6}$/.test(f.cor_destaque)) return setErro('Cor inválida. Use o formato #RRGGBB.')
    setSalvando(true)
    const { error } = await supabase.from('configuracoes').update({ nome_empresa: f.nome_empresa.trim(), cor_destaque: f.cor_destaque, aviso: f.aviso.trim(), atualizado_em: new Date().toISOString() }).eq('id', 1)
    setSalvando(false)
    if (error) return setErro('Não foi possível salvar. Confirme que o script SQL da etapa 9 foi executado.')
    await recarregar(); notificar('Configurações do site salvas.')
  }

  return (
    <form className="card config" onSubmit={salvar}>
      <h3>Dados do site</h3>
      <label>Nome da empresa<input value={f.nome_empresa} onChange={set('nome_empresa')} maxLength={60} placeholder="Ex.: Constantine Construções" /></label>
      <label>Cor de destaque
        <span className="cor">
          <input type="color" value={f.cor_destaque} onChange={set('cor_destaque')} aria-label="Escolher cor" />
          <input type="text" value={f.cor_destaque} onChange={set('cor_destaque')} maxLength={7} />
          <button type="button" className="btn ghost" onClick={() => setF({ ...f, cor_destaque: '#b8913a' })}>Restaurar dourado</button>
        </span>
      </label>
      <label>Comunicado no Dashboard (opcional)<textarea rows={3} maxLength={280} value={f.aviso} onChange={set('aviso')} placeholder="Texto exibido no topo do painel para todos os usuários." /></label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div><button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar alterações'}</button></div>
    </form>
  )
}

function Historico() {
  const notificar = useToast()
  const [dados, setDados] = useState(null)
  const [nomes, setNomes] = useState({})
  useEffect(() => {
    Promise.all([
      supabase.from('historico_alteracoes').select('*').order('criado_em', { ascending: false }).limit(100),
      supabase.from('usuarios').select('id, nome'),
    ]).then(([h, u]) => {
      if (h.error || u.error) return notificar('Erro ao carregar o histórico.')
      setNomes(Object.fromEntries(u.data.map(x => [x.id, x.nome]))); setDados(h.data)
    })
  }, [notificar])

  return (
    <div className="card tabela-wrap">
      {!dados ? <Skeleton /> : dados.length === 0 ? <Vazio titulo="Sem registros" texto="As alterações feitas no sistema aparecem aqui." /> : (
        <table>
          <thead><tr><th>Data</th><th>Usuário</th><th>Ação</th></tr></thead>
          <tbody>{dados.map(h => (
            <tr key={h.id}><td>{quando(h.criado_em)}</td><td>{nomes[h.usuario_id] || 'Desconhecido'}</td><td>{descreverAtividade(h)}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  )
}

function Funcoes() {
  const notificar = useToast()
  const confirmar = useConfirm()
  const [lista, setLista] = useState(null)
  const [uso, setUso] = useState({})
  const [ed, setEd] = useState(null) // { id?, nome, categoria }
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.from('funcoes').select('id, nome, categoria').order('categoria', { nullsFirst: false }).order('nome'),
      supabase.from('funcionarios').select('funcao_id'),
    ])
    if (a.error || b.error) return notificar('Erro ao carregar as funções.')
    const c = {}
    b.data.forEach(x => { if (x.funcao_id) c[x.funcao_id] = (c[x.funcao_id] || 0) + 1 })
    setUso(c); setLista(a.data)
  }, [notificar])
  useEffect(() => { carregar() }, [carregar])

  async function salvar(e) {
    e.preventDefault(); setErro('')
    if (ed.nome.trim().length < 2) return setErro('Informe o nome da função.')
    setSalvando(true)
    const dados = { nome: ed.nome.trim(), categoria: ed.categoria.trim() || null }
    const { error } = ed.id ? await supabase.from('funcoes').update(dados).eq('id', ed.id) : await supabase.from('funcoes').insert(dados)
    setSalvando(false)
    if (error) return setErro(error.code === '23505' ? 'Já existe uma função com esse nome.' : 'Não foi possível salvar. Confirme que o script SQL da etapa 10 foi executado.')
    setEd(null); notificar(ed.id ? 'Função atualizada.' : 'Função criada.'); carregar()
  }

  async function excluir(x) {
    const n = uso[x.id] || 0
    if (!(await confirmar(n ? `Excluir "${x.nome}"? ${n} funcionário(s) ficarão sem função definida.` : `Excluir "${x.nome}"?`))) return
    const { error } = await supabase.from('funcoes').delete().eq('id', x.id)
    notificar(error ? 'Erro ao excluir a função.' : 'Função excluída.'); carregar()
  }

  const categorias = [...new Set((lista || []).map(x => x.categoria).filter(Boolean))]

  return (
    <>
      <div className="topo">
        <p className="muted" style={{ margin: 0 }}>Estas funções aparecem na lista de escolha do cadastro de funcionários. Renomear mantém os vínculos.</p>
        <button className="btn" onClick={() => { setErro(''); setEd({ nome: '', categoria: '' }) }}><Plus size={16} /> Nova função</button>
      </div>
      {ed && (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={salvar}>
          <h3>{ed.id ? 'Editar função' : 'Nova função'}</h3>
          <div className="grade">
            <label>Nome<input autoFocus value={ed.nome} onChange={e => setEd({ ...ed, nome: e.target.value })} maxLength={60} placeholder="Ex.: Pedreiro" /></label>
            <label>Categoria<input list="cats" value={ed.categoria} onChange={e => setEd({ ...ed, categoria: e.target.value })} maxLength={40} placeholder="Escolha ou digite uma nova" /></label>
            <datalist id="cats">{categorias.map(c => <option key={c} value={c} />)}</datalist>
          </div>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <div className="modal-botoes" style={{ marginTop: 0 }}>
            <button type="button" className="btn ghost" onClick={() => setEd(null)}>Cancelar</button>
            <button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
          </div>
        </form>
      )}
      <div className="card tabela-wrap">
        {!lista ? <Skeleton /> : lista.length === 0 ? <Vazio titulo="Nenhuma função cadastrada" texto="Rode o script da etapa 10 ou crie uma nova função." /> : (
          <table>
            <thead><tr><th>Função</th><th>Categoria</th><th>Funcionários</th><th></th></tr></thead>
            <tbody>{lista.map(x => (
              <tr key={x.id}>
                <td><strong>{x.nome}</strong></td><td>{x.categoria || 'Outras'}</td><td>{uso[x.id] || 0}</td>
                <td className="acoes">
                  <button className="btn ghost" onClick={() => { setErro(''); setEd({ id: x.id, nome: x.nome, categoria: x.categoria || '' }) }}>Editar</button>
                  <button className="btn ghost perigo" onClick={() => excluir(x)}>Excluir</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  )
}
