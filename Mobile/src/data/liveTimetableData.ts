// Live Timetable Data & Schedule Timelines
// Aligned with "Timetable Frame & Bell Schedule Setup" from prototype

export interface TimelinePeriod {
  id: string;
  periodNumber: number;
  label: string;      // e.g. "P1", "P2", "Recess"
  startTime: string;  // e.g. "08:30"
  endTime: string;    // e.g. "09:15"
  type: 'regular' | 'break';
}

export interface TimelineSetup {
  id: string;
  name: string;
  shortName: string;
  badge: string;
  description: string;
  targetWings: string[];
  periods: TimelinePeriod[];
}

export interface ClassPeriodAssignment {
  subject: string;
  shortSubject?: string;
  teacher: string;
  isBreak?: boolean;
  notes?: string;
}

export interface LiveClassItem {
  id: string;
  grade: string;
  section: string;
  fullName: string;
  shortCode: string;
  wing: string;
  room: string;
  timelineId: string;
  classTeacher: string;
  // Indexed by period slot index (0, 1, 2, ...)
  schedule: Record<number, ClassPeriodAssignment>;
}

// ─── 1. Multiple Timelines (Bell Schedules) ───────────────────────────
export const TIMELINE_SETUPS: TimelineSetup[] = [
  {
    id: 'timeline-general',
    name: 'General / Secondary Schedule',
    shortName: 'General (6–10)',
    badge: 'Grades 6–10',
    description: 'Standard 8-period academic day for Middle and Secondary Wings',
    targetWings: ['Secondary Wing', 'Middle Wing'],
    periods: [
      { id: 'gen-p1', periodNumber: 1, label: 'P1', startTime: '08:30', endTime: '09:15', type: 'regular' },
      { id: 'gen-p2', periodNumber: 2, label: 'P2', startTime: '09:15', endTime: '10:00', type: 'regular' },
      { id: 'gen-p3', periodNumber: 3, label: 'P3', startTime: '10:00', endTime: '10:45', type: 'regular' },
      { id: 'gen-p4', periodNumber: 4, label: 'P4', startTime: '10:45', endTime: '11:30', type: 'regular' },
      { id: 'gen-break', periodNumber: 0, label: 'Recess', startTime: '11:30', endTime: '11:45', type: 'break' },
      { id: 'gen-p5', periodNumber: 5, label: 'P5', startTime: '11:45', endTime: '12:30', type: 'regular' },
      { id: 'gen-p6', periodNumber: 6, label: 'P6', startTime: '12:30', endTime: '01:15', type: 'regular' },
      { id: 'gen-p7', periodNumber: 7, label: 'P7', startTime: '01:15', endTime: '02:00', type: 'regular' },
      { id: 'gen-p8', periodNumber: 8, label: 'P8', startTime: '02:00', endTime: '02:45', type: 'regular' },
    ],
  },
  {
    id: 'timeline-senior',
    name: 'Senior Secondary Schedule',
    shortName: 'Senior Sec (11–12)',
    badge: 'Grades 11–12',
    description: 'Extended 50-min lecture blocks for Science, Commerce & Humanities',
    targetWings: ['Senior Secondary'],
    periods: [
      { id: 'sen-p1', periodNumber: 1, label: 'P1', startTime: '08:00', endTime: '08:50', type: 'regular' },
      { id: 'sen-p2', periodNumber: 2, label: 'P2', startTime: '08:50', endTime: '09:40', type: 'regular' },
      { id: 'sen-p3', periodNumber: 3, label: 'P3', startTime: '09:40', endTime: '10:30', type: 'regular' },
      { id: 'sen-break', periodNumber: 0, label: 'Morning Tea', startTime: '10:30', endTime: '10:50', type: 'break' },
      { id: 'sen-p4', periodNumber: 4, label: 'P4', startTime: '10:50', endTime: '11:40', type: 'regular' },
      { id: 'sen-p5', periodNumber: 5, label: 'P5', startTime: '11:40', endTime: '12:30', type: 'regular' },
      { id: 'sen-p6', periodNumber: 6, label: 'P6', startTime: '12:30', endTime: '01:20', type: 'regular' },
      { id: 'sen-p7', periodNumber: 7, label: 'P7', startTime: '01:20', endTime: '02:10', type: 'regular' },
    ],
  },
  {
    id: 'timeline-junior',
    name: 'Junior Wing Schedule',
    shortName: 'Junior (Nur–5)',
    badge: 'Pre-Primary & Primary',
    description: 'Shorter 35-min slots with staggered fruit and lunch breaks',
    targetWings: ['Pre-Primary Wing', 'Primary Wing'],
    periods: [
      { id: 'jun-p1', periodNumber: 1, label: 'P1', startTime: '09:00', endTime: '09:35', type: 'regular' },
      { id: 'jun-p2', periodNumber: 2, label: 'P2', startTime: '09:35', endTime: '10:10', type: 'regular' },
      { id: 'jun-b1', periodNumber: 0, label: 'Fruit Break', startTime: '10:10', endTime: '10:30', type: 'break' },
      { id: 'jun-p3', periodNumber: 3, label: 'P3', startTime: '10:30', endTime: '11:05', type: 'regular' },
      { id: 'jun-p4', periodNumber: 4, label: 'P4', startTime: '11:05', endTime: '11:40', type: 'regular' },
      { id: 'jun-b2', periodNumber: 0, label: 'Lunch Break', startTime: '11:40', endTime: '12:15', type: 'break' },
      { id: 'jun-p5', periodNumber: 5, label: 'P5', startTime: '12:15', endTime: '12:50', type: 'regular' },
      { id: 'jun-p6', periodNumber: 6, label: 'P6', startTime: '12:50', endTime: '01:25', type: 'regular' },
    ],
  },
];

// ─── 2. Wing Filter Options ───────────────────────────────────────────
export interface WingOption {
  id: string;
  label: string;
  count: number;
}

export const WING_OPTIONS: WingOption[] = [
  { id: 'all', label: 'All Classes', count: 36 },
  { id: 'Secondary Wing', label: 'Secondary Wing', count: 6 },
  { id: 'Senior Secondary', label: 'Senior Secondary', count: 5 },
  { id: 'Middle Wing', label: 'Middle Wing', count: 9 },
  { id: 'Primary Wing', label: 'Primary Wing', count: 10 },
  { id: 'Pre-Primary Wing', label: 'Pre-Primary Wing', count: 6 },
];

// ─── 3. All 36 School Classes & Timetable Matrix ──────────────────────
export const ALL_CLASSES_DATA: LiveClassItem[] = [
  // ── Secondary Wing (Classes 9 & 10) ── Follows timeline-general
  {
    id: 'tt-10a',
    grade: 'Class 10',
    section: 'A',
    fullName: 'Class 10 - Section A',
    shortCode: '10-A',
    wing: 'Secondary Wing',
    room: 'Room 204',
    timelineId: 'timeline-general',
    classTeacher: 'Mrs. Priya Sharma',
    schedule: {
      0: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mrs. Priya Sharma' },
      1: { subject: 'Physics Lab', shortSubject: 'PHYS', teacher: 'Dr. Ramesh Kumar' },
      2: { subject: 'Commerce', shortSubject: 'COMM', teacher: 'Mrs. Priya Sharma' },
      3: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta' },
      6: { subject: 'Computer Sci.', shortSubject: 'C.S.', teacher: 'Mr. V. Anand' },
      7: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Ms. Sunita Verma' },
      8: { subject: 'Remedial Math', shortSubject: 'REMD', teacher: 'Mrs. Priya Sharma' },
    },
  },
  {
    id: 'tt-10b',
    grade: 'Class 10',
    section: 'B',
    fullName: 'Class 10 - Section B',
    shortCode: '10-B',
    wing: 'Secondary Wing',
    room: 'Room 205',
    timelineId: 'timeline-general',
    classTeacher: 'Mr. Kapoor',
    schedule: {
      0: { subject: 'English Lit.', shortSubject: 'ENG', teacher: 'Mrs. Roberts' },
      1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mr. Kapoor' },
      2: { subject: 'Chemistry', shortSubject: 'CHEM', teacher: 'Dr. S. Mehta' },
      3: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Ms. Sunita Verma' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Mrs. Priya Sharma' },
      6: { subject: 'Biology Lab', shortSubject: 'BIO', teacher: 'Dr. Salim Ali' },
      7: { subject: 'Computer Sci.', shortSubject: 'C.S.', teacher: 'Mr. V. Anand' },
      8: { subject: 'Physical Ed.', shortSubject: 'P.E.', teacher: 'Coach Davis' },
    },
  },
  {
    id: 'tt-10c',
    grade: 'Class 10',
    section: 'C',
    fullName: 'Class 10 - Section C',
    shortCode: '10-C',
    wing: 'Secondary Wing',
    room: 'Room 206',
    timelineId: 'timeline-general',
    classTeacher: 'Dr. Homi Bhabha',
    schedule: {
      0: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      1: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      2: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      3: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      6: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      7: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      8: { subject: 'Library', shortSubject: 'LIB', teacher: 'Pooja Roy' },
    },
  },
  {
    id: 'tt-9a',
    grade: 'Class 9',
    section: 'A',
    fullName: 'Class 9 - Section A',
    shortCode: '9-A',
    wing: 'Secondary Wing',
    room: 'Room 106',
    timelineId: 'timeline-general',
    classTeacher: 'Sunita Verma',
    schedule: {
      0: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      1: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      2: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      3: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      6: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      7: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      8: { subject: 'Library', shortSubject: 'LIB', teacher: 'Pooja Roy' },
    },
  },
  {
    id: 'tt-9b',
    grade: 'Class 9',
    section: 'B',
    fullName: 'Class 9 - Section B',
    shortCode: '9-B',
    wing: 'Secondary Wing',
    room: 'Room 107',
    timelineId: 'timeline-general',
    classTeacher: 'Dr. Ramesh Kumar',
    schedule: {
      0: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      1: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      2: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      3: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      6: { subject: 'Library', shortSubject: 'LIB', teacher: 'Pooja Roy' },
      7: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      8: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
    },
  },
  {
    id: 'tt-9c',
    grade: 'Class 9',
    section: 'C',
    fullName: 'Class 9 - Section C',
    shortCode: '9-C',
    wing: 'Secondary Wing',
    room: 'Room 108',
    timelineId: 'timeline-general',
    classTeacher: 'Mrs. Priya Sharma',
    schedule: {
      0: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Mrs. Priya Sharma' },
      2: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      3: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      6: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      7: { subject: 'Library', shortSubject: 'LIB', teacher: 'Pooja Roy' },
      8: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
    },
  },

  // ── Senior Secondary Wing (Classes 11 & 12) ── Follows timeline-senior
  {
    id: 'tt-12a',
    grade: 'Class 12',
    section: 'A',
    fullName: 'Class 12 - A (Science)',
    shortCode: '12-A',
    wing: 'Senior Secondary',
    room: 'Room 305',
    timelineId: 'timeline-senior',
    classTeacher: 'Dr. C. V. Raman',
    schedule: {
      0: { subject: 'Physics Core', shortSubject: 'PHYS', teacher: 'Dr. C. V. Raman' },
      1: { subject: 'Chemistry Lab', shortSubject: 'CHEM', teacher: 'Dr. A. P. J. Kalam' },
      2: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      3: { subject: 'Morning Tea', shortSubject: 'BREAK', teacher: 'Open Cafeteria', isBreak: true },
      4: { subject: 'Biology / CS', shortSubject: 'BIO', teacher: 'Dr. Salim Ali' },
      5: { subject: 'English Core', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      6: { subject: 'Advanced Physics', shortSubject: 'PHYS', teacher: 'Dr. C. V. Raman' },
      7: { subject: 'Self Prep / Doubts', shortSubject: 'PREP', teacher: 'Mrs. Priya Sharma' },
    },
  },
  {
    id: 'tt-12b',
    grade: 'Class 12',
    section: 'B',
    fullName: 'Class 12 - B (Commerce)',
    shortCode: '12-B',
    wing: 'Senior Secondary',
    room: 'Room 306',
    timelineId: 'timeline-senior',
    classTeacher: 'Mr. Alok Verma',
    schedule: {
      0: { subject: 'Accountancy', shortSubject: 'ACCT', teacher: 'Mr. Alok Verma' },
      1: { subject: 'Physics Lab', shortSubject: 'PHYS', teacher: 'Mrs. Priya Sharma' },
      2: { subject: 'Economics', shortSubject: 'ECON', teacher: 'Aditya Patel' },
      3: { subject: 'Morning Tea', shortSubject: 'BREAK', teacher: 'Open Cafeteria', isBreak: true },
      4: { subject: 'Business Studies', shortSubject: 'B.ST', teacher: 'Akash Mehta' },
      5: { subject: 'Applied Math', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      6: { subject: 'English Core', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      7: { subject: 'Project Mentoring', shortSubject: 'PROJ', teacher: 'Mr. Alok Verma' },
    },
  },
  {
    id: 'tt-12c',
    grade: 'Class 12',
    section: 'C',
    fullName: 'Class 12 - C (Humanities)',
    shortCode: '12-C',
    wing: 'Senior Secondary',
    room: 'Room 307',
    timelineId: 'timeline-senior',
    classTeacher: 'Abhishek Rao',
    schedule: {
      0: { subject: 'History', shortSubject: 'HIST', teacher: 'Abhishek Rao' },
      1: { subject: 'Political Science', shortSubject: 'POL', teacher: 'Sunita Verma' },
      2: { subject: 'Geography', shortSubject: 'GEOG', teacher: 'Aftab Ansari' },
      3: { subject: 'Morning Tea', shortSubject: 'BREAK', teacher: 'Open Cafeteria', isBreak: true },
      4: { subject: 'Psychology', shortSubject: 'PSYC', teacher: 'Alka Mishra' },
      5: { subject: 'English Core', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      6: { subject: 'Economics', shortSubject: 'ECON', teacher: 'Aditya Patel' },
      7: { subject: 'Seminar & Debate', shortSubject: 'SEM', teacher: 'Abhishek Rao' },
    },
  },
  {
    id: 'tt-11a',
    grade: 'Class 11',
    section: 'A',
    fullName: 'Class 11 - A (Science)',
    shortCode: '11-A',
    wing: 'Senior Secondary',
    room: 'Room 302',
    timelineId: 'timeline-senior',
    classTeacher: 'Dr. A. P. J. Kalam',
    schedule: {
      0: { subject: 'Chemistry Core', shortSubject: 'CHEM', teacher: 'Dr. A. P. J. Kalam' },
      1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      2: { subject: 'Physics', shortSubject: 'PHYS', teacher: 'Dr. C. V. Raman' },
      3: { subject: 'Morning Tea', shortSubject: 'BREAK', teacher: 'Open Cafeteria', isBreak: true },
      4: { subject: 'English Core', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      5: { subject: 'Accountancy Spec.', shortSubject: 'ACCT', teacher: 'Mrs. Priya Sharma' },
      6: { subject: 'Computer Sci.', shortSubject: 'CS', teacher: 'Satya N.' },
      7: { subject: 'Physical Ed.', shortSubject: 'PE', teacher: 'Major Dhyan' },
    },
  },
  {
    id: 'tt-11b',
    grade: 'Class 11',
    section: 'B',
    fullName: 'Class 11 - B (Commerce)',
    shortCode: '11-B',
    wing: 'Senior Secondary',
    room: 'Room 303',
    timelineId: 'timeline-senior',
    classTeacher: 'Aditya Patel',
    schedule: {
      0: { subject: 'Economics', shortSubject: 'ECON', teacher: 'Aditya Patel' },
      1: { subject: 'Accountancy', shortSubject: 'ACCT', teacher: 'Mr. Alok Verma' },
      2: { subject: 'Business Studies', shortSubject: 'B.ST', teacher: 'Akash Mehta' },
      3: { subject: 'Morning Tea', shortSubject: 'BREAK', teacher: 'Open Cafeteria', isBreak: true },
      4: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      5: { subject: 'English Core', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      6: { subject: 'Informatics Prac.', shortSubject: 'IP', teacher: 'Satya N.' },
      7: { subject: 'Library Research', shortSubject: 'LIB', teacher: 'Pooja Roy' },
    },
  },

  // ── Middle Wing (Classes 6 to 8) ── Follows timeline-general
  {
    id: 'tt-8a',
    grade: 'Class 8',
    section: 'A',
    fullName: 'Class 8 - Section A',
    shortCode: '8-A',
    wing: 'Middle Wing',
    room: 'Room 101',
    timelineId: 'timeline-general',
    classTeacher: 'Dr. R. Ramanujan',
    schedule: {
      0: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      2: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      3: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      6: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      7: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      8: { subject: 'Arts & Craft', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
    },
  },
  {
    id: 'tt-8b',
    grade: 'Class 8',
    section: 'B',
    fullName: 'Class 8 - Section B',
    shortCode: '8-B',
    wing: 'Middle Wing',
    room: 'Room 102',
    timelineId: 'timeline-general',
    classTeacher: 'Amrita Sher-Gil',
    schedule: {
      0: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      1: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      2: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      3: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      6: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      7: { subject: 'Arts', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      8: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
    },
  },
  {
    id: 'tt-8c',
    grade: 'Class 8',
    section: 'C',
    fullName: 'Class 8 - Section C',
    shortCode: '8-C',
    wing: 'Middle Wing',
    room: 'Room 103',
    timelineId: 'timeline-general',
    classTeacher: 'Ms. Iyer',
    schedule: {
      0: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      2: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      3: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Arts', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      6: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      7: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      8: { subject: 'Music', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
    },
  },
  {
    id: 'tt-7a',
    grade: 'Class 7',
    section: 'A',
    fullName: 'Class 7 - Section A',
    shortCode: '7-A',
    wing: 'Middle Wing',
    room: 'Room 201',
    timelineId: 'timeline-general',
    classTeacher: 'Pt. Ravi Shankar',
    schedule: {
      0: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      1: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      2: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      3: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      6: { subject: 'Music', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      7: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      8: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
    },
  },
  {
    id: 'tt-7b',
    grade: 'Class 7',
    section: 'B',
    fullName: 'Class 7 - Section B',
    shortCode: '7-B',
    wing: 'Middle Wing',
    room: 'Room 202',
    timelineId: 'timeline-general',
    classTeacher: 'Satya N.',
    schedule: {
      0: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      2: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      3: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      6: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      7: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      8: { subject: 'Library', shortSubject: 'LIB', teacher: 'Pooja Roy' },
    },
  },
  {
    id: 'tt-7c',
    grade: 'Class 7',
    section: 'C',
    fullName: 'Class 7 - Section C',
    shortCode: '7-C',
    wing: 'Middle Wing',
    room: 'Room 203',
    timelineId: 'timeline-general',
    classTeacher: 'Major Dhyan',
    schedule: {
      0: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      1: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      2: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      3: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      6: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      7: { subject: 'Arts', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      8: { subject: 'Music', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
    },
  },
  {
    id: 'tt-6a',
    grade: 'Class 6',
    section: 'A',
    fullName: 'Class 6 - Section A',
    shortCode: '6-A',
    wing: 'Middle Wing',
    room: 'Room 110',
    timelineId: 'timeline-general',
    classTeacher: 'Rajesh Tiwari',
    schedule: {
      0: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      2: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      3: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      6: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
      7: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      8: { subject: 'Arts', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
    },
  },
  {
    id: 'tt-6b',
    grade: 'Class 6',
    section: 'B',
    fullName: 'Class 6 - Section B',
    shortCode: '6-B',
    wing: 'Middle Wing',
    room: 'Room 111',
    timelineId: 'timeline-general',
    classTeacher: 'Pooja Roy',
    schedule: {
      0: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      2: { subject: 'Library', shortSubject: 'LIB', teacher: 'Pooja Roy' },
      3: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      6: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      7: { subject: 'Music', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      8: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
    },
  },
  {
    id: 'tt-6c',
    grade: 'Class 6',
    section: 'C',
    fullName: 'Class 6 - Section C',
    shortCode: '6-C',
    wing: 'Middle Wing',
    room: 'Room 112',
    timelineId: 'timeline-general',
    classTeacher: 'Manish Kumar',
    schedule: {
      0: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      1: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      2: { subject: 'Social Studies', shortSubject: 'S.S.', teacher: 'Sunita Verma' },
      3: { subject: 'Science', shortSubject: 'SCI', teacher: 'Dr. Homi Bhabha' },
      4: { subject: 'Recess', shortSubject: 'BREAK', teacher: 'Duty: Coach Davis', isBreak: true },
      5: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      6: { subject: 'Sports', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      7: { subject: 'Arts', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      8: { subject: 'Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
    },
  },

  // ── Primary Wing (Classes 1 to 5) ── Follows timeline-junior
  {
    id: 'tt-5a',
    grade: 'Class 5',
    section: 'A',
    fullName: 'Class 5 - Section A',
    shortCode: '5-A',
    wing: 'Primary Wing',
    room: 'Room P-501',
    timelineId: 'timeline-junior',
    classTeacher: 'Mrs. Meera Kapoor',
    schedule: {
      0: { subject: 'English Grammar', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Environmental Studies', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      4: { subject: 'Hindi Storytelling', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Computer Basics', shortSubject: 'COMP', teacher: 'Satya N.' },
      7: { subject: 'Creative Arts', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
    },
  },
  {
    id: 'tt-5b',
    grade: 'Class 5',
    section: 'B',
    fullName: 'Class 5 - Section B',
    shortCode: '5-B',
    wing: 'Primary Wing',
    room: 'Room P-502',
    timelineId: 'timeline-junior',
    classTeacher: 'K. S. Pillai',
    schedule: {
      0: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'Environmental Studies', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'English Reading', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      4: { subject: 'Moral Science', shortSubject: 'MSC', teacher: 'K. S. Pillai' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Music & Singing', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      7: { subject: 'Sports & Games', shortSubject: 'SPT', teacher: 'Major Dhyan' },
    },
  },
  {
    id: 'tt-4a',
    grade: 'Class 4',
    section: 'A',
    fullName: 'Class 4 - Section A',
    shortCode: '4-A',
    wing: 'Primary Wing',
    room: 'Room P-401',
    timelineId: 'timeline-junior',
    classTeacher: 'Manish Kumar',
    schedule: {
      0: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      1: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      4: { subject: 'EVS Nature', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Sports Drill', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      7: { subject: 'Drawing & Painting', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
    },
  },
  {
    id: 'tt-4b',
    grade: 'Class 4',
    section: 'B',
    fullName: 'Class 4 - Section B',
    shortCode: '4-B',
    wing: 'Primary Wing',
    room: 'Room P-402',
    timelineId: 'timeline-junior',
    classTeacher: 'Rajesh Tiwari',
    schedule: {
      0: { subject: 'Hindi', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      1: { subject: 'Mathematics', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'EVS', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      4: { subject: 'English', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Library Time', shortSubject: 'LIB', teacher: 'Pooja Roy' },
      7: { subject: 'Fun Computer', shortSubject: 'COMP', teacher: 'Satya N.' },
    },
  },
  {
    id: 'tt-3a',
    grade: 'Class 3',
    section: 'A',
    fullName: 'Class 3 - Section A',
    shortCode: '3-A',
    wing: 'Primary Wing',
    room: 'Room P-301',
    timelineId: 'timeline-junior',
    classTeacher: 'Mrs. Meera Kapoor',
    schedule: {
      0: { subject: 'Environmental Studies', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      1: { subject: 'English Phonics', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Basic Math', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      4: { subject: 'Rhymes & Singing', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Clay & Crafts', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      7: { subject: 'Playground Games', shortSubject: 'SPT', teacher: 'Major Dhyan' },
    },
  },
  {
    id: 'tt-3b',
    grade: 'Class 3',
    section: 'B',
    fullName: 'Class 3 - Section B',
    shortCode: '3-B',
    wing: 'Primary Wing',
    room: 'Room P-302',
    timelineId: 'timeline-junior',
    classTeacher: 'Dr. R. Ramanujan',
    schedule: {
      0: { subject: 'Numbers & Math', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'Hindi Varnamala', shortSubject: 'HIN', teacher: 'Rajesh Tiwari' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Nature Walk / EVS', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      4: { subject: 'Story Hour', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Yoga & Movement', shortSubject: 'YOGA', teacher: 'Major Dhyan' },
      7: { subject: 'Art Lab', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
    },
  },
  {
    id: 'tt-2a',
    grade: 'Class 2',
    section: 'A',
    fullName: 'Class 2 - Section A',
    shortCode: '2-A',
    wing: 'Primary Wing',
    room: 'Room P-201',
    timelineId: 'timeline-junior',
    classTeacher: 'Amrita Sher-Gil',
    schedule: {
      0: { subject: 'English Letters', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      1: { subject: 'Math Puzzles', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Colors & Craft', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      4: { subject: 'General Science', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Rhythm & Songs', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      7: { subject: 'Free Play', shortSubject: 'PLAY', teacher: 'Class Teacher' },
    },
  },
  {
    id: 'tt-2b',
    grade: 'Class 2',
    section: 'B',
    fullName: 'Class 2 - Section B',
    shortCode: '2-B',
    wing: 'Primary Wing',
    room: 'Room P-202',
    timelineId: 'timeline-junior',
    classTeacher: 'Pt. Ravi Shankar',
    schedule: {
      0: { subject: 'Math Fun', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'Musical Rhymes', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'English Words', shortSubject: 'ENG', teacher: 'Manish Kumar' },
      4: { subject: 'Animal Stories', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Drawing Fun', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      7: { subject: 'Circle Time', shortSubject: 'CIRC', teacher: 'Class Teacher' },
    },
  },
  {
    id: 'tt-1a',
    grade: 'Class 1',
    section: 'A',
    fullName: 'Class 1 - Section A',
    shortCode: '1-A',
    wing: 'Primary Wing',
    room: 'Room P-101',
    timelineId: 'timeline-junior',
    classTeacher: 'Mrs. Ananya Sen',
    schedule: {
      0: { subject: 'English ABCs', shortSubject: 'ENG', teacher: 'Mrs. Ananya Sen' },
      1: { subject: 'Counting Numbers', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'My Family & EVS', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      4: { subject: 'Finger Painting', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Nursery Rhymes', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      7: { subject: 'Puppet Theater', shortSubject: 'PUP', teacher: 'Mrs. Ananya Sen' },
    },
  },
  {
    id: 'tt-1b',
    grade: 'Class 1',
    section: 'B',
    fullName: 'Class 1 - Section B',
    shortCode: '1-B',
    wing: 'Primary Wing',
    room: 'Room P-102',
    timelineId: 'timeline-junior',
    classTeacher: 'Major Dhyan',
    schedule: {
      0: { subject: 'Numbers 1-100', shortSubject: 'MATH', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'Phonics & Reading', shortSubject: 'ENG', teacher: 'Mrs. Ananya Sen' },
      2: { subject: 'Fruit Break', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Outdoor Ball Games', shortSubject: 'SPT', teacher: 'Major Dhyan' },
      4: { subject: 'Our Surroundings', shortSubject: 'EVS', teacher: 'Mrs. Meera Kapoor' },
      5: { subject: 'Lunch Break', shortSubject: 'LUNCH', teacher: 'Dining Hall Staff', isBreak: true },
      6: { subject: 'Sketching', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      7: { subject: 'Story Reading', shortSubject: 'LIB', teacher: 'Pooja Roy' },
    },
  },

  // ── Pre-Primary Wing (Nursery, LKG, UKG) ── Follows timeline-junior
  {
    id: 'tt-ukg-a',
    grade: 'UKG',
    section: 'A',
    fullName: 'UKG - Section A',
    shortCode: 'UKG-A',
    wing: 'Pre-Primary Wing',
    room: 'Room PP-03',
    timelineId: 'timeline-junior',
    classTeacher: 'Mrs. Ananya Sen',
    schedule: {
      0: { subject: 'Rhymes & Phonics', shortSubject: 'RHYM', teacher: 'Mrs. Ananya Sen' },
      1: { subject: 'Coloring Book', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      2: { subject: 'Fruit Snack', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Number Fun', shortSubject: 'NUM', teacher: 'Dr. R. Ramanujan' },
      4: { subject: 'Sandpit & Play', shortSubject: 'PLAY', teacher: 'Major Dhyan' },
      5: { subject: 'Lunch Snack', shortSubject: 'LUNCH', teacher: 'Class Nanny', isBreak: true },
      6: { subject: 'Action Songs', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      7: { subject: 'Rest & Departure', shortSubject: 'REST', teacher: 'Mrs. Ananya Sen' },
    },
  },
  {
    id: 'tt-ukg-b',
    grade: 'UKG',
    section: 'B',
    fullName: 'UKG - Section B',
    shortCode: 'UKG-B',
    wing: 'Pre-Primary Wing',
    room: 'Room PP-04',
    timelineId: 'timeline-junior',
    classTeacher: 'Amrita Sher-Gil',
    schedule: {
      0: { subject: 'Number Flashcards', shortSubject: 'NUM', teacher: 'Dr. R. Ramanujan' },
      1: { subject: 'English Letters', shortSubject: 'ENG', teacher: 'Mrs. Ananya Sen' },
      2: { subject: 'Fruit Snack', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Finger Puppets', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      4: { subject: 'Music Time', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      5: { subject: 'Lunch Snack', shortSubject: 'LUNCH', teacher: 'Class Nanny', isBreak: true },
      6: { subject: 'Ball Rolling Play', shortSubject: 'PLAY', teacher: 'Major Dhyan' },
      7: { subject: 'Nap & Departure', shortSubject: 'REST', teacher: 'Class Teacher' },
    },
  },
  {
    id: 'tt-lkg-a',
    grade: 'LKG',
    section: 'A',
    fullName: 'LKG - Section A',
    shortCode: 'LKG-A',
    wing: 'Pre-Primary Wing',
    room: 'Room PP-01',
    timelineId: 'timeline-junior',
    classTeacher: 'Mrs. Meera Kapoor',
    schedule: {
      0: { subject: 'Playgroup Activity', shortSubject: 'PLAY', teacher: 'Mrs. Meera Kapoor' },
      1: { subject: 'Sing-along Rhymes', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      2: { subject: 'Fruit Snack', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Clay Shapes', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      4: { subject: 'Picture Books', shortSubject: 'ENG', teacher: 'Mrs. Ananya Sen' },
      5: { subject: 'Lunch Snack', shortSubject: 'LUNCH', teacher: 'Class Nanny', isBreak: true },
      6: { subject: 'Tricycle Track', shortSubject: 'PLAY', teacher: 'Major Dhyan' },
      7: { subject: 'Goodbyes', shortSubject: 'REST', teacher: 'Class Teacher' },
    },
  },
  {
    id: 'tt-lkg-b',
    grade: 'LKG',
    section: 'B',
    fullName: 'LKG - Section B',
    shortCode: 'LKG-B',
    wing: 'Pre-Primary Wing',
    room: 'Room PP-02',
    timelineId: 'timeline-junior',
    classTeacher: 'Pt. Ravi Shankar',
    schedule: {
      0: { subject: 'Musical Morning', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      1: { subject: 'Crayon Scribbling', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      2: { subject: 'Fruit Snack', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Blocks & Legos', shortSubject: 'PLAY', teacher: 'Mrs. Meera Kapoor' },
      4: { subject: 'Animal Sounds', shortSubject: 'EVS', teacher: 'Mrs. Ananya Sen' },
      5: { subject: 'Lunch Snack', shortSubject: 'LUNCH', teacher: 'Class Nanny', isBreak: true },
      6: { subject: 'Water Play', shortSubject: 'PLAY', teacher: 'Major Dhyan' },
      7: { subject: 'Pack Up', shortSubject: 'REST', teacher: 'Class Teacher' },
    },
  },
  {
    id: 'tt-nur-a',
    grade: 'Nursery',
    section: 'A',
    fullName: 'Nursery - Section A',
    shortCode: 'NUR-A',
    wing: 'Pre-Primary Wing',
    room: 'Room NUR-01',
    timelineId: 'timeline-junior',
    classTeacher: 'Mrs. Ananya Sen',
    schedule: {
      0: { subject: 'Morning Assembly & Play', shortSubject: 'PLAY', teacher: 'Mrs. Ananya Sen' },
      1: { subject: 'Nursery Songs', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      2: { subject: 'Fruit Snack', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Soft Toys & Blocks', shortSubject: 'TOY', teacher: 'Mrs. Meera Kapoor' },
      4: { subject: 'Color Splashing', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      5: { subject: 'Lunch Snack', shortSubject: 'LUNCH', teacher: 'Class Nanny', isBreak: true },
      6: { subject: 'Story Session', shortSubject: 'ENG', teacher: 'Mrs. Ananya Sen' },
      7: { subject: 'Departure', shortSubject: 'REST', teacher: 'Class Teacher' },
    },
  },
  {
    id: 'tt-nur-b',
    grade: 'Nursery',
    section: 'B',
    fullName: 'Nursery - Section B',
    shortCode: 'NUR-B',
    wing: 'Pre-Primary Wing',
    room: 'Room NUR-02',
    timelineId: 'timeline-junior',
    classTeacher: 'Major Dhyan',
    schedule: {
      0: { subject: 'Toy Room Exploration', shortSubject: 'TOY', teacher: 'Major Dhyan' },
      1: { subject: 'Rhymes & Clapping', shortSubject: 'MUS', teacher: 'Pt. Ravi Shankar' },
      2: { subject: 'Fruit Snack', shortSubject: 'FRUIT', teacher: 'Class Teacher', isBreak: true },
      3: { subject: 'Finger Painting', shortSubject: 'ART', teacher: 'Amrita Sher-Gil' },
      4: { subject: 'Bubble Games', shortSubject: 'PLAY', teacher: 'Mrs. Ananya Sen' },
      5: { subject: 'Lunch Snack', shortSubject: 'LUNCH', teacher: 'Class Nanny', isBreak: true },
      6: { subject: 'Nap Time', shortSubject: 'REST', teacher: 'Class Nanny' },
      7: { subject: 'Departure', shortSubject: 'REST', teacher: 'Class Teacher' },
    },
  },
];

// Helper: Convert "HH:MM" (24h or 12h) to total minutes from midnight
export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 540;
  const clean = timeStr.trim().toLowerCase();
  const isPM = clean.includes('pm');
  const isAM = clean.includes('am');
  const timeOnly = clean.replace(/(am|pm)/g, '').trim();
  const parts = timeOnly.split(':');
  let hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;

  if (isPM && hours < 12) hours += 12;
  else if (isAM && hours === 12) hours = 0;
  else if (!isPM && !isAM && hours >= 1 && hours <= 6) hours += 12; // school afternoon heuristic

  return hours * 60 + minutes;
}

// Formats time for calendar/timeline ruler matching prototype ("9 AM", "9:45 AM", "12 PM")
export function formatRulerTime(timeStr: string): string {
  if (!timeStr) return '';
  const clean = timeStr.trim().toLowerCase();
  const isPM = clean.includes('pm');
  const isAM = clean.includes('am');
  const timeOnly = clean.replace(/(am|pm)/g, '').trim();
  const parts = timeOnly.split(':');
  let hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;

  if (isPM && hours < 12) hours += 12;
  else if (isAM && hours === 12) hours = 0;
  else if (!isPM && !isAM && hours >= 1 && hours <= 6) hours += 12;

  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
  if (minutes === 0) {
    return `${h12} ${ampm}`;
  }
  return `${h12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
}

export function getPeriodDurationMins(startTime: string, endTime: string): number {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  const diff = end - start;
  return diff > 0 ? diff : 0;
}

// Compute which period index in the given timeline is live right now
export function computeLivePeriodIndex(periods: TimelinePeriod[], simulatedMinutes?: number): number {
  const mins = simulatedMinutes !== undefined
    ? simulatedMinutes
    : (() => {
        const d = new Date();
        return d.getHours() * 60 + d.getMinutes();
      })();

  for (let i = 0; i < periods.length; i++) {
    const start = parseTimeToMinutes(periods[i].startTime);
    const end = parseTimeToMinutes(periods[i].endTime);
    if (mins >= start && mins < end) {
      return i;
    }
  }

  // If outside school hours, default to a prominent daytime lecture (Period index 2, ~10:00 AM)
  return 2;
}

// Compute remaining minutes in a period
export function computeRemainingMinutes(period: TimelinePeriod, simulatedMinutes?: number): number {
  const currentMins = simulatedMinutes !== undefined
    ? simulatedMinutes
    : (() => {
        const d = new Date();
        return d.getHours() * 60 + d.getMinutes();
      })();

  const end = parseTimeToMinutes(period.endTime);
  const diff = end - currentMins;
  return diff > 0 ? diff : 0;
}

