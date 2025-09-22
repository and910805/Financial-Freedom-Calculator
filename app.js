const inputs = {
  targetIncome: document.getElementById('targetIncome'),
  monthlyIncome: document.getElementById('monthlyIncome'),
  monthlyExpense: document.getElementById('monthlyExpense'),
  inflationRate: document.getElementById('inflationRate'),
};

const investmentList = document.getElementById('investmentList');
const addInvestmentButton = document.getElementById('addInvestment');
const resetButton = document.getElementById('resetButton');

const requiredAssetEl = document.getElementById('requiredAsset');
const timeToFiEl = document.getElementById('timeToFi');
const fiDateEl = document.getElementById('fiDate');
const assetAtFiEl = document.getElementById('assetAtFi');

let chartInstance;
let targetMarkerIndex = null;

const currencyFormatter = new Intl.NumberFormat('zh-TW', {
  style: 'currency',
  currency: 'TWD',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('zh-TW', {
  maximumFractionDigits: 0,
});

function createInvestmentRow(initialData = {}) {
  const wrapper = document.createElement('div');
  wrapper.className =
    'rounded-xl border border-slate-200 bg-slate-50/80 p-4 transition hover:border-teal-200 hover:bg-white sm:grid sm:grid-cols-6 sm:items-center sm:gap-4';

  wrapper.innerHTML = `
    <div class="sm:col-span-2">
      <label class="text-xs font-medium text-slate-500">名稱</label>
      <input
        type="text"
        class="mt-1 w-full rounded-lg border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:ring-teal-500"
        placeholder="ETF / 房地產"
        value="${initialData.name || ''}"
      />
    </div>
    <div>
      <label class="text-xs font-medium text-slate-500">期初金額</label>
      <input
        type="number"
        min="0"
        class="mt-1 w-full rounded-lg border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:ring-teal-500"
        value="${initialData.initial || ''}"
      />
    </div>
    <div>
      <label class="text-xs font-medium text-slate-500">每月投入</label>
      <input
        type="number"
        min="0"
        class="mt-1 w-full rounded-lg border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:ring-teal-500"
        value="${initialData.monthly || ''}"
      />
    </div>
    <div>
      <label class="text-xs font-medium text-slate-500">年報酬率 (%)</label>
      <input
        type="number"
        step="0.1"
        class="mt-1 w-full rounded-lg border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:ring-teal-500"
        value="${initialData.returnRate || ''}"
      />
    </div>
    <div>
      <label class="text-xs font-medium text-slate-500">殖利率 (%)</label>
      <div class="flex items-center gap-2">
        <input
          type="number"
          step="0.1"
          class="mt-1 w-full rounded-lg border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:ring-teal-500"
          value="${initialData.yield || ''}"
        />
        <button
          type="button"
          class="mt-1 inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200"
        >
          <span class="sr-only">刪除</span>
          <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm2.828-10.828a.999.999 0 10-1.414-1.414L10 7.172 8.586 5.758a.999.999 0 10-1.414 1.414L8.586 8.586 7.172 10a.999.999 0 101.414 1.414L10 9.414l1.414 1.414A.999.999 0 0012.828 10l-1.414-1.414 1.414-1.414z" clip-rule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  `;

  const inputs = wrapper.querySelectorAll('input');
  inputs.forEach((input) => input.addEventListener('input', handleInputChange));

  const deleteButton = wrapper.querySelector('button');
  deleteButton.addEventListener('click', () => {
    if (investmentList.children.length > 1) {
      wrapper.remove();
      handleInputChange();
    }
  });

  investmentList.appendChild(wrapper);
}

function getInvestmentData() {
  return Array.from(investmentList.children).map((row) => {
    const [nameInput, initialInput, monthlyInput, returnInput, yieldInput] =
      row.querySelectorAll('input');

    return {
      name: nameInput.value.trim() || '投資項目',
      initial: parseFloat(initialInput.value) || 0,
      monthly: parseFloat(monthlyInput.value) || 0,
      returnRate: parseFloat(returnInput.value) || 0,
      yield: parseFloat(yieldInput.value) || 0,
    };
  });
}

function simulateGrowth({
  investments,
  requiredAsset,
  maxYears = 60,
  annualInflationRate = 2,
}) {
  const months = maxYears * 12;
  const results = [];
  const realResults = [];
  let targetIndex = null;

  const inflationMonthly = Math.pow(1 + annualInflationRate / 100, 1 / 12) - 1;
  let inflationFactor = 1;

  const balances = investments.map((item) => item.initial);

  for (let month = 0; month <= months; month += 1) {
    const totalNominal = balances.reduce((sum, balance) => sum + balance, 0);
    const totalReal = totalNominal / inflationFactor;

    results.push(totalNominal);
    realResults.push(totalReal);

    if (targetIndex === null && totalNominal >= requiredAsset) {
      targetIndex = month;
    }

    balances.forEach((balance, index) => {
      const { monthly, returnRate, yield: yieldRate } = investments[index];
      const monthlyGrowthRate = returnRate / 100 / 12;
      const monthlyYieldRate = yieldRate / 100 / 12;

      let updated = balance;
      updated += monthly;
      updated *= 1 + monthlyGrowthRate;
      updated *= 1 + monthlyYieldRate;
      balances[index] = updated;
    });

    inflationFactor *= 1 + inflationMonthly;
  }

  return {
    labels: Array.from({ length: results.length }, (_, i) => i),
    nominal: results,
    real: realResults,
    targetIndex,
  };
}

function formatTime(months) {
  if (months === null) return '—';
  if (months === 0) return '已達標';
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  const yearText = years > 0 ? `${years} 年 ` : '';
  const monthText = `${remainingMonths} 個月`;
  return `${yearText}${monthText}`;
}

function formatFiDate(months) {
  if (months === null) return '';
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + months, 1);
  return `約 ${target.getFullYear()} 年 ${target.getMonth() + 1} 月達成`;
}

function updateResults() {
  const targetIncome = parseFloat(inputs.targetIncome.value) || 0;
  const monthlyExpense = parseFloat(inputs.monthlyExpense.value) || 0;
  const monthlyIncome = parseFloat(inputs.monthlyIncome.value) || 0;
  const annualInflationRate = parseFloat(inputs.inflationRate.value) || 0;

  const requiredAsset = targetIncome > 0 ? (targetIncome * 12) / 0.04 : 0;

  requiredAssetEl.textContent = requiredAsset
    ? currencyFormatter.format(requiredAsset)
    : '—';

  const investments = getInvestmentData();

  const simulation = simulateGrowth({
    investments,
    requiredAsset,
    annualInflationRate,
  });

  targetMarkerIndex = simulation.targetIndex;

  let timeText = '—';
  let dateText = '';
  let assetText = '—';

  if (simulation.targetIndex !== null) {
    timeText = formatTime(simulation.targetIndex);
    dateText = formatFiDate(simulation.targetIndex);
    const assetValue = simulation.nominal[simulation.targetIndex];
    assetText = currencyFormatter.format(assetValue);
  } else if (requiredAsset === 0) {
    timeText = '已達標';
    dateText = '無需資產即可達成';
    assetText = currencyFormatter.format(0);
  }

  timeToFiEl.textContent = timeText;
  fiDateEl.textContent = dateText;
  assetAtFiEl.textContent = assetText;

  renderChart(simulation.labels, simulation.nominal, simulation.real);

  const surplus = monthlyIncome - monthlyExpense;
  if (surplus < 0 && targetIncome > 0) {
    fiDateEl.textContent += '（注意：每月支出高於收入）';
  }
}

function renderChart(labels, nominalData, realData) {
  const ctx = document.getElementById('growthChart');

  if (!chartInstance) {
    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: '名目資產',
            data: nominalData,
            borderColor: '#0f766e',
            backgroundColor: 'rgba(15, 118, 110, 0.12)',
            borderWidth: 2,
            tension: 0.2,
            fill: true,
          },
          {
            label: '實質資產',
            data: realData,
            borderColor: '#14b8a6',
            backgroundColor: 'rgba(20, 184, 166, 0.1)',
            borderWidth: 2,
            borderDash: [6, 6],
            tension: 0.2,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'top',
          },
          tooltip: {
            callbacks: {
              label(context) {
                return `${context.dataset.label}: ${currencyFormatter.format(
                  context.parsed.y
                )}`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              callback(value) {
                const month = labels[value];
                if (month % 12 === 0) {
                  return `${month / 12}y`;
                }
                return '';
              },
              maxRotation: 0,
            },
            title: {
              display: true,
              text: '時間（年）',
            },
          },
          y: {
            ticks: {
              callback(value) {
                return numberFormatter.format(value / 10000) + ' 萬';
              },
            },
            title: {
              display: true,
              text: '資產（新台幣）',
            },
          },
        },
      },
      plugins: [targetLinePlugin],
    });
  } else {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = nominalData;
    chartInstance.data.datasets[1].data = realData;
    chartInstance.update();
  }
}

const targetLinePlugin = {
  id: 'targetLine',
  afterDatasetsDraw(chart) {
    if (targetMarkerIndex === null) return;
    const {
      ctx,
      chartArea: { top, bottom },
      scales: { x },
    } = chart;

    const xPosition = x.getPixelForValue(targetMarkerIndex);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(xPosition, top);
    ctx.lineTo(xPosition, bottom);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(15, 118, 110, 0.65)';
    ctx.setLineDash([4, 4]);
    ctx.stroke();

    ctx.fillStyle = 'rgba(15, 118, 110, 0.9)';
    ctx.textAlign = 'center';
    ctx.font = '12px "Noto Sans TC"';
    ctx.fillText('達標', xPosition, top - 6);
    ctx.restore();
  },
};

function handleInputChange() {
  updateResults();
}

Object.values(inputs).forEach((input) => {
  input.addEventListener('input', handleInputChange);
});

addInvestmentButton.addEventListener('click', () => {
  createInvestmentRow();
});

resetButton.addEventListener('click', () => {
  Object.values(inputs).forEach((input) => {
    input.value = '';
  });

  inputs.inflationRate.value = 2;

  investmentList.innerHTML = '';
  createInvestmentRow();
  updateResults();
});

createInvestmentRow({
  name: '全球股票 ETF',
  initial: 300000,
  monthly: 15000,
  returnRate: 7,
  yield: 2,
});

createInvestmentRow({
  name: '房地產 REITs',
  initial: 200000,
  monthly: 5000,
  returnRate: 5,
  yield: 4,
});

updateResults();
