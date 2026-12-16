// ==========================================================================
// CSV & Print/PDF Report Export Utilities
// ==========================================================================

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPortfolioCSVReport({
  portfolio,
  analytics,
  riskContribs,
  stressTests,
  mlSummary,
}) {
  if (!portfolio) return;
  const lines = [];

  lines.push(['Quantfolio Educational Historical Report', 'Not Live Market Data'].map(escapeCsvCell).join(','));
  lines.push(['Dataset Limitation', 'Historical Stooq/Kaggle subset ending 2017-11-10. Past performance does not predict future results.'].map(escapeCsvCell).join(','));
  lines.push(['Portfolio', portfolio.name].map(escapeCsvCell).join(','));
  lines.push(['Date Range', analytics?.dateRange ? `${analytics.dateRange.start} to ${analytics.dateRange.end}` : 'N/A'].map(escapeCsvCell).join(','));
  lines.push(['Total Return (%)', analytics?.totalReturnPct ?? 0].join(','));
  lines.push(['SPY Benchmark Return (%)', analytics?.benchmarkReturnPct ?? 0].join(','));
  lines.push(['Annualized Volatility (%)', analytics?.annualizedVolPct ?? 0].join(','));
  lines.push(['Max Drawdown (%)', analytics?.maxDrawdownPct ?? 0].join(','));
  lines.push(['Sharpe Ratio (1% Rf)', analytics?.sharpeRatio ?? 0].join(','));
  lines.push('');

  lines.push('Symbol,Allocation ($),Weight (%),Asset Vol (%),MCTR (%),Risk Contribution (%)');
  const rcMap = new Map((riskContribs?.items || []).map((i) => [i.symbol, i]));
  const totalAmt = (portfolio.holdings || []).reduce((s, h) => s + Number(h.amount || 0), 0);
  (portfolio.holdings || []).forEach((h) => {
    const rc = rcMap.get(h.symbol);
    const w = totalAmt > 0 ? ((h.amount / totalAmt) * 100).toFixed(2) : '0.00';
    lines.push([
      escapeCsvCell(h.symbol),
      h.amount,
      w,
      rc?.assetVolPct ?? '',
      rc?.mctrPct ?? '',
      rc?.riskSharePct ?? '',
    ].join(','));
  });

  if (stressTests?.length) {
    lines.push('');
    lines.push('Stress Episode,Start,End,Portfolio Return (%),SPY Return (%),Max Drawdown (%),Recovery Trading Days');
    stressTests.forEach((st) => {
      lines.push([
        escapeCsvCell(st.name),
        st.start,
        st.end,
        st.portfolioReturnPct,
        st.benchmarkReturnPct,
        st.maxDrawdownPct,
        st.recoveryDays ?? 'Not recovered in window',
      ].join(','));
    });
  }

  if (mlSummary) {
    lines.push('');
    lines.push('ML Analysis Summary (Historical 2005-2017)');
    lines.push(['Model Version (scikit-learn)', mlSummary.sklearnVersion || '1.6.1'].map(escapeCsvCell).join(','));
    lines.push(['Training Range', mlSummary.trainRange || '2005-05-23 to 2014-12-31'].map(escapeCsvCell).join(','));
    lines.push(['Isolation Forest Flagged Days', mlSummary.anomaliesCount ?? 0].join(','));
    lines.push(['K-Means Regimes', mlSummary.nClusters ?? 2].join(','));
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = portfolio.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.href = url;
  link.download = `quantfolio-${safeName}-report.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printPortfolioReport() {
  window.print();
}
