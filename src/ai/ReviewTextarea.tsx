import type { TextareaHTMLAttributes } from 'react';

type Props = TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string };

export function ReviewTextarea({ value, ...props }: Props) {
  return <span className="review-input">
    <span aria-hidden="true">{(value || props.placeholder || '') + ' '}</span>
    <textarea {...props} value={value} />
  </span>;
}
