import { clearLogQueue } from './offlineLogQueue';

// Chaves com dados da criança ou estado pessoal de quem cuida guardadas no
// aparelho. Apagadas de todos os usuários ao sair, não só de quem sai: num
// aparelho compartilhado a sobra de outra conta também não deve ficar.
// Toda chave nova com dado da criança precisa entrar aqui.
const HEALTH_KEY_PREFIXES = [
  'draft:', // rascunhos de formulário (useDraftPersistence, Home)
  'sensory-profile-selected-child:', // criança selecionada (useDomainPage)
  'vela.practice.', // tentativas da semana (diario/practice)
  'vela.moments.', // pequenos momentos vistos e lembrados (SmallMoments)
  'vela.noticed.', // o que a Vela notou, dispensado (NoticedCard)
  'vela.closeday.', // fechamento do dia (closeDay)
  'vela-rights-progress:', // progresso em direitos
  'vela.smartForms.askedDoctor.', // perguntas levadas ao médico
  'vela.crisis.snapshot:', // snapshot mínimo para o Modo Crise offline
  'vela.reports.analyzedMeta:', // metadados de leitura de devolutivas por usuário
];
const HEALTH_EXACT_KEYS = [
  'offline-log-queue',
  'delegateChild',
  'caregiverChildren',
  'vela-hard-day-reminders', // registros de crise a completar (hardDay)
  'vela.pausa.lastValue', // como quem cuida estava na pausa
  'vela.calmMode', // dia difícil
  'vela.carerHeavy.snoozeUntil', // cartão de dias pesados
];

export function clearHealthDataFromDevice(storage: Storage = localStorage): void {
  clearLogQueue();
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? '');
    for (const key of keys) {
      if (
        HEALTH_EXACT_KEYS.includes(key) ||
        HEALTH_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
      ) {
        storage.removeItem(key);
      }
    }
  } catch {
    // armazenamento indisponível: não há o que apagar
  }
}
