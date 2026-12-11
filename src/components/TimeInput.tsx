export default function TimeInput({ value, onChange, disabled = false }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const [h, m] = (value || '00:00').split(':').map(Number);
  const hour = h % 12 || 12;
  const pm = h >= 12;
  const update = (nextHour: number, nextMinute: number, nextPm: boolean) => onChange(`${String(nextHour % 12 + (nextPm ? 12 : 0)).padStart(2, '0')}:${String(nextMinute).padStart(2, '0')}`);
  const style = 'min-h-[44px] min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm px-1 disabled:opacity-40';
  return <div className="flex flex-wrap gap-1 items-center" role="group" aria-label="Hora AM/PM">
    <select aria-label="Hora" className={style} disabled={disabled} value={hour} onChange={e => update(Number(e.target.value), m, pm)}>{Array.from({length:12}, (_,i) => i+1).map(n => <option key={n} value={n}>{String(n).padStart(2,'0')}</option>)}</select>
    <span>:</span>
    <select aria-label="Minutos" className={style} disabled={disabled} value={m} onChange={e => update(hour, Number(e.target.value), pm)}>{Array.from({length:60}, (_,i) => <option key={i} value={i}>{String(i).padStart(2,'0')}</option>)}</select>
    <select aria-label="AM o PM" className={style} disabled={disabled} value={pm ? 'PM' : 'AM'} onChange={e => update(hour, m, e.target.value === 'PM')}><option>AM</option><option>PM</option></select>
  </div>;
}
