import { UserX } from "lucide-react";
import { User } from "@/types/user";

type NoticeStudent = Pick<
  User,
  "isActive" | "deactivatedAt" | "deactivatedBy" | "deactivationReason"
>;

const formatDate = (value: string): string =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Banner shown on an inactive student's profile with who/when/why. Renders nothing for active students. */
export function StudentDeactivationNotice({
  student,
}: {
  student: NoticeStudent;
}) {
  if (student.isActive) return null;

  const actorName =
    typeof student.deactivatedBy === "object"
      ? student.deactivatedBy.name
      : undefined;

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4"
    >
      <UserX className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
      <div className="min-w-0 text-sm">
        <p className="font-medium text-red-900">This student is deactivated</p>
        <p className="mt-1 text-red-800">
          They cannot log in and are hidden from teacher attendance and rosters.
          {student.deactivatedAt
            ? ` Deactivated on ${formatDate(student.deactivatedAt)}`
            : ""}
          {actorName ? ` by ${actorName}` : ""}
          {student.deactivatedAt || actorName ? "." : ""}
        </p>
        {student.deactivationReason ? (
          <p className="mt-1 break-words text-red-800">
            <span className="font-medium">Reason:</span>{" "}
            {student.deactivationReason}
          </p>
        ) : null}
      </div>
    </div>
  );
}
