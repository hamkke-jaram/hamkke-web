import { forwardRef } from 'react';
import { describedBy } from '../../components/feedback';
import { birthRange } from './childForm';

interface Props {
  id: string;
  /** 'YYYY-MM'. 해나 달 하나만 골랐으면 'YYYY-' 또는 '-MM' 모양으로 들고 있다(검사에서 걸러진다). */
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
}

/**
 * Figma 1-6·6-1의 '태어난 해 ⌄ / 월 ⌄' 두 칸. 고를 수 있는 해와 달은 등록할 수 있는 범위(만 0~6세)로만 둔다.
 * 해 칸에 ref와 이름표 id를 둬서 오류 때 포커스는 해 칸으로 간다.
 */
const BirthSelect = forwardRef<HTMLSelectElement, Props>(function BirthSelect({ id, value, onChange, hint, error }, ref) {
  const { min, max } = birthRange();
  const [y = '', m = ''] = value.split('-');
  const minY = Number(min.slice(0, 4));
  const maxY = Number(max.slice(0, 4));
  const years: number[] = [];
  for (let i = maxY; i >= minY; i--) years.push(i);
  const lo = Number(y) === minY ? Number(min.slice(5, 7)) : 1;
  const hi = Number(y) === maxY ? Number(max.slice(5, 7)) : 12;
  const months: number[] = [];
  for (let i = lo; i <= hi; i++) months.push(i);
  const desc = describedBy(hint && `${id}-hint`, error && `${id}-err`);
  const join = (ny: string, nm: string) => (ny || nm ? `${ny}-${nm}` : '');

  return (
    <div className="birth-select">
      <div className="birth-select-row">
        <label className="field birth-year">
          <span>태어난 해</span>
          <select
            ref={ref}
            id={id}
            data-demo="child-birth"
            value={y}
            aria-invalid={error ? true : undefined}
            aria-describedby={desc}
            onChange={(e) => {
              const ny = e.target.value;
              // 새 해에서 고를 수 없는 달이면 달은 비운다.
              const okLo = Number(ny) === minY ? Number(min.slice(5, 7)) : 1;
              const okHi = Number(ny) === maxY ? Number(max.slice(5, 7)) : 12;
              const keep = m && Number(m) >= okLo && Number(m) <= okHi ? m : '';
              onChange(join(ny, keep));
            }}
          >
            <option value="">해 고르기</option>
            {years.map((v) => (
              <option key={v} value={String(v)}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="field birth-month">
          <span>월</span>
          <select
            id={`${id}-month`}
            data-demo="child-birth-month"
            value={m ? String(Number(m)) : ''}
            aria-invalid={error ? true : undefined}
            aria-describedby={desc}
            onChange={(e) => onChange(join(y, e.target.value ? e.target.value.padStart(2, '0') : ''))}
          >
            <option value="">달</option>
            {months.map((v) => (
              <option key={v} value={String(v)}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="error field-error" id={`${id}-err`}>
          {error}
        </p>
      )}
    </div>
  );
});

export default BirthSelect;
