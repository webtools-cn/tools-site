// Resident individual income tax, mainland China. Amounts are integer fen.
// Annual table and the monthly equivalent in MOF/STA Announcement 2023 No. 30.
const cnIncomeTax = (() => {
  // Annual upper bound (yuan), rate (%), annual and monthly quick deductions (yuan).
  const brackets = [
    [36000, 3, 0, 0],
    [144000, 10, 2520, 210],
    [300000, 20, 16920, 1410],
    [420000, 25, 31920, 2660],
    [660000, 30, 52920, 4410],
    [960000, 35, 85920, 7160],
    [Infinity, 45, 181920, 15160]
  ];

  function tax(base, separateBonus = false) {
    // Use 12 × the monthly thresholds to avoid rounding bonus / 12 at a
    // bracket boundary. Apply the selected rate to the entire bonus.
    const [, rate, annual, monthly] = brackets.find(([limit]) => base <= limit * 100);
    const deduction = separateBonus ? monthly : annual;
    return {rate, deduction, amount: Math.round(base * rate / 100) - deduction * 100};
  }

  function annual(income, social, additional) {
    const base = Math.max(0, income - 6000000 - social - additional);
    return {base, ...tax(base)};
  }

  function readAmounts(ids, error) {
    const amounts = {};
    for (const id of ids) {
      const field = document.getElementById(id);
      const value = field.value.trim();
      if (!/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(value) || Number(value) >= 1e10) {
        const label = field.labels[0].textContent;
        error.textContent = document.documentElement.lang.startsWith('zh')
          ? `${label}：请填写 0 到 9,999,999,999.99 之间的金额，最多两位小数。没有请填 0。`
          : `${label}: enter 0–9,999,999,999.99 with up to two decimal places. Use 0 if none.`;
        field.setAttribute('aria-invalid', 'true');
        field.focus();
        return null;
      }
      amounts[id] = Math.round(Number(value) * 100);
    }
    return amounts;
  }

  return {annual, bonus: amount => tax(amount, true), readAmounts};
})();
