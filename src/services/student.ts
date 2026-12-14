import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { ServerResponse } from "@/models/common/client";
import { client } from "./api-client";
import { AuthService } from "./auth";
import {
  UserResponse,
  StudentInClass,
  StudentCounts,
  User,
} from "@/types/user";
import type { FeeProfileStatus } from "@/lib/fees";
import { StudentProgressResponse } from "@/types/progress";
import { PAGE_SIZE } from "@/constant";
import { looksLikeRollNumberSearch } from "@/lib/roll-number";

export type StudentBranch = "1" | "2" | "3" | "4";

export const STUDENT_BRANCHES: StudentBranch[] = ["1", "2", "3", "4"];

export interface GetStudentsParams {
  page?: number;
  limit?: number;
  name?: string;
  rollNumber?: string;
  branch?: StudentBranch;
  sortBy?: string;
  role?: string;
  /** Omit for all students. */
  isActive?: boolean;
  /** Fee package status. Omit for all students. Needs fee access on the backend. */
  feeStatus?: FeeProfileStatus;
}

/** Roll-number-looking input searches by roll number, anything else by name. */
function toSearchFilter(
  query: string,
): Pick<GetStudentsParams, "name" | "rollNumber"> {
  const trimmed = query.trim();
  if (!trimmed) return {};
  return looksLikeRollNumberSearch(trimmed)
    ? { rollNumber: trimmed }
    : { name: trimmed };
}

function buildStudentsSearchParams(params?: GetStudentsParams): URLSearchParams {
  const searchParams = new URLSearchParams();
  searchParams.set("role", params?.role ?? "student");

  if (params?.limit != null) searchParams.set("limit", String(params.limit));
  if (params?.page != null) searchParams.set("page", String(params.page));
  if (params?.name) searchParams.set("name", params.name);
  if (params?.rollNumber) searchParams.set("rollNumber", params.rollNumber);
  if (params?.branch) searchParams.set("branch", params.branch);
  if (params?.sortBy) searchParams.set("sortBy", params.sortBy);
  if (params?.isActive != null)
    searchParams.set("isActive", String(params.isActive));
  if (params?.feeStatus) searchParams.set("feeStatus", params.feeStatus);

  return searchParams;
}

export const getStudents = async (
  params?: GetStudentsParams,
): Promise<UserResponse> => {
  const searchParams = buildStudentsSearchParams(params);

  const response: ServerResponse<UserResponse> = await client(
    `/users?${searchParams.toString()}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${AuthService.getAccessToken()}`,
      },
    },
  );

  return response as unknown as UserResponse;
};

export const useStudents = (
  params?: GetStudentsParams,
  options?: { enabled?: boolean },
) => {
  const { enabled = true } = options ?? {};

  return useQuery<UserResponse>({
    queryKey: ["students", "list", params ?? {}],
    queryFn: () => getStudents(params),
    enabled,
  });
};

export type StudentCountsParams = Pick<
  GetStudentsParams,
  "name" | "rollNumber" | "branch" | "isActive" | "feeStatus"
>;

export const getStudentCounts = async (
  params?: StudentCountsParams,
): Promise<StudentCounts> => {
  const searchParams = new URLSearchParams();
  if (params?.name) searchParams.set("name", params.name);
  if (params?.rollNumber) searchParams.set("rollNumber", params.rollNumber);
  if (params?.branch) searchParams.set("branch", params.branch);
  if (params?.isActive != null)
    searchParams.set("isActive", String(params.isActive));
  if (params?.feeStatus) searchParams.set("feeStatus", params.feeStatus);

  const query = searchParams.toString();
  const response: ServerResponse<StudentCounts> = await client(
    `/users/students/counts${query ? `?${query}` : ""}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${AuthService.getAccessToken()}`,
      },
    },
  );

  return response as unknown as StudentCounts;
};

/**
 * Counts for the student filters. Every option's count reflects the other
 * selected filters and the search text, so it matches what clicking it shows.
 */
export const useStudentCounts = (options: {
  search: string;
  branch?: StudentBranch;
  isActive?: boolean;
  feeStatus?: FeeProfileStatus;
}) => {
  const { search, branch, isActive, feeStatus } = options;
  const params: StudentCountsParams = {
    ...toSearchFilter(search),
    ...(branch ? { branch } : {}),
    ...(isActive != null ? { isActive } : {}),
    ...(feeStatus ? { feeStatus } : {}),
  };

  return useQuery<StudentCounts>({
    queryKey: ["students", "counts", params],
    queryFn: () => getStudentCounts(params),
    placeholderData: keepPreviousData,
  });
};

export const useStudentsInfiniteQuery = (options?: {
  enabled?: boolean;
  pageSize?: number;
  branch?: StudentBranch;
  isActive?: boolean;
  feeStatus?: FeeProfileStatus;
}) => {
  const {
    enabled = true,
    pageSize = PAGE_SIZE,
    branch,
    isActive,
    feeStatus,
  } = options ?? {};

  return useInfiniteQuery<UserResponse>({
    queryKey: [
      "students",
      "list",
      {
        pageSize,
        branch: branch ?? null,
        isActive: isActive ?? null,
        feeStatus: feeStatus ?? null,
      },
    ],
    queryFn: ({ pageParam }) =>
      getStudents({
        page: pageParam as number,
        limit: pageSize,
        ...(branch ? { branch } : {}),
        ...(isActive != null ? { isActive } : {}),
        ...(feeStatus ? { feeStatus } : {}),
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled,
  });
};

export const searchStudents = async (
  query: string,
  params?: Pick<
    GetStudentsParams,
    "branch" | "page" | "limit" | "sortBy" | "isActive" | "feeStatus"
  >,
): Promise<UserResponse> =>
  getStudents({
    ...params,
    ...toSearchFilter(query),
  });

// delete student
export const deleteStudent = async (userId: string) => {
  const response = await client(`/users/${userId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${AuthService.getAccessToken()}`,
    },
  });

  return response;
};

/**
 * Deactivate a student: ends their sessions and hides them from teacher rosters.
 * All academic and fee data is kept. The reason is optional.
 */
export const deactivateStudent = async (
  studentId: string,
  reason?: string,
): Promise<User> => {
  const trimmedReason = reason?.trim();
  const response: ServerResponse<User> = await client(
    `/users/${studentId}/deactivate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${AuthService.getAccessToken()}`,
      },
      data: trimmedReason ? { reason: trimmedReason } : {},
    },
  );

  return response as unknown as User;
};

/** Reactivate a previously deactivated student. */
export const activateStudent = async (studentId: string): Promise<User> => {
  const response: ServerResponse<User> = await client(
    `/users/${studentId}/activate`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${AuthService.getAccessToken()}`,
      },
      data: {},
    },
  );

  return response as unknown as User;
};

// Get students for a specific class
export const getStudentsByClass = async (
  classId: string,
): Promise<StudentInClass[]> => {
  const response: ServerResponse<StudentInClass[]> = await client(
    `/classes/${classId}/students`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${AuthService.getAccessToken()}`,
      },
    },
  );

  return response as unknown as StudentInClass[];
};

// Get student by ID
export const getStudentById = async (studentId: string): Promise<User> => {
  const response: ServerResponse<User> = await client(
    `/users/student/${studentId}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${AuthService.getAccessToken()}`,
      },
    },
  );

  return response as unknown as User;
};

export interface UpdateProfileData {
  name?: string;
  email?: string;
  password?: string;
  profilePicture?: string;
  phoneNumber?: string;
  rollNumber?: string;
  dateOfBirth?: string;
  occupation?: string;
  whatsappNumber?: string;
  gender?: string;
  address?: string;
  referralSource?: string;
  referralSourceOther?: string;
  dateOfJoining?: string;
  motherName?: string;
  fatherName?: string;
  guardians?: { name: string; relation: string }[];
}

// Update student profile
export const updateStudentProfile = async (
  userId: string,
  profileData: UpdateProfileData,
): Promise<User> => {
  const response: ServerResponse<User> = await client(`/users/${userId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${AuthService.getAccessToken()}`,
    },
    data: profileData,
  });

  return response as unknown as User;
};

// Get student progress for a specific class
export const getStudentProgress = async (
  studentId: string,
  classId: string,
  courseId: string,
): Promise<StudentProgressResponse> => {
  const response: ServerResponse<StudentProgressResponse> = await client(
    `/student-progress/student/${studentId}/class/${classId}?courseId=${courseId}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${AuthService.getAccessToken()}`,
      },
    },
  );

  return response as unknown as StudentProgressResponse;
};
