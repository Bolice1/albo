"use client";

import { Skeleton, StateBlock } from "@/components/domain";
import { ClinicCheckInDialog } from "@/components/domain/clinic-checkin-dialog";
import { FacilityMap } from "@/components/domain/facility-map";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Segmented, inputClass } from "@/components/ui/primitives";
import { ScrollLine } from "@/components/ui/reveal";
import { Select } from "@/components/ui/select";
import { CareMapIcon, ProviderIcon } from "@/components/ui/section-icons";
import { useCreateReferral, useFacilities, useFacilityDetail, useProviders } from "@/lib/api/hooks";
import type { Facility, PublicProvider } from "@/lib/api/types";
import { cn, relativeTime } from "@/lib/format";
import { ArrowUpRight, Car, Clock, Compass, Footprints, Phone, QrCode, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";

const STALE_AFTER_DAYS = 90;

export default function FindCarePage() {
  const [directory, setDirectory] = useState<"facilities" | "providers">("facilities");
  const [q, setQ] = useState("");
  const deferredQ = useDeferredValue(q);
  const { data, isLoading, isError } = useFacilities(deferredQ);
  const { data: providers, isLoading: providersLoading } = useProviders(deferredQ);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [travelMode, setTravelMode] = useState<"driving" | "walking">("driving");
  const [geoStatus, setGeoStatus] = useState<"idle" | "locating" | "denied">("idle");
  const [referralOpen, setReferralOpen] = useState(false);
  const [contactProvider, setContactProvider] = useState<PublicProvider | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);

  const selected = data?.find((f) => f.id === selectedId) ?? null;
  const { data: facilityDetail, isFetching: detailFetching } = useFacilityDetail(
    selectedId,
    coords ? { from_lat: coords.lat, from_lng: coords.lng, travel_mode: travelMode } : undefined,
  );

  const isStale = (f: Facility) => Date.now() - new Date(f.last_verified_at).getTime() > STALE_AFTER_DAYS * 86_400_000;
  const recent = data?.filter((f) => !isStale(f)) ?? [];
  const older = data?.filter(isStale) ?? [];

  function requestTravelEstimate() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("denied");
      return;
    }
    setGeoStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setGeoStatus("idle");
      },
      () => {
        setGeoStatus("denied");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  }

  return (
    <div className="relative grid gap-6 lg:h-[calc(100dvh-7rem)] lg:grid-cols-[minmax(320px,440px)_1fr]">
      <section className="flex min-h-0 flex-col py-1 lg:pr-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="inline-flex items-center gap-2.5 font-[var(--font-display)] text-xl font-semibold tracking-tight text-ink">
            <CareMapIcon /> Find care
          </h1>
          <Segmented<"facilities" | "providers">
            label="Care directory"
            value={directory}
            onChange={setDirectory}
            options={[
              { value: "facilities", label: "Facilities" },
              { value: "providers", label: "Providers" },
            ]}
          />
        </div>
        <p className="mb-4 text-xs text-muted">
          {directory === "facilities"
            ? "Facility details come from the listed source. Always confirm before travelling."
            : "Public verified provider directory. Confirm availability before visiting."}
        </p>

        <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs">
          <p className="text-ink-soft">
            Visiting an Albo clinic? <strong className="text-ink">Scan its QR code</strong> to select your doctor or nurse.
          </p>
          <Button type="button" variant="accent" size="sm" onClick={() => setCheckInOpen(true)} className="shrink-0">
            <QrCode className="size-3.5" aria-hidden /> Scan clinic
          </Button>
        </div>

        <div className="relative mb-4">
          <label htmlFor="facility-search" className="sr-only">
            {directory === "facilities" ? "Search facilities or services" : "Search providers or specialties"}
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="facility-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={directory === "facilities" ? "Search facilities or services" : "Search providers or specialties"}
            className={cn(inputClass, "rounded-full pl-10")}
          />
        </div>

        <div className="-mx-1 min-h-0 flex-1 space-y-5 overflow-y-auto px-1">
          {directory === "facilities" ? (
            <>
              {isLoading && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20" />)}
              {isError && <StateBlock kind="unavailable" title="Facility search is unavailable" description="Please try again shortly." />}
              {data?.length === 0 && <StateBlock kind="empty" title="No facilities match your search" description="Try a different service or name." />}

              {recent.length > 0 && (
                <FacilityGroup title="Recently verified" items={recent} selectedId={selectedId} onSelect={setSelectedId} />
              )}
              {older.length > 0 && (
                <FacilityGroup title="Not recently verified" items={older} selectedId={selectedId} onSelect={setSelectedId} stale />
              )}
            </>
          ) : (
            <ul className="space-y-2.5">
              {providersLoading && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20" />)}
              {providers?.length === 0 && (
                <StateBlock kind="empty" title="No providers match your search" description="Try a different specialty or area." />
              )}
              {providers?.map((p) => (
                <li
                  key={p.id}
                  className="rounded-2xl border border-line bg-white p-3.5 transition-[border-color,background-color] duration-150 hover:border-sky-300"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl border border-sky-200 bg-sky-50">
                      <ProviderIcon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{p.display_name}</p>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            p.accepting_referrals ? "bg-low-bg text-low" : "bg-neutral-bg text-neutral",
                          )}
                        >
                          {p.accepting_referrals ? "Accepting" : "Full"}
                        </span>
                      </div>
                      <p className="text-xs text-ink-soft">{p.specialty}</p>
                      <p className="mt-1 text-[11px] text-muted">
                        {p.organization_name} · {p.administrative_area}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[10px] text-muted">
                          Languages: {p.languages.join(", ")} · {p.verified_source}
                        </p>
                        {p.accepting_referrals && (
                          <Button size="sm" variant="secondary" onClick={() => setContactProvider(p)}>
                            Contact provider <ArrowUpRight className="size-3.5" aria-hidden />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="relative mt-4 pt-4">
          <ScrollLine orientation="horizontal" className="absolute inset-x-0 top-0" />
          {selected ? (
            <div className="mb-3 space-y-3 rounded-2xl border border-line bg-white p-3.5">
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Address</dt>
                  <dd className="text-right font-medium text-ink">{selected.address}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Contact</dt>
                  <dd className="font-medium text-ink">{selected.contact ?? "Not listed"}</dd>
                </div>
                {(facilityDetail?.opening_hours_summary ?? selected.opening_hours_summary) && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Hours</dt>
                    <dd className="text-right font-medium text-ink">
                      {facilityDetail?.opening_hours_summary ?? selected.opening_hours_summary}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Source</dt>
                  <dd className="text-ink-soft">{selected.source} · {relativeTime(selected.last_verified_at)}</dd>
                </div>
              </dl>

              <div className="border-t border-line pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTravelMode("driving")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        travelMode === "driving"
                          ? "border-sky-300 bg-sky-50 text-sky-800"
                          : "border-line text-muted hover:text-ink",
                      )}
                    >
                      <Car className="size-3" aria-hidden /> Driving
                    </button>
                    <button
                      type="button"
                      onClick={() => setTravelMode("walking")}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        travelMode === "walking"
                          ? "border-sky-300 bg-sky-50 text-sky-800"
                          : "border-line text-muted hover:text-ink",
                      )}
                    >
                      <Footprints className="size-3" aria-hidden /> Walking
                    </button>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={geoStatus === "locating" || detailFetching}
                    onClick={requestTravelEstimate}
                  >
                    <Compass className="size-3.5" aria-hidden />
                    {geoStatus === "locating" ? "Locating…" : "Estimate travel time"}
                  </Button>
                </div>

                {facilityDetail?.directions?.directions_available ? (
                  <p className="mt-2 rounded-xl border border-sky-200/80 bg-sky-50/50 px-2.5 py-1.5 text-[11px] text-ink-soft">
                    <strong className="text-ink">
                      ~{facilityDetail.directions.distance_km} km · {facilityDetail.directions.estimated_travel_minutes} min ({facilityDetail.directions.travel_mode})
                    </strong>
                    {" — "}
                    {facilityDetail.directions.route_summary_note}
                  </p>
                ) : geoStatus === "denied" || (coords && facilityDetail?.directions && !facilityDetail.directions.directions_available) ? (
                  <p className="mt-2 rounded-xl border border-line bg-surface-muted/50 px-2.5 py-1.5 text-[11px] text-muted">
                    {facilityDetail?.directions?.route_summary_note ??
                      "Location isn't shared — routing estimate unavailable. Confirm opening hours before travelling."}
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] text-muted">
                    {facilityDetail?.availability_caveat ??
                      selected.availability_caveat ??
                      "Travel estimation is opt-in and only uses your location if you click above."}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="mb-3 text-xs text-muted">Select a facility to see its hours, opt-in travel estimate, and contact request options.</p>
          )}
          <Button variant="accent" size="lg" className="w-full" disabled={!selected} onClick={() => setReferralOpen(true)}>
            Request referral <ArrowUpRight />
          </Button>
        </div>
      </section>

      <div className="relative hidden min-h-0 lg:block lg:pl-6">
        <ScrollLine orientation="vertical" className="absolute inset-y-0 left-0" />
        <FacilityMap facilities={data ?? []} selectedId={selectedId} onSelect={setSelectedId} />
      </div>

      <ReferralDialog
        facility={referralOpen ? selected : null}
        provider={contactProvider}
        onClose={() => {
          setReferralOpen(false);
          setContactProvider(null);
        }}
      />
      <ClinicCheckInDialog open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </div>
  );
}

function FacilityGroup({
  title,
  items,
  selectedId,
  onSelect,
  stale,
}: {
  title: string;
  items: Facility[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  stale?: boolean;
}) {
  return (
    <div>
      <h2 className="mb-2 text-xs font-semibold text-ink-soft">{title}</h2>
      <ul className="space-y-2">
        {items.map((f) => {
          const active = f.id === selectedId;
          return (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => onSelect(f.id)}
                aria-pressed={active}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-[border-color,background-color] duration-150",
                  active
                    ? "border-sky-400 bg-sky-50/75"
                    : "border-line bg-white hover:border-sky-300 hover:bg-sky-50/30",
                )}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-sky-200/80 bg-sky-50/70">
                  <CareMapIcon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{f.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {f.type} · {f.services.slice(0, 2).join(", ")}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[11px] text-muted">
                  {stale ? (
                    <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                      <Clock className="size-3 text-sky-500" /> Check info
                    </span>
                  ) : (
                    <>Verified<br />{relativeTime(f.last_verified_at)}</>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const REASONS = ["Routine check-up", "Lifestyle guidance", "Follow-up on an indicator", "Other"];

function ReferralDialog({
  facility,
  provider,
  onClose,
}: {
  facility: Facility | null;
  provider: PublicProvider | null;
  onClose: () => void;
}) {
  const create = useCreateReferral();
  const [reason, setReason] = useState(REASONS[0]);
  const [date, setDate] = useState("");
  const [done, setDone] = useState(false);
  const open = Boolean(facility || provider);

  const close = () => {
    setDone(false);
    create.reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={provider ? "Contact verified provider" : "Request referral"}
      description={provider ? `${provider.display_name} · ${provider.organization_name}` : facility?.name}
    >
      {done ? (
        <StateBlock
          kind="empty"
          title="Request sent"
          description={
            provider
              ? "Your contact request was sent. Track status updates in Referrals & visits. This is not an emergency service."
              : "The facility will review your request. You can follow its status in Referrals & visits. This is not an emergency service."
          }
          action={<Button onClick={close}>Done</Button>}
        />
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (provider) {
              create.mutate(
                {
                  provider_user_id: provider.user_account_id ?? provider.id,
                  type: "provider_contact_request",
                  reason_category: reason,
                  preferred_date: date ? new Date(date).toISOString() : null,
                },
                { onSuccess: () => setDone(true) },
              );
              return;
            }
            if (!facility) return;
            create.mutate(
              {
                facility_id: facility.id,
                type: "facility_referral",
                reason_category: reason,
                preferred_date: date ? new Date(date).toISOString() : null,
              },
              { onSuccess: () => setDone(true) },
            );
          }}
        >
          <Field id="reason" label="Reason">
            <Select
              id="reason"
              value={reason}
              onChange={setReason}
              options={REASONS.map((r) => ({ value: r, label: r }))}
            />
          </Field>
          <Field id="date" label="Preferred date" optional>
            <input id="date" type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <p className="flex items-start gap-2 rounded-xl bg-high-bg px-3 py-2.5 text-xs text-ink">
            <Phone className="mt-0.5 size-3.5 shrink-0 text-high" aria-hidden />
            For urgent symptoms, contact emergency services or go to the nearest facility instead of waiting for a reply.
          </p>
          {create.isError && <p role="alert" className="text-sm text-high">{create.error.message}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending ? "Sending…" : "Send request"}</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
