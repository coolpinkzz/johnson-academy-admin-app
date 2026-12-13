"use client";

import { useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export const DEACTIVATION_REASON_MAX_LENGTH = 300;

const deactivateSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(
      DEACTIVATION_REASON_MAX_LENGTH,
      `Reason must be at most ${DEACTIVATION_REASON_MAX_LENGTH} characters`,
    ),
});

type DeactivateFormValues = z.infer<typeof deactivateSchema>;

interface DeactivateStudentFormProps {
  studentName: string;
  isSubmitting: boolean;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
}

export function DeactivateStudentForm({
  studentName,
  isSubmitting,
  onSubmit,
  onCancel,
}: DeactivateStudentFormProps) {
  const reasonId = useId();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<DeactivateFormValues>({
    resolver: zodResolver(deactivateSchema),
    defaultValues: { reason: "" },
  });

  const reasonLength = watch("reason").length;

  return (
    <form
      onSubmit={handleSubmit(({ reason }) => onSubmit(reason))}
      className="space-y-4"
      noValidate
    >
      <div className="flex items-start gap-3 rounded-lg border border-yellow-200 bg-yellow-50 p-4">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-yellow-600"
          aria-hidden="true"
        />
        <div className="space-y-2 text-sm text-gray-700">
          <p>
            Deactivate <span className="font-semibold">{studentName}</span>?
          </p>
          <ul className="list-disc space-y-1 pl-5 text-gray-600">
            <li>They will be signed out and unable to log in.</li>
            <li>They will be hidden from teacher attendance and rosters.</li>
            <li>
              Class membership, progress, attendance and fee records are kept.
            </li>
            <li>You can reactivate them at any time.</li>
          </ul>
        </div>
      </div>

      <div>
        <label
          htmlFor={reasonId}
          className="mb-1 block text-sm font-medium text-gray-900"
        >
          Reason <span className="font-normal text-gray-500">(optional)</span>
        </label>
        <textarea
          id={reasonId}
          rows={3}
          maxLength={DEACTIVATION_REASON_MAX_LENGTH}
          aria-invalid={errors.reason ? true : undefined}
          aria-describedby={`${reasonId}-hint`}
          placeholder="e.g. Left the academy, fees pending, on a break"
          className={`w-full rounded-md border bg-white px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
            errors.reason ? "border-red-500" : "border-input"
          }`}
          {...register("reason")}
        />
        <div
          id={`${reasonId}-hint`}
          className="mt-1 flex justify-between text-xs"
        >
          <span className="text-red-600" role="alert">
            {errors.reason?.message}
          </span>
          <span className="text-gray-500">
            {reasonLength}/{DEACTIVATION_REASON_MAX_LENGTH}
          </span>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={isSubmitting}>
          {isSubmitting ? "Deactivating..." : "Deactivate student"}
        </Button>
      </div>
    </form>
  );
}
