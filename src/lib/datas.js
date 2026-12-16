// Datas no fuso local, sempre em texto AAAA-MM-DD (igual ao que o banco guarda)
export const hoje = () => new Date().toLocaleDateString('sv-SE')
export const mesAtual = () => hoje().slice(0, 7)

export function intervaloMes(v) {
  const [a, m] = v.split('-').map(Number)
  return [`${v}-01`, `${v}-${String(new Date(a, m, 0).getDate()).padStart(2, '0')}`]
}

export function somarMes(v, n) {
  const [a, m] = v.split('-').map(Number)
  const d = new Date(a, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function rotuloMes(v, mes = 'long') {
  const [a, m] = v.split('-').map(Number)
  return new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: mes, year: 'numeric' })
}
