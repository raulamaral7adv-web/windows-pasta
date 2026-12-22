const operators = {
  '+': (a, b) => a + b,
  '−': (a, b) => a - b,
  '×': (a, b) => a * b,
  '÷': (a, b) => a / b,
};

export const initial = { display: '0', total: null, operator: null, fresh: true };

export function calculate(state, key) {
  if (key === 'C') return initial;
  if (key === '⌫') {
    if (state.fresh) return state;
    return { ...state, display: state.display.slice(0, -1) || '0' };
  }
  if (/^\d$/.test(key) || key === ',') {
    const value = state.fresh ? '0' : state.display;
    if (key === ',') {
      if (value.includes(',')) return state;
      return { ...state, display: value + ',', fresh: false };
    }
    if (value.length >= 15) return state;
    return { ...state, display: value === '0' ? key : value + key, fresh: false };
  }
  if (state.display === 'Erro') return initial;
  const value = Number(state.display.replace(',', '.'));
  if (key === '=' && !state.operator) return state;
  const result = state.operator && (!state.fresh || key === '=')
    ? operators[state.operator](state.total, value)
    : value;
  if (!Number.isFinite(result)) return { ...initial, display: 'Erro' };
  const rounded = Number(result.toPrecision(12));
  return {
    display: String(rounded).replace('.', ','),
    total: key === '=' ? null : rounded,
    operator: key === '=' ? null : key,
    fresh: true,
  };
}
