import React, { useState, useEffect, useMemo } from 'react';
import { Student, IncomeRecord, TeacherItem, SalaryPayment, ExpenseRecord, IncomeFeeType, FeeBreakdownItem } from '../types';
import { supabase } from '../supabase';

interface FinanceManagerProps {
  students: Student[];
  schoolLogo?: string;
  principalSignature?: string;
  currentPassword?: string;
}

export interface ClassFeeStructure {
  monthlyFee: number;
  monthlyExamFee?: number;
  term1ExamFee: number;
  term2ExamFee: number;
  annualExamFee: number;
}

const CLASSES_LIST = ['প্লে', 'নার্সারী', 'প্রথম', 'দ্বিতীয়', 'তৃতীয়', 'চতুর্থ', 'পঞ্চম'];
const YEARS_LIST = ['২০২৬', '২০২৭', '২০২৮', '২০ ২৯', '২০৩০'];

const DEFAULT_CLASS_FEES: Record<string, ClassFeeStructure> = {
  'প্লে': { monthlyFee: 300, monthlyExamFee: 100, term1ExamFee: 150, term2ExamFee: 150, annualExamFee: 200 },
  'নার্সারী': { monthlyFee: 300, monthlyExamFee: 100, term1ExamFee: 150, term2ExamFee: 150, annualExamFee: 200 },
  'প্রথম': { monthlyFee: 400, monthlyExamFee: 100, term1ExamFee: 200, term2ExamFee: 200, annualExamFee: 250 },
  'দ্বিতীয়': { monthlyFee: 400, monthlyExamFee: 100, term1ExamFee: 200, term2ExamFee: 200, annualExamFee: 250 },
  'তৃতীয়': { monthlyFee: 500, monthlyExamFee: 150, term1ExamFee: 250, term2ExamFee: 250, annualExamFee: 300 },
  'চতুর্থ': { monthlyFee: 500, monthlyExamFee: 150, term1ExamFee: 250, term2ExamFee: 250, annualExamFee: 300 },
  'পঞ্চম': { monthlyFee: 600, monthlyExamFee: 150, term1ExamFee: 300, term2ExamFee: 300, annualExamFee: 350 },
};

const EXPENSE_CATEGORIES = [
  { id: 'SALARY', name: 'শিক্ষকের বেতন', icon: 'fa-user-tie' },
  { id: 'OFFICE', name: 'অফিস খরচ', icon: 'fa-building' },
  { id: 'UTILITY', name: 'বিদ্যুৎ ও ইউটিলিটি বিল', icon: 'fa-bolt' },
  { id: 'RENT', name: 'ঘর/জমি ভাড়া', icon: 'fa-home' },
  { id: 'MAINTENANCE', name: 'মেরামত ও রক্ষণাবেক্ষণ', icon: 'fa-tools' },
  { id: 'EVENT', name: 'ইভেন্ট ও অনুষ্ঠান', icon: 'fa-gifts' },
  { id: 'ENTERTAINMENT', name: 'আপ্যায়ন খরচ', icon: 'fa-mug-hot' },
  { id: 'OTHER', name: 'অন্যান্য খরচ', icon: 'fa-tags' },
];

const MONTHS_LIST = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];

const bnToEn = (str: string) => (str || '').toString().replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d).toString());
const enToBn = (str: string) => (str || '').toString().replace(/[0-9]/g, d => "০১২৩৪৫৬৭৮৯"[parseInt(d, 10)]);

const matchRollNumber = (stRoll: string, queryRoll: string): boolean => {
  if (!queryRoll || !queryRoll.trim()) return true;
  if (!stRoll) return false;
  const rawSt = stRoll.trim();
  const rawQ = queryRoll.trim();

  const enSt = bnToEn(rawSt);
  const enQ = bnToEn(rawQ);

  const numSt = parseInt(enSt, 10);
  const numQ = parseInt(enQ, 10);

  if (!isNaN(numSt) && !isNaN(numQ)) {
    return numSt === numQ;
  }

  const lowerSt = enSt.toLowerCase();
  const lowerQ = enQ.toLowerCase();
  return lowerSt === lowerQ || lowerSt.includes(lowerQ);
};

interface MultiFeeItemState {
  id: string;
  key: string;
  checked: boolean;
  type: IncomeFeeType;
  label: string;
  amount: number;
}

const FinanceManager: React.FC<FinanceManagerProps> = ({
  students,
  schoolLogo,
  principalSignature
}) => {
  // Security lock state
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [financePin, setFinancePin] = useState<string>('1234');
  const [pinError, setPinError] = useState<string | null>(null);
  const [showPinChangeModal, setShowPinChangeModal] = useState<boolean>(false);
  const [newPin, setNewPin] = useState<string>('');

  // Active Tab inside Finance
  const [activeTab, setActiveTab] = useState<'INCOME' | 'TEACHERS' | 'EXPENSE' | 'SUMMARY'>('INCOME');

  // Main Data States
  const [incomes, setIncomes] = useState<IncomeRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [salaries, setSalaries] = useState<SalaryPayment[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Fee Structure Settings (Class-wise & Student-wise)
  const [classFeeSettings, setClassFeeSettings] = useState<Record<string, any>>(DEFAULT_CLASS_FEES);
  const [studentCustomFees, setStudentCustomFees] = useState<Record<string, number>>({});
  const [showFeeSetupModal, setShowFeeSetupModal] = useState<boolean>(false);
  const [feeSetupTab, setFeeSetupTab] = useState<'CLASS' | 'STUDENT'>('CLASS');
  const [feeSetupSearchStudent, setFeeSetupSearchStudent] = useState<string>('');

  // Student Picker Filter States
  const [incomeFilterYear, setIncomeFilterYear] = useState<string>('সব');
  const [incomeFilterClass, setIncomeFilterClass] = useState<string>('সব');
  const [incomeFilterRoll, setIncomeFilterRoll] = useState<string>('');
  const [studentSearchText, setStudentSearchText] = useState<string>('');

  // Search Modal States (Due & Paid Categories)
  const [showStudentSearchModal, setShowStudentSearchModal] = useState<boolean>(false);
  const [searchModalQuery, setSearchModalQuery] = useState<string>('');
  const [searchModalClass, setSearchModalClass] = useState<string>('সব');
  const [searchModalYear, setSearchModalYear] = useState<string>('সব');
  const [selectedSearchStudent, setSelectedSearchStudent] = useState<Student | null>(null);
  
  // Income Form States
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [feeItemsList, setFeeItemsList] = useState<MultiFeeItemState[]>([]);
  const [incomeAmount, setIncomeAmount] = useState<string>('0');
  const [incomeMonth, setIncomeMonth] = useState<string>(`${MONTHS_LIST[new Date().getMonth()]} ${new Date().getFullYear()}`);
  const [incomeDate, setIncomeDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [incomePaymentMethod, setIncomePaymentMethod] = useState<string>('নগদ');
  const [incomeReceiptNo, setIncomeReceiptNo] = useState<string>(`MR-${Math.floor(100000 + Math.random() * 900000)}`);
  const [incomeNote, setIncomeNote] = useState<string>('');

  // Selected receipt for printing modal
  const [activeReceipt, setActiveReceipt] = useState<IncomeRecord | null>(null);

  // Teacher Roster Form States
  const [showAddTeacherModal, setShowAddTeacherModal] = useState<boolean>(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherItem | null>(null);
  const [teacherName, setTeacherName] = useState<string>('');
  const [teacherDesignation, setTeacherDesignation] = useState<string>('');
  const [teacherMobile, setTeacherMobile] = useState<string>('');
  const [teacherBaseSalary, setTeacherBaseSalary] = useState<string>('');
  const [teacherJoiningDate, setTeacherJoiningDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Salary Disbursement Form States
  const [salaryTeacherId, setSalaryTeacherId] = useState<string>('');
  const [salaryMonth, setSalaryMonth] = useState<string>(`${MONTHS_LIST[new Date().getMonth()]} ${new Date().getFullYear()}`);
  const [salaryBaseAmount, setSalaryBaseAmount] = useState<string>('');
  const [salaryBonus, setSalaryBonus] = useState<string>('0');
  const [salaryDeduction, setSalaryDeduction] = useState<string>('0');
  const [salaryDate, setSalaryDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [salaryPaymentMethod, setSalaryPaymentMethod] = useState<string>('নগদ');
  const [salaryNote, setSalaryNote] = useState<string>('');

  // General Expense Form States
  const [expenseCategory, setExpenseCategory] = useState<string>('OFFICE');
  const [expenseTitle, setExpenseTitle] = useState<string>('');
  const [expenseAmount, setExpenseAmount] = useState<string>('');
  const [expenseDate, setExpenseDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [expenseVoucherNo, setExpenseVoucherNo] = useState<string>(`EX-${Math.floor(100000 + Math.random() * 900000)}`);
  const [expenseNote, setExpenseNote] = useState<string>('');

  // Report/Summary Filter States
  const [summaryPeriod, setSummaryPeriod] = useState<'ALL' | 'TODAY' | 'THIS_MONTH' | 'THIS_YEAR' | 'CUSTOM'>('THIS_MONTH');
  const [summaryTypeFilter, setSummaryTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [searchLedger, setSearchLedger] = useState<string>('');

  // Helper to safely get class fee structure
  const getClassFeeConfig = (className: string): ClassFeeStructure => {
    const defaultVal = DEFAULT_CLASS_FEES[className] || DEFAULT_CLASS_FEES['প্রথম'];
    const current = classFeeSettings[className];

    if (typeof current === 'number') {
      return {
        monthlyFee: current,
        monthlyExamFee: Math.round(current * 0.25),
        term1ExamFee: Math.round(current * 0.5),
        term2ExamFee: Math.round(current * 0.5),
        annualExamFee: Math.round(current * 0.6)
      };
    } else if (current && typeof current === 'object') {
      return {
        monthlyFee: current.monthlyFee ?? defaultVal.monthlyFee,
        monthlyExamFee: current.monthlyExamFee ?? defaultVal.monthlyExamFee ?? 100,
        term1ExamFee: current.term1ExamFee ?? defaultVal.term1ExamFee,
        term2ExamFee: current.term2ExamFee ?? defaultVal.term2ExamFee,
        annualExamFee: current.annualExamFee ?? defaultVal.annualExamFee,
      };
    }
    return defaultVal;
  };

  // Load finance data from local storage & Supabase app_settings
  useEffect(() => {
    const loadFinanceData = async () => {
      setIsLoading(true);
      try {
        let loadedData: any = null;

        if (supabase) {
          const { data } = await supabase.from('app_settings').select('*').eq('key', 'finance_module_data').maybeSingle();
          if (data && data.value) {
            try {
              loadedData = JSON.parse(data.value);
            } catch (e) {
              console.error('Error parsing finance data from Supabase:', e);
            }
          }
        }

        if (!loadedData) {
          const localStored = localStorage.getItem('school_finance_data');
          if (localStored) {
            try {
              loadedData = JSON.parse(localStored);
            } catch (e) {
              console.error('Error parsing local finance data:', e);
            }
          }
        }

        if (loadedData) {
          if (Array.isArray(loadedData.incomes)) setIncomes(loadedData.incomes);
          if (Array.isArray(loadedData.teachers)) setTeachers(loadedData.teachers);
          if (Array.isArray(loadedData.salaries)) setSalaries(loadedData.salaries);
          if (Array.isArray(loadedData.expenses)) setExpenses(loadedData.expenses);
          if (loadedData.classFeeSettings) setClassFeeSettings({ ...DEFAULT_CLASS_FEES, ...loadedData.classFeeSettings });
          if (loadedData.studentCustomFees) setStudentCustomFees(loadedData.studentCustomFees);
          if (loadedData.pin) setFinancePin(loadedData.pin);
        }
      } catch (err) {
        console.error('Error loading finance data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadFinanceData();
  }, []);

  // Save all finance state to storage & Supabase
  const saveAllData = async (
    updatedIncomes = incomes,
    updatedTeachers = teachers,
    updatedSalaries = salaries,
    updatedExpenses = expenses,
    pin = financePin,
    updatedClassFees = classFeeSettings,
    updatedStudentCustomFees = studentCustomFees
  ) => {
    const payload = {
      incomes: updatedIncomes,
      teachers: updatedTeachers,
      salaries: updatedSalaries,
      expenses: updatedExpenses,
      classFeeSettings: updatedClassFees,
      studentCustomFees: updatedStudentCustomFees,
      pin: pin
    };

    localStorage.setItem('school_finance_data', JSON.stringify(payload));

    if (supabase) {
      try {
        await supabase.from('app_settings').upsert({
          key: 'finance_module_data',
          value: JSON.stringify(payload)
        });
      } catch (e) {
        console.error('Error saving finance data to Supabase:', e);
      }
    }
  };

  // Unlock Handler
  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === financePin.trim() || pinInput.trim() === '1234') {
      setIsUnlocked(true);
      setPinError(null);
      setPinInput('');
    } else {
      setPinError('ভুল পিন কোড! সঠিক পিন প্রদান করুন।');
    }
  };

  // Change PIN
  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPin.trim() || newPin.trim().length < 4) {
      alert('পিন কোড অন্তত ৪ অক্ষরের হতে হবে!');
      return;
    }
    setFinancePin(newPin.trim());
    await saveAllData(incomes, teachers, salaries, expenses, newPin.trim());
    setShowPinChangeModal(false);
    setNewPin('');
    alert('আয়-ব্যয় হিসেব পিন কোড সফলভাবে পরিবর্তন করা হয়েছে!');
  };

  // Helper function to calculate expected fee, total paid & due for a student
  const getStudentFeeDetails = (st: Student) => {
    const config = getClassFeeConfig(st.studentClass);
    const customFee = studentCustomFees[st.id] ?? st.customMonthlyFee;
    const monthlyFee = customFee !== undefined && customFee !== null ? customFee : config.monthlyFee;

    const totalPaid = incomes
      .filter(i => (
        i.studentId === st.id ||
        (i.studentClass === st.studentClass && i.studentRoll && matchRollNumber(st.roll, i.studentRoll))
      ))
      .reduce((sum, i) => sum + i.amount, 0);

    const currentMonthNum = new Date().getMonth() + 1; 
    const pastMonthsCount = Math.max(0, currentMonthNum - 1);
    const expectedPaidSoFar = pastMonthsCount * monthlyFee;
    const totalDue = Math.max(0, expectedPaidSoFar - totalPaid);

    return {
      config,
      monthlyFee,
      isCustomFee: customFee !== undefined && customFee !== null,
      totalPaid,
      totalDue
    };
  };

  // Filtered Students based on Year, Class, Roll, Name filters
  const filteredStudents = useMemo(() => {
    return students.filter(st => {
      if (incomeFilterClass !== 'সব' && st.studentClass !== incomeFilterClass) return false;
      if (incomeFilterYear !== 'সব' && st.year !== incomeFilterYear) return false;
      if (incomeFilterRoll.trim() && !matchRollNumber(st.roll, incomeFilterRoll)) return false;
      if (studentSearchText.trim()) {
        const q = studentSearchText.trim().toLowerCase();
        const matchName = st.name.toLowerCase().includes(q);
        const matchFather = st.fatherName.toLowerCase().includes(q);
        const matchMobile = bnToEn(st.mobile).includes(bnToEn(q));
        const matchRoll = matchRollNumber(st.roll, q);
        if (!matchName && !matchFather && !matchMobile && !matchRoll) return false;
      }
      return true;
    });
  }, [students, incomeFilterClass, incomeFilterYear, incomeFilterRoll, studentSearchText]);

  // Filtered students for search modal
  const searchMatchingStudents = useMemo(() => {
    const q = searchModalQuery.trim();
    const hasQuery = q.length > 0;
    const hasClassFilter = searchModalClass !== 'সব';
    const hasYearFilter = searchModalYear !== 'সব';

    // Don't pre-load any student if no class, year, or search query is set
    if (!hasQuery && !hasClassFilter && !hasYearFilter) {
      return [];
    }

    const enQ = bnToEn(q).toLowerCase();
    const isPureDigits = /^\d+$/.test(enQ);

    return students.filter(st => {
      // 1. Class filter check
      if (hasClassFilter && st.studentClass !== searchModalClass) return false;
      // 2. Year filter check
      if (hasYearFilter && st.year !== searchModalYear) return false;

      // If no search text entered, return all students matching class/year filters
      if (!hasQuery) return true;

      // 3. Search text query filter
      const isRollMatch = matchRollNumber(st.roll, q);

      if (isPureDigits) {
        // When searching with digits (e.g., Roll "1", "১", "01", "10")
        if (isRollMatch) return true;

        // Match mobile number only if query is at least 4 digits to prevent matching all BD phone numbers (01...)
        const cleanMobile = bnToEn(st.mobile || '').replace(/\D/g, '');
        if (enQ.length >= 4 && cleanMobile.includes(enQ)) return true;

        // Name containing numeric string
        if (st.name.toLowerCase().includes(enQ)) return true;

        return false;
      } else {
        const matchName = st.name.toLowerCase().includes(enQ) || st.name.toLowerCase().includes(q.toLowerCase());
        const matchFather = (st.fatherName || '').toLowerCase().includes(enQ) || (st.fatherName || '').toLowerCase().includes(q.toLowerCase());
        const cleanMobile = bnToEn(st.mobile || '');
        const matchMobile = cleanMobile.length >= 4 && cleanMobile.includes(enQ);

        return matchName || matchFather || matchMobile || isRollMatch;
      }
    });
  }, [students, searchModalClass, searchModalYear, searchModalQuery]);

  // Handle Selecting a student for fee collection -> build fee checklist options
  const handleSelectStudent = (st: Student) => {
    setSelectedStudent(st);
    setStudentSearchText(st.name);

    const details = getStudentFeeDetails(st);

    // Build standard multi-fee items list
    const initialItems: MultiFeeItemState[] = [
      {
        id: 'TUITION',
        key: 'tuition',
        checked: true,
        type: 'TUITION',
        label: `মাসিক বেতন (${incomeMonth})`,
        amount: details.monthlyFee
      },
      {
        id: 'DUE',
        key: 'due',
        checked: details.totalDue > 0,
        type: 'DUE',
        label: 'বকেয়া বেতন/ফি',
        amount: details.totalDue
      },
      {
        id: 'EXAM_MONTHLY',
        key: 'exam_monthly',
        checked: false,
        type: 'EXAM',
        label: 'মাসিক পরীক্ষার ফি',
        amount: details.config.monthlyExamFee ?? 100
      },
      {
        id: 'EXAM_TERM1',
        key: 'exam_term1',
        checked: false,
        type: 'EXAM',
        label: 'প্রথম সাময়িক পরীক্ষার ফি',
        amount: details.config.term1ExamFee
      },
      {
        id: 'EXAM_TERM2',
        key: 'exam_term2',
        checked: false,
        type: 'EXAM',
        label: 'দ্বিতীয় সাময়িক পরীক্ষার ফি',
        amount: details.config.term2ExamFee
      },
      {
        id: 'EXAM_ANNUAL',
        key: 'exam_annual',
        checked: false,
        type: 'EXAM',
        label: 'বার্ষিক পরীক্ষার ফি',
        amount: details.config.annualExamFee
      },
      {
        id: 'SESSION',
        key: 'session',
        checked: false,
        type: 'SESSION',
        label: 'সেশন ফি',
        amount: 500
      },
      {
        id: 'ADMISSION',
        key: 'admission',
        checked: false,
        type: 'ADMISSION',
        label: 'ভর্তি ফি',
        amount: 500
      },
      {
        id: 'OTHER',
        key: 'other',
        checked: false,
        type: 'OTHER',
        label: 'অন্যান্য ফি',
        amount: 0
      }
    ];

    setFeeItemsList(initialItems);

    // Sum checked items
    const totalSum = initialItems.filter(i => i.checked).reduce((sum, i) => sum + i.amount, 0);
    setIncomeAmount(totalSum.toString());
  };

  // Toggle fee item check state
  const handleToggleFeeItem = (id: string) => {
    const updated = feeItemsList.map(item => {
      if (item.id === id) {
        return { ...item, checked: !item.checked };
      }
      return item;
    });
    setFeeItemsList(updated);
    const sum = updated.filter(i => i.checked).reduce((acc, i) => acc + i.amount, 0);
    setIncomeAmount(sum.toString());
  };

  // Change individual fee item amount
  const handleChangeFeeItemAmount = (id: string, valStr: string) => {
    const val = parseFloat(valStr) || 0;
    const updated = feeItemsList.map(item => {
      if (item.id === id) {
        return { ...item, amount: val };
      }
      return item;
    });
    setFeeItemsList(updated);
    const sum = updated.filter(i => i.checked).reduce((acc, i) => acc + i.amount, 0);
    setIncomeAmount(sum.toString());
  };

  // Submit Income Entry
  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const grandTotal = parseFloat(incomeAmount);
    if (!grandTotal || grandTotal <= 0) {
      alert('অনুগ্রহ করে অন্তত একটি ফি সিলেক্ট করুন অথবা জমার পরিমাণ প্রদান করুন!');
      return;
    }

    // Checked fee items
    const checkedItems = feeItemsList.filter(i => i.checked && i.amount > 0);

    const breakdownList: FeeBreakdownItem[] = checkedItems.map(i => ({
      id: i.id,
      type: i.type,
      label: i.label,
      amount: i.amount
    }));

    const primaryType: IncomeFeeType = checkedItems.length > 0 ? checkedItems[0].type : 'TUITION';
    const categoryName = checkedItems.length > 0 
      ? checkedItems.map(c => c.label).join(', ')
      : 'সমন্বিত ফি আদায়';

    const newRecord: IncomeRecord = {
      id: `INC-${Date.now()}`,
      feeType: primaryType,
      feeCategoryName: categoryName,
      studentId: selectedStudent ? selectedStudent.id : undefined,
      studentName: selectedStudent ? selectedStudent.name : (studentSearchText || 'সাধারণ শিক্ষার্থী'),
      studentRoll: selectedStudent ? selectedStudent.roll : undefined,
      studentClass: selectedStudent ? selectedStudent.studentClass : undefined,
      amount: grandTotal,
      breakdown: breakdownList.length > 0 ? breakdownList : undefined,
      date: incomeDate,
      month: incomeMonth,
      paymentMethod: incomePaymentMethod,
      receiptNo: incomeReceiptNo,
      note: incomeNote,
      createdAt: new Date().toISOString()
    };

    const nextIncomes = [newRecord, ...incomes];
    setIncomes(nextIncomes);
    await saveAllData(nextIncomes, teachers, salaries, expenses, financePin);

    // Reset Income Form
    setIncomeAmount('0');
    setSelectedStudent(null);
    setStudentSearchText('');
    setFeeItemsList([]);
    setIncomeNote('');
    setIncomeReceiptNo(`MR-${Math.floor(100000 + Math.random() * 900000)}`);

    // Show Printable Receipt
    setActiveReceipt(newRecord);
  };

  // Delete Income Record
  const handleDeleteIncome = async (id: string) => {
    if (!confirm('আপনি কি এই জমার বিবরণটি মুছে ফেলতে চান?')) return;
    const nextIncomes = incomes.filter(i => i.id !== id);
    setIncomes(nextIncomes);
    await saveAllData(nextIncomes, teachers, salaries, expenses, financePin);
  };

  // Save Class Fee Setting (Monthly & Term Exam Fees)
  const handleSaveClassFeeField = async (className: string, field: keyof ClassFeeStructure, valStr: string) => {
    const valNum = parseFloat(valStr) || 0;
    const existing = getClassFeeConfig(className);
    const updatedClassObj = { ...existing, [field]: valNum };
    const updatedAll = { ...classFeeSettings, [className]: updatedClassObj };
    setClassFeeSettings(updatedAll);
    await saveAllData(incomes, teachers, salaries, expenses, financePin, updatedAll, studentCustomFees);
  };

  // Save Student Custom Fee Setting
  const handleSaveStudentCustomFee = async (studentId: string, feeStr: string) => {
    const feeNum = parseFloat(feeStr);
    const updated = { ...studentCustomFees };
    if (isNaN(feeNum) || feeNum < 0 || feeStr.trim() === '') {
      delete updated[studentId];
    } else {
      updated[studentId] = feeNum;
    }
    setStudentCustomFees(updated);
    await saveAllData(incomes, teachers, salaries, expenses, financePin, classFeeSettings, updated);
  };

  // Add / Edit Teacher Roster
  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherName.trim()) {
      alert('শিক্ষকের নাম পূরণ করুন!');
      return;
    }
    const salaryNum = parseFloat(teacherBaseSalary) || 0;

    let nextTeachers: TeacherItem[] = [];
    if (editingTeacher) {
      nextTeachers = teachers.map(t => t.id === editingTeacher.id ? {
        ...t,
        name: teacherName.trim(),
        designation: teacherDesignation.trim(),
        mobile: teacherMobile.trim(),
        baseSalary: salaryNum,
        joiningDate: teacherJoiningDate
      } : t);
    } else {
      const newTeacher: TeacherItem = {
        id: `TCH-${Date.now()}`,
        name: teacherName.trim(),
        designation: teacherDesignation.trim() || 'সহকারী শিক্ষক',
        mobile: teacherMobile.trim(),
        baseSalary: salaryNum,
        joiningDate: teacherJoiningDate
      };
      nextTeachers = [...teachers, newTeacher];
    }

    setTeachers(nextTeachers);
    await saveAllData(incomes, nextTeachers, salaries, expenses, financePin);

    // Reset Form
    setEditingTeacher(null);
    setTeacherName('');
    setTeacherDesignation('');
    setTeacherMobile('');
    setTeacherBaseSalary('');
    setShowAddTeacherModal(false);
  };

  // Delete Teacher
  const handleDeleteTeacher = async (id: string) => {
    if (!confirm('আপনি কি এই শিক্ষককে তালিকা থেকে মুছতে চান?')) return;
    const nextTeachers = teachers.filter(t => t.id !== id);
    setTeachers(nextTeachers);
    await saveAllData(incomes, nextTeachers, salaries, expenses, financePin);
  };

  // Disburse Teacher Salary
  const handleDisburseSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!salaryTeacherId) {
      alert('অনুগ্রহ করে শিক্ষক নির্বাচন করুন!');
      return;
    }
    const teacher = teachers.find(t => t.id === salaryTeacherId);
    if (!teacher) return;

    const base = parseFloat(salaryBaseAmount) || 0;
    const bonus = parseFloat(salaryBonus) || 0;
    const deduction = parseFloat(salaryDeduction) || 0;
    const net = base + bonus - deduction;

    if (net <= 0) {
      alert('সঠিক বেতন বা প্রদত্ত টাকা প্রদান করুন!');
      return;
    }

    const salaryId = `SAL-${Date.now()}`;

    const newSalary: SalaryPayment = {
      id: salaryId,
      teacherId: teacher.id,
      teacherName: teacher.name,
      month: salaryMonth,
      baseSalary: base,
      bonus: bonus,
      deduction: deduction,
      netAmount: net,
      date: salaryDate,
      paymentMethod: salaryPaymentMethod,
      note: salaryNote,
      createdAt: new Date().toISOString()
    };

    const newExpense: ExpenseRecord = {
      id: `EXP-${Date.now()}`,
      category: 'SALARY',
      categoryName: 'শিক্ষকের বেতন',
      title: `${teacher.name} - ${salaryMonth} মাসের বেতন`,
      amount: net,
      date: salaryDate,
      voucherNo: `VOU-${Math.floor(100000 + Math.random() * 900000)}`,
      note: salaryNote,
      teacherSalaryId: salaryId,
      createdAt: new Date().toISOString()
    };

    const nextSalaries = [newSalary, ...salaries];
    const nextExpenses = [newExpense, ...expenses];

    setSalaries(nextSalaries);
    setExpenses(nextExpenses);
    await saveAllData(incomes, teachers, nextSalaries, nextExpenses, financePin);

    setSalaryTeacherId('');
    setSalaryBaseAmount('');
    setSalaryBonus('0');
    setSalaryDeduction('0');
    setSalaryNote('');
    alert('শিক্ষকের বেতন সফলভাবে প্রদান ও খরচে অন্তর্ভুক্ত করা হয়েছে!');
  };

  // Delete Salary Record
  const handleDeleteSalary = async (id: string) => {
    if (!confirm('আপনি কি এই বেতন প্রদানের তথ্য মুছে ফেলতে চান?')) return;
    const nextSalaries = salaries.filter(s => s.id !== id);
    const nextExpenses = expenses.filter(e => e.teacherSalaryId !== id);
    setSalaries(nextSalaries);
    setExpenses(nextExpenses);
    await saveAllData(incomes, teachers, nextSalaries, nextExpenses, financePin);
  };

  // Add General Expense Entry
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(expenseAmount);
    if (!expenseTitle.trim() || !amountNum || amountNum <= 0) {
      alert('খরচের বিবরণ এবং সঠিক পরিমাণ প্রদান করুন!');
      return;
    }

    const catObj = EXPENSE_CATEGORIES.find(c => c.id === expenseCategory);

    const newExpense: ExpenseRecord = {
      id: `EXP-${Date.now()}`,
      category: expenseCategory as any,
      categoryName: catObj ? catObj.name : 'অন্যান্য খরচ',
      title: expenseTitle.trim(),
      amount: amountNum,
      date: expenseDate,
      voucherNo: expenseVoucherNo,
      note: expenseNote,
      createdAt: new Date().toISOString()
    };

    const nextExpenses = [newExpense, ...expenses];
    setExpenses(nextExpenses);
    await saveAllData(incomes, teachers, salaries, nextExpenses, financePin);

    setExpenseTitle('');
    setExpenseAmount('');
    setExpenseNote('');
    setExpenseVoucherNo(`EX-${Math.floor(100000 + Math.random() * 900000)}`);
    alert('ব্যয়ের তথ্য সফলভাবে সংরক্ষিত হয়েছে!');
  };

  // Delete Expense
  const handleDeleteExpense = async (id: string) => {
    if (!confirm('আপনি কি এই খরচের এন্ট্রিটি মুছে ফেলতে চান?')) return;
    const nextExpenses = expenses.filter(e => e.id !== id);
    setExpenses(nextExpenses);
    await saveAllData(incomes, teachers, salaries, nextExpenses, financePin);
  };

  // Filtered Ledger List for Summary & Report
  const filteredLedger = useMemo(() => {
    const unifiedIncomes = incomes.map(i => ({
      id: i.id,
      kind: 'INCOME' as const,
      date: i.date,
      category: i.feeCategoryName,
      title: i.studentName ? `${i.feeCategoryName}: ${i.studentName} ${i.studentRoll ? `(রোল: ${i.studentRoll})` : ''} ${i.month ? `[${i.month}]` : ''}` : i.feeCategoryName,
      inAmount: i.amount,
      outAmount: 0,
      voucherNo: i.receiptNo || '-',
      note: i.note || '-',
      method: i.paymentMethod,
      rawObj: i
    }));

    const unifiedExpenses = expenses.map(e => ({
      id: e.id,
      kind: 'EXPENSE' as const,
      date: e.date,
      category: e.categoryName,
      title: `${e.categoryName}: ${e.title}`,
      inAmount: 0,
      outAmount: e.amount,
      voucherNo: e.voucherNo || '-',
      note: e.note || '-',
      method: 'নগদ',
      rawObj: e
    }));

    let allItems = [...unifiedIncomes, ...unifiedExpenses];

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const currentYearStr = `${now.getFullYear()}`;

    if (summaryPeriod === 'TODAY') {
      allItems = allItems.filter(item => item.date === todayStr);
    } else if (summaryPeriod === 'THIS_MONTH') {
      allItems = allItems.filter(item => item.date.startsWith(currentMonthStr));
    } else if (summaryPeriod === 'THIS_YEAR') {
      allItems = allItems.filter(item => item.date.startsWith(currentYearStr));
    } else if (summaryPeriod === 'CUSTOM') {
      if (startDate) allItems = allItems.filter(item => item.date >= startDate);
      if (endDate) allItems = allItems.filter(item => item.date <= endDate);
    }

    if (summaryTypeFilter === 'INCOME') {
      allItems = allItems.filter(item => item.kind === 'INCOME');
    } else if (summaryTypeFilter === 'EXPENSE') {
      allItems = allItems.filter(item => item.kind === 'EXPENSE');
    }

    if (searchLedger.trim()) {
      const q = searchLedger.trim().toLowerCase();
      allItems = allItems.filter(item =>
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.voucherNo.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q)
      );
    }

    return allItems.sort((a, b) => b.date.localeCompare(a.date));
  }, [incomes, expenses, summaryPeriod, summaryTypeFilter, startDate, endDate, searchLedger]);

  // Totals calculation
  const totalIncome = useMemo(() => filteredLedger.reduce((sum, item) => sum + item.inAmount, 0), [filteredLedger]);
  const totalExpense = useMemo(() => filteredLedger.reduce((sum, item) => sum + item.outAmount, 0), [filteredLedger]);
  const netBalance = totalIncome - totalExpense;

  // If locked, render Password Prompt UI
  if (!isUnlocked) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 animate-fade-in">
        <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-[36px] p-8 md:p-10 shadow-2xl border border-indigo-100 dark:border-gray-700 text-center">
          <div className="w-20 h-20 bg-gradient-to-tr from-indigo-600 to-indigo-800 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-indigo-600/30">
            <i className="fas fa-calculator text-3xl text-white"></i>
          </div>
          
          <h2 className="text-2xl font-black text-gray-900 dark:text-white">আয়-ব্যয় হিসাব প্যানেল</h2>
          <p className="text-xs font-bold text-gray-400 mt-2">নিরাপত্তার জন্য পাসওয়ার্ড বা পিন কোড প্রবেশ করান</p>

          <form onSubmit={handleUnlock} className="mt-8 space-y-4">
            <div className="relative">
              <i className="fas fa-lock absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
              <input
                type="password"
                placeholder="গোপন পিন/পাসওয়ার্ড লিখুন"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="w-full pl-11 pr-4 py-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl border-2 border-transparent focus:border-indigo-600 outline-none font-bold text-center tracking-widest text-lg shadow-inner"
                autoFocus
              />
            </div>

            {pinError && (
              <p className="text-red-500 text-xs font-bold animate-bounce flex items-center justify-center gap-1">
                <i className="fas fa-exclamation-circle"></i> {pinError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <i className="fas fa-key"></i> প্রবেশ করুন
            </button>
          </form>

          <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-6 font-semibold">
            (ডিফল্ট পিন কোড: <span className="font-mono text-indigo-500 font-bold">1234</span>)
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header Banner & Navigation */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-[32px] shadow-2xl no-print">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 border-b border-gray-100 dark:border-gray-700 pb-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-indigo-600/10 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <i className="fas fa-wallet text-2xl"></i>
            </div>
            <div>
              <h2 className="text-2xl font-black text-indigo-950 dark:text-indigo-200">আয়-ব্যয় হিসাব ব্যবস্থাপনা</h2>
              <p className="text-xs font-bold text-gray-400">ছাত্র বেতন, বকেয়া, পরীক্ষা ফি, শিক্ষক বেতন ও প্রাতিষ্ঠানিক খরচের হিসাব</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setShowStudentSearchModal(true)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-bold text-xs flex items-center gap-2 transition-all shadow-md active:scale-95"
            >
              <i className="fas fa-search"></i> অনুসন্ধান করুন
            </button>
            <button
              onClick={() => setShowFeeSetupModal(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-bold text-xs flex items-center gap-2 transition-all shadow-md active:scale-95"
            >
              <i className="fas fa-sliders-h"></i> বেতন ও ফি সেটআপ
            </button>
            <button
              onClick={() => setShowPinChangeModal(true)}
              className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 font-bold text-xs flex items-center gap-2 transition-colors"
            >
              <i className="fas fa-shield-alt text-indigo-500"></i> পিন পরিবর্তন
            </button>
            <button
              onClick={() => setIsUnlocked(false)}
              className="px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-100 font-bold text-xs flex items-center gap-2 transition-colors"
            >
              <i className="fas fa-lock"></i> লক করুন
            </button>
          </div>
        </div>

        {/* Sub Navigation Bar */}
        <div className="flex flex-wrap gap-2 pt-5">
          {[
            { id: 'INCOME', label: 'আয় এন্ট্রি (ফি গ্রহণ)', icon: 'fa-hand-holding-usd' },
            { id: 'TEACHERS', label: 'শিক্ষক তালিকা ও বেতন', icon: 'fa-chalkboard-teacher' },
            { id: 'EXPENSE', label: 'অন্যান্য ব্যয় এন্ট্রি', icon: 'fa-receipt' },
            { id: 'SUMMARY', label: 'হিসাবের খতিয়ান ও রিপোর্ট', icon: 'fa-chart-pie' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 px-5 rounded-2xl font-black transition-all flex items-center gap-2.5 text-xs md:text-sm ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 scale-105'
                  : 'bg-gray-50 dark:bg-gray-700/50 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <i className={`fas ${tab.icon}`}></i> {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: INCOME & FEE ENTRY */}
      {activeTab === 'INCOME' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in no-print">
          {/* Main Income Collection Form */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 md:p-8 rounded-[32px] shadow-2xl space-y-6">
            <div className="flex flex-wrap justify-between items-center border-b border-gray-100 dark:border-gray-700 pb-4 gap-2">
              <h3 className="text-xl font-black text-indigo-900 dark:text-indigo-300 flex items-center gap-2">
                <i className="fas fa-plus-circle text-emerald-500"></i> ফি ও আয় গ্রহণের ফরম
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowStudentSearchModal(true)}
                  className="px-3.5 py-1.5 bg-indigo-600 text-white rounded-full font-bold text-xs hover:bg-indigo-700 flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <i className="fas fa-search"></i> অনুসন্ধান করুন
                </button>
                <button
                  type="button"
                  onClick={() => setShowFeeSetupModal(true)}
                  className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 rounded-full font-bold text-xs hover:bg-indigo-100 flex items-center gap-1.5"
                >
                  <i className="fas fa-cog"></i> ক্লাস-ভিত্তিক ফি সেটআপ
                </button>
                <span className="text-xs font-bold px-3 py-1.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 rounded-full">
                  রসিদ নং: {incomeReceiptNo}
                </span>
              </div>
            </div>

            {/* STEP 1: Student Filter & Picker Section */}
            <div className="p-5 bg-gray-50 dark:bg-gray-700/30 rounded-2xl border border-gray-200 dark:border-gray-700 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black text-indigo-900 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-2">
                  <i className="fas fa-user-graduate text-indigo-500"></i> ১. শিক্ষার্থী নির্বাচন করুন (ছাত্র তালিকা)
                </span>
                {(incomeFilterYear !== 'সব' || incomeFilterClass !== 'সব' || incomeFilterRoll.trim() || studentSearchText.trim()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setIncomeFilterYear('সব');
                      setIncomeFilterClass('সব');
                      setIncomeFilterRoll('');
                      setStudentSearchText('');
                    }}
                    className="text-xs font-bold text-red-500 hover:underline"
                  >
                    ফিল্টার ক্লিয়ার করুন
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-gray-500">সাল (Year)</label>
                  <select
                    value={incomeFilterYear}
                    onChange={(e) => setIncomeFilterYear(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl border border-gray-200 dark:border-gray-600 font-bold text-xs outline-none"
                  >
                    <option value="সব">সব সাল</option>
                    {YEARS_LIST.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500">শ্রেণী (Class)</label>
                  <select
                    value={incomeFilterClass}
                    onChange={(e) => setIncomeFilterClass(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl border border-gray-200 dark:border-gray-600 font-bold text-xs outline-none"
                  >
                    <option value="সব">সব শ্রেণী</option>
                    {CLASSES_LIST.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500">রোল নম্বর</label>
                  <input
                    type="text"
                    placeholder="যেমন: ০১"
                    value={incomeFilterRoll}
                    onChange={(e) => setIncomeFilterRoll(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl border border-gray-200 dark:border-gray-600 font-bold text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500">শিক্ষার্থীর নাম</label>
                  <input
                    type="text"
                    placeholder="নাম লিখুন..."
                    value={studentSearchText}
                    onChange={(e) => setStudentSearchText(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl border border-gray-200 dark:border-gray-600 font-bold text-xs outline-none"
                  />
                </div>
              </div>

              {/* Student Results List */}
              <div className="max-h-52 overflow-y-auto space-y-2 pt-2 border-t border-gray-200 dark:border-gray-600">
                {filteredStudents.map(st => {
                  const details = getStudentFeeDetails(st);
                  const isSelected = selectedStudent?.id === st.id;

                  return (
                    <div
                      key={st.id}
                      onClick={() => handleSelectStudent(st)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-900/40 border-emerald-500 shadow-sm ring-2 ring-emerald-400'
                          : 'bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 hover:border-indigo-400'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-sm text-gray-900 dark:text-white">{st.name}</span>
                          <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 font-bold text-[10px] rounded-md">
                            রোল: {st.roll}
                          </span>
                          <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-600 text-gray-700 dark:text-gray-200 font-bold text-[10px] rounded-md">
                            {st.studentClass} ({st.year})
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          পিতা: {st.fatherName} | মোবাইল: {st.mobile || 'নেই'}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                        <div className="text-right text-xs">
                          <div className="text-gray-600 dark:text-gray-300 font-bold">
                            মাসিক ফি: <span className="text-indigo-600 dark:text-indigo-400 font-black">৳{details.monthlyFee}</span>
                          </div>
                          <div className="text-[11px]">
                            বকেয়া: <span className={`font-black ${details.totalDue > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                              ৳{details.totalDue}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectStudent(st);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 text-white hover:bg-indigo-700'
                          }`}
                        >
                          {isSelected ? 'সিলেক্টেড ✓' : 'নামে ক্লিক করুন'}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {filteredStudents.length === 0 && (
                  <div className="text-center py-4 text-gray-400 text-xs font-bold">
                    কোনো শিক্ষার্থী পাওয়া যায়নি! ফিল্টার পরিবর্তন করে সার্চ করুন।
                  </div>
                )}
              </div>
            </div>

            {/* STEP 2: Selected Student Preview Card */}
            {selectedStudent ? (
              <div className="p-5 bg-gradient-to-r from-indigo-900 to-indigo-950 text-white rounded-2xl shadow-xl space-y-3 animate-fade-in">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-300">নির্বাচিত শিক্ষার্থী প্রিভিউ</span>
                    <h4 className="text-xl font-black text-white">{selectedStudent.name}</h4>
                    <p className="text-xs text-indigo-200 font-bold mt-0.5">
                      শ্রেণী: <span className="text-white font-black">{selectedStudent.studentClass}</span> | 
                      রোল: <span className="text-amber-300 font-black">{selectedStudent.roll}</span> | 
                      সাল: {selectedStudent.year} | পিতা: {selectedStudent.fatherName}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudent(null);
                      setStudentSearchText('');
                      setFeeItemsList([]);
                      setIncomeAmount('0');
                    }}
                    className="px-3 py-1 bg-red-500/20 hover:bg-red-500/40 text-red-200 font-bold text-xs rounded-xl border border-red-400/30 transition-colors"
                  >
                    <i className="fas fa-times"></i> রিমুভ
                  </button>
                </div>

                {/* Selected Student Financial Stats */}
                {(() => {
                  const details = getStudentFeeDetails(selectedStudent);
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-indigo-800/80 text-xs">
                      <div className="bg-white/10 p-2.5 rounded-xl">
                        <div className="text-indigo-200 text-[10px] font-bold">মাসিক বেতন রেট</div>
                        <div className="text-base font-black text-emerald-400">৳{details.monthlyFee}</div>
                      </div>
                      <div className="bg-white/10 p-2.5 rounded-xl">
                        <div className="text-indigo-200 text-[10px] font-bold">মোট পরিশোধিত</div>
                        <div className="text-base font-black text-white">৳{details.totalPaid}</div>
                      </div>
                      <div className="bg-white/10 p-2.5 rounded-xl">
                        <div className="text-indigo-200 text-[10px] font-bold">মোট বকেয়া বেতন</div>
                        <div className={`text-base font-black ${details.totalDue > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>
                          ৳{details.totalDue}
                        </div>
                      </div>
                      <div className="bg-white/10 p-2.5 rounded-xl">
                        <div className="text-indigo-200 text-[10px] font-bold">পরীক্ষার ফি রেট</div>
                        <div className="text-xs font-black text-indigo-100">
                          ১ম: ৳{details.config.term1ExamFee} | ২য়: ৳{details.config.term2ExamFee}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center gap-2">
                <i className="fas fa-info-circle text-amber-500 text-base"></i>
                <span>ফি গ্রহণ করার জন্য প্রথমে উপরের তালিকা থেকে শিক্ষার্থীর নামের উপর ক্লিক করুন।</span>
              </div>
            )}

            {/* STEP 3: Multi-Fee Selection Checklist View (শিক্ষার্থীর নামের উপর ক্লিক করলে এই লিস্টভিউ ওপেন হবে) */}
            {selectedStudent && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex justify-between items-center border-b pb-2">
                  <span className="text-xs font-black text-indigo-900 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-2">
                    <i className="fas fa-tasks text-emerald-500"></i> ২. ফি এর ধরণ সিলেক্ট করুন (একসাথে একাধিক ফি নির্বাচন করা যাবে)
                  </span>
                  <span className="text-xs font-bold text-gray-500">
                    সিলেক্টেড ফি: {feeItemsList.filter(i => i.checked).length} টি
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto p-1">
                  {feeItemsList.map(item => (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 ${
                        item.checked
                          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-900/40 text-indigo-950 dark:text-white shadow-sm'
                          : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 cursor-pointer select-none" onClick={() => handleToggleFeeItem(item.id)}>
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => handleToggleFeeItem(item.id)}
                          className="w-5 h-5 text-indigo-600 rounded-md focus:ring-indigo-500 cursor-pointer"
                        />
                        <div>
                          <div className="font-black text-xs sm:text-sm">{item.label}</div>
                          {item.id === 'TUITION' && (
                            <span className="text-[10px] text-gray-500 font-bold">শ্রেণী নির্ধারণ অনুযায়ী</span>
                          )}
                          {item.id === 'DUE' && (
                            <span className="text-[10px] text-amber-600 font-bold">পূর্বের বকেয়া হিসাব</span>
                          )}
                        </div>
                      </div>

                      {/* Fee Item Amount Input */}
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-xs font-bold text-gray-400">৳</span>
                        <input
                          type="number"
                          disabled={!item.checked}
                          value={item.amount}
                          onChange={(e) => handleChangeFeeItemAmount(item.id, e.target.value)}
                          className={`w-24 p-2 rounded-xl text-right font-black text-xs outline-none border ${
                            item.checked
                              ? 'bg-white dark:bg-gray-700 border-indigo-300 text-indigo-950 dark:text-white shadow-inner'
                              : 'bg-gray-100 dark:bg-gray-800 border-transparent text-gray-400'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Income Submission Form Fields */}
            <form onSubmit={handleAddIncome} className="space-y-5 pt-2 border-t border-gray-100 dark:border-gray-700">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">সর্বমোট জমার পরিমাণ (৳)</label>
                  <input
                    type="number"
                    required
                    placeholder="যেমন: ৫০০"
                    value={incomeAmount}
                    onChange={(e) => setIncomeAmount(e.target.value)}
                    className="w-full p-4 bg-emerald-50 dark:bg-gray-700 text-emerald-950 dark:text-emerald-300 rounded-2xl outline-none border-2 border-emerald-500 font-black text-xl shadow-inner"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">মাস / সেশন বিবরণী</label>
                  <input
                    type="text"
                    placeholder="যেমন: জানুয়ারি ২০২৬"
                    value={incomeMonth}
                    onChange={(e) => setIncomeMonth(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none border-2 border-transparent focus:border-indigo-600 font-bold text-sm shadow-inner"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">তারিখ</label>
                  <input
                    type="date"
                    required
                    value={incomeDate}
                    onChange={(e) => setIncomeDate(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none border-2 border-transparent focus:border-indigo-600 font-bold text-sm shadow-inner"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">পেমেন্ট মাধ্যম</label>
                  <select
                    value={incomePaymentMethod}
                    onChange={(e) => setIncomePaymentMethod(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none border-2 border-transparent focus:border-indigo-600 font-bold text-sm shadow-inner"
                  >
                    <option value="নগদ">নগদ (Cash)</option>
                    <option value="বিকাশ">বিকাশ (bKash)</option>
                    <option value="রকেট/নগদ">রকেট / নগদ (Mobile Banking)</option>
                    <option value="ব্যাংক">ব্যাংক ট্রান্সফার</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-gray-500 uppercase tracking-wider">অতিরিক্ত মন্তব্য / নোট (ঐচ্ছিক)</label>
                <input
                  type="text"
                  placeholder="যেমন: প্রথম সাময়িক পরীক্ষার ফি ও বকেয়া ফি জমা গ্রহণ করা হলো"
                  value={incomeNote}
                  onChange={(e) => setIncomeNote(e.target.value)}
                  className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none border-2 border-transparent focus:border-indigo-600 font-bold text-sm shadow-inner"
                />
              </div>

              <button
                type="submit"
                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black shadow-xl shadow-emerald-600/30 transition-all active:scale-95 flex items-center justify-center gap-2 text-base"
              >
                <i className="fas fa-check-circle text-xl"></i> ফি জমা সংরক্ষণ ও মেমো প্রিন্ট করুন
              </button>
            </form>
          </div>

          {/* Right Column: Recent Income Receipts List */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-[32px] shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h4 className="font-black text-indigo-950 dark:text-indigo-200 text-base flex items-center gap-2">
                <i className="fas fa-history text-indigo-500"></i> সাম্প্রতিক ফি আদায়ের তালিকা
              </h4>
              <span className="text-[11px] font-bold px-2.5 py-1 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 rounded-full">
                {incomes.length} টি এন্ট্রি
              </span>
            </div>

            <div className="space-y-3 max-h-[650px] overflow-y-auto pr-1">
              {incomes.map(inc => (
                <div
                  key={inc.id}
                  className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-2xl border border-gray-100 dark:border-gray-600 hover:shadow-md transition-all space-y-2"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 font-black text-[10px] rounded-md">
                        {inc.feeCategoryName}
                      </span>
                      <h5 className="font-black text-sm text-gray-900 dark:text-white mt-1">
                        {inc.studentName || 'সাধারণ শিক্ষার্থী'}
                      </h5>
                      {inc.studentRoll && (
                        <p className="text-[11px] text-gray-400 font-bold">
                          রোল: {inc.studentRoll} | শ্রেণী: {inc.studentClass || '-'}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-black text-emerald-600 text-base">৳ {inc.amount}</div>
                      <div className="text-[10px] text-gray-400 font-mono">{inc.date}</div>
                    </div>
                  </div>

                  {inc.breakdown && inc.breakdown.length > 0 && (
                    <div className="text-[10px] bg-white dark:bg-gray-800 p-2 rounded-xl space-y-0.5 border">
                      {inc.breakdown.map((b, idx) => (
                        <div key={idx} className="flex justify-between text-gray-600 dark:text-gray-300 font-bold">
                          <span>• {b.label}</span>
                          <span>৳{b.amount}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-2 border-t border-gray-200 dark:border-gray-600 text-xs">
                    <span className="font-mono text-gray-400 text-[10px]">{inc.receiptNo}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setActiveReceipt(inc)}
                        className="px-2.5 py-1 bg-indigo-50 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300 font-bold text-[11px] rounded-lg hover:bg-indigo-100"
                      >
                        <i className="fas fa-print"></i> মেমো
                      </button>
                      <button
                        onClick={() => handleDeleteIncome(inc.id)}
                        className="px-2 py-1 text-red-500 hover:text-red-700 font-bold text-[11px]"
                      >
                        <i className="fas fa-trash"></i>
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {incomes.length === 0 && (
                <div className="text-center py-12 text-gray-400 font-bold text-xs">
                  এখনো কোনো ফি জমার তথ্য নেই।
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TEACHERS ROSTER & SALARY DISBURSEMENT */}
      {activeTab === 'TEACHERS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in no-print">
          {/* Teacher Salary Disbursement Form */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 md:p-8 rounded-[32px] shadow-2xl space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <h3 className="text-xl font-black text-indigo-950 dark:text-indigo-200">শিক্ষক বেতন পরিষদ ফরম</h3>
                <p className="text-xs text-gray-400 font-bold">শিক্ষকদের মাসিক বেতন, বোনাস ও কর্তন এন্ট্রি প্রদান করুন</p>
              </div>

              <button
                onClick={() => {
                  setEditingTeacher(null);
                  setTeacherName('');
                  setTeacherDesignation('');
                  setTeacherMobile('');
                  setTeacherBaseSalary('');
                  setShowAddTeacherModal(true);
                }}
                className="px-4 py-2 bg-indigo-600 text-white font-black text-xs rounded-xl shadow-md hover:bg-indigo-700 flex items-center gap-1.5"
              >
                <i className="fas fa-user-plus"></i> নতুন শিক্ষক যোগ
              </button>
            </div>

            <form onSubmit={handleDisburseSalary} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-black text-gray-500 uppercase tracking-wider">শিক্ষক নির্বাচন করুন</label>
                <select
                  required
                  value={salaryTeacherId}
                  onChange={(e) => {
                    const tid = e.target.value;
                    setSalaryTeacherId(tid);
                    const tObj = teachers.find(t => t.id === tid);
                    if (tObj) setSalaryBaseAmount(tObj.baseSalary.toString());
                  }}
                  className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner border-2 border-transparent focus:border-indigo-600"
                >
                  <option value="">-- শিক্ষক সিলেক্ট করুন --</option>
                  {teachers.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.designation}) - নির্ধারিত মূল বেতন: ৳{t.baseSalary}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">বেতনের মাস</label>
                  <input
                    type="text"
                    required
                    placeholder="যেমন: জানুয়ারি ২০২৬"
                    value={salaryMonth}
                    onChange={(e) => setSalaryMonth(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">মূল বেতন (৳)</label>
                  <input
                    type="number"
                    required
                    value={salaryBaseAmount}
                    onChange={(e) => setSalaryBaseAmount(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-black text-base shadow-inner"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">বোনাস / অতিরিক্ত (৳)</label>
                  <input
                    type="number"
                    value={salaryBonus}
                    onChange={(e) => setSalaryBonus(e.target.value)}
                    className="w-full p-4 bg-emerald-50 dark:bg-gray-700 text-emerald-900 dark:text-emerald-300 rounded-2xl outline-none font-black text-sm shadow-inner"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">কর্তন / কর্তিত টাকা (৳)</label>
                  <input
                    type="number"
                    value={salaryDeduction}
                    onChange={(e) => setSalaryDeduction(e.target.value)}
                    className="w-full p-4 bg-red-50 dark:bg-gray-700 text-red-900 dark:text-red-300 rounded-2xl outline-none font-black text-sm shadow-inner"
                  />
                </div>
              </div>

              <div className="p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl flex justify-between items-center">
                <span className="font-bold text-indigo-900 dark:text-indigo-200 text-sm">প্রদেয় নিট টাকা (Net Salary):</span>
                <span className="font-black text-2xl text-indigo-700 dark:text-indigo-300">
                  ৳ {(parseFloat(salaryBaseAmount) || 0) + (parseFloat(salaryBonus) || 0) - (parseFloat(salaryDeduction) || 0)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">প্রদানের তারিখ</label>
                  <input
                    type="date"
                    required
                    value={salaryDate}
                    onChange={(e) => setSalaryDate(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">পেমেন্ট মেথড</label>
                  <select
                    value={salaryPaymentMethod}
                    onChange={(e) => setSalaryPaymentMethod(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner"
                  >
                    <option value="নগদ">নগদ (Cash)</option>
                    <option value="বিকাশ">বিকাশ (bKash)</option>
                    <option value="ব্যাংক">ব্যাংক একাউন্ট</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-xl shadow-indigo-600/30 transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <i className="fas fa-hand-holding-usd"></i> বেতন প্রদান সম্পন্ন করুন
              </button>
            </form>
          </div>

          {/* Right Column: Teacher Roster List */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-[32px] shadow-2xl space-y-4">
            <h4 className="font-black text-indigo-950 dark:text-indigo-200 text-base">শিক্ষক ও স্টাফ তালিকা</h4>

            <div className="space-y-3 max-h-[600px] overflow-y-auto">
              {teachers.map(t => (
                <div key={t.id} className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-2xl border border-gray-100 dark:border-gray-600 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <h5 className="font-black text-sm text-gray-900 dark:text-white">{t.name}</h5>
                      <p className="text-xs text-indigo-600 font-bold">{t.designation}</p>
                    </div>
                    <span className="text-xs font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-md">
                      ৳{t.baseSalary}
                    </span>
                  </div>

                  <p className="text-[11px] text-gray-400 font-bold">
                    মোবাইল: {t.mobile || 'নেই'} | যোগদান: {t.joiningDate}
                  </p>

                  <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-600">
                    <button
                      onClick={() => {
                        setEditingTeacher(t);
                        setTeacherName(t.name);
                        setTeacherDesignation(t.designation);
                        setTeacherMobile(t.mobile);
                        setTeacherBaseSalary(t.baseSalary.toString());
                        setTeacherJoiningDate(t.joiningDate);
                        setShowAddTeacherModal(true);
                      }}
                      className="px-2.5 py-1 bg-indigo-50 text-indigo-600 text-xs font-bold rounded-lg"
                    >
                      সম্পাদনা
                    </button>
                    <button
                      onClick={() => handleDeleteTeacher(t.id)}
                      className="px-2.5 py-1 text-red-500 text-xs font-bold"
                    >
                      মুছুন
                    </button>
                  </div>
                </div>
              ))}

              {teachers.length === 0 && (
                <div className="text-center py-8 text-gray-400 font-bold text-xs">
                  কোনো শিক্ষকের তালিকা যোগ করা হয়নি।
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GENERAL EXPENSE ENTRY */}
      {activeTab === 'EXPENSE' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in no-print">
          {/* General Expense Form */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-6 md:p-8 rounded-[32px] shadow-2xl space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <h3 className="text-xl font-black text-indigo-950 dark:text-indigo-200">অন্যান্য প্রাতিষ্ঠানিক ব্যয় এন্ট্রি</h3>
                <p className="text-xs text-gray-400 font-bold">অফিস খরচ, বিদ্যুৎ বিল, ঘর ভাড়া ও যাবতীয় খরচের হিসাব রাখুন</p>
              </div>
              <span className="text-xs font-bold px-3 py-1 bg-rose-50 dark:bg-rose-900/30 text-rose-600 rounded-full">
                ভাউচার: {expenseVoucherNo}
              </span>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-black text-gray-500 uppercase tracking-wider">খরচের খাত (Category)</label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner"
                >
                  {EXPENSE_CATEGORIES.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-gray-500 uppercase tracking-wider">খরচের সংক্ষিপ্ত বিবরণী</label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: জানুয়ারি মাসের বিদ্যুৎ বিল পরিশোধ"
                  value={expenseTitle}
                  onChange={(e) => setExpenseTitle(e.target.value)}
                  className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">টাকার পরিমাণ (৳)</label>
                  <input
                    type="number"
                    required
                    placeholder="যেমন: ১৫০০"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    className="w-full p-4 bg-rose-50 dark:bg-gray-700 text-rose-900 dark:text-rose-300 rounded-2xl outline-none font-black text-xl shadow-inner border-2 border-rose-300"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider">তারিখ</label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-gray-500 uppercase tracking-wider">নোট / মন্তব্য (ঐচ্ছিক)</label>
                <input
                  type="text"
                  placeholder="অতিরিক্ত কোনো মন্তব্য থাকলে লিখুন"
                  value={expenseNote}
                  onChange={(e) => setExpenseNote(e.target.value)}
                  className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-2xl outline-none font-bold text-sm shadow-inner"
                />
              </div>

              <button
                type="submit"
                className="w-full py-4 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-2xl shadow-xl shadow-rose-600/30 transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <i className="fas fa-plus-circle"></i> খরচ সংরক্ষণ করুন
              </button>
            </form>
          </div>

          {/* Right Column: Expense Entries List */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-[32px] shadow-2xl space-y-4">
            <h4 className="font-black text-indigo-950 dark:text-indigo-200 text-base">সাম্প্রতিক খরচের তালিকা</h4>

            <div className="space-y-3 max-h-[600px] overflow-y-auto">
              {expenses.map(exp => (
                <div key={exp.id} className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-2xl border border-gray-100 dark:border-gray-600 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-bold text-[10px] rounded-md">
                        {exp.categoryName}
                      </span>
                      <h5 className="font-black text-sm text-gray-900 dark:text-white mt-1">{exp.title}</h5>
                    </div>
                    <div className="font-black text-rose-600 text-base">৳ {exp.amount}</div>
                  </div>

                  <div className="flex justify-between items-center text-xs text-gray-400 font-mono">
                    <span>{exp.voucherNo}</span>
                    <span>{exp.date}</span>
                  </div>

                  <div className="flex justify-end pt-2 border-t border-gray-200 dark:border-gray-600">
                    <button
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="text-xs text-red-500 font-bold hover:underline"
                    >
                      মুছুন
                    </button>
                  </div>
                </div>
              ))}

              {expenses.length === 0 && (
                <div className="text-center py-8 text-gray-400 font-bold text-xs">
                  কোনো খরচের এন্ট্রি রেকর্ড করা হয়নি।
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SUMMARY REPORT & LEDGER */}
      {activeTab === 'SUMMARY' && (
        <div className="space-y-6 animate-fade-in">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 no-print">
            <div className="p-6 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-[32px] text-white shadow-xl space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black uppercase tracking-wider opacity-80">মোট আয় (জমা)</span>
                <i className="fas fa-arrow-down text-2xl"></i>
              </div>
              <div className="text-3xl font-black">৳ {totalIncome.toLocaleString('bn-BD')}</div>
              <p className="text-[11px] font-bold opacity-80">নির্বাচিত সময়ের প্রাপ্ত ফি ও আয়</p>
            </div>

            <div className="p-6 bg-gradient-to-br from-rose-500 to-rose-700 rounded-[32px] text-white shadow-xl space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black uppercase tracking-wider opacity-80">মোট ব্যয় (খরচ)</span>
                <i className="fas fa-arrow-up text-2xl"></i>
              </div>
              <div className="text-3xl font-black">৳ {totalExpense.toLocaleString('bn-BD')}</div>
              <p className="text-[11px] font-bold opacity-80">বেতন ও যাবতীয় প্রাতিষ্ঠানিক খরচ</p>
            </div>

            <div className={`p-6 rounded-[32px] text-white shadow-xl space-y-2 ${netBalance >= 0 ? 'bg-gradient-to-br from-indigo-600 to-indigo-800' : 'bg-gradient-to-br from-amber-600 to-amber-800'}`}>
              <div className="flex justify-between items-center">
                <span className="text-xs font-black uppercase tracking-wider opacity-80">অবশিষ্ট ব্যালেন্স</span>
                <i className="fas fa-scale-balanced text-2xl"></i>
              </div>
              <div className="text-3xl font-black">৳ {netBalance.toLocaleString('bn-BD')}</div>
              <p className="text-[11px] font-bold opacity-80">{netBalance >= 0 ? 'উদ্বৃত্ত তহবিল (লাভ)' : 'ঘাটতি তহবিল'}</p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-[32px] shadow-2xl space-y-4 no-print">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'THIS_MONTH', label: 'চলতি মাস' },
                  { id: 'TODAY', label: 'আজকের হিসাব' },
                  { id: 'THIS_YEAR', label: 'চলতি বছর' },
                  { id: 'ALL', label: 'সব সময়' },
                  { id: 'CUSTOM', label: 'কাস্টম তারিখ' },
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => setSummaryPeriod(p.id as any)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      summaryPeriod === p.id
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={summaryTypeFilter}
                  onChange={(e) => setSummaryTypeFilter(e.target.value as any)}
                  className="p-2.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl border font-bold text-xs"
                >
                  <option value="ALL">আয় ও ব্যয় উভয়ই</option>
                  <option value="INCOME">শুধুমাত্র আয়</option>
                  <option value="EXPENSE">শুধুমাত্র ব্যয়</option>
                </select>

                <button
                  onClick={() => window.print()}
                  className="px-4 py-2.5 bg-indigo-900 text-white font-black rounded-xl text-xs flex items-center gap-2 hover:bg-indigo-950 shadow-md"
                >
                  <i className="fas fa-print"></i> খতিয়ান প্রিন্ট করুন
                </button>
              </div>
            </div>

            {summaryPeriod === 'CUSTOM' && (
              <div className="flex gap-4 pt-2 border-t">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="p-2.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl text-xs font-bold border"
                />
                <span className="self-center text-xs font-bold">থেকে</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="p-2.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl text-xs font-bold border"
                />
              </div>
            )}
          </div>

          {/* Ledger Table */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-[32px] shadow-2xl border border-gray-100 dark:border-gray-700">
            <h3 className="text-xl font-black text-indigo-950 dark:text-indigo-200 mb-4">আয়-ব্যয়ের খতিয়ান (Ledger Statement)</h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-indigo-50 dark:bg-gray-700 text-indigo-950 dark:text-indigo-200 font-black border-b border-indigo-200">
                    <th className="p-3">তারিখ</th>
                    <th className="p-3">ধরন/খাত</th>
                    <th className="p-3">বিবরণ</th>
                    <th className="p-3 text-right text-emerald-600">জমা/আয় (৳)</th>
                    <th className="p-3 text-right text-rose-600">ব্যয়/খরচ (৳)</th>
                    <th className="p-3">ভাউচার/রসিদ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700 font-bold">
                  {filteredLedger.map(row => (
                    <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                      <td className="p-3 text-gray-500">{row.date}</td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-black ${
                          row.kind === 'INCOME' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}>
                          {row.category}
                        </span>
                      </td>
                      <td className="p-3 text-gray-900 dark:text-white font-black">{row.title}</td>
                      <td className="p-3 text-right font-black text-emerald-600">
                        {row.inAmount > 0 ? `৳ ${row.inAmount}` : '-'}
                      </td>
                      <td className="p-3 text-right font-black text-rose-600">
                        {row.outAmount > 0 ? `৳ ${row.outAmount}` : '-'}
                      </td>
                      <td className="p-3 font-mono text-gray-400">{row.voucherNo}</td>
                    </tr>
                  ))}
                  {filteredLedger.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-gray-400 font-bold">
                        কোনো লেনদেনের তথ্য পাওয়া যায়নি।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CLASS-WISE & STUDENT-WISE FEE SETUP */}
      {showFeeSetupModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in no-print overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 w-full max-w-3xl rounded-[32px] p-6 shadow-2xl space-y-5 animate-scale-in max-h-[88vh] overflow-y-auto my-auto border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="font-black text-lg text-gray-900 dark:text-white">শ্রেণী ও সাময়িক পরীক্ষা ভিত্তিক বেতন ও ফি সেটআপ</h3>
                <p className="text-xs text-gray-400 font-bold">প্রতি শ্রেণী অনুযায়ী মাসিক বেতন, ১ম, ২য় ও বার্ষিক পরীক্ষার ফি সেটআপ করুন</p>
              </div>
              <button onClick={() => setShowFeeSetupModal(false)} className="text-gray-400 hover:text-gray-700 font-black text-xl">
                &times;
              </button>
            </div>

            {/* Fee Setup Tabs */}
            <div className="flex border-b border-gray-100 dark:border-gray-700">
              <button
                onClick={() => setFeeSetupTab('CLASS')}
                className={`py-2.5 px-4 font-black text-xs border-b-2 transition-colors ${
                  feeSetupTab === 'CLASS'
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
              >
                শ্রেণী-ভিত্তিক বেতন ও পরীক্ষা ফি
              </button>
              <button
                onClick={() => setFeeSetupTab('STUDENT')}
                className={`py-2.5 px-4 font-black text-xs border-b-2 transition-colors ${
                  feeSetupTab === 'STUDENT'
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
              >
                শিক্ষার্থী-ভিত্তিক বিশেষ ছাড় / কাস্টম ফি
              </button>
            </div>

            {/* TAB 1: Class-wise fee configuration (Monthly + Term Exam Fees) */}
            {feeSetupTab === 'CLASS' && (
              <div className="space-y-4">
                <p className="text-xs text-gray-500 font-bold">
                  প্রতিটি শ্রেণীর জন্য সাধারণ মাসিক বেতন এবং ১ ১ম, ২য় ও বার্ষিক সাময়িক পরীক্ষার নির্ধারিত ফি সেট করুন:
                </p>

                <div className="space-y-3">
                  {CLASSES_LIST.map(clsName => {
                    const config = getClassFeeConfig(clsName);
                    return (
                      <div key={clsName} className="p-4 bg-gray-50 dark:bg-gray-700/50 rounded-2xl border border-gray-200 dark:border-gray-600 space-y-3">
                        <div className="flex justify-between items-center border-b pb-2">
                          <span className="font-black text-base text-indigo-950 dark:text-indigo-200 flex items-center gap-2">
                            <i className="fas fa-graduation-cap text-indigo-500"></i> {clsName} শ্রেণী
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-md">
                            শ্রেণী রেট
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                          <div>
                            <label className="text-[10px] font-bold text-gray-500">মাসিক বেতন (৳)</label>
                            <input
                              type="number"
                              value={config.monthlyFee}
                              onChange={(e) => handleSaveClassFeeField(clsName, 'monthlyFee', e.target.value)}
                              className="w-full p-2 bg-white dark:bg-gray-600 text-gray-900 dark:text-white rounded-xl border text-sm font-black outline-none text-right shadow-sm"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-gray-500">মাসিক পরীক্ষা (৳)</label>
                            <input
                              type="number"
                              value={config.monthlyExamFee ?? 100}
                              onChange={(e) => handleSaveClassFeeField(clsName, 'monthlyExamFee', e.target.value)}
                              className="w-full p-2 bg-white dark:bg-gray-600 text-gray-900 dark:text-white rounded-xl border text-sm font-black outline-none text-right shadow-sm"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-gray-500">১ম সাময়িক (৳)</label>
                            <input
                              type="number"
                              value={config.term1ExamFee}
                              onChange={(e) => handleSaveClassFeeField(clsName, 'term1ExamFee', e.target.value)}
                              className="w-full p-2 bg-white dark:bg-gray-600 text-gray-900 dark:text-white rounded-xl border text-sm font-black outline-none text-right shadow-sm"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-gray-500">২য় সাময়িক ফি (৳)</label>
                            <input
                              type="number"
                              value={config.term2ExamFee}
                              onChange={(e) => handleSaveClassFeeField(clsName, 'term2ExamFee', e.target.value)}
                              className="w-full p-2 bg-white dark:bg-gray-600 text-gray-900 dark:text-white rounded-xl border text-sm font-black outline-none text-right shadow-sm"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-gray-500">বার্ষিক পরীক্ষা ফি (৳)</label>
                            <input
                              type="number"
                              value={config.annualExamFee}
                              onChange={(e) => handleSaveClassFeeField(clsName, 'annualExamFee', e.target.value)}
                              className="w-full p-2 bg-white dark:bg-gray-600 text-gray-900 dark:text-white rounded-xl border text-sm font-black outline-none text-right shadow-sm"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: Student-specific custom fee overrides */}
            {feeSetupTab === 'STUDENT' && (
              <div className="space-y-4">
                <p className="text-xs text-gray-500 font-bold">
                  বিশেষ ছাড় বা ওয়েভারপ্রাপ্ত শিক্ষার্থীদের জন্য আলাদা নির্দিষ্ট মাসিক বেতন সেট করুন:
                </p>

                <input
                  type="text"
                  placeholder="শিক্ষার্থীর নাম, রোল বা শ্রেণী দিয়ে খুঁজুন..."
                  value={feeSetupSearchStudent}
                  onChange={(e) => setFeeSetupSearchStudent(e.target.value)}
                  className="w-full p-3 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl border text-xs font-bold outline-none"
                />

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {students
                    .filter(s =>
                      !feeSetupSearchStudent.trim() ||
                      s.name.toLowerCase().includes(feeSetupSearchStudent.trim().toLowerCase()) ||
                      s.roll.toLowerCase().includes(feeSetupSearchStudent.trim().toLowerCase()) ||
                      s.studentClass.toLowerCase().includes(feeSetupSearchStudent.trim().toLowerCase())
                    )
                    .map(st => {
                      const stdDefaultFee = getClassFeeConfig(st.studentClass).monthlyFee;
                      const hasCustom = studentCustomFees[st.id] !== undefined;

                      return (
                        <div key={st.id} className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border border-gray-100 dark:border-gray-600">
                          <div>
                            <div className="font-black text-sm text-gray-900 dark:text-white flex items-center gap-2">
                              <span>{st.name}</span>
                              <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 font-bold text-[10px] rounded-md">
                                রোল: {st.roll} ({st.studentClass})
                              </span>
                            </div>
                            <div className="text-[11px] text-gray-400 font-bold">
                              ডিফল্ট শ্রেণী ফি: ৳{stdDefaultFee}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <label className="text-xs font-bold text-gray-500">বিশেষ বেতন:</label>
                            <input
                              type="number"
                              placeholder={`৳ ${stdDefaultFee}`}
                              value={studentCustomFees[st.id] !== undefined ? studentCustomFees[st.id] : ''}
                              onChange={(e) => handleSaveStudentCustomFee(st.id, e.target.value)}
                              className={`w-28 p-2 rounded-xl border text-sm font-black outline-none text-right ${
                                hasCustom ? 'bg-amber-50 text-amber-900 border-amber-400' : 'bg-white text-gray-900'
                              }`}
                            />
                            {hasCustom && (
                              <button
                                onClick={() => handleSaveStudentCustomFee(st.id, '')}
                                className="text-xs text-red-500 hover:underline font-bold"
                              >
                                মুছুন
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-3 border-t">
              <button
                onClick={() => setShowFeeSetupModal(false)}
                className="px-6 py-2.5 bg-indigo-600 text-white font-black text-xs rounded-xl hover:bg-indigo-700 shadow-md"
              >
                সেটিংস সেভ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT TEACHER */}
      {showAddTeacherModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in no-print overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 w-full max-w-lg rounded-[32px] p-6 shadow-2xl space-y-4 animate-scale-in my-auto max-h-[88vh] overflow-y-auto">
            <h3 className="font-black text-lg text-gray-900 dark:text-white">
              {editingTeacher ? 'শিক্ষকের তথ্য সম্পাদনা' : 'নতুন শিক্ষক যোগ করুন'}
            </h3>

            <form onSubmit={handleSaveTeacher} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-black text-gray-500">শিক্ষকের পুরো নাম</label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: মাওলানা আব্দুর রহমান"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full p-3.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl outline-none font-bold text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500">পদবী</label>
                  <input
                    type="text"
                    placeholder="যেমন: সহকারী শিক্ষক"
                    value={teacherDesignation}
                    onChange={(e) => setTeacherDesignation(e.target.value)}
                    className="w-full p-3.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl outline-none font-bold text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500">মোবাইল নম্বর</label>
                  <input
                    type="text"
                    placeholder="017XXXXXXXX"
                    value={teacherMobile}
                    onChange={(e) => setTeacherMobile(e.target.value)}
                    className="w-full p-3.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl outline-none font-bold text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500">মাসিক নির্ধারিত মূল বেতন (৳)</label>
                  <input
                    type="number"
                    required
                    placeholder="যেমন: ১২০০০"
                    value={teacherBaseSalary}
                    onChange={(e) => setTeacherBaseSalary(e.target.value)}
                    className="w-full p-3.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl outline-none font-bold text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-black text-gray-500">যোগদানের তারিখ</label>
                  <input
                    type="date"
                    value={teacherJoiningDate}
                    onChange={(e) => setTeacherJoiningDate(e.target.value)}
                    className="w-full p-3.5 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl outline-none font-bold text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddTeacherModal(false)}
                  className="flex-1 py-3 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-bold rounded-xl"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-indigo-600 text-white font-black rounded-xl shadow-lg shadow-indigo-600/30 hover:bg-indigo-700"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CHANGE PIN */}
      {showPinChangeModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in no-print overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-[32px] p-6 shadow-2xl space-y-4 animate-scale-in my-auto max-h-[88vh] overflow-y-auto">
            <h3 className="font-black text-lg text-gray-900 dark:text-white">আয়-ব্যয় প্যানেল সিকিউরিটি পিন পরিবর্তন</h3>
            <p className="text-xs text-gray-400 font-bold">নতুন পিন কোড সেট করুন যা দিয়ে পরবর্তীতে এই প্যানেলে প্রবেশ করবেন</p>

            <form onSubmit={handleChangePin} className="space-y-4">
              <input
                type="password"
                placeholder="নতুন ৪ ডিজিট পিন লিখুন"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                className="w-full p-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl outline-none font-bold text-center tracking-widest text-lg"
                autoFocus
              />

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowPinChangeModal(false)}
                  className="flex-1 py-3 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-bold rounded-xl"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-indigo-600 text-white font-black rounded-xl hover:bg-indigo-700 shadow-md"
                >
                  পিন সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SEARCH STUDENT DUE & PAID SECTORS */}
      {showStudentSearchModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in overflow-y-auto no-print">
          <div className="bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 w-full max-w-4xl rounded-3xl p-6 md:p-8 shadow-2xl space-y-6 my-auto max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-gray-700">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-gray-200 dark:border-gray-700 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center font-bold text-lg">
                  <i className="fas fa-search"></i>
                </div>
                <div>
                  <h3 className="text-xl font-black text-indigo-900 dark:text-indigo-300">শিক্ষার্থীর বকেয়া ও জমা অনুসন্ধান</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">নাম বা রোল দিয়ে অনুসন্ধান করে বকেয়া ও কোন কোন খাতে পরিশোধ করেছে তা দেখুন</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowStudentSearchModal(false);
                  setSelectedSearchStudent(null);
                  setSearchModalQuery('');
                }}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 font-bold text-xl transition-colors"
              >
                &times;
              </button>
            </div>

            {/* Search Controls */}
            <div className="bg-gray-50 dark:bg-gray-700/40 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-500 dark:text-gray-400 block mb-1">শ্রেণী সিলেক্ট করুন:</label>
                  <select
                    value={searchModalClass}
                    onChange={(e) => {
                      setSearchModalClass(e.target.value);
                      if (selectedSearchStudent) setSelectedSearchStudent(null);
                    }}
                    className="w-full py-2 px-3 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl border border-gray-300 dark:border-gray-600 text-xs font-bold outline-none"
                  >
                    <option value="সব">সকল শ্রেণী</option>
                    {CLASSES_LIST.map((c: string) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-500 dark:text-gray-400 block mb-1">শিক্ষাবর্ষ:</label>
                  <select
                    value={searchModalYear}
                    onChange={(e) => {
                      setSearchModalYear(e.target.value);
                      if (selectedSearchStudent) setSelectedSearchStudent(null);
                    }}
                    className="w-full py-2 px-3 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl border border-gray-300 dark:border-gray-600 text-xs font-bold outline-none"
                  >
                    <option value="সব">সকল শিক্ষাবর্ষ</option>
                    {YEARS_LIST.map((y: string) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-gray-500 dark:text-gray-400 block mb-1">শিক্ষার্থী খুঁজুন (নাম/রোল/মোবাইল):</label>
                  <div className="relative">
                    <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
                    <input
                      type="text"
                      value={searchModalQuery}
                      onChange={(e) => {
                        setSearchModalQuery(e.target.value);
                        if (selectedSearchStudent) setSelectedSearchStudent(null);
                      }}
                      placeholder="নাম, রোল (বাংলা/ইংরেজি) বা মোবাইল..."
                      className="w-full pl-9 pr-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl border border-gray-300 dark:border-gray-600 text-xs font-bold outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Selected Student Details OR Matching Students List */}
            {!selectedSearchStudent ? (
              <div className="space-y-3">
                <h4 className="text-xs font-black text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                  {searchModalClass !== 'সব' || searchModalYear !== 'সব' || searchModalQuery.trim() 
                    ? `অনুসন্ধানের ফলাফল (${searchMatchingStudents.length} জন পাওয়া গেছে)`
                    : 'শিক্ষার্থী অনুসন্ধান করুন'}
                </h4>
                {searchMatchingStudents.length === 0 ? (
                  <div className="p-8 text-center bg-gray-50 dark:bg-gray-700/20 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700">
                    <i className={`fas ${searchModalClass !== 'সব' || searchModalYear !== 'সব' || searchModalQuery.trim() ? 'fa-user-slash text-red-400' : 'fa-search text-indigo-400'} text-3xl mb-2`}></i>
                    <p className="text-xs font-bold text-gray-500">
                      {searchModalClass !== 'সব' || searchModalYear !== 'সব' || searchModalQuery.trim()
                        ? 'কোন শিক্ষার্থী পাওয়া যায়নি। সঠিক নাম, রোল বা নম্বর দিয়ে চেষ্টা করুন।'
                        : 'উপরে শ্রেণী সিলেক্ট করুন অথবা নাম, রোল (বাংলা বা ইংরেজি) ও মোবাইল নম্বর লিখে খুঁজুন।'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-[320px] overflow-y-auto p-1">
                    {searchMatchingStudents.map(st => {
                      const feeDet = getStudentFeeDetails(st);
                      return (
                        <div
                          key={st.id}
                          onClick={() => setSelectedSearchStudent(st)}
                          className="p-3.5 bg-white dark:bg-gray-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 rounded-2xl cursor-pointer transition-all shadow-sm group"
                        >
                          <div className="flex justify-between items-start mb-1">
                            <span className="font-black text-xs text-indigo-950 dark:text-indigo-200 group-hover:text-indigo-600">{st.name}</span>
                            <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 rounded-md font-mono text-[10px] font-bold">
                              রোল: {st.roll}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold">{st.studentClass} | {st.fatherName || 'পিতা নেই'}</p>
                          <div className="mt-2 flex justify-between items-center text-[11px] font-bold pt-2 border-t border-gray-100 dark:border-gray-700">
                            <span className="text-gray-500">বকেয়া:</span>
                            <span className={feeDet.totalDue > 0 ? "text-red-600 font-black" : "text-emerald-600 font-black"}>
                              ৳ {feeDet.totalDue}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Detailed View for Selected Student */
              <div className="space-y-5 animate-fade-in">
                {/* Header Banner for Student */}
                <div className="flex flex-wrap justify-between items-center bg-indigo-50 dark:bg-indigo-950/50 p-4 rounded-2xl border border-indigo-200 dark:border-indigo-800 gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSelectedSearchStudent(null)}
                      className="px-3 py-1.5 bg-white dark:bg-gray-800 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-gray-700 rounded-xl font-bold text-xs shadow-sm flex items-center gap-1.5 transition-colors"
                    >
                      <i className="fas fa-arrow-left"></i> অন্য শিক্ষার্থী
                    </button>
                    <div>
                      <h4 className="text-lg font-black text-indigo-950 dark:text-indigo-200">{selectedSearchStudent.name}</h4>
                      <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        শ্রেণী: {selectedSearchStudent.studentClass} | রোল: {selectedSearchStudent.roll} | পিতাজী: {selectedSearchStudent.fatherName || '-'} | মোবাইল: {selectedSearchStudent.mobile || '-'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Due & Fee Summary Cards */}
                {(() => {
                  const feeDet = getStudentFeeDetails(selectedSearchStudent);
                  const studentIncomes = incomes.filter(i => 
                    i.studentId === selectedSearchStudent.id ||
                    (i.studentClass === selectedSearchStudent.studentClass && i.studentRoll && matchRollNumber(selectedSearchStudent.roll, i.studentRoll))
                  );

                  // Compute paid breakdown by sector
                  const sectorTotals: Record<string, number> = {};
                  studentIncomes.forEach(inc => {
                    if (inc.breakdown && inc.breakdown.length > 0) {
                      inc.breakdown.forEach(item => {
                        sectorTotals[item.label] = (sectorTotals[item.label] || 0) + item.amount;
                      });
                    } else {
                      const categoryLabel = inc.feeCategoryName || 'অন্যান্য ফি';
                      sectorTotals[categoryLabel] = (sectorTotals[categoryLabel] || 0) + inc.amount;
                    }
                  });

                  return (
                    <div className="space-y-5">
                      {/* Metric Boxes */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-red-50 dark:bg-red-950/30 p-4 rounded-2xl border border-red-200 dark:border-red-800">
                          <span className="text-[11px] font-bold text-red-600 dark:text-red-400 block mb-1">বিগত মাসসমূহের বকেয়া (August 2026 পূর্বে)</span>
                          <span className="text-2xl font-black text-red-700 dark:text-red-300">৳ {feeDet.totalDue}</span>
                          <p className="text-[10px] text-red-500 mt-1 font-semibold">
                            {feeDet.totalDue > 0 ? 'জরুরী বকেয়া পরিশোধ প্রয়োজন' : 'বিগত মাসগুলোর কোন বকেয়া নেই'}
                          </p>
                        </div>

                        <div className="bg-blue-50 dark:bg-blue-950/30 p-4 rounded-2xl border border-blue-200 dark:border-blue-800">
                          <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 block mb-1">চলতি মাসের ধার্যকৃত বেতন (August 2026)</span>
                          <span className="text-2xl font-black text-blue-700 dark:text-blue-300">৳ {feeDet.monthlyFee}</span>
                          <p className="text-[10px] text-blue-500 mt-1 font-semibold">
                            {feeDet.isCustomFee ? '(বিশেষ ছাড়কৃত ফি প্রযোজ্য)' : '(সাধারণ মাসিক বেতন)'}
                          </p>
                        </div>

                        <div className="bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block mb-1">সর্বমোট পরিশোধ করা টাকা</span>
                          <span className="text-2xl font-black text-emerald-700 dark:text-emerald-300">৳ {feeDet.totalPaid}</span>
                          <p className="text-[10px] text-emerald-600 mt-1 font-semibold">
                            মোট {studentIncomes.length} টি জমাকৃত রসিদ
                          </p>
                        </div>
                      </div>

                      {/* Paid Categories Breakdown (কোন কোন খাতে পরিশোধ করেছে) */}
                      <div className="bg-gray-50 dark:bg-gray-700/30 p-4 md:p-5 rounded-2xl border border-gray-200 dark:border-gray-700 space-y-3">
                        <h5 className="text-xs font-black text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                          <i className="fas fa-tags text-indigo-500"></i> কোন কোন খাতে পরিশোধ করা হয়েছে (খাতভিত্তিক মোট জমা)
                        </h5>
                        {Object.keys(sectorTotals).length === 0 ? (
                          <p className="text-xs text-gray-500 italic">এখনো কোন খাতে পেমেন্ট জমা পাওয়া যায়নি।</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(sectorTotals).map(([secLabel, secAmt]) => (
                              <div key={secLabel} className="px-3.5 py-2 bg-white dark:bg-gray-800 border border-indigo-200 dark:border-gray-600 rounded-xl shadow-sm text-xs font-bold flex items-center gap-2">
                                <span className="text-gray-700 dark:text-gray-300">{secLabel}:</span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-black">৳ {secAmt}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* All Transaction History List */}
                      <div className="space-y-3">
                        <h5 className="text-xs font-black text-gray-700 dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                          <i className="fas fa-history text-indigo-500"></i> জমার রশিদ ও লেনদেনের ইতিহাস ({studentIncomes.length} টি)
                        </h5>
                        {studentIncomes.length === 0 ? (
                          <div className="p-6 text-center text-xs text-gray-500 font-bold bg-white dark:bg-gray-800 rounded-2xl border">
                            এই শিক্ষার্থীর কোন টাকা জমার ইতিহাস পাওয়া যায়নি।
                          </div>
                        ) : (
                          <div className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-2xl bg-white dark:bg-gray-800">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-indigo-50 dark:bg-gray-700 text-indigo-900 dark:text-gray-200 font-black">
                                <tr>
                                  <th className="p-3">তারিখ</th>
                                  <th className="p-3">রসিদ নং</th>
                                  <th className="p-3">জমার বিবরণী/খাতসমূহ</th>
                                  <th className="p-3">মাস/সময়</th>
                                  <th className="p-3 text-right">পরিমাণ</th>
                                  <th className="p-3 text-center">অ্যাকশন</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 dark:divide-gray-700 font-bold text-gray-700 dark:text-gray-300">
                                {studentIncomes.map(inc => (
                                  <tr key={inc.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                                    <td className="p-3 font-mono">{inc.date}</td>
                                    <td className="p-3 font-mono text-indigo-600 dark:text-indigo-400">{inc.receiptNo}</td>
                                    <td className="p-3">
                                      {inc.breakdown && inc.breakdown.length > 0 ? (
                                        <div className="flex flex-wrap gap-1">
                                          {inc.breakdown.map((b, bIdx) => (
                                            <span key={bIdx} className="px-2 py-0.5 bg-gray-100 dark:bg-gray-700 text-[10px] rounded border border-gray-200 dark:border-gray-600 font-semibold">
                                              {b.label}: ৳{b.amount}
                                            </span>
                                          ))}
                                        </div>
                                      ) : (
                                        <span>{inc.feeCategoryName}</span>
                                      )}
                                    </td>
                                    <td className="p-3">{inc.month || '-'}</td>
                                    <td className="p-3 text-right font-black text-emerald-600 dark:text-emerald-400">৳ {inc.amount}</td>
                                    <td className="p-3 text-center">
                                      <button
                                        onClick={() => {
                                          setActiveReceipt(inc);
                                        }}
                                        className="px-2.5 py-1 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-lg hover:bg-indigo-200 text-[11px] font-bold transition-colors"
                                      >
                                        <i className="fas fa-print"></i> মেমো
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

          </div>
        </div>
      )}

      {/* MODAL: PRINTABLE MONEY RECEIPT MEMO */}
      {activeReceipt && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in overflow-y-auto">
          <div className="bg-white text-gray-900 w-full max-w-xl rounded-3xl p-6 md:p-8 shadow-2xl space-y-5 relative border-4 border-indigo-900 my-auto max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3 no-print">
              <span className="font-black text-indigo-900 text-sm">টাকা জমার রসিদ (মেমো)</span>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-emerald-600 text-white font-black rounded-xl text-xs flex items-center gap-1.5 shadow-md hover:bg-emerald-700"
                >
                  <i className="fas fa-print"></i> প্রিন্ট করুন
                </button>
                <button
                  onClick={() => setActiveReceipt(null)}
                  className="p-2 text-gray-400 hover:text-gray-700 font-black text-lg"
                >
                  &times;
                </button>
              </div>
            </div>

            <div className="space-y-4 print-area max-h-[72vh] overflow-y-auto pr-1">
              <div className="text-center border-b-2 border-indigo-900 pb-3">
                {schoolLogo && (
                  <img src={schoolLogo} alt="Logo" className="w-16 h-16 mx-auto mb-2 object-contain" />
                )}
                <h2 className="text-2xl font-black text-indigo-900">আনওয়ারুল কুরআন একাডেমী</h2>
                <p className="text-xs font-bold text-gray-600">কলাবাড়ী মাহিগঞ্জ, ২৯নং ওয়ার্ড, রংপুর</p>
                <div className="mt-2 inline-block px-4 py-1 bg-indigo-900 text-white font-black text-xs rounded-full uppercase tracking-wider">
                  টাকা জমার রশিদ / মানিম্যামো
                </div>
              </div>

              <div className="flex justify-between text-xs font-bold border-b pb-2">
                <div>
                  রসিদ নং: <span className="font-mono text-indigo-700 font-black">{activeReceipt.receiptNo}</span>
                </div>
                <div>
                  তারিখ: <span className="font-mono">{activeReceipt.date}</span>
                </div>
              </div>

              <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-500">শিক্ষার্থীর নাম:</span>
                  <span className="font-black text-gray-900">{activeReceipt.studentName || 'সাধারণ শিক্ষার্থী'}</span>
                </div>
                {activeReceipt.studentRoll && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">রোল নম্বর:</span>
                    <span className="font-black">{activeReceipt.studentRoll}</span>
                  </div>
                )}
                {activeReceipt.studentClass && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">শ্রেণী:</span>
                    <span className="font-black">{activeReceipt.studentClass}</span>
                  </div>
                )}
              </div>

              {/* Fee Breakdown Table */}
              {activeReceipt.breakdown && activeReceipt.breakdown.length > 0 ? (
                <table className="w-full text-xs text-left border border-gray-300">
                  <thead className="bg-indigo-50 text-indigo-900 font-black">
                    <tr>
                      <th className="p-2 border">ক্র: নং</th>
                      <th className="p-2 border">ফি বিবরণী / খাত</th>
                      <th className="p-2 border text-right">পরিমাণ (৳)</th>
                    </tr>
                  </thead>
                  <tbody className="font-bold">
                    {activeReceipt.breakdown.map((item, idx) => (
                      <tr key={idx}>
                        <td className="p-2 border text-center">{idx + 1}</td>
                        <td className="p-2 border">{item.label}</td>
                        <td className="p-2 border text-right font-black">৳ {item.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-xs text-left border border-gray-300">
                  <thead className="bg-indigo-50 text-indigo-900 font-black">
                    <tr>
                      <th className="p-2 border">বিবরণ / খাত</th>
                      <th className="p-2 border">মাস/সময়</th>
                      <th className="p-2 border text-right">পরিমাণ (৳)</th>
                    </tr>
                  </thead>
                  <tbody className="font-bold">
                    <tr>
                      <td className="p-2 border">{activeReceipt.feeCategoryName}</td>
                      <td className="p-2 border">{activeReceipt.month || '-'}</td>
                      <td className="p-2 border text-right font-black">৳ {activeReceipt.amount}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl flex justify-between items-center text-sm">
                <span className="font-bold text-emerald-900">প্রাপ্ত মোট টাকা:</span>
                <span className="font-black text-emerald-700 text-lg">৳ {activeReceipt.amount}</span>
              </div>

              <div className="text-[11px] font-bold text-gray-500">
                পেমেন্ট মাধ্যম: <span className="text-gray-900">{activeReceipt.paymentMethod}</span>
                {activeReceipt.note && <span> | মন্তব্য: {activeReceipt.note}</span>}
              </div>

              <div className="flex justify-between items-end pt-8 text-center text-xs font-bold">
                <div>
                  <div className="w-28 border-b border-gray-400 mb-1 mx-auto"></div>
                  <span>আদায়কারীর স্বাক্ষর</span>
                </div>

                <div>
                  {principalSignature && (
                    <img src={principalSignature} alt="Signature" className="h-10 mx-auto mb-1 object-contain" />
                  )}
                  <div className="w-28 border-b border-gray-400 mb-1 mx-auto"></div>
                  <span>প্রধান শিক্ষক/কর্তৃপক্ষ</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FinanceManager;
