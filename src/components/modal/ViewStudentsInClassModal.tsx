"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, User as UserIcon, Trash2 } from "lucide-react";
import {
  IStudentInClass,
  getPopulatedStudentsInClass,
  getStudentInClassCourseId,
  getStudentInClassUserId,
} from "@/types/class";
import { useRemoveStudentFromClass } from "@/services/class";
import { useModal } from "@/components/modal";
import { MoveStudentToClassModal } from "./MoveStudentToClassModal";

interface ViewStudentsInClassModalProps {
  classId: string;
  students: IStudentInClass[];
}

type GroupedStudent = {
  studentId: string;
  name: string;
  profilePicture?: string;
  enrollments: IStudentInClass[];
  courseNames: string[];
};

export function ViewStudentsInClassModal({
  classId,
  students: initialStudents,
}: ViewStudentsInClassModalProps) {
  const { closeModal, openModal } = useModal();
  const [students, setStudents] = useState(() =>
    getPopulatedStudentsInClass(initialStudents),
  );
  const [removingStudentId, setRemovingStudentId] = useState<string | null>(
    null,
  );
  const { mutateAsync: removeStudent } = useRemoveStudentFromClass();

  const groupedStudents = useMemo<GroupedStudent[]>(() => {
    const map = new Map<string, GroupedStudent>();

    for (const enrollment of getPopulatedStudentsInClass(students)) {
      const studentId = getStudentInClassUserId(enrollment);
      const existing = map.get(studentId);
      const courseName = enrollment.course.name;

      if (existing) {
        existing.enrollments.push(enrollment);
        if (courseName && !existing.courseNames.includes(courseName)) {
          existing.courseNames.push(courseName);
        }
        continue;
      }

      map.set(studentId, {
        studentId,
        name: enrollment.user.name,
        profilePicture: enrollment.user.profilePicture,
        enrollments: [enrollment],
        courseNames: courseName ? [courseName] : [],
      });
    }

    return Array.from(map.values());
  }, [students]);

  const handleRemove = async (group: GroupedStudent) => {
    setRemovingStudentId(group.studentId);
    try {
      for (const enrollment of group.enrollments) {
        const courseId = getStudentInClassCourseId(enrollment.course);
        if (!courseId) continue;
        await removeStudent({
          classId,
          studentId: group.studentId,
          courseId,
        });
      }
      setStudents((prev) =>
        prev.filter((s) => getStudentInClassUserId(s) !== group.studentId),
      );
      if (groupedStudents.length <= 1) {
        closeModal();
      }
    } catch {
      // Keep list as-is on error
    } finally {
      setRemovingStudentId(null);
    }
  };

  const handleMove = (group: GroupedStudent) => {
    openModal({
      title: "Move Student",
      content: (
        <MoveStudentToClassModal
          fromClassId={classId}
          studentId={group.studentId}
          studentName={group.name}
          courseNames={group.courseNames}
          onSuccess={() => {
            setStudents((prev) =>
              prev.filter((s) => getStudentInClassUserId(s) !== group.studentId),
            );
          }}
        />
      ),
      size: "lg",
    });
  };

  return (
    <div className="max-h-[60vh] overflow-y-auto">
      {groupedStudents.length === 0 ? (
        <p className="text-sm text-gray-500 py-4 text-center">
          No students in this class yet.
        </p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {groupedStudents.map((group) => {
            const isRemoving = removingStudentId === group.studentId;
            return (
              <li
                key={group.studentId}
                className="py-3 flex items-center gap-3"
              >
                <Link
                  href={`/dashboard/students/${group.studentId}`}
                  onClick={() => closeModal()}
                  aria-label={`Open profile of ${group.name}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group"
                >
                  <span className="flex-shrink-0 w-10 h-10 rounded-full bg-gray-200 overflow-hidden flex items-center justify-center">
                    {group.profilePicture ? (
                      <img
                        src={group.profilePicture}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserIcon className="h-5 w-5 text-gray-500" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-gray-900 truncate group-hover:text-blue-600 group-hover:underline">
                      {group.name}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {group.courseNames.join(", ") || "No courses"}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => handleMove(group)}
                  disabled={isRemoving}
                  className="flex-shrink-0 p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Move to another class"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(group)}
                  disabled={isRemoving}
                  className="flex-shrink-0 p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Remove from class"
                >
                  {isRemoving ? (
                    <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
