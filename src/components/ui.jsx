import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, CircleAlert, Loader2, MoreHorizontal, SearchX, X } from 'lucide-react'
import { brl } from '../lib/format'
import { ErroApi } from '../lib/api'

const Ctx = createContext(null)
export const useToast = () => useContext(Ctx).notificar
export const useConfirm = () => useContext(Ctx).confirmar
// executar(fn, 'Mensagem de sucesso', (resultado) => ({ rotulo: 'Desfazer', fazer }))
export const useExecutar = () => useContext(Ctx).executar

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [conf, setConf] = useState(null)
  const id = useRef(0)
  const remover = useCallback((k) => setToasts(l => l.filter(x => x.k !== k)), [])

  const notificar = useCallback((msg, tipo, acao) => {
    if (!msg) return
    const t = tipo || (/erro|não foi|nao foi|tem pagamentos|inválid|expirou|permiss/i.test(msg) ? 'erro' : 'ok')
    const k = ++id.current
    setToasts(l => [...l.slice(-3), { k, msg, t, acao }])
    setTimeout(() => remover(k), acao ? 8000 : 4500)
  }, [remover])

  const confirmar = useCallback((msg, rotulo = 'Excluir', opc = {}) => new Promise(res => setConf({ msg, rotulo, opc, res })), [])
  const fechar = (v) => { conf.res(v); setConf(null) }

  const executar = useCallback(async (fn, ok, acaoDe) => {
    try {
      const r = await fn()
      if (ok) notificar(ok, 'ok', acaoDe?.(r))
      return { ok: true, dados: r }
    } catch (e) {
      notificar(e instanceof ErroApi ? e.message : 'Algo deu errado. Tente novamente.', 'erro')
      return { ok: false }
    }
  }, [notificar])

  useEffect(() => {
    if (!conf) return
    const tecla = (e) => { if (e.key === 'Escape') { conf.res(false); setConf(null) } }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [conf])

  const valor = useMemo(() => ({ notificar, confirmar, executar }), [notificar, confirmar, executar])

  return (
    <Ctx.Provider value={valor}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map(t => (
          <div key={t.k} className={t.t === 'erro' ? 'toast t-erro' : 'toast'} role={t.t === 'erro' ? 'alert' : 'status'}>
            {t.t === 'erro' ? <CircleAlert size={16} /> : <CheckCircle2 size={16} />}
            <span>{t.msg}</span>
            {t.acao && <button className="toast-acao" onClick={() => { remover(t.k); t.acao.fazer() }}>{t.acao.rotulo}</button>}
            <button aria-label="Fechar" onClick={() => remover(t.k)}><X size={14} /></button>
          </div>
        ))}
      </div>
      {conf && (
        <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && fechar(false)}>
          <div className="modal pequeno card" role="alertdialog" aria-modal="true" aria-labelledby="conf-t">
            <h3 id="conf-t">{conf.opc.titulo || 'Confirmar ação'}</h3>
            <p>{conf.msg}</p>
            <div className="modal-botoes">
              <button type="button" className="btn ghost" onClick={() => fechar(false)}>Cancelar</button>
              <button type="button" className={conf.opc.perigo === false ? 'btn' : 'btn danger'} autoFocus onClick={() => fechar(true)}>{conf.rotulo}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  )
}

// Botão padrão. variante: primario | ghost | danger. tamanho="p" = pequeno. `carregando` mostra o ícone girando e trava o clique.
export function Botao({ variante = 'primario', tamanho, icone: Icone, carregando, disabled, type = 'button', className = '', children, ...p }) {
  const cls = ['btn', variante !== 'primario' && variante, tamanho === 'p' && 'sm', className].filter(Boolean).join(' ')
  return (
    <button type={type} className={cls} disabled={disabled || carregando} aria-busy={carregando || undefined} {...p}>
      {carregando ? <Loader2 size={16} className="gira" /> : Icone && <Icone size={16} />}
      {children}
    </button>
  )
}

export const BotaoIcone = ({ icone: Icone, rotulo, className = '', ...p }) => (
  <button type="button" className={`btn-ico ${className}`} aria-label={rotulo} title={rotulo} {...p}><Icone size={16} /></button>
)

// Menu "⋯" de ações da linha. itens: [{ rotulo, icone, onClick, perigo, oculto }]. Com 1 item só, vira um botão direto.
export function MenuAcoes({ itens, rotulo = 'Mais ações' }) {
  const lista = itens.filter(i => i && !i.oculto)
  const [pos, setPos] = useState(null)
  const btn = useRef(null)
  const menu = useRef(null)
  const fechar = useCallback(() => setPos(null), [])

  useEffect(() => {
    if (!pos) return
    menu.current?.querySelector('button')?.focus({ preventScroll: true })
    const fora = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) fechar() }
    const tecla = (e) => { if (e.key === 'Escape') { fechar(); btn.current?.focus() } }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    window.addEventListener('resize', fechar)
    window.addEventListener('scroll', fechar, true)
    return () => {
      document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', tecla)
      window.removeEventListener('resize', fechar); window.removeEventListener('scroll', fechar, true)
    }
  }, [pos, fechar])

  if (lista.length === 0) return null
  if (lista.length === 1) {
    const i = lista[0]
    return <Botao variante="ghost" tamanho="p" icone={i.icone} onClick={i.onClick}>{i.rotulo}</Botao>
  }

  function abrir() {
    const r = btn.current.getBoundingClientRect()
    const larg = 200, alt = lista.length * 40 + 8
    const left = Math.max(8, Math.min(r.right - larg, window.innerWidth - larg - 8))
    const cabeAbaixo = r.bottom + 4 + alt <= window.innerHeight - 8
    setPos({ left, top: cabeAbaixo ? r.bottom + 4 : Math.max(8, r.top - alt - 4) })
  }

  function navegar(e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const bs = [...menu.current.querySelectorAll('button')]
    const i = bs.indexOf(document.activeElement)
    bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus()
  }

  return (
    <>
      <button ref={btn} type="button" className="btn-ico" aria-haspopup="menu" aria-expanded={!!pos} aria-label={rotulo} title={rotulo} onClick={pos ? fechar : abrir}>
        <MoreHorizontal size={18} />
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" className="menu-acoes" style={{ left: pos.left, top: pos.top }} onKeyDown={navegar}>
          {lista.map(i => {
            const Ico = i.icone
            return (
              <button key={i.rotulo} type="button" role="menuitem" className={i.perigo ? 'perigo' : ''} onClick={() => { fechar(); i.onClick() }}>
                {Ico && <Ico size={15} />}{i.rotulo}
              </button>
            )
          })}
        </div>, document.body)}
    </>
  )
}

// Filtro de um clique (no lugar de listas suspensas): opcoes = [{ valor, rotulo, qtd? }]
export function Segmentado({ valor, onChange, opcoes, rotulo }) {
  return (
    <div className="segmentado" role="group" aria-label={rotulo}>
      {opcoes.map(o => (
        <button key={o.valor} type="button" aria-pressed={valor === o.valor} className={valor === o.valor ? 'chip on' : 'chip'} onClick={() => onChange(o.valor)}>
          {o.rotulo}{o.qtd != null && <span className="n">{o.qtd}</span>}
        </button>
      ))}
    </div>
  )
}

// Janela de diálogo: Esc fecha, trava a rolagem do fundo e devolve o foco ao fechar.
// Para formulários use as="form" e fundoFecha={false} (um clique fora não apaga o que foi digitado).
export function Modal({ titulo, onFechar, pequeno, fundoFecha = true, as: Tag = 'div', className = '', children, ...p }) {
  const tituloId = useId()
  const fecharRef = useRef(onFechar)
  fecharRef.current = onFechar
  useEffect(() => {
    const anterior = document.activeElement
    const tecla = (e) => { if (e.key === 'Escape' && !document.querySelector('[role=alertdialog]')) fecharRef.current() }
    document.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = ''; anterior?.focus?.() }
  }, [])
  return (
    <div className="modal-fundo" onMouseDown={(e) => fundoFecha && e.target === e.currentTarget && onFechar()}>
      <Tag className={`modal card${pequeno ? ' pequeno' : ''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={tituloId} {...p}>
        <h3 id={tituloId}>{titulo}</h3>
        {children}
      </Tag>
    </div>
  )
}

export const Skeleton = ({ linhas = 5 }) => (
  <div aria-busy="true">{Array.from({ length: linhas }, (_, i) => <div key={i} className="sk" style={{ width: `${92 - (i % 3) * 14}%` }} />)}</div>
)

export const Vazio = ({ titulo, texto, children }) => (
  <div className="vazio"><SearchX size={28} /><strong>{titulo}</strong><span>{texto}</span>{children && <div className="vazio-acao">{children}</div>}</div>
)

export function BarChart({ itens }) {
  const max = Math.max(1, ...itens.map(i => i.value))
  return itens.map(i => (
    <div className="graf-linha" key={i.label}>
      <span title={i.label}>{i.label}</span>
      <div className="graf-barra"><i style={{ width: `${(i.value / max) * 100}%` }} /></div>
      <strong>{brl(i.value)}</strong>
    </div>
  ))
}
