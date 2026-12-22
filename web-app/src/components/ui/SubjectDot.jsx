import React from 'react';
import { SUBJECT_DOT_COLOR } from '../../utils/graphLogic.js';

export default function SubjectDot({
  subject,
  label,
  suffix,
  dotSize = 'w-1.5 h-1.5',
  className = '',
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <span
        className={`${dotSize} rounded-full shrink-0 ${SUBJECT_DOT_COLOR[subject] || 'bg-slate-400'}`}
        aria-hidden="true"
      />
      <span>{label ?? subject}</span>
      {suffix && <span className="text-slate-400 font-normal">{suffix}</span>}
    </span>
  );
}
