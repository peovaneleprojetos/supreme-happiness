import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const atual = () => (document.documentElement.getAttribute('data-tema') === 'escuro' ? 'escuro' : 'claro')

// Alterna entre tema claro e escuro e lembra a escolha neste aparelho.
// (O index.html aplica o tema salvo antes da tela carregar, para não piscar.)
export default function BotaoTema({ className = 'nav-btn' }) {
  const [tema, setTema] = useState(atual)
  const escuro = tema === 'escuro'

  function alternar() {
    const novo = escuro ? 'claro' : 'escuro'
    if (novo === 'escuro') document.documentElement.setAttribute('data-tema', 'escuro')
    else document.documentElement.removeAttribute('data-tema')
    try { localStorage.setItem('tema', novo) } catch { /* modo privado: vale só nesta sessão */ }
    setTema(novo)
  }

  const rotulo = escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'
  return (
    <button type="button" className={className} onClick={alternar} aria-label={rotulo} title={rotulo}>
      {escuro ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}
