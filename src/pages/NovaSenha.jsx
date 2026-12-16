import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { supabase } from '../lib/supabase'
import Logo from '../components/Logo'
import { Botao, Skeleton, useToast } from '../components/ui'

// Aparece quando a pessoa chega pelo link "redefinir senha" enviado por e-mail.
export default function NovaSenha() {
  const { session, carregando, concluirRecuperacao } = useAuth()
  const notificar = useToast()
  const [senha, setSenha] = useState('')
  const [conf, setConf] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const voltar = () => { window.history.replaceState(null, '', '/'); concluirRecuperacao() }

  if (carregando) return <div className="centro"><Skeleton linhas={3} /></div>
  if (!session) return (
    <div className="centro card">
      <p>Este link de recuperação é inválido ou já expirou. Peça um novo na tela de login, em "Esqueci minha senha".</p>
      <Botao onClick={voltar}>Voltar ao login</Botao>
    </div>
  )

  async function salvar(e) {
    e.preventDefault()
    if (senha.length < 8) return setErro('Use pelo menos 8 caracteres.')
    if (senha !== conf) return setErro('As duas senhas não são iguais.')
    setErro(''); setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) return setErro(/same|different/i.test(error.message) ? 'Escolha uma senha diferente da atual.' : `Não foi possível salvar: ${error.message}`)
    notificar('Senha alterada com sucesso.')
    voltar()
  }

  return (
    <div className="login-wrap">
      <form className="card login" onSubmit={salvar}>
        <Logo escura />
        <h1>Criar nova senha</h1>
        <p className="muted">Escolha uma senha nova para entrar no sistema.</p>
        <label>Nova senha
          <span className="campo-senha">
            <input type={ver ? 'text' : 'password'} required minLength={8} autoComplete="new-password" autoFocus value={senha} onChange={e => setSenha(e.target.value)} />
            <button type="button" className="btn-ico" aria-label={ver ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVer(!ver)}>{ver ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </span>
        </label>
        <label>Repita a nova senha
          <input type={ver ? 'text' : 'password'} required minLength={8} autoComplete="new-password" value={conf} onChange={e => setConf(e.target.value)} />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <Botao type="submit" carregando={enviando}>{enviando ? 'Salvando…' : 'Salvar nova senha'}</Botao>
      </form>
    </div>
  )
}
