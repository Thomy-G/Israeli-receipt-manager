import React, { useState, useMemo } from 'react';
import {
  PieChart as PieChartIcon,
  TrendingUp,
  DollarSign,
  Calendar,
  Store,
  CreditCard,
  ArrowUpRight,
  ArrowDownRight,
  ShoppingBag,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Receipt } from '../types';
import { calculateSpendingAnalytics } from '../utils/priceAnalytics';
import { formatCurrency } from '../utils/currency';

interface SpendingDashboardProps {
  receipts: Receipt[];
}

export const SpendingDashboard: React.FC<SpendingDashboardProps> = ({ receipts }) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().slice(0, 7) // "YYYY-MM"
  );
  const [monthlyBudget, setMonthlyBudget] = useState<number>(500);
  const [isEditingBudget, setIsEditingBudget] = useState(false);

  // Calculate analytics for selected month
  const analytics = useMemo(() => {
    return calculateSpendingAnalytics(receipts, selectedMonth);
  }, [receipts, selectedMonth]);

  // Available months from receipts
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    receipts.forEach((r) => {
      if (r.date && r.date.length >= 7) {
        set.add(r.date.slice(0, 7));
      }
    });
    set.add(new Date().toISOString().slice(0, 7));
    return Array.from(set).sort().reverse();
  }, [receipts]);

  // Budget calculations
  const budgetPercentage = Math.min(100, Math.round((analytics.currentMonthTotal / Math.max(monthlyBudget, 1)) * 100));
  const remainingBudget = Math.max(0, monthlyBudget - analytics.currentMonthTotal);

  return (
    <div className="space-y-4 pb-28 max-w-5xl mx-auto">
      {/* Top Header Card: Month Selector & Info */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400">
            <PieChartIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              Monthly Spending Analytics
            </h2>
            <p className="text-xs text-slate-400">
              Visual breakdown of budgeting, categories, and merchant expenses
            </p>
          </div>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {new Date(m + '-01T12:00:00').toLocaleString('default', { month: 'long', year: 'numeric' })}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Month Spend */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-1 shadow-sm min-w-0 overflow-hidden">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span className="truncate">Total Spent</span>
            <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0 ml-1" />
          </div>
          <div className="text-lg sm:text-2xl font-bold font-mono text-white truncate tabular-nums">
            {formatCurrency(analytics.currentMonthTotal, 'ILS')}
          </div>
          <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
            {analytics.momChangePercent !== 0 ? (
              <span
                className={`font-semibold flex items-center shrink-0 ${
                  analytics.momChangePercent > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {analytics.momChangePercent > 0 ? (
                  <ArrowUpRight className="w-3 h-3 inline" />
                ) : (
                  <ArrowDownRight className="w-3 h-3 inline" />
                )}
                {Math.abs(analytics.momChangePercent)}%
              </span>
            ) : (
              <span className="text-slate-500 shrink-0">No change</span>
            )}
            <span className="truncate">vs prev. mo</span>
          </div>
        </div>

        {/* Budget Progress */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-1 shadow-sm min-w-0 overflow-hidden">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span className="truncate">Budget</span>
            <button
              type="button"
              onClick={() => setIsEditingBudget(!isEditingBudget)}
              className="text-[10px] text-emerald-400 hover:underline font-semibold shrink-0 ml-1"
            >
              {isEditingBudget ? 'Done' : 'Edit'}
            </button>
          </div>

          {isEditingBudget ? (
            <input
              type="number"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-emerald-500 tabular-nums"
            />
          ) : (
            <div className="text-lg sm:text-2xl font-bold font-mono text-emerald-400 truncate tabular-nums flex items-baseline gap-1">
              <span>{formatCurrency(remainingBudget, 'ILS')}</span>
              <span className="text-[10px] sm:text-xs text-slate-500 font-normal">left</span>
            </div>
          )}

          {/* Budget progress bar */}
          <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden mt-2">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                budgetPercentage >= 90 ? 'bg-rose-500' : budgetPercentage >= 75 ? 'bg-amber-400' : 'bg-emerald-500'
              }`}
              style={{ width: `${budgetPercentage}%` }}
            />
          </div>
        </div>

        {/* Transactions / Receipts */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-1 shadow-sm min-w-0 overflow-hidden">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span className="truncate">Receipts</span>
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          </div>
          <div className="text-lg sm:text-2xl font-bold font-mono text-white truncate tabular-nums">
            {analytics.receiptCount}
          </div>
          <div className="text-[10px] text-slate-400 truncate">Recorded this month</div>
        </div>

        {/* Average Ticket */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-1 shadow-sm min-w-0 overflow-hidden">
          <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span className="truncate">Avg Receipt</span>
            <ShoppingBag className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          </div>
          <div className="text-lg sm:text-2xl font-bold font-mono text-white truncate tabular-nums">
            {formatCurrency(analytics.averageReceipt, 'ILS')}
          </div>
          <div className="text-[10px] text-slate-400 truncate">Per store visit</div>
        </div>
      </div>

      {/* Main Visualizations: 6-Month Trend & Category Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monthly Trend Bar Chart (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3 shadow-sm min-w-0 overflow-hidden">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>6-Month Trend ($ USD)</span>
            </h3>
            <span className="text-[10px] sm:text-[11px] text-slate-500 font-medium">History</span>
          </div>

          <div className="h-48 sm:h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.monthlyTrend} margin={{ top: 10, right: 10, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="displayMonth" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} tickFormatter={(val) => `$${val}`} width={42} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    fontSize: '11px',
                    color: '#f8fafc',
                  }}
                  formatter={(val: any) => [`$${Number(val).toFixed(2)}`, 'Total Spent']}
                />
                <Bar dataKey="total" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown Donut Chart (5 cols) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3 flex flex-col justify-between shadow-sm min-w-0 overflow-hidden">
          <div>
            <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5 mb-2">
              <PieChartIcon className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Category Breakdown</span>
            </h3>

            {analytics.categorySummaries.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No categorized spending yet</div>
            ) : (
              <div className="h-40 sm:h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.categorySummaries}
                      dataKey="totalAmount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={62}
                      paddingAngle={3}
                    >
                      {analytics.categorySummaries.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '12px',
                        fontSize: '11px',
                        color: '#f8fafc',
                      }}
                      formatter={(val: any) => [`$${Number(val).toFixed(2)}`, 'Spent']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Category List Percentages */}
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {analytics.categorySummaries.slice(0, 4).map((cat) => (
              <div key={cat.category} className="flex items-center justify-between text-xs min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                  <span className="text-slate-300 truncate font-medium">{cat.category}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                  <span className="text-white font-bold">${cat.totalAmount.toFixed(2)}</span>
                  <span className="text-slate-500 text-[10px]">({cat.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Top Merchants & Payment Methods */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Merchants Leaderboard */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3 shadow-sm min-w-0 overflow-hidden">
          <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Store className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Top Stores & Merchants</span>
          </h3>

          <div className="space-y-2.5">
            {analytics.topMerchants.length === 0 ? (
              <div className="text-xs text-slate-500">No merchant logs</div>
            ) : (
              analytics.topMerchants.map((m, idx) => {
                const pct = analytics.currentMonthTotal > 0 ? (m.totalAmount / analytics.currentMonthTotal) * 100 : 0;
                return (
                  <div key={m.merchant} className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between text-xs min-w-0">
                      <span className="font-semibold text-slate-200 truncate pr-2">
                        {idx + 1}. {m.merchant}
                      </span>
                      <span className="font-mono font-bold text-white shrink-0 tabular-nums">${m.totalAmount.toFixed(2)}</span>
                    </div>
                    <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Payment Methods */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3 shadow-sm min-w-0 overflow-hidden">
          <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Payment Methods Distribution</span>
          </h3>

          <div className="space-y-2">
            {analytics.paymentMethods.length === 0 ? (
              <div className="text-xs text-slate-500">No payment data</div>
            ) : (
              analytics.paymentMethods.map((pm) => (
                <div
                  key={pm.method}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs min-w-0"
                >
                  <span className="text-slate-300 font-medium truncate pr-2">{pm.method}</span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0 tabular-nums">${pm.total.toFixed(2)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
