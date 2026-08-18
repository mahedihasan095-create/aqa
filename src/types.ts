export interface Student {
  id: string;
  roll: string;
  name: string;
  fatherName: string;
  motherName: string;
  village: string;
  mobile: string;
  studentClass: string;
  year: string;
  customMonthlyFee?: number;
}

export interface SubjectMarks {
  subjectName: string;
  marks: number;
}

export interface Result {
  id: string;
  studentId: string | null;
  studentName: string;
  studentRoll: string;
  fatherName: string;
  motherName: string;
  village: string;
  mobile: string;
  examName: string;
  class: string;
  year: string;
  marks: SubjectMarks[];
  totalMarks: number;
  grade: string;
  isPublished: boolean;
}

export interface Notice {
  id: string;
  text: string;
  date: string;
}

export type ViewType = 'DASHBOARD' | 'TEACHER_DASHBOARD' | 'STUDENT_PORTAL';
export type TeacherSubView = 'ENROLL' | 'RESULT_ENTRY' | 'STUDENT_LIST' | 'MANAGE_RESULTS' | 'SETTINGS' | 'NOTICES' | 'FINANCE';

export type IncomeFeeType = 'TUITION' | 'DUE' | 'EXAM' | 'SESSION' | 'ADMISSION' | 'OTHER';

export interface FeeBreakdownItem {
  id: string;
  type: IncomeFeeType;
  label: string;
  amount: number;
}

export interface IncomeRecord {
  id: string;
  feeType: IncomeFeeType;
  feeCategoryName: string; // e.g. "মাসিক বেতন", "বকেয়া আদায়", "পরীক্ষার ফি"
  studentId?: string;
  studentName?: string;
  studentRoll?: string;
  studentClass?: string;
  amount: number;
  breakdown?: FeeBreakdownItem[];
  date: string;
  month?: string;
  paymentMethod: string;
  receiptNo?: string;
  note?: string;
  createdAt: string;
}

export interface TeacherItem {
  id: string;
  name: string;
  designation: string;
  mobile: string;
  baseSalary: number;
  joiningDate: string;
}

export interface SalaryPayment {
  id: string;
  teacherId: string;
  teacherName: string;
  month: string;
  baseSalary: number;
  bonus: number;
  deduction: number;
  netAmount: number;
  date: string;
  paymentMethod: string;
  note?: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: string;
  category: 'SALARY' | 'OFFICE' | 'UTILITY' | 'RENT' | 'MAINTENANCE' | 'EVENT' | 'ENTERTAINMENT' | 'OTHER';
  categoryName: string; // e.g. "শিক্ষকের বেতন", "অফিস খরচ", "বিদ্যুৎ বিল"
  title: string;
  amount: number;
  date: string;
  voucherNo?: string;
  note?: string;
  teacherSalaryId?: string;
  createdAt: string;
}
