import { describe, expect, it } from 'vitest';
import { appointmentICS } from './AppointmentCard';
import type { MedicalAppointmentSummary } from '../../types/medical';

const appointment: MedicalAppointmentSummary = {
  id: 'a1',
  childId: 'c1',
  doctorName: 'Dra. Lima',
  specialty: 'Neuro',
  clinicName: 'Clínica Sol',
  occurredAt: '2026-07-15T14:00:00.000Z',
  summary: null,
  followUpDate: null,
  createdAt: '2026-07-01T00:00:00.000Z',
};

describe('appointmentICS', () => {
  it('builds a 60-minute timed event starting at the appointment time, in UTC', () => {
    const ics = appointmentICS(appointment, { title: 'Consulta · Neuro' });
    expect(ics).toContain('DTSTART:20260715T140000Z');
    expect(ics).toContain('DTEND:20260715T150000Z');
    expect(ics).toContain('UID:appointment-a1@perfilsensorial.app');
    expect(ics).toContain('SUMMARY:Consulta · Neuro');
  });

  it('uses the clinic name as the LOCATION', () => {
    const ics = appointmentICS(appointment, { title: 'Consulta' });
    expect(ics).toContain('LOCATION:Clínica Sol');
  });

  it('sets a reminder one hour before', () => {
    const ics = appointmentICS(appointment, { title: 'Consulta' });
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-PT60M');
  });

  it('leaves LOCATION out when the appointment has no clinic', () => {
    const ics = appointmentICS({ ...appointment, clinicName: null }, { title: 'Consulta' });
    expect(ics).not.toContain('LOCATION');
  });
});
