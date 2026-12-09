import React from 'react';
import { cn } from '@/utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  children,
  ...rest
}) => {
  return (
    <button
      type={type}
      className={cn('kairo-btn', `kairo-btn-${variant}`, `kairo-btn-${size}`, className)}
      {...rest}
    >
      {children}
    </button>
  );
};
