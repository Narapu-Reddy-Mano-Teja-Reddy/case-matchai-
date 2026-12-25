import { useEffect, useState } from "react";
import { Building2, ExternalLink, MapPin, Navigation, Phone, Send } from "lucide-react";
import { MapContainer, Marker, Popup, Polyline, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { AppShell } from "@/components/AppShell";
import { apiFetch, type IndiaHospital, type SchemeInfo } from "@/lib/v2Api";

const REFERRAL_STATUSES = ["draft", "submitted", "under_review", "accepted", "scheduled", "completed", "declined"] as const;

export function IndiaHospitalsPage() {
  const [hospitals, setHospitals] = useState<IndiaHospital[]>([]);
  const [schemes, setSchemes] = useState<SchemeInfo[]>([]);
  const [notice, setNotice] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [schemeFilter, setSchemeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [routeInfo, setRouteInfo] = useState<string | null>(null);

  const [referrals, setReferrals] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const loadHospitals = async () => {
    const params = new URLSearchParams();
    if (stateFilter !== "all") params.set("state", stateFilter);
    if (typeFilter !== "all") params.set("hospital_type", typeFilter);
    if (schemeFilter !== "all") params.set("scheme", schemeFilter);
    if (search.trim()) params.set("search", search.trim());
    if (userPos) {
      params.set("lat", String(userPos.lat));
      params.set("lng", String(userPos.lng));
    }
    const res = await apiFetch<{ hospitals: IndiaHospital[]; schemes: SchemeInfo[]; notice: string }>(
      `/api/v2/hospitals/india?${params.toString()}`
    );
    setHospitals(res.hospitals);
    setSchemes(res.schemes);
    setNotice(res.notice);
  };

  const loadReferrals = async () => {
    const res = await apiFetch<{ referrals: any[] }>("/api/v2/referrals");
    setReferrals(res.referrals);
  };

  useEffect(() => {
    loadHospitals();
  }, [stateFilter, typeFilter, schemeFilter, userPos]);

  useEffect(() => {
    loadReferrals();
  }, []);

  const locateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setMsg("Location permission denied — showing default AP/Telangana center.")
    );
  };

  const handleRoute = async (h: IndiaHospital) => {
    const origin = userPos || { lat: 17.385, lng: 78.4867 }; // Hyderabad default reference point
    setRouteInfo("Calculating driving route via OSRM...");
    try {
      const res = await apiFetch(`/api/v2/hospitals/route?from_lat=${origin.lat}&from_lng=${origin.lng}&to_lat=${h.lat}&to_lng=${h.lng}`);
      if (res.available && res.geometry?.coordinates) {
        setRouteCoords(res.geometry.coordinates.map(([lng, lat]: [number, number]) => [lat, lng]));
        setRouteInfo(`Route to ${h.name}: ${res.distance_km} km • ~${res.duration_min} min (OSRM)`);
      } else {
        setRouteInfo(res.error || "Route unavailable.");
      }
    } catch (e: any) {
      setRouteInfo(e.message);
    }
  };

  const handleCreateReferral = async (h: IndiaHospital) => {
    try {
      await apiFetch("/api/v2/referrals", {
        method: "POST",
        body: JSON.stringify({
          hospital_id: h.id,
          hospital_name: h.name,
          scheme_used: h.schemes[0] || "Self-Pay / Insurance",
          specialty: h.specialties[0] || "Pulmonology",
          urgency: "semi-urgent",
          notes: `Referral initiated from CaseTwin 2.0 India Hospital Discovery (${h.city}, ${h.state}).`,
        }),
      });
      setMsg(`Referral submitted to tracking queue for ${h.name}.`);
      await loadReferrals();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const handleUpdateReferralStatus = async (id: string, status: string) => {
    await apiFetch(`/api/v2/referrals/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await loadReferrals();
  };

  const mapCenter: [number, number] = userPos
    ? [userPos.lat, userPos.lng]
    : hospitals[0]
    ? [hospitals[0].lat, hospitals[0].lng]
    : [16.9, 79.8];

  return (
    <AppShell breadcrumb="India Hospitals, Schemes & Referrals">
      <div className="space-y-6">
        {/* Official Schemes */}
        <section className="grid gap-3 md:grid-cols-3">
          {schemes.map((s) => (
            <div key={s.id} className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-xs dark:bg-slate-900 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-900 dark:text-blue-200">{s.name}</span>
                <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-200">Helpline {s.helpline}</span>
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-400">{s.description}</p>
              <a href={s.official_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">
                Verify on Official Portal <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Building2 className="h-5 w-5 text-cyan-600" /> Andhra Pradesh &amp; Telangana Hospital Directory ({hospitals.length})
            </h1>
            <button onClick={locateMe} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <MapPin className="h-3.5 w-3.5 text-blue-600" /> {userPos ? "Location Active" : "Sort by My Location"}
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <select className="mr-select" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <option value="all">All States (AP &amp; TS)</option>
              <option value="Andhra Pradesh">Andhra Pradesh</option>
              <option value="Telangana">Telangana</option>
            </select>
            <select className="mr-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">Govt &amp; Private</option>
              <option value="government">Government</option>
              <option value="private">Private</option>
            </select>
            <select className="mr-select" value={schemeFilter} onChange={(e) => setSchemeFilter(e.target.value)}>
              <option value="all">All Schemes</option>
              <option value="PM-JAY">Ayushman Bharat PM-JAY</option>
              <option value="AP Aarogyasri">AP Aarogyasri</option>
              <option value="Telangana Aarogyasri">Telangana Aarogyasri</option>
            </select>
            <div className="flex gap-1.5">
              <input className="mr-input" placeholder="Search city/hospital..." value={search} onChange={(e) => setSearch(e.target.value)} />
              <button onClick={loadHospitals} className="rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white">Go</button>
            </div>
          </div>
          {notice && <p className="text-[11px] text-slate-500">{notice}</p>}
          {msg && <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs text-emerald-800">{msg}</p>}
          {routeInfo && <p className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs text-blue-800">{routeInfo}</p>}
        </section>

        {/* Map + List */}
        <section className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-6 h-[460px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm">
            <MapContainer center={mapCenter} zoom={7} className="h-full w-full">
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
              {hospitals.map((h) => (
                <Marker key={h.id} position={[h.lat, h.lng]}>
                  <Popup>
                    <div className="text-xs space-y-1">
                      <strong>{h.name}</strong>
                      <div>{h.city}, {h.state}</div>
                      <div>{h.schemes.join(", ") || "Confirm schemes directly"}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}
              {routeCoords.length > 0 && <Polyline positions={routeCoords} color="#2563eb" weight={4} />}
            </MapContainer>
          </div>

          <div className="lg:col-span-6 max-h-[460px] overflow-y-auto space-y-3 pr-1">
            {hospitals.map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-xs space-y-2 dark:bg-slate-900 dark:border-slate-800">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{h.name}</h3>
                    <p className="text-slate-500">{h.city}, {h.district}, {h.state} {h.distance_km != null ? `• ${h.distance_km} km` : ""}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${h.hospital_type === "government" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"}`}>
                    {h.hospital_type}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {h.schemes.length > 0 ? h.schemes.map((sc) => (
                    <span key={sc} className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">{sc}</span>
                  )) : (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">Verify scheme empanelment directly</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600">{h.specialties.join(" • ")}</p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                  {h.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {h.phone}</span>}
                  <a href={h.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                    Source: {h.source_name} <ExternalLink className="h-3 w-3" />
                  </a>
                  <span className="text-slate-400">Updated: {h.last_updated}</span>
                </div>
                <div className="flex gap-2 pt-1">
                  <button onClick={() => handleRoute(h)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100">
                    <Navigation className="h-3 w-3" /> Route (OSRM)
                  </button>
                  <button onClick={() => handleCreateReferral(h)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700">
                    <Send className="h-3 w-3" /> Create Referral
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Referral Tracker */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Referral Status Tracker ({referrals.length})</h2>
          {referrals.length === 0 ? (
            <p className="text-xs text-slate-500">No referrals created yet. Click "Create Referral" on any hospital card above.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Hospital</th>
                    <th className="py-2 px-2">Scheme</th>
                    <th className="py-2 px-2">Specialty</th>
                    <th className="py-2 px-2">Urgency</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {referrals.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{r.hospital_name}</td>
                      <td className="py-2 px-2">{r.scheme_used || "—"}</td>
                      <td className="py-2 px-2">{r.specialty || "—"}</td>
                      <td className="py-2 px-2 capitalize">{r.urgency}</td>
                      <td className="py-2 px-2">
                        <select
                          value={r.status}
                          onChange={(e) => handleUpdateReferralStatus(r.id, e.target.value)}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold"
                        >
                          {REFERRAL_STATUSES.map((st) => (
                            <option key={st} value={st}>{st.replace("_", " ")}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pl-2 text-slate-500">{new Date(r.updated_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
