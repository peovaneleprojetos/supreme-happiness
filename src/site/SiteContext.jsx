import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'

const PADRAO = { nome_empresa: 'Constantine Construções', cor_destaque: '#b8913a', aviso: '' }
const Ctx = createContext({ cfg: PADRAO, recarregar: () => {} })
export const useSite = () => useContext(Ctx)

export function SiteProvider({ children }) {
  const { session } = useAuth()
  const [cfg, setCfg] = useState(PADRAO)

  const recarregar = useCallback(async () => {
    const { data } = await supabase.from('configuracoes').select('*').eq('id', 1).maybeSingle()
    if (data) setCfg(data)
  }, [])
  useEffect(() => { if (session) recarregar() }, [session, recarregar])
  useEffect(() => {
    document.documentElement.style.setProperty('--gold', cfg.cor_destaque)
    document.title = cfg.nome_empresa
  }, [cfg])

  return <Ctx.Provider value={{ cfg, recarregar }}>{children}</Ctx.Provider>
}
