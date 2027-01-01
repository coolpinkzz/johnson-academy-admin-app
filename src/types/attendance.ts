export type AttendanceEntityReference =
  | string
  | {
      id?: string;
      _id?: string;
    };

export interface StudentAttendance {
  studentId: AttendanceEntityReference;
  classId: AttendanceEntityReference;
  presentDates: string[];
  absentDates: string[];
  markingHistory?: Array<{
    date: string;
    status: "present" | "absent" | "cleared";
    markedAt: string;
    markedBy?: string;
  }>;
  joiningDate: string;
  classesInOneWeek: any[];
  lastDate: string;
  id: string;
}

export interface AttendanceResponse {
  results: StudentAttendance[];
  page: number;
  limit: number;
  totalPages: number;
  totalResults: number;
}

export interface AttendanceData {
  studentId: string;
  classId: string;
  date: string;
}

export interface MarkAttendanceResponse {
  success: boolean;
  message: string;
  data?: any;
}

export type AttendanceUpdateStatus =
  "pending" | "untracked" | "on-time" | "post-class" | "delayed";

export interface AttendanceTrackingQuery {
  dateFrom: string;
  dateTo: string;
  branch?: string;
  teacherId?: string;
  subject?: string;
  status?: AttendanceUpdateStatus;
}

export interface AttendanceTrackingChange {
  studentId: string;
  studentName: string;
  status: "present" | "absent" | "cleared";
  updatedAt: string;
  updatedBy: string | null;
}

export interface AttendanceTrackingSession {
  classId: string;
  teacherId: string;
  teacherName: string;
  branchName: string;
  subjectName: string;
  batchName: string;
  scheduledDate: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  expectedStudents: number;
  markedStudents: number;
  status: AttendanceUpdateStatus;
  submittedAt: string | null;
  lastModifiedAt: string | null;
  changes: AttendanceTrackingChange[];
}

export interface AttendanceTeacherSummary {
  teacherId: string;
  teacherName: string;
  totalScheduledClasses: number;
  completedUpdates: number;
  pendingAttendance: number;
  delayedUpdates: number;
  onTimeUpdates: number;
  consistencyPercentage: number | null;
}

export interface AttendanceTrackingDashboard {
  settings: { gracePeriodMinutes: number };
  sessions: AttendanceTrackingSession[];
  teachers: AttendanceTeacherSummary[];
  filters: {
    branches: string[];
    teachers: { id: string; name: string }[];
    subjects: string[];
  };
}
