export const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataBR = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '')
export const soDigitos = (s) => String(s ?? '').replace(/\D/g, '')
export const PAPEIS = { supremo: 'Admin supremo', admin: 'Administrador', leitor: 'Somente leitura', sem_acesso: 'Sem acesso' }
export const rotuloPapel = (p) => PAPEIS[p] || ''

// Máscaras de digitação
export const mascaraCPF = (v) => soDigitos(v).slice(0, 11)
  .replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')

export function mascaraTelefone(v) {
  const d = soDigitos(v).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export function linkWhatsApp(tel) {
  const d = soDigitos(tel)
  if (d.length < 10) return null
  return `https://wa.me/${d.length <= 11 ? '55' + d : d}`
}
