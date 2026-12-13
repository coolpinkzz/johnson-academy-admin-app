"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserCheck, UserX } from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { useModal } from "@/components/modal";
import { activateStudent, deactivateStudent } from "@/services/student";
import { getApiErrorMessage } from "@/lib/api-error";
import { User } from "@/types/user";
import { DeactivateStudentForm } from "./DeactivateStudentForm";

type StatusStudent = Pick<User, "id" | "name" | "isActive">;

function useInvalidateStudent(studentId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["student", studentId] }),
      queryClient.invalidateQueries({ queryKey: ["students"] }),
    ]);
}

/** Modal body: owns the mutation so the form can show a pending state while the modal is open. */
function DeactivateStudentModalContent({ student }: { student: StatusStudent }) {
  const { closeModal } = useModal();
  const invalidate = useInvalidateStudent(student.id);

  const { mutate, isPending } = useMutation({
    mutationFn: (reason: string) => deactivateStudent(student.id, reason),
    onSuccess: async () => {
      await invalidate();
      toast.success(`${student.name} has been deactivated`);
      closeModal();
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, "Failed to deactivate student. Please try again."),
      );
    },
  });

  return (
    <DeactivateStudentForm
      studentName={student.name}
      isSubmitting={isPending}
      onSubmit={(reason) => mutate(reason)}
      onCancel={() => closeModal()}
    />
  );
}

interface StudentStatusActionsProps {
  student: StatusStudent;
}

/** Deactivate / Reactivate control for a student profile. */
export function StudentStatusActions({ student }: StudentStatusActionsProps) {
  const { openModal } = useModal();
  const invalidate = useInvalidateStudent(student.id);

  const { mutate: reactivate, isPending: isReactivating } = useMutation({
    mutationFn: () => activateStudent(student.id),
    onSuccess: async () => {
      await invalidate();
      toast.success(`${student.name} has been reactivated`);
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, "Failed to reactivate student. Please try again."),
      );
    },
  });

  if (!student.isActive) {
    return (
      <Button
        variant="outline"
        onClick={() => reactivate()}
        disabled={isReactivating}
        className="border-green-600 text-green-700 hover:bg-green-50 hover:text-green-800"
      >
        <UserCheck aria-hidden="true" />
        {isReactivating ? "Reactivating..." : "Reactivate"}
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      onClick={() =>
        openModal({
          title: "Deactivate student",
          content: <DeactivateStudentModalContent student={student} />,
          size: "md",
        })
      }
      className="border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800"
    >
      <UserX aria-hidden="true" />
      Deactivate
    </Button>
  );
}
