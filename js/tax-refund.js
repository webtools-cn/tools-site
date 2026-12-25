(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const byId = id => document.getElementById(id);
  const form = byId('refundForm');
  const fields = ['income', 'social', 'deduction', 'prepaid'];
  const money = fen => (zh ? '¥' : 'CNY ') + (fen / 100).toLocaleString(zh ? 'zh-CN' : 'en-US',
    {minimumFractionDigits: 2, maximumFractionDigits: 2});
  let timer;

  function invalidate() {
    fields.forEach(id => byId(id).removeAttribute('aria-invalid'));
    byId('taxError').textContent = '';
    byId('result').hidden = true;
    byId('toast').textContent = '';
  }

  form.addEventListener('input', invalidate);
  form.addEventListener('reset', invalidate);
  form.addEventListener('submit', event => {
    event.preventDefault();
    invalidate();
    const data = cnIncomeTax.readAmounts(fields, byId('taxError'));
    if (!data) return;
    const {income, social, deduction, prepaid} = data;
    const tax = cnIncomeTax.annual(income, social, deduction);
    const difference = prepaid - tax.amount;
    let label = zh ? '预缴与应纳税额持平' : 'No difference';
    if (difference > 0) label = zh ? '预计可退' : 'Estimated refund';
    if (difference < 0) label = zh ? '预计少缴' : 'Estimated shortfall';
    byId('resultValue').textContent = `${label} ${money(Math.abs(difference))}`;
    byId('calculation').textContent = (zh ? '全年应纳税额 = 应纳税所得额 ' : 'Annual tax = taxable income of ') +
      `${money(tax.base)} × ${tax.rate}% − ${money(tax.deduction * 100)} = ${money(tax.amount)}`;
    byId('paidValue').textContent = money(prepaid);
    byId('taxValue').textContent = money(tax.amount);
    const max = Math.max(prepaid, tax.amount, 1);
    byId('paidBar').style.width = `${100 * prepaid / max}%`;
    byId('taxBar').style.width = `${100 * tax.amount / max}%`;
    // The 120,000 threshold uses gross income, which can differ from the
    // assessable amount. We cannot infer filing eligibility from these inputs.
    byId('filingNote').hidden = difference >= 0;
    byId('result').hidden = false;
  });

  async function copy() {
    const text = byId('refundSummary').innerText;
    const ok = await copyToolText(text);
    byId('toast').textContent = ok ? (zh ? '已复制结果' : 'Result copied')
      : (zh ? '复制失败，请手动选择结果复制' : 'Copy failed. Select the result to copy it manually.');
    clearTimeout(timer);
    timer = setTimeout(() => { byId('toast').textContent = ''; }, 2600);
  }
  byId('resultValue').addEventListener('click', copy);
  byId('copyRefund').addEventListener('click', copy);
})();
