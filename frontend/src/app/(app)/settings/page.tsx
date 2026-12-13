"use client";

import { PageHeader } from "@/components/domain";
import { DataRightsCard } from "@/components/domain/data-rights";
import { FeaturePreviewsCard } from "@/components/domain/feature-previews";
import { Button, ButtonLink, Card, CardHeader, Field, inputClass } from "@/components/ui/primitives";
import { Select } from "@/components/ui/select";
import { BellPulseIcon, ProviderIcon, ShieldConsentIcon } from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import { useMe, useUpdateProfile } from "@/lib/api/hooks";
import { RWANDA_AREA_OPTIONS } from "@/lib/api/types";
import { useState } from "react";

export default function SettingsPage() {
  const { data: me } = useMe();
  const updateProfile = useUpdateProfile();
  const { notify } = useToast();
  const [status, setStatus] = useState<string | null>(null);
  const [areaDraft, setAreaDraft] = useState<string | undefined>(undefined);
  const [langDraft, setLangDraft] = useState<"en" | "rw" | "fr" | undefined>(undefined);

  const areaValue = areaDraft ?? me?.administrative_area_code ?? "";
  const langValue = (langDraft ?? (me?.preferred_language as "en" | "rw" | "fr" | undefined)) || "en";
  const maxAdultBirthYear = new Date().getFullYear() - 18;

  async function onSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("display_name") ?? "").trim();
    const rawBirthYear = String(form.get("birth_year") ?? "").trim();
    const birthYear = rawBirthYear ? Number(rawBirthYear) : undefined;
    if (birthYear !== undefined && (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > maxAdultBirthYear)) {
      setStatus(`Enter a birth year between 1900 and ${maxAdultBirthYear}.`);
      return;
    }
    setStatus(null);
    try {
      await updateProfile.mutateAsync({
        display_name: name,
        administrative_area_code: areaValue || null,
        birth_year: birthYear ?? null,
        preferred_language: langValue,
      });
      setStatus("Saved.");
      notify({ tone: "success", title: "Profile updated", description: "Your profile preferences have been saved." });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "We couldn't save your profile.";
      setStatus(msg);
      notify({ tone: "error", title: "Couldn't save profile", description: msg });
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Manage your profile, privacy and account." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader icon={<ProviderIcon />} title="Profile" subtitle="Only your chosen display name and general district appear inside Albo." />
          <form className="space-y-4" onSubmit={onSaveProfile}>
            <Field id="display-name" label="Display name">
              <input id="display-name" name="display_name" maxLength={80} required className={inputClass} defaultValue={me?.display_name} key={me?.display_name} />
            </Field>
            <Field id="handle" label="Username" hint="Shown only to you.">
              <input id="handle" className={inputClass} defaultValue={me?.handle} key={me?.handle} disabled />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="area-code" label="District / area" optional hint="Helps tailor local weather & care info.">
                <Select
                  id="area-code"
                  value={areaValue}
                  onChange={setAreaDraft}
                  options={[
                    { value: "", label: "Not set" },
                    ...RWANDA_AREA_OPTIONS.map((a) => ({ value: a.code, label: a.label })),
                  ]}
                />
              </Field>
              <Field id="birth-year" label="Birth year" optional hint="Must be 18 or older.">
                <input
                  id="birth-year"
                  name="birth_year"
                  type="number"
                  min={1900}
                  max={maxAdultBirthYear}
                  placeholder="e.g. 1994"
                  className={inputClass}
                  defaultValue={me?.birth_year ?? ""}
                  key={me?.birth_year ?? "empty-by"}
                />
              </Field>
            </div>
            <Field id="preferred-language" label="Preferred language">
              <Select
                id="preferred-language"
                value={langValue}
                onChange={(v: string) => setLangDraft(v as "en" | "rw" | "fr")}
                options={[
                  { value: "en", label: "English" },
                  { value: "rw", label: "Kinyarwanda" },
                  { value: "fr", label: "Français" },
                ]}
              />
            </Field>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={updateProfile.isPending}>
                {updateProfile.isPending ? "Saving…" : "Save changes"}
              </Button>
              {status && <p role="status" className="text-sm text-ink-soft">{status}</p>}
            </div>
          </form>
        </Card>

        <div className="grid gap-5">
          <Card>
            <CardHeader icon={<ShieldConsentIcon />} title="Consent & privacy" />
            <p className="mb-4 text-sm text-ink-soft">Review what Albo may use your information for and withdraw at any time.</p>
            <ButtonLink href="/settings/consent" variant="secondary">Manage consent</ButtonLink>
          </Card>
          <Card>
            <CardHeader icon={<BellPulseIcon />} title="Notifications" />
            <p className="mb-4 text-sm text-ink-soft">Choose reminders, channels and quiet hours.</p>
            <ButtonLink href="/settings/notifications" variant="secondary">Notification settings</ButtonLink>
          </Card>
          <DataRightsCard />
        </div>
        <FeaturePreviewsCard />
      </div>
    </div>
  );
}
