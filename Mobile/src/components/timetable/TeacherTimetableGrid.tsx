import React from 'react';
import { TimetableGrid } from './TimetableGrid';
export type { PeriodSlot, TeacherCellData } from '@/data/timetableData';

export function TeacherTimetableGrid() {
  return <TimetableGrid initialMode="teacher" defaultTeacherId="t-priya" />;
}
