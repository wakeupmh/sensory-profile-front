import { describe, expect, it } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { apiErrorDetail } from './apiError';

const axiosError = (status: number, data: unknown) =>
  new AxiosError('x', 'ERR', undefined, undefined, { status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } });

describe('apiErrorDetail', () => {
  it('junta as mensagens de uma recusa de validação, sem repetir', () => {
    const err = axiosError(400, { error: { details: [{ field: 'a', message: 'Parentesco inválido' }, { field: 'b', message: 'Parentesco inválido' }, { field: 'c', message: 'Data inválida' }] } });
    expect(apiErrorDetail(err)).toBe('Parentesco inválido; Data inválida');
  });
  it('faz fallback para error.message quando details está ausente (400 e 409)', () => {
    expect(apiErrorDetail(axiosError(400, { error: { message: 'Campo obrigatório' } }))).toBe('Campo obrigatório');
    expect(apiErrorDetail(axiosError(409, { error: { message: 'Registro duplicado' } }))).toBe('Registro duplicado');
  });
  it('não lança TypeError quando details é um objeto não-array (ex.: originalError)', () => {
    const err = axiosError(400, { error: { message: 'Falha de validação', details: { originalError: 'db constraint' } } });
    expect(apiErrorDetail(err)).toBe('Falha de validação');
    const errNoMessage = axiosError(400, { error: { details: { originalError: 'db constraint' } } });
    expect(apiErrorDetail(errNoMessage)).toBeNull();
  });
  it('outro erro não tem detalhe', () => {
    expect(apiErrorDetail(axiosError(500, {}))).toBeNull();
    expect(apiErrorDetail(new Error('rede'))).toBeNull();
  });
});
