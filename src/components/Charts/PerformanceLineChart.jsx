import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import ChartTooltip from './ChartTooltip';

export default function PerformanceLineChart({
  data,
  portfolioLabel = 'Portfolio',
  benchmarkLabel = 'SPY (S&P 500 ETF)',
  showBenchmark = true,
  height = 300,
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="qfPortfolioArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.26} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border-subtle)' }}
            tickLine={false}
            minTickGap={36}
          />
          <YAxis
            tick={{ fill: 'var(--chart-axis)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="2 2" />
          <Tooltip content={<ChartTooltip suffix="%" />} />
          {showBenchmark && (
            <Area
              type="monotone"
              dataKey="benchmarkCumPct"
              name={benchmarkLabel}
              stroke="var(--chart-benchmark)"
              strokeWidth={1.6}
              strokeDasharray="4 4"
              fill="none"
              isAnimationActive={false}
            />
          )}
          <Area
            type="monotone"
            dataKey="portfolioCumPct"
            name={portfolioLabel}
            stroke="var(--chart-1)"
            strokeWidth={2.2}
            fill="url(#qfPortfolioArea)"
            activeDot={{ r: 4, strokeWidth: 0, fill: 'var(--chart-1)' }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
