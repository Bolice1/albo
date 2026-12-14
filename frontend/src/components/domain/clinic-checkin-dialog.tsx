"use client";

import { Dialog } from "@/components/ui/dialog";
import { Button, Field, inputClass } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { useConnectCitizenToClinicProvider, useLookupClinicByCode } from "@/lib/api/hooks";
import type { ClinicCheckInProfile } from "@/lib/api/types";
import { cn } from "@/lib/format";
import { Building2, Check, QrCode, ScanLine, ShieldCheck, Stethoscope } from "lucide-react";
import { useState } from "react";

type Scope = "health_inputs" | "risk_assessments" | "follow_ups";

const SCOPE_OPTIONS: { id: Scope; label: string; desc: string }[] = [
  { id: "health_inputs", label: "Health inputs", desc: "Share your self-reported lifestyle & preventive inputs." },
  { id: "risk_assessments", label: "Risk indicators", desc: "Share your preventive risk summaries & contributing factors." },
  { id: "follow_ups", label: "Preventive follow-ups", desc: "Allow this official to record non-diagnostic follow-up notes." },
];

export function ClinicCheckInDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notify } = useToast();
  const lookup = useLookupClinicByCode();
  const connect = useConnectCitizenToClinicProvider();

  const [code, setCode] = useState("");
  const [clinic, setClinic] = useState<ClinicCheckInProfile | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState<string>("");
  const [scopes, setScopes] = useState<Scope[]>(["health_inputs", "risk_assessments"]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function resetAndClose() {
    setCode("");
    setClinic(null);
    setSelectedProviderId("");
    setScopes(["health_inputs", "risk_assessments"]);
    setErrorMsg(null);
    onClose();
  }

  async function resolveCode(targetCode: string) {
    setErrorMsg(null);
    try {
      const result = await lookup.mutateAsync(targetCode);
      setClinic(result);
      setCode(result.clinic_code);
      setSelectedProviderId(result.providers[0]?.id ?? "");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not find a verified clinic for that code.");
    }
  }

  function toggleScope(scope: Scope) {
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  }

  async function onConfirmConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!clinic || !selectedProviderId) return;
    setErrorMsg(null);
    try {
      const res = await connect.mutateAsync({
        clinic_code: clinic.clinic_code,
        provider_id: selectedProviderId,
        allowed_scopes: scopes,
      });
      notify({
        tone: "success",
        title: "Connected to healthcare official",
        description: `${res.provider_name} (${res.organization_name}) can now view your selected scopes. You can revoke access anytime.`,
      });
      resetAndClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not complete connection.");
    }
  }

  return (
    <Dialog
      open={open}
      onClose={resetAndClose}
      title={clinic ? `Select your provider at ${clinic.organization_name}` : "Scan clinic QR or enter code"}
      description={
        clinic
          ? `Verified Albo health center · ${clinic.administrative_area}. Pick the doctor, nurse, or CHW taking care of you.`
          : "Visiting an Albo-enabled health center? Scan the reception QR code or enter the short clinic code to choose your provider."
      }
    >
      {!clinic ? (
        <div className="space-y-5">
          {/* Interactive QR scanner preview */}
          <div className="relative flex flex-col items-center justify-center rounded-2xl border border-dashed border-sky-300 bg-sky-50/40 px-4 py-6 text-center">
            <div className="relative grid size-20 place-items-center rounded-2xl border border-sky-200 bg-white text-sky-600">
              <QrCode className="size-10" aria-hidden />
              <ScanLine className="animate-float-slow absolute inset-x-0 mx-auto size-12 text-sky-500/70" aria-hidden />
            </div>
            <p className="mt-3 text-xs font-medium text-ink">Point camera at the clinic&apos;s Albo QR code, or simulate a scan:</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {process.env.NEXT_PUBLIC_API_MODE === "live" ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void resolveCode("ALBO-GASABO-4821")}
                  disabled={lookup.isPending}
                >
                  <QrCode className="size-3.5" aria-hidden /> Scan Gasabo Community Health Centre
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void resolveCode("ALBO-DHHC-4821")}
                    disabled={lookup.isPending}
                  >
                    <QrCode className="size-3.5" aria-hidden /> Scan Demo Hills Health Centre
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void resolveCode("ALBO-DVCC-7104")}
                    disabled={lookup.isPending}
                  >
                    <QrCode className="size-3.5" aria-hidden /> Scan Demo Valley Clinic
                  </Button>
                </>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void resolveCode(code);
            }}
            className="space-y-3"
          >
            <Field
              id="clinic-join-code"
              label="Or enter clinic code manually"
              hint={
                process.env.NEXT_PUBLIC_API_MODE === "live"
                  ? "Example: ALBO-GASABO-4821"
                  : "Example: ALBO-DHHC-4821"
              }
            >
              <input
                id="clinic-join-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="ALBO-DHHC-4821"
                className={cn(inputClass, "font-mono uppercase")}
                required
              />
            </Field>
            {errorMsg && <p className="text-xs font-medium text-high">{errorMsg}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={resetAndClose}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={lookup.isPending || !code.trim()}>
                {lookup.isPending ? "Checking clinic…" : "Find clinic & staff"}
              </Button>
            </div>
          </form>
        </div>
      ) : (
        <form onSubmit={onConfirmConnect} className="space-y-5">
          <div className="flex items-center justify-between border-l-2 border-sky-500 bg-sky-50/60 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-sky-600" aria-hidden />
              <div>
                <p className="font-semibold text-ink">{clinic.organization_name}</p>
                <p className="text-muted">Code: {clinic.clinic_code} · {clinic.administrative_area}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setClinic(null);
                setErrorMsg(null);
              }}
              className="font-medium text-sky-700 hover:underline"
            >
              Change clinic
            </button>
          </div>

          {/* Step 2a: Select official */}
          <div>
            <p className="mb-2 text-xs font-semibold text-ink">1. Select the healthcare official caring for you</p>
            {clinic.providers.length === 0 ? (
              <p className="text-xs text-muted">No active providers are listed at this clinic right now.</p>
            ) : (
              <div className="divide-y divide-line border-y border-line">
                {clinic.providers.map((p) => {
                  const chosen = selectedProviderId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProviderId(p.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors",
                        chosen ? "bg-sky-50/80" : "hover:bg-sky-50/30",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-full text-xs",
                            chosen ? "bg-sky-600 text-white" : "bg-sky-50 text-sky-700",
                          )}
                        >
                          {chosen ? <Check className="size-4" /> : <Stethoscope className="size-4" />}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-ink">{p.display_name}</p>
                          <p className="text-xs text-muted">
                            {p.specialty} · {p.role === "community_health_worker" ? "CHW / Nurse" : "Doctor / Clinician"}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          chosen ? "bg-sky-600 text-white" : "bg-sky-50 text-sky-700",
                        )}
                      >
                        {chosen ? "Selected" : "Choose"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2b: Explicit consent scopes */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink">
              <ShieldCheck className="size-3.5 text-sky-600" aria-hidden />
              2. Choose what to share (revocable anytime)
            </p>
            <div className="space-y-2">
              {SCOPE_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 transition-colors hover:bg-sky-50/40"
                >
                  <input
                    type="checkbox"
                    checked={scopes.includes(opt.id)}
                    onChange={() => toggleScope(opt.id)}
                    className="mt-0.5 size-4 accent-sky-600"
                  />
                  <div>
                    <p className="text-xs font-semibold text-ink">{opt.label}</p>
                    <p className="text-[11px] text-muted">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {errorMsg && <p className="text-xs font-medium text-high">{errorMsg}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={resetAndClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={connect.isPending || !selectedProviderId || scopes.length === 0}
            >
              {connect.isPending ? "Connecting…" : "Confirm & connect"}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
