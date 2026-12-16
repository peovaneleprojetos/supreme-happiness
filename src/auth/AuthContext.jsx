import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

// O link do e-mail de recuperação chega com #...type=recovery. Lemos antes do Supabase limpar o endereço.
const veioDeRecuperacao = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash + window.location.search)

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [sessaoPronta, setSessaoPronta] = useState(false)
  const [perfil, setPerfil] = useState(null) // { nome, papel }
  const [perfilPronto, setPerfilPronto] = useState(false)
  const [erroPerfil, setErroPerfil] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [recuperando, setRecuperando] = useState(veioDeRecuperacao)

  useEffect(() => {
    let vivo = true
    supabase.auth.getSession().then(({ data }) => { if (vivo) { setSession(data.session); setSessaoPronta(true) } })
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => { setSession(s); if (evento === 'PASSWORD_RECOVERY') setRecuperando(true) })
    return () => { vivo = false; sub.subscription.unsubscribe() }
  }, [])

  // Depende só do id: renovar o token ou voltar para a aba não recarrega o perfil nem pisca a tela.
  const userId = session?.user?.id
  useEffect(() => {
    if (!sessaoPronta) return
    if (!userId) { setPerfil(null); setErroPerfil(false); setPerfilPronto(true); return }
    let vivo = true
    setPerfilPronto(false)
    supabase.from('usuarios').select('nome, papel').eq('id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (!vivo) return
        setPerfil(error ? null : data); setErroPerfil(!!error); setPerfilPronto(true)
      })
    return () => { vivo = false }
  }, [sessaoPronta, userId, tentativa])

  const entrar = useCallback((email, senha) => supabase.auth.signInWithPassword({ email, password: senha }), [])
  const sair = useCallback(() => supabase.auth.signOut(), [])
  const tentarDeNovo = useCallback(() => setTentativa(n => n + 1), [])
  const enviarRecuperacao = useCallback((email) => supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }), [])
  const concluirRecuperacao = useCallback(() => setRecuperando(false), [])

  const valor = useMemo(() => ({
    session, perfil, erroPerfil, tentarDeNovo, entrar, sair, recuperando, enviarRecuperacao, concluirRecuperacao,
    carregando: !sessaoPronta || !perfilPronto,
    ehAdmin: ['admin', 'supremo'].includes(perfil?.papel),
    ehSupremo: perfil?.papel === 'supremo',
  }), [session, perfil, erroPerfil, sessaoPronta, perfilPronto, recuperando, entrar, sair, tentarDeNovo, enviarRecuperacao, concluirRecuperacao])

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
