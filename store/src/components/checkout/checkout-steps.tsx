'use client';

import { Check } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface CheckoutStepsProps {
  readonly currentStep: number;
  readonly steps: readonly string[];
}

export function CheckoutSteps({ currentStep, steps }: CheckoutStepsProps) {
  return (
    <nav aria-label="Checkout progress" className="mb-8">
      <ol className="flex items-center">
        {steps.map((label, index) => {
          const isCompleted = index < currentStep;
          const isActive = index === currentStep;
          const isPending = index > currentStep;

          return (
            <li
              key={label}
              className={cn(
                'flex items-center',
                index < steps.length - 1 && 'flex-1',
              )}
            >
              <div className="flex flex-col items-center gap-1.5">
                <motion.div
                  initial={false}
                  animate={{
                    scale: isActive ? 1.1 : 1,
                    backgroundColor: isCompleted
                      ? 'var(--color-primary)'
                      : isActive
                        ? 'var(--color-primary)'
                        : 'var(--color-muted)',
                  }}
                  transition={{ duration: 0.2 }}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold',
                    isCompleted && 'text-primary-foreground',
                    isActive && 'text-primary-foreground',
                    isPending && 'text-muted-foreground',
                  )}
                >
                  {isCompleted ? (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Check className="h-4 w-4" />
                    </motion.div>
                  ) : (
                    <span>{index + 1}</span>
                  )}
                </motion.div>
                <span
                  className={cn(
                    'text-xs whitespace-nowrap',
                    isActive && 'font-semibold text-foreground',
                    isCompleted && 'font-medium text-foreground',
                    isPending && 'text-muted-foreground',
                  )}
                >
                  {label}
                </span>
              </div>

              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="mx-2 mt-[-1.25rem] h-px flex-1 bg-border">
                  <motion.div
                    initial={false}
                    animate={{ width: isCompleted ? '100%' : '0%' }}
                    transition={{ duration: 0.3 }}
                    className="h-full bg-primary"
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
