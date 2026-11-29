// ─── Timetable Master Data & Types ─────────────────────────────────────

export type PeriodSlot = {
  id: string;
  numeral: string; // e.g. "I", "II", "VI"
  time: string;    // e.g. "8:00 - 8:40"
};

export type TimetableCellData = {
  subject: string;
  shortSubject: string;
  teacher: string;
  room: string;
  color: string;
  badgeBg: string;
  badgeFg: string;
  note?: string;
};

export type TeacherCellData = {
  className: string;   // e.g. "10-A", "12-B", "Staff"
  fullClass: string;   // e.g. "Grade 10 - Section A"
  subject: string;     // e.g. "Mathematics", "Free Prep"
  shortSubject: string; // e.g. "MATH", "PREP"
  room: string;        // e.g. "Room 204", "Cabin 3"
  totalStudents: number;
  badgeBg: string;
  badgeFg: string;
  note?: string;
};

export type ClassOption = {
  id: string;
  label: string;
  section: string;
  classTeacher: string;
  room: string;
};

export type TeacherOption = {
  id: string;
  name: string;
  subject: string;
  shortSubject: string;
  department: string;
  cabin: string;
  initials: string;
  avatarBg: string;
};

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Section 1 Periods (Lectures I to V - Morning Session)
export const SECTION_1_PERIODS: PeriodSlot[] = [
  { id: 'p1', numeral: 'I',   time: '8:00 - 8:40' },
  { id: 'p2', numeral: 'II',  time: '8:40 - 9:20' },
  { id: 'p3', numeral: 'III', time: '9:20 - 10:00' },
  { id: 'p4', numeral: 'IV',  time: '10:00 - 10:40' },
  { id: 'p5', numeral: 'V',   time: '10:40 - 11:20' },
];

// Section 2 Periods (Lectures VI to X - Afternoon Session)
export const SECTION_2_PERIODS: PeriodSlot[] = [
  { id: 'p6',  numeral: 'VI',   time: '11:50 - 12:30' },
  { id: 'p7',  numeral: 'VII',  time: '12:30 - 1:10' },
  { id: 'p8',  numeral: 'VIII', time: '1:10 - 1:50' },
  { id: 'p9',  numeral: 'IX',   time: '1:50 - 2:30' },
  { id: 'p10', numeral: 'X',    time: '2:30 - 3:10' },
];

export const ALL_PERIODS: PeriodSlot[] = [
  ...SECTION_1_PERIODS,
  ...SECTION_2_PERIODS,
];

// ─── Class Options List ──────────────────────────────────────────────
export const CLASS_OPTIONS: ClassOption[] = [
  { id: '10-A', label: 'Class 10', section: 'Sec A', classTeacher: 'Mrs. Roberts', room: 'Room 204' },
  { id: '10-B', label: 'Class 10', section: 'Sec B', classTeacher: 'Mr. Kapoor', room: 'Room 205' },
  { id: '9-A',  label: 'Class 9',  section: 'Sec A', classTeacher: 'Dr. Ramesh Kumar', room: 'Room 108' },
  { id: '8-C',  label: 'Class 8',  section: 'Sec C', classTeacher: 'Ms. Iyer', room: 'Room 201' },
  { id: '11-A', label: 'Class 11', section: 'Sec A', classTeacher: 'Mrs. Priya Sharma', room: 'Room 302' },
  { id: '12-B', label: 'Class 12', section: 'Sec B', classTeacher: 'Dr. S. Mehta', room: 'Lab 2' },
];

// ─── Teachers Options List (Searchable) ──────────────────────────────
export const TEACHER_OPTIONS: TeacherOption[] = [
  { id: 't-priya',   name: 'Mrs. Priya Sharma', subject: 'Mathematics & Commerce', shortSubject: 'MATH', department: 'Commerce & Math',   cabin: 'Cabin 3',      initials: 'PS', avatarBg: '#7C3AED' },
  { id: 't-kapoor',  name: 'Mr. Kapoor',        subject: 'Mathematics',           shortSubject: 'MATH', department: 'Mathematics',       cabin: 'Room 204',     initials: 'MK', avatarBg: '#1E293B' },
  { id: 't-ramesh',  name: 'Dr. Ramesh Kumar',  subject: 'Physics & Biology',     shortSubject: 'PHYS', department: 'Science Dept',      cabin: 'Lab 3',        initials: 'RK', avatarBg: '#0284C7' },
  { id: 't-roberts', name: 'Mrs. Roberts',      subject: 'English Literature',    shortSubject: 'ENG',  department: 'Languages Dept',    cabin: 'Room 108',     initials: 'ER', avatarBg: '#E11D48' },
  { id: 't-mehta',   name: 'Dr. S. Mehta',      subject: 'Chemistry',             shortSubject: 'CHEM', department: 'Science Dept',      cabin: 'Lab 1',        initials: 'SM', avatarBg: '#0D9488' },
  { id: 't-anand',   name: 'Mr. V. Anand',      subject: 'Computer Science',      shortSubject: 'C.S.', department: 'IT Department',     cabin: 'Comp Lab',     initials: 'VA', avatarBg: '#2563EB' },
  { id: 't-iyer',    name: 'Ms. Iyer',          subject: 'Social Studies',        shortSubject: 'S.S.', department: 'Humanities Dept',   cabin: 'Room 201',     initials: 'AI', avatarBg: '#8B5CF6' },
  { id: 't-sharma',  name: 'Mrs. Sharma',       subject: 'Hindi & Sanskrit',      shortSubject: 'HIN',  department: 'Languages Dept',    cabin: 'Room 104',     initials: 'SS', avatarBg: '#B45309' },
  { id: 't-davis',   name: 'Coach Davis',       subject: 'Physical Education',    shortSubject: 'P.E.', department: 'Sports & Fitness',  cabin: 'Ground Office',initials: 'CD', avatarBg: '#EA580C' },
  { id: 't-jenkins', name: 'Mr. Jenkins',       subject: 'Art & Craft',           shortSubject: 'ART',  department: 'Fine Arts Dept',    cabin: 'Art Studio',   initials: 'JJ', avatarBg: '#DB2777' },
  { id: 't-menon',   name: 'Mrs. Menon',        subject: 'Environmental Studies', shortSubject: 'E.V.S.',department: 'Science Dept',    cabin: 'Room 202',     initials: 'KM', avatarBg: '#059669' },
];

// ─── Class 10-A Timetable Matrix ─────────────────────────────────────
const TIMETABLE_10A: Record<string, Record<string, TimetableCellData>> = {
  Mon: {
    p1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor', room: 'Room 204', color: '#1E293B', badgeBg: '#F1F5F9', badgeFg: '#0F172A', note: 'Bring scientific calculator for trigonometry' },
    p2: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Dr. Ramesh Kumar', room: 'Lab 3', color: '#0284C7', badgeBg: '#E0F2FE', badgeFg: '#0369A1', note: 'Optics experiment preparation' },
    p3: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts', room: 'Room 108', color: '#E11D48', badgeBg: '#FFE4E6', badgeFg: '#BE123C', note: 'Chapter 5 essay discussion' },
    p4: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta', room: 'Lab 1', color: '#0D9488', badgeBg: '#CCFBF1', badgeFg: '#0F766E', note: 'Periodic table classification test' },
    p5: { subject: 'Physical Ed.', shortSubject: 'P.E.', teacher: 'Coach Davis', room: 'Ground', color: '#EA580C', badgeBg: '#FFEDD5', badgeFg: '#C2410C', note: 'Basketball practice & athletic drills' },
    p6: { subject: 'Computer Sci.', shortSubject: 'C.S.', teacher: 'Mr. V. Anand', room: 'Comp Lab', color: '#2563EB', badgeBg: '#DBEAFE', badgeFg: '#1D4ED8', note: 'Java arrays & logic loops lab' },
    p7: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Ms. Iyer', room: 'Room 201', color: '#7C3AED', badgeBg: '#EDE9FE', badgeFg: '#6D28D9', note: 'Indian Constitution & Rights' },
    p8: { subject: 'Biology', shortSubject: 'BIO', teacher: 'Dr. Ramesh Kumar', room: 'Lab 2', color: '#15803D', badgeBg: '#DCFCE7', badgeFg: '#15803D', note: 'Plant cell mitosis slides review' },
    p9: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Mrs. Sharma', room: 'Room 104', color: '#B45309', badgeBg: '#FEF3C7', badgeFg: '#B45309', note: 'Kavita path recitation' },
    p10: { subject: 'Library / Self', shortSubject: 'LIB', teacher: 'Mrs. Roberts', room: 'Central Lib', color: '#64748B', badgeBg: '#F1F5F9', badgeFg: '#475569', note: 'Reference books reading hour' },
  },
  Tue: {
    p1: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Dr. Ramesh Kumar', room: 'Lab 3', color: '#0284C7', badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p2: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor', room: 'Room 204', color: '#1E293B', badgeBg: '#F1F5F9', badgeFg: '#0F172A' },
    p3: { subject: 'Computer Sci.', shortSubject: 'C.S.', teacher: 'Mr. V. Anand', room: 'Comp Lab', color: '#2563EB', badgeBg: '#DBEAFE', badgeFg: '#1D4ED8' },
    p4: { subject: 'Biology', shortSubject: 'BIO', teacher: 'Dr. Ramesh Kumar', room: 'Lab 2', color: '#15803D', badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p5: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Mrs. Sharma', room: 'Room 104', color: '#B45309', badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p6: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts', room: 'Room 108', color: '#E11D48', badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p7: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta', room: 'Lab 1', color: '#0D9488', badgeBg: '#CCFBF1', badgeFg: '#0F766E' },
    p8: { subject: 'Environmental', shortSubject: 'E.V.S.', teacher: 'Mrs. Menon', room: 'Room 202', color: '#0F766E', badgeBg: '#E6FFFA', badgeFg: '#0D9488' },
    p9: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor', room: 'Room 204', color: '#1E293B', badgeBg: '#F1F5F9', badgeFg: '#0F172A' },
    p10: { subject: 'Art & Craft', shortSubject: 'ART', teacher: 'Mr. Jenkins', room: 'Art Studio', color: '#AD2274', badgeBg: '#FCE7F3', badgeFg: '#BE185D' },
  },
  Wed: {
    p1: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta', room: 'Lab 1', color: '#0D9488', badgeBg: '#CCFBF1', badgeFg: '#0F766E' },
    p2: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts', room: 'Room 108', color: '#E11D48', badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p3: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor', room: 'Room 204', color: '#1E293B', badgeBg: '#F1F5F9', badgeFg: '#0F172A' },
    p4: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Ms. Iyer', room: 'Room 201', color: '#7C3AED', badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p5: { subject: 'Art & Craft', shortSubject: 'ART', teacher: 'Mr. Jenkins', room: 'Art Studio', color: '#AD2274', badgeBg: '#FCE7F3', badgeFg: '#BE185D' },
    p6: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Dr. Ramesh Kumar', room: 'Lab 3', color: '#0284C7', badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p7: { subject: 'Biology', shortSubject: 'BIO', teacher: 'Dr. Ramesh Kumar', room: 'Lab 2', color: '#15803D', badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p8: { subject: 'Physical Ed.', shortSubject: 'P.E.', teacher: 'Coach Davis', room: 'Ground', color: '#EA580C', badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
    p9: { subject: 'Computer Sci.', shortSubject: 'C.S.', teacher: 'Mr. V. Anand', room: 'Comp Lab', color: '#2563EB', badgeBg: '#DBEAFE', badgeFg: '#1D4ED8' },
    p10: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Mrs. Sharma', room: 'Room 104', color: '#B45309', badgeBg: '#FEF3C7', badgeFg: '#B45309' },
  },
  Thu: {
    p1: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts', room: 'Room 108', color: '#E11D48', badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p2: { subject: 'Environmental', shortSubject: 'E.V.S.', teacher: 'Mrs. Menon', room: 'Room 202', color: '#0F766E', badgeBg: '#E6FFFA', badgeFg: '#0D9488' },
    p3: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Dr. Ramesh Kumar', room: 'Lab 3', color: '#0284C7', badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p4: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor', room: 'Room 204', color: '#1E293B', badgeBg: '#F1F5F9', badgeFg: '#0F172A' },
    p5: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Ms. Iyer', room: 'Room 201', color: '#7C3AED', badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p6: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta', room: 'Lab 1', color: '#0D9488', badgeBg: '#CCFBF1', badgeFg: '#0F766E' },
    p7: { subject: 'Computer Sci.', shortSubject: 'C.S.', teacher: 'Mr. V. Anand', room: 'Comp Lab', color: '#2563EB', badgeBg: '#DBEAFE', badgeFg: '#1D4ED8' },
    p8: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Mrs. Sharma', room: 'Room 104', color: '#B45309', badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p9: { subject: 'Biology', shortSubject: 'BIO', teacher: 'Dr. Ramesh Kumar', room: 'Lab 2', color: '#15803D', badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p10: { subject: 'Physical Ed.', shortSubject: 'P.E.', teacher: 'Coach Davis', room: 'Ground', color: '#EA580C', badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
  },
  Fri: {
    p1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor', room: 'Room 204', color: '#1E293B', badgeBg: '#F1F5F9', badgeFg: '#0F172A' },
    p2: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta', room: 'Lab 1', color: '#0D9488', badgeBg: '#CCFBF1', badgeFg: '#0F766E' },
    p3: { subject: 'Biology', shortSubject: 'BIO', teacher: 'Dr. Ramesh Kumar', room: 'Lab 2', color: '#15803D', badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p4: { subject: 'Physical Ed.', shortSubject: 'P.E.', teacher: 'Coach Davis', room: 'Ground', color: '#EA580C', badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
    p5: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Ms. Iyer', room: 'Room 201', color: '#7C3AED', badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p6: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts', room: 'Room 108', color: '#E11D48', badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p7: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Dr. Ramesh Kumar', room: 'Lab 3', color: '#0284C7', badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p8: { subject: 'Art & Craft', shortSubject: 'ART', teacher: 'Mr. Jenkins', room: 'Art Studio', color: '#AD2274', badgeBg: '#FCE7F3', badgeFg: '#BE185D' },
    p9: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Mrs. Sharma', room: 'Room 104', color: '#B45309', badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p10: { subject: 'Library / Self', shortSubject: 'LIB', teacher: 'Mrs. Roberts', room: 'Central Lib', color: '#64748B', badgeBg: '#F1F5F9', badgeFg: '#475569' },
  },
  Sat: {
    p1: { subject: 'Computer Sci.', shortSubject: 'C.S.', teacher: 'Mr. V. Anand', room: 'Comp Lab', color: '#2563EB', badgeBg: '#DBEAFE', badgeFg: '#1D4ED8' },
    p2: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor', room: 'Room 204', color: '#1E293B', badgeBg: '#F1F5F9', badgeFg: '#0F172A' },
    p3: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Mrs. Sharma', room: 'Room 104', color: '#B45309', badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p4: { subject: 'Library / Self', shortSubject: 'LIB', teacher: 'Mrs. Roberts', room: 'Central Lib', color: '#64748B', badgeBg: '#F1F5F9', badgeFg: '#475569' },
    p5: { subject: 'General Sci.', shortSubject: 'SCI', teacher: 'Dr. Ramesh Kumar', room: 'Lab 3', color: '#16A34A', badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p6: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Ms. Iyer', room: 'Room 201', color: '#7C3AED', badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p7: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts', room: 'Room 108', color: '#E11D48', badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p8: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Dr. Ramesh Kumar', room: 'Lab 3', color: '#0284C7', badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p9: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta', room: 'Lab 1', color: '#0D9488', badgeBg: '#CCFBF1', badgeFg: '#0F766E' },
    p10: { subject: 'Club Activity', shortSubject: 'CLUB', teacher: 'Coach Davis', room: 'Auditorium', color: '#AD2274', badgeBg: '#FCE7F3', badgeFg: '#BE185D' },
  },
};

// ─── Function to get Timetable for any Class ─────────────────────────
export function getClassTimetable(classId: string): Record<string, Record<string, TimetableCellData>> {
  // If 10-A, return primary 10-A matrix
  if (classId === '10-A') {
    return TIMETABLE_10A;
  }

  // Generate consistent matrix for other classes (10-B, 9-A, 8-C, 11-A, 12-B)
  const shift = classId === '10-B' ? 1 : classId === '9-A' ? 2 : classId === '8-C' ? 3 : classId === '11-A' ? 4 : 5;
  const result: Record<string, Record<string, TimetableCellData>> = {};

  DAYS.forEach((day, dayIndex) => {
    result[day] = {};
    ALL_PERIODS.forEach((period, periodIndex) => {
      const sourcePeriodIndex = (periodIndex + shift + dayIndex) % 10;
      const sourcePeriodId = ALL_PERIODS[sourcePeriodIndex].id;
      const baseCell = TIMETABLE_10A[day][sourcePeriodId];

      result[day][period.id] = {
        ...baseCell,
        room: classId.startsWith('11') ? 'Room 302' : classId.startsWith('12') ? 'Lab 2' : classId.startsWith('9') ? 'Room 108' : classId.startsWith('8') ? 'Room 201' : 'Room 205',
      };
    });
  });

  return result;
}

// ─── Mrs. Priya Sharma Master Timetable Matrix ───────────────────────
export const PRIYA_TIMETABLE_DATA: Record<string, Record<string, TeacherCellData>> = {
  Mon: {
    p1: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-204', totalStudents: 36, badgeBg: '#E0F2FE', badgeFg: '#0369A1', note: 'Calculus and coordinate geometry exercises' },
    p2: { className: '12-B', fullClass: 'Grade 12 - Section B', subject: 'Physics Lab', shortSubject: 'PHYS', room: 'Lab 2', totalStudents: 28, badgeBg: '#DCFCE7', badgeFg: '#15803D', note: 'Optics and refraction experiment setup' },
    p3: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Commerce', shortSubject: 'COMM', room: 'R-204', totalStudents: 36, badgeBg: '#FEF3C7', badgeFg: '#B45309', note: 'Business transactions and ledger bookkeeping' },
    p4: { className: 'Staff', fullClass: 'Staff Room / Prep', subject: 'Free Prep', shortSubject: 'PREP', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B', note: 'Lesson planning & student homework checking' },
    p5: { className: '9-C', fullClass: 'Grade 9 - Section C', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-108', totalStudents: 40, badgeBg: '#E0F2FE', badgeFg: '#0369A1', note: 'Algebraic polynomials & factoring theorem' },
    p6: { className: '10-B', fullClass: 'Grade 10 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'R-205', totalStudents: 34, badgeBg: '#EDE9FE', badgeFg: '#6D28D9', note: 'Electromagnetism and Ohm’s law principles' },
    p7: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Accountancy', shortSubject: 'ACCT', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C', note: 'Balance sheet reconciliation & ledger posting' },
    p8: { className: 'Staff', fullClass: 'Staff Room / Mentoring', subject: 'Office Hours', shortSubject: 'OFFC', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B', note: 'Student queries and parent communication window' },
    p9: { className: '12-A', fullClass: 'Grade 12 - Section A', subject: 'Economics', shortSubject: 'ECON', room: 'R-305', totalStudents: 35, badgeBg: '#FFEDD5', badgeFg: '#C2410C', note: 'Macroeconomics & National income accounting' },
    p10: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Remedial', shortSubject: 'REMD', room: 'R-204', totalStudents: 15, badgeBg: '#F3E8FF', badgeFg: '#7C3AED', note: 'Doubt clearing session for upcoming board tests' },
  },
  Tue: {
    p1: { className: '12-B', fullClass: 'Grade 12 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'Lab 2', totalStudents: 28, badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p2: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-204', totalStudents: 36, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p3: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Accountancy', shortSubject: 'ACCT', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p4: { className: '9-C', fullClass: 'Grade 9 - Section C', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-108', totalStudents: 40, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p5: { className: 'Staff', fullClass: 'Staff Room / Prep', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p6: { className: '10-B', fullClass: 'Grade 10 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'R-205', totalStudents: 34, badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p7: { className: '12-A', fullClass: 'Grade 12 - Section A', subject: 'Business St.', shortSubject: 'BST', room: 'R-305', totalStudents: 35, badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
    p8: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Commerce', shortSubject: 'COMM', room: 'R-204', totalStudents: 36, badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p9: { className: 'Staff', fullClass: 'Faculty Meeting', subject: 'Dept Meet', shortSubject: 'MEET', room: 'Conf Rm', totalStudents: 0, badgeBg: '#E2E8F0', badgeFg: '#334155' },
    p10: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Economics', shortSubject: 'ECON', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
  },
  Wed: {
    p1: { className: '9-C', fullClass: 'Grade 9 - Section C', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-108', totalStudents: 40, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p2: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-204', totalStudents: 36, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p3: { className: '10-B', fullClass: 'Grade 10 - Section B', subject: 'Physics Lab', shortSubject: 'PHYS', room: 'Lab 3', totalStudents: 34, badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p4: { className: '12-A', fullClass: 'Grade 12 - Section A', subject: 'Accountancy', shortSubject: 'ACCT', room: 'R-305', totalStudents: 35, badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
    p5: { className: 'Staff', fullClass: 'Staff Room / Prep', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p6: { className: '12-B', fullClass: 'Grade 12 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'Lab 2', totalStudents: 28, badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p7: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Commerce', shortSubject: 'COMM', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p8: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Assembly', shortSubject: 'ASSM', room: 'R-204', totalStudents: 36, badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p9: { className: '9-C', fullClass: 'Grade 9 - Section C', subject: 'Problem Solve', shortSubject: 'PRBL', room: 'R-108', totalStudents: 40, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p10: { className: 'Staff', fullClass: 'Evaluation Room', subject: 'Paper Check', shortSubject: 'EVAL', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
  },
  Thu: {
    p1: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-204', totalStudents: 36, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p2: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Economics', shortSubject: 'ECON', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p3: { className: '12-B', fullClass: 'Grade 12 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'Lab 2', totalStudents: 28, badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p4: { className: '10-B', fullClass: 'Grade 10 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'R-205', totalStudents: 34, badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p5: { className: 'Staff', fullClass: 'Staff Room / Prep', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p6: { className: '9-C', fullClass: 'Grade 9 - Section C', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-108', totalStudents: 40, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p7: { className: '12-A', fullClass: 'Grade 12 - Section A', subject: 'Business St.', shortSubject: 'BST', room: 'R-305', totalStudents: 35, badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
    p8: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Commerce', shortSubject: 'COMM', room: 'R-204', totalStudents: 36, badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p9: { className: 'Staff', fullClass: 'Staff Room / Prep', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p10: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Accountancy', shortSubject: 'ACCT', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
  },
  Fri: {
    p1: { className: '12-A', fullClass: 'Grade 12 - Section A', subject: 'Accountancy', shortSubject: 'ACCT', room: 'R-305', totalStudents: 35, badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
    p2: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-204', totalStudents: 36, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p3: { className: '9-C', fullClass: 'Grade 9 - Section C', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-108', totalStudents: 40, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p4: { className: '12-B', fullClass: 'Grade 12 - Section B', subject: 'Physics Lab', shortSubject: 'PHYS', room: 'Lab 2', totalStudents: 28, badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p5: { className: 'Staff', fullClass: 'Staff Room / Prep', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p6: { className: '10-B', fullClass: 'Grade 10 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'R-205', totalStudents: 34, badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p7: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Economics', shortSubject: 'ECON', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p8: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Commerce', shortSubject: 'COMM', room: 'R-204', totalStudents: 36, badgeBg: '#FEF3C7', badgeFg: '#B45309' },
    p9: { className: 'Staff', fullClass: 'Activity Hour', subject: 'Club Mentor', shortSubject: 'CLUB', room: 'Auditorium', totalStudents: 45, badgeBg: '#F3E8FF', badgeFg: '#7C3AED' },
    p10: { className: 'Staff', fullClass: 'Weekly Wrap', subject: 'Staff Wrap', shortSubject: 'WRAP', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
  },
  Sat: {
    p1: { className: '10-A', fullClass: 'Grade 10 - Section A', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-204', totalStudents: 36, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p2: { className: '11-A', fullClass: 'Grade 11 - Section A', subject: 'Accountancy', shortSubject: 'ACCT', room: 'R-302', totalStudents: 32, badgeBg: '#FFE4E6', badgeFg: '#BE123C' },
    p3: { className: '12-B', fullClass: 'Grade 12 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'Lab 2', totalStudents: 28, badgeBg: '#DCFCE7', badgeFg: '#15803D' },
    p4: { className: '9-C', fullClass: 'Grade 9 - Section C', subject: 'Mathematics', shortSubject: 'MATH', room: 'R-108', totalStudents: 40, badgeBg: '#E0F2FE', badgeFg: '#0369A1' },
    p5: { className: '10-B', fullClass: 'Grade 10 - Section B', subject: 'Physics', shortSubject: 'PHYS', room: 'R-205', totalStudents: 34, badgeBg: '#EDE9FE', badgeFg: '#6D28D9' },
    p6: { className: 'Staff', fullClass: 'PTA / Parent Desk', subject: 'Parent Meet', shortSubject: 'PTA', room: 'Main Hall', totalStudents: 0, badgeBg: '#FFEDD5', badgeFg: '#C2410C' },
    p7: { className: 'Staff', fullClass: 'Weekend Planning', subject: 'Planning', shortSubject: 'PLAN', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p8: { className: 'Staff', fullClass: 'Free Period', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p9: { className: 'Staff', fullClass: 'Free Period', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
    p10: { className: 'Staff', fullClass: 'Free Period', subject: 'Free Period', shortSubject: 'FREE', room: 'Cabin 3', totalStudents: 0, badgeBg: '#F1F5F9', badgeFg: '#64748B' },
  },
};

// ─── Function to get Timetable for any Teacher ───────────────────────
export function getTeacherTimetable(teacher: TeacherOption): Record<string, Record<string, TeacherCellData>> {
  if (teacher.id === 't-priya') {
    return PRIYA_TIMETABLE_DATA;
  }

  // Pre-seed realistic schedules tailored to the selected teacher's subject & room
  const result: Record<string, Record<string, TeacherCellData>> = {};
  const teachingClasses = ['10-A', '10-B', '9-A', '11-A', '12-B', '8-C'];

  // Color tokens mapped by subject
  const getSubjectColors = (subj: string) => {
    if (subj.includes('Math')) return { badgeBg: '#E0F2FE', badgeFg: '#0369A1' };
    if (subj.includes('Phys')) return { badgeBg: '#EDE9FE', badgeFg: '#6D28D9' };
    if (subj.includes('Bio') || subj.includes('Sci')) return { badgeBg: '#DCFCE7', badgeFg: '#15803D' };
    if (subj.includes('Chem')) return { badgeBg: '#CCFBF1', badgeFg: '#0F766E' };
    if (subj.includes('Eng')) return { badgeBg: '#FFE4E6', badgeFg: '#BE123C' };
    if (subj.includes('Comp')) return { badgeBg: '#DBEAFE', badgeFg: '#1D4ED8' };
    if (subj.includes('Social') || subj.includes('Hist')) return { badgeBg: '#EDE9FE', badgeFg: '#7C3AED' };
    if (subj.includes('Hindi')) return { badgeBg: '#FEF3C7', badgeFg: '#B45309' };
    if (subj.includes('Sport') || subj.includes('Phys. Ed')) return { badgeBg: '#FFEDD5', badgeFg: '#C2410C' };
    if (subj.includes('Art')) return { badgeBg: '#FCE7F3', badgeFg: '#BE185D' };
    return { badgeBg: '#E6FFFA', badgeFg: '#0D9488' };
  };

  const colors = getSubjectColors(teacher.subject);

  DAYS.forEach((day, dayIndex) => {
    result[day] = {};

    ALL_PERIODS.forEach((period, periodIndex) => {
      // Create a balanced pattern of ~6 teaching lectures and ~4 free/prep periods
      const isFreePeriod = (periodIndex + dayIndex) % 3 === 0;

      if (isFreePeriod) {
        const freeType = periodIndex === 3 ? 'Free Prep' : periodIndex === 7 ? 'Office Hours' : 'Staff Room';
        result[day][period.id] = {
          className: 'Staff',
          fullClass: `${freeType} / Mentoring`,
          subject: freeType,
          shortSubject: 'FREE',
          room: teacher.cabin,
          totalStudents: 0,
          badgeBg: '#F1F5F9',
          badgeFg: '#64748B',
          note: `Staff hours in ${teacher.cabin}`,
        };
      } else {
        const classTarget = teachingClasses[(periodIndex + dayIndex) % teachingClasses.length];
        result[day][period.id] = {
          className: classTarget,
          fullClass: `Grade ${classTarget.replace('-', ' - Section ')}`,
          subject: teacher.subject.split('&')[0].trim(),
          shortSubject: teacher.shortSubject,
          room: teacher.cabin.startsWith('Lab') || teacher.cabin.startsWith('Comp') || teacher.cabin.startsWith('Art') ? teacher.cabin : `Room ${200 + ((periodIndex + dayIndex) % 8)}`,
          totalStudents: 32 + ((periodIndex * 3) % 10),
          badgeBg: colors.badgeBg,
          badgeFg: colors.badgeFg,
          note: `Scheduled session for ${classTarget} with ${teacher.name}`,
        };
      }
    });
  });

  return result;
}

