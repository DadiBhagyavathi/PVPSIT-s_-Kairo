import React from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className, id, ...rest }, ref) => {
    return (
      <div style={{ display: 'grid', gap: '5px' }}>
        {label && (
          <label htmlFor={id} style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>
            {label}
          </label>
        )}
        <input ref={ref} id={id} className={cn('kairo-input', className)} {...rest} />
        {error && (
          <span role="alert" style={{ fontSize: '12px', color: 'var(--danger)', fontWeight: 500 }}>
            {error}
          </span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';
