import type { AcceptCaregiverInviteResponse, Caregiver, CreateCaregiverPayload } from '../../types/caregivers';
import type {
  AcceptCareTeamInvitationResponse,
  CareTeamCaseloadEntry,
  CareTeamMember,
  CreateCareTeamMemberPayload,
  CreateCareTeamMemberResponse,
} from '../../types/careTeam';
import type { Clinic, ClinicMembership, ClinicRole, ClinicRosterMember, CreateClinicMemberResponse } from '../../types/clinic';
import { requestData, requestList, requestVoid } from '../http';

export const caregiverApi = {
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<Caregiver[]> =>
    requestList<Caregiver>('get', token, `/api/children/${childId}/caregivers`, undefined, signal ? { signal } : undefined),

  invite: (token: string | null, childId: string, payload: CreateCaregiverPayload): Promise<Caregiver> =>
    requestData<Caregiver>('post', token, `/api/children/${childId}/caregivers`, payload),

  revoke: (token: string | null, childId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/children/${childId}/caregivers/${id}`),

  acceptInvite: (token: string | null, inviteToken: string): Promise<AcceptCaregiverInviteResponse> =>
    requestData<AcceptCaregiverInviteResponse>('post', token, '/api/caregiver-invites/accept', { token: inviteToken }),
};

export const clinicApi = {
  create: (token: string | null, name: string): Promise<Clinic> =>
    requestData<Clinic>('post', token, '/api/clinics', { name }),

  listMine: (token: string | null, signal?: AbortSignal): Promise<ClinicMembership[]> =>
    requestList<ClinicMembership>('get', token, '/api/clinics/mine', undefined, signal ? { signal } : undefined),

  roster: (token: string | null, clinicId: string, signal?: AbortSignal): Promise<ClinicRosterMember[]> =>
    requestList<ClinicRosterMember>('get', token, `/api/clinics/${clinicId}/members`, undefined, signal ? { signal } : undefined),

  invite: (
    token: string | null,
    clinicId: string,
    payload: { memberName: string; role: ClinicRole },
  ): Promise<CreateClinicMemberResponse> =>
    requestData<CreateClinicMemberResponse>('post', token, `/api/clinics/${clinicId}/members`, payload),

  removeMember: (token: string | null, clinicId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/clinics/${clinicId}/members/${id}`),

  acceptInvite: (token: string | null, inviteToken: string): Promise<{ clinicId: string; role: ClinicRole }> =>
    requestData<{ id: string; clinicId: string; role: ClinicRole }>(
      'post',
      token,
      '/api/clinics/accept',
      { token: inviteToken },
    ),
};

export const careTeamApi = {
  list: (token: string | null, childId: string, signal?: AbortSignal): Promise<CareTeamMember[]> =>
    requestList<CareTeamMember>('get', token, `/api/children/${childId}/care-team`, undefined, signal ? { signal } : undefined),

  invite: (
    token: string | null,
    childId: string,
    payload: CreateCareTeamMemberPayload,
  ): Promise<CreateCareTeamMemberResponse> =>
    requestData<CreateCareTeamMemberResponse>('post', token, `/api/children/${childId}/care-team`, payload),

  revoke: (token: string | null, childId: string, id: string): Promise<void> =>
    requestVoid('delete', token, `/api/children/${childId}/care-team/${id}`),

  acceptInvite: (token: string | null, inviteToken: string): Promise<AcceptCareTeamInvitationResponse> =>
    requestData<AcceptCareTeamInvitationResponse>('post', token, '/api/care-team/accept', { token: inviteToken }),

  myChildren: (token: string | null, signal?: AbortSignal): Promise<CareTeamCaseloadEntry[]> =>
    requestList<CareTeamCaseloadEntry>('get', token, '/api/care-team/my-children', undefined, signal ? { signal } : undefined),
};
