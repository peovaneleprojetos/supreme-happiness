import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Eye, EyeOff } from 'lucide-react'
import Logo from '../components/Logo'
import BotaoTema from '../components/BotaoTema'
import { Botao } from '../components/ui'

export default function Login() {
  const { session, entrar, enviarRecuperacao } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [ver, setVer] = useState(false)
  const [recuperar, setRecuperar] = useState(false)
  const [aviso, setAviso] = useState('')

  if (session) return <Navigate to="/" replace />

  async function enviar(e) {
    e.preventDefault()
    setErro(''); setEnviando(true)
    const { error } = await entrar(email.trim(), senha)
    if (error) {
      const m = error.message || ''
      setErro(/not confirmed/i.test(m) ? 'Este e-mail ainda não foi confirmado. Confirme no Supabase (Authentication > Users).'
        : /invalid login/i.test(m) ? 'E-mail ou senha incorretos.'
        : /fetch|network|load failed/i.test(m) ? 'Sem conexão com o servidor. Confira a internet e o endereço do Supabase no arquivo .env.'
        : /invalid api key|apikey/i.test(m) ? 'A chave do Supabase no arquivo .env está errada.'
        : `Não foi possível entrar: ${m}`)
    }
    setEnviando(false)
  }

  async function pedirLink(e) {
    e.preventDefault()
    setErro(''); setAviso(''); setEnviando(true)
    const { error } = await enviarRecuperacao(email.trim())
    setEnviando(false)
    if (error) return setErro(/rate limit|security purposes/i.test(error.message) ? 'Muitos pedidos seguidos. Aguarde alguns minutos e tente de novo.' : `Não foi possível enviar: ${error.message}`)
    setAviso('Se este e-mail estiver cadastrado, você vai receber um link para criar uma nova senha. Confira também a caixa de spam.')
  }

  if (recuperar) return (
    <div className="login-wrap">
      <BotaoTema className="btn-ico tema-login" />
      <form className="card login" onSubmit={pedirLink}>
        <Logo escura />
        <h1>Esqueci minha senha</h1>
        <p className="muted">Digite seu e-mail e enviaremos um link para criar uma nova senha.</p>
        <label>E-mail
          <input type="email" required autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {aviso && <p className="ok-msg" role="status">{aviso}</p>}
        <Botao type="submit" carregando={enviando}>{enviando ? 'Enviando…' : 'Enviar link'}</Botao>
        <Botao variante="ghost" onClick={() => { setRecuperar(false); setErro(''); setAviso('') }}>Voltar ao login</Botao>
      </form>
    </div>
  )

  return (
    <div className="login-wrap">
      <BotaoTema className="btn-ico tema-login" />
      <form className="card login" onSubmit={enviar}>
        <Logo escura />
        <h1>Acesso ao sistema</h1>
        <p className="muted">Acesso restrito. Entre com seu e-mail e senha.</p>
        <label>E-mail
          <input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        <label>Senha
          <span className="campo-senha">
            <input type={ver ? 'text' : 'password'} required minLength={6} autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} />
            <button type="button" className="btn-ico" aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} title={ver ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVer(!ver)}>{ver ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </span>
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <Botao type="submit" carregando={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</Botao>
        <button type="button" className="link esqueci" onClick={() => { setRecuperar(true); setErro('') }}>Esqueci minha senha</button>
      </form>
    </div>
  )
}
