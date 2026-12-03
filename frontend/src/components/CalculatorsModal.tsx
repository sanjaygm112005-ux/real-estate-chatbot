import { useState } from 'react'
import { Calculator, X } from 'lucide-react'

interface CalculatorsModalProps {
  isOpen: boolean
  onClose: () => void
}

type TabKey = 'emi' | 'area' | 'tds'

function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount))
}

export function CalculatorsModal({ isOpen, onClose }: CalculatorsModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('emi')

  // EMI state
  const [loanAmount, setLoanAmount] = useState('5000000')
  const [annualRate, setAnnualRate] = useState('8.5')
  const [tenureYears, setTenureYears] = useState('20')

  // Area state
  const [carpetSqFt, setCarpetSqFt] = useState('1000')
  const [loadingPct, setLoadingPct] = useState('25')

  // TDS state
  const [propertyValue, setPropertyValue] = useState('6500000')

  if (!isOpen) return null

  // EMI calculation
  const principal = Math.max(0, Number(loanAmount) || 0)
  const monthlyRate = Math.max(0, Number(annualRate) || 0) / 12 / 100
  const months = Math.max(1, Math.round((Number(tenureYears) || 0) * 12))
  const emi =
    monthlyRate === 0
      ? principal / months
      : (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
        (Math.pow(1 + monthlyRate, months) - 1)
  const totalPayment = emi * months
  const totalInterest = Math.max(0, totalPayment - principal)

  // Area calculation
  const carpet = Math.max(0, Number(carpetSqFt) || 0)
  const loading = Math.max(0, Number(loadingPct) || 0)
  const superBuiltUp = carpet * (1 + loading / 100)
  const carpetSqM = carpet / 10.7639

  // Section 194-IA TDS calculation
  const consideration = Math.max(0, Number(propertyValue) || 0)
  const tdsApplies = consideration >= 5_000_000
  const tdsAmount = tdsApplies ? consideration * 0.01 : 0
  const netToSeller = consideration - tdsAmount

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Calculator className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Real Estate Calculators</h3>
              <p className="text-xs text-slate-500">Quick estimates for Indian property buyers</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close calculators"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-slate-200 bg-slate-50 px-5 pt-2">
          {(
            [
              { key: 'emi', label: 'Home Loan EMI' },
              { key: 'area', label: 'Carpet / Built-Up' },
              { key: 'tds', label: '1% TDS (Sec 194-IA)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`cursor-pointer rounded-t-lg px-3 py-2 text-xs font-semibold transition ${
                activeTab === tab.key
                  ? 'border border-b-0 border-slate-200 bg-white text-blue-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {activeTab === 'emi' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-medium text-slate-700">
                  Loan Amount (₹)
                  <input
                    type="number"
                    min={0}
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Interest (% p.a.)
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={annualRate}
                    onChange={(e) => setAnnualRate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Tenure (Years)
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={tenureYears}
                    onChange={(e) => setTenureYears(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </label>
              </div>
              <div className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">Monthly EMI</p>
                  <p className="mt-1 text-base font-bold text-blue-800">{formatINR(emi)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">Total Interest</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatINR(totalInterest)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">Total Payment</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatINR(totalPayment)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'area' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-700">
                  RERA Carpet Area (sq. ft.)
                  <input
                    type="number"
                    min={0}
                    value={carpetSqFt}
                    onChange={(e) => setCarpetSqFt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Loading Percentage (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={loadingPct}
                    onChange={(e) => setLoadingPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </label>
              </div>
              <div className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">
                    Carpet Area (sq. m.)
                  </p>
                  <p className="mt-1 text-base font-bold text-blue-800">
                    {carpetSqM.toFixed(2)} sq. m.
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">
                    Est. Super Built-Up
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-800">
                    {Math.round(superBuiltUp).toLocaleString('en-IN')} sq. ft.
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Under RERA 2016, promoters must quote and sell apartments based on Carpet Area, not
                Super Built-Up Area.
              </p>
            </div>
          )}

          {activeTab === 'tds' && (
            <div className="space-y-4">
              <label className="block text-xs font-medium text-slate-700">
                Property Sale / Stamp Duty Value (₹)
                <input
                  type="number"
                  min={0}
                  step="50000"
                  value={propertyValue}
                  onChange={(e) => setPropertyValue(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </label>
              <div className="grid gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">
                    Sec 194-IA Status
                  </p>
                  <p
                    className={`mt-1 text-sm font-bold ${
                      tdsApplies ? 'text-blue-800' : 'text-emerald-700'
                    }`}
                  >
                    {tdsApplies ? '1% TDS Applicable' : 'No TDS (< ₹50L)'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">TDS (Form 26QB)</p>
                  <p className="mt-1 text-base font-bold text-slate-900">{formatINR(tdsAmount)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase text-slate-500">Net to Seller</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatINR(netToSeller)}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Informational estimate only. Consult a Chartered Accountant for NRI purchases
                (Section 195) or joint-buyer splits.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
