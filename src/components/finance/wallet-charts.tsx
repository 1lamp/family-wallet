import { Area, AreaChart, CartesianGrid, Cell, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ComposedChart } from 'recharts';
import { useEffect, useState } from 'react';
import { allocation, demoTrend, demoYearTrend } from '@/features/wallet/demo-data';
import { faNumber } from '@/lib/persian';

export function NetWorthChart({ period }: { period: '6m' | 'year' }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const data = period === '6m' ? demoTrend : demoYearTrend;
  return <div className="trend-chart" aria-label="نمودار نمونه رشد خالص دارایی از ۱٫۸۵ تا ۲٫۴۸۶ میلیارد تومان" role="img">{mounted && <ResponsiveContainer width="100%" height="100%">
    <ComposedChart data={data} margin={{ top: 18, right: 14, left: 0, bottom: 0 }}>
      <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" />
      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontFamily: 'Vazirmatn', fontSize: 10 }} dy={8} />
      <YAxis domain={[1000, 2800]} ticks={[1000, 1500, 2000, 2500]} axisLine={false} tickLine={false} width={40} tickFormatter={value => faNumber(Number(value) / 1000)} tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'Vazirmatn' }} />
      <Tooltip content={({ active, payload, label }) => active && payload?.length ? <div className="chart-tooltip"><p>{label} ۱۴۰۵</p><p className="mt-1 text-primary">{faNumber(Number(payload[0]?.value))} میلیون تومان</p><p className="mt-1 text-muted-foreground">مقایسه: {faNumber(Number(payload[1]?.value))} میلیون</p></div> : null} cursor={{ stroke: 'var(--border)' }} />
      <Area type="monotone" dataKey="value" stroke="var(--primary)" strokeWidth={2.5} fill="var(--chart-area)" isAnimationActive={false} />
      <Line type="monotone" dataKey="previous" stroke="var(--chart-comparison)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
    </ComposedChart>
  </ResponsiveContainer>}</div>;
}
export function AllocationChart() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <div className="allocation-visual" role="img" aria-label="ترکیب دارایی‌ها: طلا ۴۵٫۷ درصد، صندوق ۲۳٫۸ درصد، وجه نقد ۱۸٫۶ درصد، سهام ۷٫۳ درصد و مطالبات ۴٫۶ درصد">
    {mounted && <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={allocation} dataKey="value" innerRadius="73%" outerRadius="92%" startAngle={90} endAngle={-270} paddingAngle={3} stroke="none" isAnimationActive={false}>{allocation.map(item => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip content={({ active, payload }) => active && payload?.length ? <div className="chart-tooltip">{payload[0]?.name}<p>{faNumber(Number(payload[0]?.value))} میلیون تومان</p></div> : null} /></PieChart></ResponsiveContainer>}
    <div className="donut-center"><strong>۲٫۶۰۶</strong><span>میلیارد تومان</span><span>مجموع دارایی‌ها</span></div>
  </div>;
}
