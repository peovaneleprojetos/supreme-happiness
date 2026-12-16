import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/ui'
import { rotuloPapel } from '../lib/format'

export default function Configuracoes() {
  const { session, perfil } = useAuth()
  const notificar = useToast()
  const [senha, setSenha] = useState('')
  const [conf, setConf] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function trocar(e) {
    e.preventDefault(); setErro('')
    if (senha.length < 8) return setErro('A senha deve ter pelo menos 8 caracteres.')
    if (senha !== conf) return setErro('As senhas não conferem.')
    setSalvando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setSalvando(false)
    if (error) return setErro('Não foi possível alterar a senha. Tente novamente.')
    setSenha(''); setConf(''); notificar('Senha alterada com sucesso.')
  }

  return (
    <div className="config">
      <div className="topo"><div><h2>Configurações</h2><p>Dados da sua conta e segurança de acesso.</p></div></div>
      <div className="card">
        <h3>Conta</h3>
        <dl className="dl">
          <dt>Nome</dt><dd>{perfil?.nome}</dd>
          <dt>E-mail</dt><dd>{session?.user?.email}</dd>
          <dt>Permissão</dt><dd>{rotuloPapel(perfil?.papel)}</dd>
        </dl>
      </div>
      <form className="card" onSubmit={trocar}>
        <h3>Alterar senha</h3>
        <label>Nova senha<input type="password" autoComplete="new-password" placeholder="Mínimo de 8 caracteres" value={senha} onChange={e => setSenha(e.target.value)} /></label>
        <label>Confirmar nova senha<input type="password" autoComplete="new-password" value={conf} onChange={e => setConf(e.target.value)} /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar senha'}</button>
      </form>
    </div>
  )
}
