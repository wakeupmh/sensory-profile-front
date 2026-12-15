import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import { ToastProvider } from '../../context/ToastContext';
import MedicationsPanel from './MedicationsPanel';
import { reminderDueAt } from './afterVisitSave';

const api = vi.hoisted(() => ({
  medicationApi: { create: vi.fn(), readPrescription: vi.fn() },
  documentApi: { createUploadUrl: vi.fn(), uploadToPresignedUrl: vi.fn() },
  reminderApi: { create: vi.fn() },
  medicationDoseApi: { list: vi.fn(), give: vi.fn(), remove: vi.fn() },
}));
const auth = vi.hoisted(() => ({ getToken: vi.fn(async () => 'tok') }));

vi.mock('../../services/api', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));

const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key, { lng: 'pt-BR', ...opts });

const FAR_VALID_UNTIL = '2030-01-01';
const reading = {
  medications: [
    { name: 'Ritalina', dosage: '10 mg', frequency: '2x ao dia', durationDays: 30, instructions: 'Após o café' },
    { name: 'Melatonina', dosage: null, frequency: null, durationDays: null, instructions: null },
  ],
  doctorName: 'Dra. Helena Souza',
  prescriptionDate: '2026-12-01',
  validUntil: FAR_VALID_UNTIL,
};

beforeEach(() => {
  vi.clearAllMocks();
  i18n.changeLanguage('pt-BR');
  api.documentApi.createUploadUrl.mockResolvedValue({ document: { id: 'doc-1' }, uploadUrl: 'https://s3.example/put' });
  api.documentApi.uploadToPresignedUrl.mockResolvedValue(undefined);
  api.medicationApi.readPrescription.mockResolvedValue(reading);
  api.medicationApi.create.mockResolvedValue({});
  api.reminderApi.create.mockResolvedValue({});
  api.medicationDoseApi.list.mockResolvedValue([]);
});

const renderPanel = (onImported = vi.fn()) =>
  render(
    <ToastProvider>
      <MedicationsPanel
        isOpen
        onClose={vi.fn()}
        childId="c1"
        medications={[]}
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onImported={onImported}
      />
    </ToastProvider>,
  );

const pickFile = (file: File) => {
  fireEvent.change(screen.getByLabelText(t('integrations.prescription.pickFile')), { target: { files: [file] } });
};

const openFlow = async () => {
  fireEvent.click(screen.getByRole('button', { name: t('integrations.prescription.open') }));
  expect(screen.getByLabelText(t('integrations.prescription.pickFile'))).toBeInTheDocument();
};

describe('Ler receita: fluxo feliz', () => {
  it('envia o arquivo, lê, revisa e salva os remédios e o lembrete de renovação', async () => {
    const onImported = vi.fn();
    renderPanel(onImported);
    await openFlow();

    const file = new File(['%PDF-1.4'], 'receita.pdf', { type: 'application/pdf' });
    pickFile(file);

    expect(await screen.findByText(t('integrations.prescription.reviewTitle'))).toBeInTheDocument();

    expect(api.documentApi.createUploadUrl).toHaveBeenCalledWith('tok', expect.objectContaining({
      childId: 'c1',
      mimeType: 'application/pdf',
      sizeBytes: file.size,
      title: expect.stringMatching(/^Receita /),
    }));
    expect(api.documentApi.uploadToPresignedUrl).toHaveBeenCalledWith('https://s3.example/put', file);
    expect(api.medicationApi.readPrescription).toHaveBeenCalledWith('tok', { childId: 'c1', documentId: 'doc-1' });

    expect(screen.getByText(t('integrations.prescription.doctor', { name: 'Dra. Helena Souza' }))).toBeInTheDocument();
    expect(screen.getByText(t('integrations.prescription.footer'))).toBeInTheDocument();
    expect(screen.getByDisplayValue('Ritalina')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: t('integrations.prescription.include', { name: 'Ritalina' }) })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: t('integrations.prescription.renewCheckbox') })).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: t('integrations.prescription.saveButton', { count: 2 }) }));

    await waitFor(() => expect(onImported).toHaveBeenCalled());
    expect(api.medicationApi.create).toHaveBeenCalledTimes(2);
    expect(api.medicationApi.create).toHaveBeenNthCalledWith(1, 'tok', {
      childId: 'c1',
      name: 'Ritalina',
      dosage: '10 mg',
      frequency: '2x ao dia',
      prescribingDoctor: 'Dra. Helena Souza',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      notes: 'Após o café',
      active: true,
    });
    expect(api.medicationApi.create).toHaveBeenNthCalledWith(2, 'tok', expect.objectContaining({
      name: 'Melatonina',
      dosage: null,
      frequency: null,
      endDate: null,
      notes: null,
      active: true,
    }));

    expect(api.reminderApi.create).toHaveBeenCalledTimes(1);
    expect(api.reminderApi.create).toHaveBeenCalledWith('tok', {
      childId: 'c1',
      title: t('integrations.prescription.renewTitle'),
      dueAt: reminderDueAt('2029-12-25'),
    });
    expect(await screen.findByText(t('integrations.prescription.saved', { count: 2 }))).toBeInTheDocument();
  });
});

describe('Ler receita: leitura sem sucesso', () => {
  it('quando a receita não é legível, oferece adicionar à mão', async () => {
    api.medicationApi.readPrescription.mockResolvedValue({
      medications: [], doctorName: null, prescriptionDate: null, validUntil: null, unreadable: true,
    });
    renderPanel();
    await openFlow();
    pickFile(new File(['x'], 'foto.jpg', { type: 'image/jpeg' }));

    expect(await screen.findByText(t('integrations.prescription.unreadable'))).toBeInTheDocument();
    expect(api.medicationApi.create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: t('integrations.prescription.addByHand') }));
    expect(await screen.findByText(t('p2Medical.meds.new'))).toBeInTheDocument();
    expect(api.medicationApi.create).not.toHaveBeenCalled();
  });

  it('quando a leitura vem sem remédios, trata como não legível', async () => {
    api.medicationApi.readPrescription.mockResolvedValue({
      medications: [], doctorName: null, prescriptionDate: null, validUntil: null,
    });
    renderPanel();
    await openFlow();
    pickFile(new File(['x'], 'foto.jpg', { type: 'image/jpeg' }));
    expect(await screen.findByText(t('integrations.prescription.unreadable'))).toBeInTheDocument();
  });
});

describe('Ler receita: revisão', () => {
  it('desmarcar um item faz ele ser pulado ao salvar', async () => {
    renderPanel();
    await openFlow();
    pickFile(new File(['x'], 'receita.pdf', { type: 'application/pdf' }));
    await screen.findByText(t('integrations.prescription.reviewTitle'));

    fireEvent.click(screen.getByRole('checkbox', { name: t('integrations.prescription.include', { name: 'Ritalina' }) }));
    const save = screen.getByRole('button', { name: t('integrations.prescription.saveButton', { count: 1 }) });
    fireEvent.click(save);

    await waitFor(() => expect(api.medicationApi.create).toHaveBeenCalledTimes(1));
    expect(api.medicationApi.create).toHaveBeenCalledWith('tok', expect.objectContaining({ name: 'Melatonina' }));
    expect(api.medicationApi.create).not.toHaveBeenCalledWith('tok', expect.objectContaining({ name: 'Ritalina' }));
  });

  it('o nome e a dose podem ser corrigidos antes de salvar', async () => {
    renderPanel();
    await openFlow();
    pickFile(new File(['x'], 'receita.pdf', { type: 'application/pdf' }));
    await screen.findByText(t('integrations.prescription.reviewTitle'));

    fireEvent.change(screen.getByDisplayValue('Ritalina'), { target: { value: 'Ritalina LA' } });
    fireEvent.change(screen.getByDisplayValue('10 mg'), { target: { value: '20 mg' } });
    fireEvent.click(screen.getByRole('button', { name: t('integrations.prescription.saveButton', { count: 2 }) }));

    await waitFor(() => expect(api.medicationApi.create).toHaveBeenCalledTimes(2));
    expect(api.medicationApi.create).toHaveBeenCalledWith('tok', expect.objectContaining({ name: 'Ritalina LA', dosage: '20 mg' }));
  });

  it('sem marcar a renovação, não cria lembrete', async () => {
    renderPanel();
    await openFlow();
    pickFile(new File(['x'], 'receita.pdf', { type: 'application/pdf' }));
    await screen.findByText(t('integrations.prescription.reviewTitle'));

    fireEvent.click(screen.getByRole('checkbox', { name: t('integrations.prescription.renewCheckbox') }));
    fireEvent.click(screen.getByRole('button', { name: t('integrations.prescription.saveButton', { count: 2 }) }));

    await waitFor(() => expect(api.medicationApi.create).toHaveBeenCalledTimes(2));
    expect(api.reminderApi.create).not.toHaveBeenCalled();
  });
});
