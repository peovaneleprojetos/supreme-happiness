import { soDigitos } from './format'

export function cpfValido(v) {
  const d = soDigitos(v)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

export function cnpjValido(v) {
  const d = soDigitos(v)
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false
  const P = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * P[P.length - n + i]; const r = s % 11; return r < 2 ? 0 : 11 - r }
  return dv(12) === Number(d[12]) && dv(13) === Number(d[13])
}

// Aceita "1.234,56", "1234,56", "1234.56" e "R$ 1.234,56". Devolve número com 2 casas ou NaN.
export function parseValor(t) {
  let s = String(t ?? '').replace(/[^\d.,-]/g, '')
  if (!s || s === '-') return NaN
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  const n = Number(s)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN
}

export function validarPix(tipo, chave) {
  const c = String(chave || '').trim(), d = soDigitos(c)
  if (!tipo && !c) return ''
  if (!tipo || !c) return 'Preencha a chave e o tipo da chave.'
  switch (tipo) {
    case 'cpf': return cpfValido(c) ? '' : 'CPF da chave inválido. Confira os números.'
    case 'cnpj': return cnpjValido(c) ? '' : 'CNPJ da chave inválido. Confira os números.'
    case 'telefone': return d.length >= 10 && d.length <= 13 ? '' : 'Telefone da chave inválido. Use DDD + número.'
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) ? '' : 'E-mail da chave inválido.'
    case 'aleatoria': return /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(c) ? '' : 'Chave aleatória inválida. Ela tem 32 caracteres (ex.: 123e4567-e89b-12d3-a456-426614174000).'
    default: return ''
  }
}

export function validarFuncionario(f) {
  const e = {}
  if (f.nome_completo.trim().length < 3) e.nome_completo = 'Informe o nome completo.'
  if (f.cpf && !cpfValido(f.cpf)) e.cpf = 'CPF inválido. Confira os números.'
  const tel = soDigitos(f.telefone)
  if (f.telefone.trim() && (tel.length < 10 || tel.length > 13)) e.telefone = 'Telefone inválido. Use DDD + número.'
  const v = parseValor(f.valor_pagamento)
  if (f.valor_pagamento === '' || isNaN(v) || v < 0) e.valor_pagamento = 'Informe um valor válido, por exemplo 1.500,00.'
  const px = validarPix(f.tipo_chave_pix, f.chave_pix)
  if (px) e.chave_pix = px
  return e
}

export function validarPagamento(f) {
  const e = {}
  const v = parseValor(f.valor)
  if (!f.funcionario_id) e.funcionario_id = 'Escolha o funcionário.'
  if (isNaN(v) || v <= 0) e.valor = 'Informe um valor maior que zero, por exemplo 1.500,00.'
  if (!f.data_pagamento) e.data_pagamento = 'Informe a data.'
  return e
}
