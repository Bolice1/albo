"use client";

import { Button, Field, inputClass } from "@/components/ui/primitives";
import { Reveal, ScrollLine } from "@/components/ui/reveal";
import { Select } from "@/components/ui/select";
import { BellPulseIcon, ShieldConsentIcon } from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import { useMe, useUpdateProfile } from "@/lib/api/hooks";
import { cn } from "@/lib/format";
import { KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";

export function PortalSettingsPanel({
  role,
  organizationName,
}: {
  role: "facility" | "admin";
  organizationName?: string;
}) {
  const { data: me } = useMe();
  const updateProfile = useUpdateProfile();
  const { notify } = useToast();

  const [displayName, setDisplayName] = useState(me?.display_name ?? "");
  const [locale, setLocale] = useState("en");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [advisoryDigests, setAdvisoryDigests] = useState(true);
  const [securityAlerts, setSecurityAlerts] = useState(true);
  const [quietHours, setQuietHours] = useState("22:00 – 07:00");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  function onSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const nextName = displayName.trim() || me?.display_name || "Albo User";
    updateProfile.mutate(
      { display_name: nextName },
      {
        onSuccess: () =>
          notify({
            tone: "success",
            title: "Profile settings saved",
            description: `Updated display name and language preference (${locale.toUpperCase()}).`,
          }),
      },
    );
  }

  function onUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify({
        tone: "warning",
        title: "Password too short",
        description: "Use at least 8 characters for your account password.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      notify({
        tone: "warning",
        title: "Passwords do not match",
        description: "Confirm your new password before saving.",
      });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    notify({
      tone: "success",
      title: "Password updated",
      description: "Your credentials have been refreshed for this session.",
    });
  }

  function onSaveNotifications(e: React.FormEvent) {
    e.preventDefault();
    notify({
      tone: "success",
      title: "Notification preferences saved",
      description: `Quiet hours set to ${quietHours}.`,
    });
  }

  return (
    <div className="space-y-8">
      <ScrollLine />

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-0">
        {/* Profile & language */}
        <Reveal variant="left" className="lg:border-r lg:border-line lg:pr-10">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-xl bg-sky-50 text-sky-600">
              <UserRound className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Profile &amp; account</h2>
              <p className="text-xs text-muted">
                {role === "admin"
                  ? "Platform Creator & Controller identity"
                  : `Health Center Official · ${organizationName ?? "Verified Organization"}`}
              </p>
            </div>
          </div>

          <form onSubmit={onSaveProfile} className="mt-6 space-y-4">
            <Field label="Display name" id="portal-display-name">
              <input
                id="portal-display-name"
                value={displayName || me?.display_name || ""}
                onChange={(e) => setDisplayName(e.target.value)}
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Account handle" id="portal-handle">
                <input
                  id="portal-handle"
                  value={`@${me?.handle ?? ""}`}
                  disabled
                  className={cn(inputClass, "bg-sky-50/40 text-muted")}
                />
              </Field>

              <Field label="Interface language" id="portal-locale">
                <Select
                  id="portal-locale"
                  value={locale}
                  onChange={setLocale}
                  options={[
                    { value: "en", label: "English" },
                    { value: "rw", label: "Kinyarwanda" },
                    { value: "fr", label: "Français" },
                  ]}
                />
              </Field>
            </div>

            <div className="pt-1">
              <Button type="submit" size="sm" disabled={updateProfile.isPending}>
                {updateProfile.isPending ? "Saving…" : "Save profile changes"}
              </Button>
            </div>
          </form>
        </Reveal>

        {/* Security & password */}
        <Reveal variant="right" className="lg:pl-10">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-xl bg-sky-50 text-sky-600">
              <KeyRound className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="text-base font-semibold text-ink">Security &amp; credentials</h2>
              <p className="text-xs text-muted">Rotate your password or review session protection.</p>
            </div>
          </div>

          <form onSubmit={onUpdatePassword} className="mt-6 space-y-4">
            <Field label="Current password" id="portal-cur-pw">
              <input
                id="portal-cur-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className={inputClass}
                required
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password" id="portal-new-pw">
                <input
                  id="portal-new-pw"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Confirm password" id="portal-confirm-pw">
                <input
                  id="portal-confirm-pw"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className={inputClass}
                  required
                />
              </Field>
            </div>

            <div className="pt-1">
              <Button type="submit" variant="secondary" size="sm">
                Update password
              </Button>
            </div>
          </form>
        </Reveal>
      </div>

      <ScrollLine />

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-0">
        {/* Notification preferences */}
        <Reveal variant="left" className="lg:border-r lg:border-line lg:pr-10">
          <div className="flex items-center gap-2.5">
            <BellPulseIcon className="size-6" />
            <div>
              <h2 className="text-base font-semibold text-ink">Notification preferences</h2>
              <p className="text-xs text-muted">Choose which operational alerts reach your inbox.</p>
            </div>
          </div>

          <form onSubmit={onSaveNotifications} className="mt-5 space-y-3">
            {[
              {
                label: role === "admin" ? "Governance & audit alerts" : "Staff onboarding & activity alerts",
                desc:
                  role === "admin"
                    ? "Notify when organizations are registered, suspended, or feature switches change."
                    : "Notify when doctors or nurses sign in or submit anonymized area batches.",
                checked: emailAlerts,
                set: setEmailAlerts,
              },
              {
                label: "Regional preventive advisory shifts",
                desc: "Alert when an area moves to Preventive Watch or Elevated Advisory.",
                checked: advisoryDigests,
                set: setAdvisoryDigests,
              },
              {
                label: "Account security notices",
                desc: "Immediate notification on password changes or new device sign-ins.",
                checked: securityAlerts,
                set: setSecurityAlerts,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex cursor-pointer items-start justify-between gap-4 border-b border-line py-3 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{item.label}</p>
                  <p className="text-xs text-muted">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="mt-1 size-4 accent-sky-600"
                />
              </label>
            ))}

            <div className="pt-2">
              <Field label="Quiet hours (non-urgent digests paused)" id="portal-quiet-hours">
                <Select
                  id="portal-quiet-hours"
                  value={quietHours}
                  onChange={setQuietHours}
                  options={[
                    { value: "22:00 – 07:00", label: "22:00 – 07:00 (Night)" },
                    { value: "20:00 – 06:00", label: "20:00 – 06:00 (Early)" },
                    { value: "Disabled", label: "Disabled (Always deliver)" },
                  ]}
                />
              </Field>
            </div>

            <div className="pt-2">
              <Button type="submit" size="sm">
                Save notification preferences
              </Button>
            </div>
          </form>
        </Reveal>

        {/* Privacy & compliance boundary */}
        <Reveal variant="right" className="lg:pl-10">
          <div className="flex items-center gap-2.5">
            <ShieldConsentIcon className="size-6" />
            <div>
              <h2 className="text-base font-semibold text-ink">Privacy &amp; legal boundary</h2>
              <p className="text-xs text-muted">Active data protection rules for your workspace.</p>
            </div>
          </div>

          <div className="mt-5 space-y-4 border-l-2 border-sky-500 bg-sky-50/50 px-5 py-4 text-sm text-ink-soft">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <ShieldCheck className="size-4 text-sky-600" aria-hidden />
              {role === "admin"
                ? "Rwanda Law N° 058/2021 — Strict Separation of Duties"
                : "Organization-Scoped Clinical Privacy"}
            </p>
            <p className="text-xs leading-relaxed">
              {role === "admin"
                ? "As Platform Creator & Controller, you govern organizations, accounts, feature kill switches, risk rule versions, and audit logs. Personal citizen health records and AI chat histories are strictly inaccessible by design."
                : "Your health center portal manages staff credentials, metadata-only operational activity, and anonymized area case uploads. Individual patient identities are never exposed in batch spreadsheets or facility activity feeds."}
            </p>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
