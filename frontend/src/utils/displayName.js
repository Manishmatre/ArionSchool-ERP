const HONORIFICS = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'prof', 'professor', 'sir', 'madam']);

export const getGreetingName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  while (parts.length && HONORIFICS.has(parts[0].replace(/[.,]/g, '').toLowerCase())) parts.shift();
  return parts[0] || 'there';
};
