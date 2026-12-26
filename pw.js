// Password strength checklist, placed under a password box
const RULES = [['8–64 characters', v => v.length >= 8 && v.length <= 64], ['An uppercase letter (A–Z)', v => /[A-Z]/.test(v)],
  ['A lowercase letter (a–z)', v => /[a-z]/.test(v)], ['A number (0–9)', v => /[0-9]/.test(v)]];
const strong = v => RULES.every(r => r[1](v));
function meter(input) {
  input.closest('label').insertAdjacentHTML('afterend', `<div class="bars">${RULES.map(() => '<i></i>').join('')}</div><ul class="rules">${RULES.map(r => `<li>${r[0]}</li>`).join('')}</ul>`);
  const bars = input.closest('label').nextElementSibling, items = bars.nextElementSibling.children;
  input.addEventListener('input', () => {
    const passed = RULES.map(r => r[1](input.value));
    passed.forEach((ok, i) => { items[i].classList.toggle('ok', ok); bars.children[i].classList.toggle('ok', i < passed.filter(Boolean).length); });
  });
}
