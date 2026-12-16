import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

// Se faltar o .env o site mostra um aviso na tela (veja App.jsx) em vez de ficar em branco.
export const configurado = Boolean(url && key)
export const supabase = createClient(url || 'https://sem-configuracao.invalid', key || 'sem-chave')
