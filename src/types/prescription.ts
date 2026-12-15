// Leitura de receita (POST /api/medications/read-prescription).
// O backend lê um documento já enviado como anexo da criança (PDF ou foto).

export interface PrescriptionMedication {
  name: string;
  dosage: string | null;
  frequency: string | null;
  durationDays: number | null;
  instructions: string | null;
}

export interface PrescriptionReading {
  medications: PrescriptionMedication[];
  doctorName: string | null;
  /** YYYY-MM-DD ou null. */
  prescriptionDate: string | null;
  /** YYYY-MM-DD ou null. */
  validUntil: string | null;
  unreadable: boolean;
}

export interface ReadPrescriptionPayload {
  childId: string;
  documentId: string;
}
