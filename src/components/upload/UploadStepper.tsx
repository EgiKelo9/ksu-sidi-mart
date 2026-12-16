'use client';

import { Check } from 'lucide-react';

interface UploadStepperProps {
  activeStep: 1 | 2 | 3;
  step1Subtitle: string;
  step2Subtitle?: string;
  step3Subtitle?: string;
  completedAll?: boolean;
}

export function UploadStepper({
  activeStep,
  step1Subtitle,
  step2Subtitle = 'Tinjau ringkasan & anomali',
  step3Subtitle = 'Konfirmasi & simpan data',
  completedAll = false,
}: UploadStepperProps) {
  const steps = [
    { num: 1 as const, title: '1. Pilih file', subtitle: step1Subtitle },
    { num: 2 as const, title: '2. Periksa hasil ekstraksi', subtitle: step2Subtitle },
    { num: 3 as const, title: '3. Simpan', subtitle: step3Subtitle },
  ];

  return (
    <div
      className="bg-white border border-[#E2E8F0] rounded-xl px-5 py-4"
      aria-label="Tahapan unggah data"
    >
      <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        {steps.map((step, idx) => {
          const isDone = completedAll || activeStep > step.num;
          const isCurrent = !completedAll && activeStep === step.num;

          return (
            <li key={step.num} className="flex items-center gap-3 min-w-0">
              <span
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-sm font-semibold shrink-0 transition-colors ${
                  isDone
                    ? 'bg-[#F0FDF4] text-[#16A34A] border border-[#16A34A]'
                    : isCurrent
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white text-[#475569] border border-[#CBD5E1]'
                }`}
              >
                {isDone ? <Check className="w-4 h-4" aria-hidden="true" /> : step.num}
              </span>

              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm leading-5 truncate ${
                    isCurrent || isDone
                      ? 'font-semibold text-[#0F172A]'
                      : 'font-medium text-[#475569]'
                  }`}
                >
                  {step.title}
                </p>
                <p className="text-xs leading-4 text-[#475569] truncate mt-0.5">
                  {step.subtitle}
                </p>
              </div>

              {idx < steps.length - 1 && (
                <div
                  className={`hidden md:block h-0.5 w-12 lg:w-16 shrink-0 rounded-full ${
                    isDone ? 'bg-[#16A34A]' : 'bg-[#E2E8F0]'
                  }`}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
