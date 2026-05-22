import { Timestamp } from 'firebase/firestore';

export interface Student {
  id: string;
  studentCode?: string;
  name: string;
  class?: string;
  classId?: string;
  rfidUid?: string;
  rfid?: string;
  photoUrl?: string;
  birthday?: string;
  hometown?: string;
  dob?: string;
  parentContact?: string;
  email?: string;
  createdAt: any;
  status?: 'active' | 'suspended';
}

export interface Class {
  id: string;
  name: string;
  grade?: string;
}

export interface Alert {
  id: string;
  type: 'absent' | 'late' | 'abnormal' | 'reminder' | 'report' | 'present';
  studentId: string;
  message: string;
  timestamp: Timestamp;
  status: 'unread' | 'read';
}

export interface SystemSettings {
  lateThresholdMinutes: number;
  notifyParentsOnLate: boolean;
  notifyParentsOnAbsent: boolean;
  adminEmail: string;
}


export interface AttendanceRecord {
  id: string;
  studentId: string;
  timestamp: Timestamp;
  type: 'check-in' | 'check-out';
  method: 'rfid' | 'manual' | 'face-id';
  status: 'on-time' | 'late' | 'absent';
  verified: boolean;
}

export interface AnalyticsStats {
  totalStudents: number;
  presentToday: number;
  lateToday: number;
  averageArrival: string;
  topDiligent: { name: string; attendanceRate: number }[];
}

export type ConductRank = 'Tốt' | 'Khá' | 'Trung bình' | 'Yếu';

export interface ConductRule {
  id: string;
  content: string;
  points: number;
  type: 'bonus' | 'penalty';
  category: string;
}

export interface ConductRecord {
  id: string;
  studentId?: string;
  classId: string;
  ruleId: string;
  points: number;
  type: 'bonus' | 'penalty';
  description?: string;
  timestamp: any;
  periodId: string; // e.g., "2024-W18"
  monthId?: string; // e.g., "2024-M04"
  yearId?: string; // e.g., "2024"
  reportedBy: string;
  studentName?: string;
  className?: string;
}

export interface ClassConductScore {
  classId: string;
  className: string;
  baseScore: number;
  totalBonus: number;
  totalPenalty: number;
  finalScore: number;
  rank: ConductRank;
}

export interface OnlineUser {
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  lastActive: any;
}

export interface NavbarButtonConfig {
  label: string;
  link: string;
  isVisible: boolean;
  color?: string;
  glow?: boolean;
  animation?: 'pulse' | 'none';
  shimmer?: boolean;
  showBadge?: boolean;
  badgeText?: string;
}

export type UserRole = 'board' | 'teacher' | 'student' | 'guest';

export interface UserPermissions {
  canAccessHome: boolean;
  canAccessAttendance: boolean;
  canAccessStats: 'none' | 'view' | 'export';
  conduct: {
    viewRanking: boolean;
    reportViolation: boolean;
    applyLeave: boolean;
    approveLeave: boolean;
    searchRules: boolean;
    editRules: boolean;
  };
  canAccessClasses: 'none' | 'overview' | 'detail';
  allowedClassIds?: string[];
  settings: {
    schedule: boolean;
    banner: boolean;
    countdown: boolean;
    navbar: boolean;
    accounts: boolean;
    viewSchedule: boolean;
  };
  canAccessFooter: boolean;
  canEditInfo: boolean;
  fullAccess?: boolean;
}

export const DEFAULT_PERMISSIONS: UserPermissions = {
  canAccessHome: true,
  canAccessAttendance: false,
  canAccessStats: 'none',
  conduct: {
    viewRanking: true,
    reportViolation: false,
    applyLeave: false,
    approveLeave: false,
    searchRules: true,
    editRules: false,
  },
  canAccessClasses: 'none',
  allowedClassIds: [],
  settings: {
    schedule: false,
    banner: false,
    countdown: false,
    navbar: false,
    accounts: false,
    viewSchedule: false,
  },
  canAccessFooter: false,
  canEditInfo: false,
  fullAccess: false,
};

export interface AppAccount {
  id: string; // Firebase Auth UID or custom ID
  email: string;
  displayName: string;
  role: UserRole;
  rfid?: string;
  lastLogin?: any;
  createdAt: any;
  status: 'active' | 'suspended';
  permissions?: UserPermissions;
  class?: string;
  birthday?: string;
  hometown?: string;
}

export interface SchoolAnnouncement {
  id: string;
  title: string;
  content: string;
  date: any;
  category: 'primary' | 'secondary' | 'alert';
  author: string;
}

export interface SchoolEvent {
  id: string;
  title: string;
  date: string;
  location: string;
  type: 'academic' | 'sport' | 'extra';
}
