export type TeacherWeekday =
  | "MON"
  | "TUE"
  | "WED"
  | "THU"
  | "FRI"
  | "SAT"
  | "SUN";

export type TeacherAvailabilitySlot = {
  weekday: TeacherWeekday;
  timeSlotId: string;
  slotNumber?: number | null;
  startTime?: string | null;
  endTime?: string | null;
};

export interface Teacher {
  id: string;
  fullName: string;
  staffNo: string | null;
  departmentId: string | null;
  email?: string | null;
  phone?: string | null;
  telegram?: string | null;
  note?: string | null;
  sheetCreatedAt?: string | null;
  sheetUpdatedAt?: string | null;
  subjects?: Array<{ id: string; name: string }>;
  departments?: Array<{ id: string; name: string }>;
  availability?: TeacherAvailabilitySlot[];
  user?: {
    email: string;
    lastLoginAt?: string | null;
    credentialsSentAt?: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
  department?: {
    id: string;
    name: string;
  } | null;
}

export interface CreateTeacherInput {
  fullName: string;
  email?: string;
  staffNo?: string | null;
  departmentId?: string | null;
  departmentIds: string[];
  phone?: string | null;
  telegram?: string | null;
  note?: string | null;
  subjectIds: string[];
  availability: Array<{ weekday: TeacherWeekday; timeSlotId: string }>;
}

export interface UpdateTeacherInput {
  fullName?: string;
  email?: string;
  staffNo?: string | null;
  departmentId?: string | null;
  departmentIds?: string[];
  phone?: string | null;
  telegram?: string | null;
  note?: string | null;
  subjectIds?: string[];
  availability?: Array<{ weekday: TeacherWeekday; timeSlotId: string }>;
}
