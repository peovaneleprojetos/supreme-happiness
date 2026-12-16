import { useSite } from '../site/SiteContext'

// Símbolo: "C" em arco (dourado) com um bloco estrutural no vão. Texto: Constantine / Construções.
export default function Logo({ escura = false, compacto = false }) {
  const [primeira, ...resto] = useSite().cfg.nome_empresa.trim().split(/\s+/)
  return (
    <span className={escura ? 'logo-x escura' : 'logo-x'}>
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M29.96 11.64A13 13 0 1 0 29.96 28.36" fill="none" stroke="var(--gold)" strokeWidth="4" />
        <rect x="20" y="16.5" width="8" height="7" fill="currentColor" />
      </svg>
      {!compacto && <span className="logo-txt"><b>{primeira.toUpperCase()}</b>{resto.length > 0 && <i>{resto.join(' ').toUpperCase()}</i>}</span>}
    </span>
  )
}
