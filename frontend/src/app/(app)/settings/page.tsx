"use client";

import { PageHeader } from "@/components/domain";
import { DataRightsCard } from "@/components/domain/data-rights";
import { FeaturePreviewsCard } from "@/components/domain/feature-previews";
import { Button, ButtonLink, Card, CardHeader, Field, inputClass } from "@/components/ui/primitives";
import { BellPulseIcon, ProviderIcon, ShieldConsentIcon } from "@/components/ui/section-icons";
import { useToast } from "@/components/ui/toast";
import { useMe, useUpdateProfile } from "@/lib/api/hooks";
import { useState } from "react";

export default function SettingsPage() {
  const { data: me } = useMe();
  const updateProfile = useUpdateProfile();
  const { notify } = useToast();
  const [status, setStatus] = useState<string | null>(null);

  async function onSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("display_name") ?? "");
    setStatus(null);
    try {
      await updateProfile.mutateAsync({ display_name: name });
      setStatus("Saved.");
      notify({ tone: "success", title: "Profile updated", description: "Your display name has been saved." });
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
          <CardHeader icon={<ProviderIcon />} title="Profile" />
          <form className="space-y-4" onSubmit={onSaveProfile}>
            <Field id="display-name" label="Display name">
              <input id="display-name" name="display_name" maxLength={80} required className={inputClass} defaultValue={me?.display_name} key={me?.display_name} />
            </Field>
            <Field id="handle" label="Username" hint="Shown only to you.">
              <input id="handle" className={inputClass} defaultValue={me?.handle} key={me?.handle} disabled />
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
