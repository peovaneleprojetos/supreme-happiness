// Copia texto mesmo em páginas sem HTTPS (onde navigator.clipboard não existe)
export async function copiarTexto(t) {
  try { await navigator.clipboard.writeText(t); return true } catch { /* tenta o método antigo */ }
  try {
    const a = document.createElement('textarea')
    a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(a); a.select()
    const ok = document.execCommand('copy'); a.remove(); return ok
  } catch { return false }
}
