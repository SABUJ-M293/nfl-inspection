import { useState, FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { HOURS_LABELS } from '../data/factoryConfig';
import { getText } from '../data/translations';
import { Language, OperatorDefectRecord } from '../types/inspection';
import { calculateDhu, formatDhu, getTopOperatorDefects } from '../utils/qualityMath';

interface OperatorDefectsPanelProps {
  zeroDefectsOpCount: number;
  operatorDefects: OperatorDefectRecord[];
  lineFrozen: boolean;
  lang: Language;
  onChangeZeroDefectsOp: (count: number) => void;
  onAddOperatorDefect: (entry: Omit<OperatorDefectRecord, 'id'>) => void;
  onDeleteOperatorDefect: (id: string) => void;
}

export function OperatorDefectsPanel({
  zeroDefectsOpCount,
  operatorDefects,
  lineFrozen,
  lang,
  onChangeZeroDefectsOp,
  onAddOperatorDefect,
  onDeleteOperatorDefect,
}: OperatorDefectsPanelProps) {
  const t = getText(lang);
  const [operation, setOperation] = useState('');
  const [operatorName, setOperatorName] = useState('');
  const [checkQty, setCheckQty] = useState('');
  const [defectQty, setDefectQty] = useState('');
  const [hourIndex, setHourIndex] = useState(0);
  const [formError, setFormError] = useState('');

  const sortedOperators = getTopOperatorDefects(operatorDefects, 20);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (lineFrozen) return;

    const trimmedOp = operation.trim();
    const trimmedName = operatorName.trim();
    const parsedCheck = parseInt(checkQty, 10);
    const parsedDefect = parseInt(defectQty, 10);

    if (!trimmedOp || !trimmedName) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে অপারেশন ও অপারেটরের নাম লিখুন।'
          : 'Please enter both Operation Name and Operator Name.'
      );
      return;
    }

    if (Number.isNaN(parsedCheck) || parsedCheck <= 0) {
      setFormError(
        lang === 'bn'
          ? 'চেক সংখ্যা ০ এর বেশি হতে হবে।'
          : 'Check Qty must be greater than 0.'
      );
      return;
    }

    if (Number.isNaN(parsedDefect) || parsedDefect < 0) {
      setFormError(
        lang === 'bn'
          ? 'ডিফেক্ট সংখ্যা ০ বা তার বেশি হতে হবে।'
          : 'Defect Qty must be 0 or greater.'
      );
      return;
    }

    setFormError('');
    onAddOperatorDefect({
      operation: trimmedOp,
      operatorName: trimmedName,
      checkQty: parsedCheck,
      defectQty: parsedDefect,
      hourIndex,
    });

    setOperation('');
    setOperatorName('');
    setCheckQty('');
    setDefectQty('');
  };

  return (
    <section
      id="operator-defects-panel"
      aria-label="Operator Defects and Zero Defect Operators Entry"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {t.operatorEntryTitle}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {lang === 'bn'
              ? 'নিচে এন্ট্রি দিলে উপরের "সর্বোচ্চ ডিফেক্ট অপারেশন / অপারেটর" এবং "জিরো ডিফেক্ট OP" কার্ডে স্বয়ংক্রিয়ভাবে দেখাবে।'
              : 'Entries here automatically update the Top 5 Highest Defects Operation / Operator and Zero Defects OP KPI cards above.'}
          </p>
        </div>

        {/* Zero Defects OP Counter */}
        <label className="inline-flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
          <span className="text-xs font-semibold text-slate-700">
            {t.totalZeroDefectsOp}:
          </span>
          <input
            type="number"
            min={0}
            value={zeroDefectsOpCount}
            disabled={lineFrozen}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              onChangeZeroDefectsOp(Number.isNaN(v) || v < 0 ? 0 : v);
            }}
            aria-label="Total Zero Defects Operators Count"
            className="w-16 text-center font-mono font-bold text-sm text-orange-700 bg-orange-50/70 border border-orange-200 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-50"
          />
          <span className="text-xs font-mono text-slate-500">p</span>
        </label>
      </div>

      <div className="p-5 space-y-5">
        {/* Add Operator Defect Form */}
        <form
          onSubmit={handleSubmit}
          className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-3">
            <label
              htmlFor="op-name-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t.operationName}
            </label>
            <input
              id="op-name-input"
              type="text"
              value={operation}
              disabled={lineFrozen}
              onChange={(e) => setOperation(e.target.value)}
              placeholder="e.g. Neck Joint"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:bg-slate-100"
            />
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="operator-person-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t.operatorName}
            </label>
            <input
              id="operator-person-input"
              type="text"
              value={operatorName}
              disabled={lineFrozen}
              onChange={(e) => setOperatorName(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: সকিনা / তাসলিমা' : 'e.g. Sokina'}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:bg-slate-100"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="op-check-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t.checkQtyLabel}
            </label>
            <input
              id="op-check-input"
              type="number"
              min={1}
              value={checkQty}
              disabled={lineFrozen}
              onChange={(e) => setCheckQty(e.target.value)}
              placeholder="270"
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:bg-slate-100"
            />
          </div>

          <div className="lg:col-span-1">
            <label
              htmlFor="op-defect-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t.defectQtyLabel}
            </label>
            <input
              id="op-defect-input"
              type="number"
              min={0}
              value={defectQty}
              disabled={lineFrozen}
              onChange={(e) => setDefectQty(e.target.value)}
              placeholder="7"
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:bg-slate-100"
            />
          </div>

          <div className="lg:col-span-1">
            <label
              htmlFor="op-hour-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {t.hour}
            </label>
            <select
              id="op-hour-select"
              value={hourIndex}
              disabled={lineFrozen}
              onChange={(e) => setHourIndex(Number(e.target.value))}
              className="w-full px-2 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:bg-slate-100"
            >
              {HOURS_LABELS.map((h, i) => (
                <option key={h} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={lineFrozen}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'যোগ করুন' : 'Add Entry'}</span>
            </button>
          </div>

          {formError && (
            <p role="alert" className="lg:col-span-12 text-xs font-medium text-red-600">
              {formError}
            </p>
          )}
        </form>

        {/* Ranked Operator Defects Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-700 border-b border-slate-200 text-xs">
                <th className="py-2.5 px-3 text-left font-bold w-12">#</th>
                <th className="py-2.5 px-3 text-left font-bold">
                  {t.operationName}
                </th>
                <th className="py-2.5 px-3 text-left font-bold">
                  {t.operatorName}
                </th>
                <th className="py-2.5 px-3 text-center font-bold">{t.hour}</th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.checkQtyLabel}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.defectQtyLabel}
                </th>
                <th className="py-2.5 px-3 text-right font-bold">
                  {t.dhu} (%)
                </th>
                <th className="no-print py-2.5 px-3 text-right font-bold w-16">
                  {lang === 'bn' ? 'মুছুন' : 'Action'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedOperators.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-6 px-4 text-center text-xs text-slate-500"
                  >
                    {t.noOperatorDefects}
                  </td>
                </tr>
              ) : (
                sortedOperators.map((op, idx) => {
                  const opDhu = calculateDhu(op.defectQty, op.checkQty);
                  return (
                    <tr key={op.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {op.operation}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">
                        {op.operatorName}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-600">
                        {HOURS_LABELS[op.hourIndex] || '1st'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                        {op.checkQty}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-orange-700">
                        {op.defectQty}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatDhu(opDhu)}%
                      </td>
                      <td className="no-print py-2.5 px-3 text-right">
                        <button
                          type="button"
                          disabled={lineFrozen}
                          onClick={() => onDeleteOperatorDefect(op.id)}
                          aria-label={`Remove ${op.operation} by ${op.operatorName}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
