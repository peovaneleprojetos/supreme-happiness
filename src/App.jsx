import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { Botao, Skeleton, UIProvider } from './components/ui'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Funcionarios from './pages/Funcionarios'
import Pagamentos from './pages/Pagamentos'
import Relatorios from './pages/Relatorios'
import Configuracoes from './pages/Configuracoes'
import Supremo from './pages/Supremo'
import NovaSenha from './pages/NovaSenha'
import { configurado } from './lib/supabase'
import { SiteProvider } from './site/SiteContext'

function SoSupremo({ children }) {
  const { ehSupremo } = useAuth()
  return ehSupremo ? children : <Navigate to="/" replace />
}

function Protegida({ children }) {
  const { session, perfil, carregando, erroPerfil, tentarDeNovo, sair } = useAuth()
  if (carregando) return <div className="centro"><Skeleton linhas={3} /></div>
  if (!session) return <Navigate to="/login" replace />
  if (erroPerfil) return (
    <div className="centro card">
      <p>Não foi possível verificar suas permissões. Confira a conexão e tente de novo.</p>
      <Botao onClick={tentarDeNovo}>Tentar de novo</Botao> <Botao variante="ghost" onClick={sair}>Sair</Botao>
    </div>
  )
  if (!perfil || perfil.papel === 'sem_acesso') return (
    <div className="centro card">
      <p>Seu usuário ainda não tem permissão de acesso. Peça a um administrador para liberar.</p>
      <Botao onClick={sair}>Sair</Botao>
    </div>
  )
  return children
}

function Conteudo() {
  const { recuperando } = useAuth()
  if (recuperando) return <NovaSenha />
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Protegida><Layout /></Protegida>}>
          <Route index element={<Dashboard />} />
          <Route path="funcionarios" element={<Funcionarios />} />
          <Route path="pagamentos" element={<Pagamentos />} />
          <Route path="relatorios" element={<Relatorios />} />
          <Route path="configuracoes" element={<Configuracoes />} />
          <Route path="supremo" element={<SoSupremo><Supremo /></SoSupremo>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  if (!configurado) return (
    <div className="centro card">
      <h3>Falta configurar o site</h3>
      <p>Não foram encontrados os dados de conexão com o Supabase (VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY). Veja o arquivo COMO_PUBLICAR.md.</p>
    </div>
  )
  return (
    <AuthProvider>
      <SiteProvider><UIProvider><Conteudo /></UIProvider></SiteProvider>
    </AuthProvider>
  )
}
