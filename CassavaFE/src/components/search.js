function normalize(value) {
  return String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

export function matches(query, ...values) {
  const term = normalize(query.trim());
  return !term || values.some(value => normalize(value).includes(term));
}
