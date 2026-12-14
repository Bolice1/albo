"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  type GrantReportAccessPayload,
  type NewHealthInput,
  type NewReferral,
  type RequestConsultationPayload,
} from "./client";
import type {
  AccountStatus,
  AdminOrganization,
  AdminProviderAssignment,
  AppRole,
  CitizenClinicConnectInput,
  FeatureFlags,
  NewCheckIn,
  NewFacilityAreaObservation,
  NewFollowUp,
  NewOrganizationProvider,
  NewProviderObservation,
  NotificationPreferences,
  ProfileUpdate,
  UpdateGovernanceSignoffInput,
} from "./types";

export const qk = {
  me: ["me"] as const,
  features: ["features"] as const,
  healthInputs: (history: boolean) => ["health-inputs", { history }] as const,
  risk: ["risk-assessments"] as const,
  riskOne: (id: string) => ["risk-assessments", id] as const,
  facilities: (q: string, service: string) => ["facilities", { q, service }] as const,
  facilityDetail: (
    id: string | null,
    fromLat?: number,
    fromLng?: number,
    travelMode?: "driving" | "walking",
  ) => ["facility-detail", id, { fromLat, fromLng, travelMode }] as const,
  providers: (q: string) => ["providers", { q }] as const,
  referrals: ["referrals"] as const,
  notifications: ["notifications"] as const,
  trends: ["trends"] as const,
  environment: ["environment"] as const,
  reports: ["reports"] as const,
  consentPurposes: ["consent-purposes"] as const,
  consents: ["consents"] as const,
  activity: ["activity"] as const,
  notificationPreferences: ["notification-preferences"] as const,
  dataExports: ["data-exports"] as const,
  checkIns: ["check-ins"] as const,
  conversations: ["assistant-conversations"] as const,
  consultations: ["consultations"] as const,
  assigned: ["provider", "assigned"] as const,
  citizen: (id: string) => ["provider", "citizen", id] as const,
  devices: ["device-sources"] as const,
  regional: ["regional-indicators"] as const,
  areaAdvisories: ["regional", "advisories"] as const,
  facilityAreaObservations: ["facility", "area-observations"] as const,
  organizationProviders: ["facility", "providers"] as const,
  facilityStaffActivity: ["facility", "activity"] as const,
  facilityCheckInCode: ["facility", "checkin-code"] as const,
  citizenProviderConfirmations: ["me", "provider-confirmations"] as const,
  adminAccounts: ["admin", "accounts"] as const,
  adminOrganizations: ["admin", "organizations"] as const,
  adminAssignments: ["admin", "assignments"] as const,
  adminRuleVersions: ["admin", "rule-versions"] as const,
  adminAuditEvents: ["admin", "audit-events"] as const,
  adminGovernanceSignoffs: ["admin", "governance-signoffs"] as const,
};

export const useMe = () => useQuery({ queryKey: qk.me, queryFn: api.getMe });
export const useFeatures = () => useQuery({ queryKey: qk.features, queryFn: api.getFeatures });
export const useHealthInputs = (includeHistory = false, opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.healthInputs(includeHistory),
    queryFn: () => api.listHealthInputs({ includeHistory }),
    enabled: opts?.enabled ?? true,
  });
export const useRiskAssessments = (opts?: { enabled?: boolean }) =>
  useQuery({ queryKey: qk.risk, queryFn: api.listRiskAssessments, enabled: opts?.enabled ?? true });
export const useRiskAssessment = (id: string) =>
  useQuery({ queryKey: qk.riskOne(id), queryFn: () => api.getRiskAssessment(id) });
export const useFacilities = (q = "", service = "", opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.facilities(q, service),
    queryFn: () => api.listFacilities({ q, service }),
    enabled: opts?.enabled ?? true,
  });
export const useFacilityDetail = (
  id: string | null,
  opts?: { from_lat?: number; from_lng?: number; travel_mode?: "driving" | "walking" },
) =>
  useQuery({
    queryKey: qk.facilityDetail(id, opts?.from_lat, opts?.from_lng, opts?.travel_mode),
    queryFn: () => api.getFacilityDetail(id!, opts),
    enabled: Boolean(id),
    retry: false,
  });
export const useReferrals = () => useQuery({ queryKey: qk.referrals, queryFn: api.listReferrals });
export const useNotifications = () => useQuery({ queryKey: qk.notifications, queryFn: api.listNotifications });
export const useTrends = () => useQuery({ queryKey: qk.trends, queryFn: api.getTrends });
export const useEnvironment = () => useQuery({ queryKey: qk.environment, queryFn: api.getEnvironment, retry: false });
export const useReports = () => useQuery({ queryKey: qk.reports, queryFn: api.listReports });
export const useConsentPurposes = () => useQuery({ queryKey: qk.consentPurposes, queryFn: api.listConsentPurposes });
export const useConsents = (opts?: { enabled?: boolean }) =>
  useQuery({ queryKey: qk.consents, queryFn: api.listConsents, enabled: opts?.enabled ?? true });
export const useActivity = () => useQuery({ queryKey: qk.activity, queryFn: api.listActivity });

export function useSaveHealthInput() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ correctId, input }: { correctId?: string; input: NewHealthInput }) =>
      correctId ? api.correctHealthInput(correctId, input) : api.createHealthInput(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["health-inputs"] }),
  });
}

export function useRequestRiskAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.requestRiskAssessment,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.risk }),
  });
}

export function useCreateReferral() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewReferral) => api.createReferral(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.referrals }),
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.markNotificationRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications }),
  });
}

export function useRequestReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.requestReport,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.reports }),
  });
}

export function useConsentToggle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { action: "grant"; code: string; version: string } | { action: "withdraw"; id: string }) =>
      v.action === "grant" ? api.grantConsent(v.code, v.version) : api.withdrawConsent(v.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.consents });
      qc.invalidateQueries({ queryKey: qk.environment });
    },
  });
}

export const useNotificationPreferences = () =>
  useQuery({ queryKey: qk.notificationPreferences, queryFn: api.getNotificationPreferences });

export function useUpdateNotificationPreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<Omit<NotificationPreferences, "updated_at">>) => api.updateNotificationPreferences(input),
    onSuccess: (data) => qc.setQueryData(qk.notificationPreferences, data),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileUpdate) => api.updateProfile(input),
    onSuccess: (data) => qc.setQueryData(qk.me, data),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.markAllNotificationsRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications }),
  });
}

/** Polls while an export is being prepared so the status updates on its own. */
export const useDataExports = () =>
  useQuery({
    queryKey: qk.dataExports,
    queryFn: api.listDataExports,
    refetchInterval: (q) => (q.state.data?.some((e) => e.status === "requested") ? 1500 : false),
  });

export function useRequestDataExport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.requestDataExport(),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dataExports }),
  });
}

export function useRequestAccountDeletion() {
  return useMutation({ mutationFn: () => api.requestAccountDeletion() });
}

export function useSetFeature() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ flag, enabled }: { flag: keyof FeatureFlags; enabled: boolean }) => api.setFeature(flag, enabled),
    onSuccess: (data) => {
      qc.setQueryData(qk.features, data);
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "features" });
    },
  });
}

export const useCheckIns = () => useQuery({ queryKey: qk.checkIns, queryFn: api.listCheckIns, retry: false });
export function useCreateCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewCheckIn) => api.createCheckIn(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.checkIns }),
  });
}

export const useConversations = () =>
  useQuery({ queryKey: qk.conversations, queryFn: api.listConversations, retry: false });
export function useCreateConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.createConversation(),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.conversations }),
  });
}
export function useSendAssistantMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, text }: { conversationId: string; text: string }) =>
      api.sendAssistantMessage(conversationId, text),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.conversations }),
  });
}

export const useConsultations = () =>
  useQuery({ queryKey: qk.consultations, queryFn: api.listConsultations, retry: false });
export function useRequestConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RequestConsultationPayload) => api.requestConsultation(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.consultations }),
  });
}
export function useCancelConsultation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.cancelConsultation,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.consultations }),
  });
}

export const useAssignedCitizens = (opts?: { enabled?: boolean }) =>
  useQuery({ queryKey: qk.assigned, queryFn: api.listAssignedCitizens, enabled: opts?.enabled ?? true, retry: false });
export const useCitizenOverview = (id: string) =>
  useQuery({ queryKey: qk.citizen(id), queryFn: () => api.getCitizenOverview(id), retry: false });
export function useCreateFollowUp(citizenId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewFollowUp) => api.createFollowUp(citizenId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.citizen(citizenId) }),
  });
}

export function useCreateProviderObservation(citizenId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewProviderObservation) => api.createProviderObservation(citizenId, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.citizen(citizenId) });
      qc.invalidateQueries({ queryKey: qk.areaAdvisories });
      qc.invalidateQueries({ queryKey: qk.regional });
    },
  });
}

export const useFacilityAreaObservations = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.facilityAreaObservations,
    queryFn: api.listFacilityAreaObservations,
    enabled: opts?.enabled ?? true,
    retry: false,
  });

export function useSubmitFacilityAreaObservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewFacilityAreaObservation) => api.submitFacilityAreaObservation(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.facilityAreaObservations });
      qc.invalidateQueries({ queryKey: qk.areaAdvisories });
      qc.invalidateQueries({ queryKey: qk.regional });
    },
  });
}

export const useAreaAdvisories = (opts?: { enabled?: boolean }) =>
  useQuery({ queryKey: qk.areaAdvisories, queryFn: api.listAreaAdvisories, enabled: opts?.enabled ?? true, retry: false });

export function useCheckAreaEntryAdvisory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (areaCode: string) => api.checkAreaEntryAdvisory(areaCode),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications }),
  });
}

export const useOrganizationProviders = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.organizationProviders,
    queryFn: api.listOrganizationProviders,
    enabled: opts?.enabled ?? true,
    retry: false,
  });

export function useRegisterOrganizationProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewOrganizationProvider) => api.registerOrganizationProvider(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.organizationProviders });
      qc.invalidateQueries({ queryKey: qk.facilityStaffActivity });
      qc.invalidateQueries({ queryKey: qk.adminOrganizations });
    },
  });
}

export function useToggleOrganizationProviderStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (providerId: string) => api.toggleOrganizationProviderStatus(providerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.organizationProviders });
      qc.invalidateQueries({ queryKey: qk.facilityStaffActivity });
    },
  });
}

export const useFacilityStaffActivity = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.facilityStaffActivity,
    queryFn: api.listFacilityStaffActivity,
    enabled: opts?.enabled ?? true,
    retry: false,
  });

export const useFacilityCheckInCode = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.facilityCheckInCode,
    queryFn: api.getFacilityCheckInCode,
    enabled: opts?.enabled ?? true,
    retry: false,
  });

export function useLookupClinicByCode() {
  return useMutation({
    mutationFn: (code: string) => api.lookupClinicByCode(code),
  });
}

export function useConnectCitizenToClinicProvider() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CitizenClinicConnectInput) => api.connectCitizenToClinicProvider(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.citizenProviderConfirmations });
      qc.invalidateQueries({ queryKey: qk.facilityStaffActivity });
      qc.invalidateQueries({ queryKey: qk.activity });
      qc.invalidateQueries({ queryKey: qk.assigned });
    },
  });
}

export function useUploadFacilityAreaCsvBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.uploadFacilityAreaCsvBatch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.facilityAreaObservations });
      qc.invalidateQueries({ queryKey: qk.areaAdvisories });
      qc.invalidateQueries({ queryKey: qk.regional });
    },
  });
}

export const useCitizenProviderConfirmations = () =>
  useQuery({ queryKey: qk.citizenProviderConfirmations, queryFn: api.listCitizenProviderConfirmations });

export function useRespondCitizenProviderConfirmation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ assignmentId, decision }: { assignmentId: string; decision: "confirmed" | "declined" | "revoked" }) =>
      api.respondCitizenProviderConfirmation(assignmentId, decision),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.citizenProviderConfirmations });
      qc.invalidateQueries({ queryKey: qk.activity });
    },
  });
}

export const useDeviceSources = () => useQuery({ queryKey: qk.devices, queryFn: api.listDeviceSources });
export const useRegionalIndicators = () => useQuery({ queryKey: qk.regional, queryFn: api.listRegionalIndicators });
export const useProviders = (q = "") =>
  useQuery({ queryKey: qk.providers(q), queryFn: () => api.listProviders({ q }) });

export function useGrantReportAccess() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      reportId,
      ...rest
    }: { reportId: string } & GrantReportAccessPayload) => api.grantReportAccess(reportId, rest),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.reports }),
  });
}

export function useRevokeReportAccess() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ reportId, accessId }: { reportId: string; accessId: string }) =>
      api.revokeReportAccess(reportId, accessId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.reports }),
  });
}

export function useCancelAccountDeletion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => api.cancelAccountDeletion(requestId),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.me }),
  });
}

/* ---------------------------- Platform Admin hooks ------------------------- */

export const useAdminAccounts = (opts?: { enabled?: boolean }) =>
  useQuery({ queryKey: qk.adminAccounts, queryFn: api.adminListAccounts, enabled: opts?.enabled ?? true, retry: false });
export const useAdminOrganizations = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.adminOrganizations,
    queryFn: api.adminListOrganizations,
    enabled: opts?.enabled ?? true,
    retry: false,
  });
export const useAdminAssignments = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.adminAssignments,
    queryFn: api.adminListAssignments,
    enabled: opts?.enabled ?? true,
    retry: false,
  });
export const useAdminRuleVersions = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.adminRuleVersions,
    queryFn: api.adminListRuleVersions,
    enabled: opts?.enabled ?? true,
    retry: false,
  });
export const useAdminAuditEvents = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.adminAuditEvents,
    queryFn: api.adminListAuditEvents,
    enabled: opts?.enabled ?? true,
    retry: false,
  });

export function useAdminUpdateAccountStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, status }: { accountId: string; status: AccountStatus }) =>
      api.adminUpdateAccountStatus(accountId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminAccounts });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminAssignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, roleCode }: { accountId: string; roleCode: AppRole }) =>
      api.adminAssignRole(accountId, roleCode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminAccounts });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminRevokeRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ accountId, roleCode }: { accountId: string; roleCode: AppRole }) =>
      api.adminRevokeRole(accountId, roleCode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminAccounts });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminCreateOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name: string;
      type: AdminOrganization["type"];
      administrative_area: string;
      official_email?: string;
    }) => api.adminCreateOrganization(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminOrganizations });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminToggleOrganizationStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orgId: string) => api.adminToggleOrganizationStatus(orgId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminOrganizations });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminUpdateRuleVersionStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ruleId, status }: { ruleId: string; status: "active" | "draft" | "retired" }) =>
      api.adminUpdateRuleVersionStatus(ruleId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminRuleVersions });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminCreateAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      provider_name: string;
      citizen_handle: string;
      organization_name: string;
      allowed_scopes: AdminProviderAssignment["allowed_scopes"];
    }) => api.adminCreateAssignment(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminAssignments });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminEndAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) => api.adminEndAssignment(assignmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminAssignments });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export function useAdminTriggerEnvironmentIngest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (areaCode?: string) => api.adminTriggerEnvironmentIngest(areaCode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.environment });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}

export const useAdminGovernanceSignoffs = (opts?: { enabled?: boolean }) =>
  useQuery({
    queryKey: qk.adminGovernanceSignoffs,
    queryFn: api.adminListGovernanceSignoffs,
    enabled: opts?.enabled ?? true,
    retry: false,
  });

export function useAdminUpdateGovernanceSignoff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, input }: { code: string; input: UpdateGovernanceSignoffInput }) =>
      api.adminUpdateGovernanceSignoff(code, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminGovernanceSignoffs });
      qc.invalidateQueries({ queryKey: qk.features });
      qc.invalidateQueries({ queryKey: qk.adminAuditEvents });
    },
  });
}
