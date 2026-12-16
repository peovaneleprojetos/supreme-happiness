import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { FileText, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, Users, Wallet, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import Logo from './Logo'
import BotaoTema from './BotaoTema'
import { rotuloPapel } from '../lib/format'

const itens = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/funcionarios', label: 'Funcionários', Icon: Users },
  { to: '/pagamentos', label: 'Pagamentos', Icon: Wallet },
  { to: '/relatorios', label: 'Relatórios', Icon: FileText },
  { to: '/configuracoes', label: 'Configurações', Icon: Settings },
]

const SUPREMO = { to: '/supremo', label: 'Painel supremo', Icon: ShieldCheck }

export default function Layout() {
  const { perfil, sair, ehSupremo } = useAuth()
  const loc = useLocation()
  const [aberto, setAberto] = useState(false)

  return (
    <>
      <header className="topnav">
        <div className="topnav-in">
          <Link to="/" className="logo-link" aria-label="Início"><Logo /></Link>
          <nav className={aberto ? 'nav-links aberto' : 'nav-links'} onClick={() => setAberto(false)}>
            {(ehSupremo ? [...itens, SUPREMO] : itens).map(({ to, label, Icon }) => (
              <NavLink key={to} to={to} end={to === '/'}><Icon size={16} /><span>{label}</span></NavLink>
            ))}
          </nav>
          <div className="user">
            <div className="user-info"><strong>{perfil?.nome}</strong><small>{rotuloPapel(perfil?.papel)}</small></div>
            <BotaoTema />
            <span className="avatar">{(perfil?.nome || '?').slice(0, 1).toUpperCase()}</span>
            <button className="nav-btn" onClick={sair} title="Sair"><LogOut size={16} /><span>Sair</span></button>
          </div>
          <button className="nav-btn menu-toggle" onClick={() => setAberto(!aberto)} aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}>
            {aberto ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>
      <main><div key={loc.pathname} className="pagina"><Outlet /></div></main>
    </>
  )
}
