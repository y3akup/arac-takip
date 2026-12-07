import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Car, Calendar, Users, Gauge, Plus, Trash2, AlertCircle
} from 'lucide-react';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://gnkqhgwecckpnbmplfqi.supabase.co';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_s8kFm1IzkxT2qtz2lTA09g_a0DIYiEY';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const DEFAULT_CAPACITY = 4;

const INITIAL_VEHICLES = [
  { id: 'v-1', plate: '06 MKE 001', model: 'Skoda Octavia', current_km: 42500, capacity: 4, status: 'Müsait' },
  { id: 'v-2', plate: '06 MKE 002', model: 'Renault Megane', current_km: 38200, capacity: 4, status: 'Müsait' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('calendar');
  const [vehicles, setVehicles] = useState([]);
  const [members, setMembers] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [kmLogs, setKmLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cloudMode, setCloudMode] = useState(true);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [toast, setToast] = useState(null);

  const [resForm, setResForm] = useState({
    vehicle_id: '',
    member_name: '',
    start_clock: '09:00',
    end_clock: '12:00',
    seats: 1,
    route_note: '',
  });

  const [kmForm, setKmForm] = useState({
    vehicle_id: '',
    driver_name: '',
    start_km: '',
    end_km: '',
    route_note: '',
  });

  const [newVehicle, setNewVehicle] = useState({ plate: '', model: '', current_km: '', capacity: 4 });
  const [newMember, setNewMember] = useState({ full_name: '', unit: '' });
  const [bulkMembers, setBulkMembers] = useState('');

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [vRes, mRes, rRes, kRes] = await Promise.all([
        supabase.from('vehicles').select('*').order('created_at', { ascending: true }),
        supabase.from('team_members').select('*').order('full_name', { ascending: true }),
        supabase.from('reservations').select('*').order('start_time', { ascending: true }),
        supabase.from('km_logs').select('*').order('created_at', { ascending: false }),
      ]);

      if (vRes.error) throw vRes.error;
      if (mRes.error) throw mRes.error;
      if (rRes.error) throw rRes.error;
      if (kRes.error) throw kRes.error;

      const loadedVehicles = (vRes.data || []).map((v) => ({
        ...v,
        capacity: Number(v.capacity) || DEFAULT_CAPACITY,
      }));

      setVehicles(loadedVehicles);
      setMembers(mRes.data || []);
      setReservations(rRes.data || []);
      setKmLogs(kRes.data || []);
      setCloudMode(true);

      if (loadedVehicles.length > 0 && !resForm.vehicle_id) {
        setResForm((prev) => ({ ...prev, vehicle_id: loadedVehicles[0].id }));
        setKmForm((prev) => ({
          ...prev,
          vehicle_id: loadedVehicles[0].id,
          start_km: String(loadedVehicles[0].current_km || 0),
        }));
      }
    } catch (err) {
      setCloudMode(false);
      showToast('Supabase hatası: ' + (err?.message || JSON.stringify(err)), 'error');
      const localV = JSON.parse(localStorage.getItem('filo_vehicles') || 'null') || INITIAL_VEHICLES;
      const localM = JSON.parse(localStorage.getItem('filo_members') || '[]');
      const localR = JSON.parse(localStorage.getItem('filo_reservations') || '[]');
      const localK = JSON.parse(localStorage.getItem('filo_km_logs') || '[]');
      setVehicles(localV);
      setMembers(localM);
      setReservations(localR);
      setKmLogs(localK);
      if (localV.length > 0) {
        setResForm((prev) => ({ ...prev, vehicle_id: localV[0].id }));
        setKmForm((prev) => ({ ...prev, vehicle_id: localV[0].id, start_km: String(localV[0].current_km || 0) }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const dayReservations = useMemo(() => {
    return reservations.filter((r) => (r.start_time || '').startsWith(selectedDate));
  }, [reservations, selectedDate]);

  const getOccupiedSeats = (vehicleId, startIso, endIso, excludeId = null) => {
    const startMs = new Date(startIso).getTime();
    const endMs = new Date(endIso).getTime();
    return reservations
      .filter((r) => {
        if (r.vehicle_id !== vehicleId || r.id === excludeId) return false;
        const rStart = new Date(r.start_time).getTime();
        const rEnd = new Date(r.end_time).getTime();
        return startMs < rEnd && endMs > rStart;
      })
      .reduce((sum, r) => sum + (Number(r.seats_used) || 1), 0);
  };

  const handleAddReservation = async (e) => {
    e.preventDefault();
    if (!resForm.vehicle_id || !resForm.member_name) {
      showToast('Lütfen araç ve personel seçin.', 'error');
      return;
    }
    const startIso = `${selectedDate}T${resForm.start_clock}:00`;
    const endIso = `${selectedDate}T${resForm.end_clock}:00`;
    if (new Date(endIso) <= new Date(startIso)) {
      showToast('Bitiş saati başlangıçtan sonra olmalıdır.', 'error');
      return;
    }

    const vehicle = vehicles.find((v) => v.id === resForm.vehicle_id);
    const capacity = Number(vehicle?.capacity) || DEFAULT_CAPACITY;
    const occupied = getOccupiedSeats(resForm.vehicle_id, startIso, endIso);
    const requested = Number(resForm.seats) || 1;

    if (occupied + requested > capacity) {
      const remaining = Math.max(0, capacity - occupied);
      showToast(`Bu saatte araçta yalnızca ${remaining} boş koltuk kaldı!`, 'error');
      return;
    }

    const payload = {
      vehicle_id: resForm.vehicle_id,
      member_name: resForm.member_name,
      start_time: startIso,
      end_time: endIso,
      seats_used: requested,
      route_note: resForm.route_note.trim(),
      status: 'Planlandı',
    };

    try {
      if (cloudMode) {
        let { data, error } = await supabase.from('reservations').insert([payload]).select();
        if (error) {
          const { seats_used, ...fallbackPayload } = payload;
          const retry = await supabase.from('reservations').insert([fallbackPayload]).select();
          if (retry.error) throw retry.error;
          data = [{ ...retry.data[0], seats_used: requested }];
        }
        setReservations((prev) => [...prev, data[0]]);
      } else {
        const localItem = { ...payload, id: `r-${Date.now()}` };
        const updated = [...reservations, localItem];
        setReservations(updated);
        localStorage.setItem('filo_reservations', JSON.stringify(updated));
      }
      setResForm((prev) => ({ ...prev, route_note: '', seats: 1 }));
      showToast(`Rezervasyon kaydedildi (${capacity - (occupied + requested)} boş koltuk kaldı).`);
    } catch (err) {
      showToast('Kayıt hatası: ' + err.message, 'error');
    }
  };

  const handleJoinSeat = async (res) => {
    const driverName = resForm.member_name || (members[0]?.full_name ?? '');
    if (!driverName) {
      showToast('Katılmak için önce yukarıdan kendi adınızı seçin.', 'error');
      return;
    }
    const vehicle = vehicles.find((v) => v.id === res.vehicle_id);
    const capacity = Number(vehicle?.capacity) || DEFAULT_CAPACITY;
    const occupied = getOccupiedSeats(res.vehicle_id, res.start_time, res.end_time);
    if (occupied >= capacity) {
      showToast('Bu seferde boş koltuk kalmadı.', 'error');
      return;
    }

    const newSeats = (Number(res.seats_used) || 1) + 1;
    const updatedNames = res.member_name.includes(driverName)
      ? res.member_name
      : `${res.member_name}, ${driverName}`;

    try {
      if (cloudMode) {
        await supabase
          .from('reservations')
          .update({ member_name: updatedNames, seats_used: newSeats })
          .eq('id', res.id);
      }
      const updated = reservations.map((item) =>
        item.id === res.id ? { ...item, member_name: updatedNames, seats_used: newSeats } : item
      );
      setReservations(updated);
      if (!cloudMode) localStorage.setItem('filo_reservations', JSON.stringify(updated));
      showToast(`${driverName} boş koltuğa eklendi (${capacity - (occupied + 1)} boş koltuk kaldı).`);
    } catch (err) {
      showToast('Koltuğa katılım güncellenemedi.', 'error');
    }
  };

  const handleDeleteReservation = async (id) => {
    if (cloudMode) {
      await supabase.from('reservations').delete().eq('id', id);
    }
    const updated = reservations.filter((r) => r.id !== id);
    setReservations(updated);
    if (!cloudMode) localStorage.setItem('filo_reservations', JSON.stringify(updated));
    showToast('Rezervasyon iptal edildi.');
  };

  const handleAddKmLog = async (e) => {
    e.preventDefault();
    const sKm = Number(kmForm.start_km);
    const eKm = Number(kmForm.end_km);
    if (!kmForm.vehicle_id || !kmForm.driver_name || eKm <= sKm) {
      showToast('Dönüş KM değeri başlangıç KM değerinden büyük olmalıdır.', 'error');
      return;
    }

    const logItem = {
      vehicle_id: kmForm.vehicle_id,
      driver_name: kmForm.driver_name,
      start_km: sKm,
      end_km: eKm,
      route_note: kmForm.route_note.trim(),
    };

    try {
      if (cloudMode) {
        const { data, error } = await supabase.from('km_logs').insert([logItem]).select();
        if (error) throw error;
        await supabase.from('vehicles').update({ current_km: eKm }).eq('id', kmForm.vehicle_id);
        setKmLogs((prev) => [data[0], ...prev]);
      } else {
        const localLog = {
          ...logItem,
          id: `k-${Date.now()}`,
          distance_km: eKm - sKm,
          created_at: new Date().toISOString(),
        };
        const updatedLogs = [localLog, ...kmLogs];
        setKmLogs(updatedLogs);
        localStorage.setItem('filo_km_logs', JSON.stringify(updatedLogs));
      }

      const updatedVehicles = vehicles.map((v) =>
        v.id === kmForm.vehicle_id ? { ...v, current_km: eKm } : v
      );
      setVehicles(updatedVehicles);
      if (!cloudMode) localStorage.setItem('filo_vehicles', JSON.stringify(updatedVehicles));

      setKmForm((prev) => ({ ...prev, start_km: String(eKm), end_km: '', route_note: '' }));
      showToast(`${eKm - sKm} km yol kaydedildi ve araç kilometresi güncellendi.`);
    } catch (err) {
      showToast('KM kaydı hatası: ' + err.message, 'error');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMember.full_name.trim()) return;
    const item = { full_name: newMember.full_name.trim(), unit: newMember.unit.trim() };
    if (cloudMode) {
      const { data, error } = await supabase.from('team_members').insert([item]).select();
      if (!error && data) setMembers((prev) => [...prev, data[0]]);
    } else {
      const updated = [...members, { ...item, id: `m-${Date.now()}` }];
      setMembers(updated);
      localStorage.setItem('filo_members', JSON.stringify(updated));
    }
    setNewMember({ full_name: '', unit: '' });
    showToast('Ekip üyesi eklendi.');
  };

  const handleBulkImport = async () => {
    const names = bulkMembers
      .split('\n')
      .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const rows = names.map((full_name) => ({ full_name, unit: 'Departman' }));
    if (cloudMode) {
      const { data, error } = await supabase.from('team_members').insert(rows).select();
      if (!error && data) setMembers((prev) => [...prev, ...data]);
    } else {
      const updated = [...members, ...rows.map((r, i) => ({ ...r, id: `m-${Date.now()}-${i}` }))];
      setMembers(updated);
      localStorage.setItem('filo_members', JSON.stringify(updated));
    }
    setBulkMembers('');
    showToast(`${names.length} kişi listeye eklendi.`);
  };

  const handleUpdateMember = async (id, currentName, currentUnit) => {
    const updatedName = window.prompt('Yeni Ad Soyad:', currentName);
    if (updatedName === null || !updatedName.trim()) return;
    const updatedUnit = window.prompt('Yeni Birim / Görev:', currentUnit || '');
    if (updatedUnit === null) return;

    try {
      const cleanName = updatedName.trim();
      const cleanUnit = updatedUnit.trim();
      if (cloudMode) {
        const { error } = await supabase
          .from('team_members')
          .update({ full_name: cleanName, unit: cleanUnit })
          .eq('id', id);
        if (error) throw error;
      }
      const updated = members.map((m) =>
        m.id === id ? { ...m, full_name: cleanName, unit: cleanUnit } : m
      );
      setMembers(updated);
      if (!cloudMode) localStorage.setItem('filo_members', JSON.stringify(updated));
      showToast('Ekip üyesi güncellendi.');
    } catch (err) {
      showToast('Güncelleme hatası: ' + err.message, 'error');
    }
  };

  const handleDeleteMember = async (id) => {
    try {
      if (cloudMode) {
        const { error } = await supabase.from('team_members').delete().eq('id', id);
        if (error) throw error;
      }
      const updated = members.filter((m) => m.id !== id);
      setMembers(updated);
      if (!cloudMode) localStorage.setItem('filo_members', JSON.stringify(updated));
      showToast('Ekip üyesi silindi.');
    } catch (err) {
      showToast('Silme hatası: ' + err.message, 'error');
    }
  };

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    if (!newVehicle.plate.trim() || !newVehicle.model.trim()) return;
    const item = {
      plate: newVehicle.plate.trim().toUpperCase(),
      model: newVehicle.model.trim(),
      current_km: Number(newVehicle.current_km) || 0,
      capacity: Number(newVehicle.capacity) || 4,
      status: 'Müsait',
    };
    if (cloudMode) {
      let { data, error } = await supabase.from('vehicles').insert([item]).select();
      if (error) {
        const { capacity, ...fallback } = item;
        const retry = await supabase.from('vehicles').insert([fallback]).select();
        data = [{ ...retry.data[0], capacity: item.capacity }];
      }
      if (data) setVehicles((prev) => [...prev, data[0]]);
    } else {
      const updated = [...vehicles, { ...item, id: `v-${Date.now()}` }];
      setVehicles(updated);
      localStorage.setItem('filo_vehicles', JSON.stringify(updated));
    }
    setNewVehicle({ plate: '', model: '', current_km: '', capacity: 4 });
    showToast('Yeni araç eklendi.');
  };

  const handleDeleteVehicle = async (id) => {
    try {
      if (cloudMode) {
        const { error } = await supabase.from('vehicles').delete().eq('id', id);
        if (error) throw error;
      }
      const updated = vehicles.filter((v) => v.id !== id);
      setVehicles(updated);
      if (!cloudMode) localStorage.setItem('filo_vehicles', JSON.stringify(updated));
      showToast('Araç silindi.');
    } catch (err) {
      showToast('Araç silme hatası: ' + err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">Araç ve koltuk durumları yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-24">
      <header className="bg-slate-900 text-white px-4 py-4 sticky top-0 z-20 shadow">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">Departman Araç & Koltuk Takip</h1>
              <p className="text-xs text-slate-400">4 Kişilik Kapasite • Ortak Havuz</p>
            </div>
          </div>
          <span
            className={`text-xs px-2.5 py-1 rounded-full font-medium ${
              cloudMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {cloudMode ? '● Canlı Bulut' : '● Yerel Mod'}
          </span>
        </div>
      </header>

      {toast && (
        <div className="max-w-3xl mx-auto px-4 mt-3">
          <div
            className={`p-3 rounded-xl text-sm font-medium flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      <main className="max-w-3xl mx-auto p-4 space-y-5">
        {activeTab === 'calendar' && (
          <>
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase">Takvim Tarihi</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="block mt-1 font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm"
                />
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 block">Seçili Gün Sefer</span>
                <span className="text-lg font-bold text-indigo-600">{dayReservations.length} Kayıt</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {vehicles.map((v) => {
                const cap = Number(v.capacity) || 4;
                const vRes = dayReservations.filter((r) => r.vehicle_id === v.id);
                const maxUsed = vRes.reduce((m, r) => Math.max(m, Number(r.seats_used) || 1), 0);
                const freeSeats = Math.max(0, cap - maxUsed);

                return (
                  <div key={v.id} className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {v.plate}
                        </span>
                        <h3 className="font-bold text-slate-800 mt-1">{v.model}</h3>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-slate-500 block">Kapasite: {cap} Kişi</span>
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-full inline-block mt-1 ${
                            freeSeats > 0
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {freeSeats > 0 ? `${freeSeats} Boş Koltuk` : 'Tam Dolu (0 Boş)'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {Array.from({ length: cap }).map((_, idx) => {
                          const isFilled = idx < maxUsed;
                          return (
                            <span
                              key={idx}
                              className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center ${
                                isFilled
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-emerald-50 text-emerald-700 border border-dashed border-emerald-400'
                              }`}
                            >
                              {isFilled ? 'D' : 'B'}
                            </span>
                          );
                        })}
                      </div>
                      <span className="text-xs text-slate-500">
                        {maxUsed}/{cap} Dolu
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddReservation}
              className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3"
            >
              <h2 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                <Plus className="w-4 h-4 text-indigo-600" />
                Yeni Araç / Koltuk Rezervasyonu
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Araç Seçimi</label>
                  <select
                    value={resForm.vehicle_id}
                    onChange={(e) => setResForm({ ...resForm, vehicle_id: e.target.value })}
                    className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.plate} - {v.model} ({v.capacity || 4} Kişilik)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600">Personel</label>
                  {members.length > 0 ? (
                    <select
                      value={resForm.member_name}
                      onChange={(e) => setResForm({ ...resForm, member_name: e.target.value })}
                      className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <option value="">Kişi seçiniz...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.full_name}>
                          {m.full_name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="Ad Soyad yazın"
                      value={resForm.member_name}
                      onChange={(e) => setResForm({ ...resForm, member_name: e.target.value })}
                      className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-medium text-slate-600">Başlangıç</label>
                  <input
                    type="time"
                    value={resForm.start_clock}
                    onChange={(e) => setResForm({ ...resForm, start_clock: e.target.value })}
                    className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">Dönüş</label>
                  <input
                    type="time"
                    value={resForm.end_clock}
                    onChange={(e) => setResForm({ ...resForm, end_clock: e.target.value })}
                    className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">Koltuk (1–4)</label>
                  <select
                    value={resForm.seats}
                    onChange={(e) => setResForm({ ...resForm, seats: Number(e.target.value) })}
                    className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-semibold"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} Kişi ({4 - n} Boş)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <input
                type="text"
                placeholder="Güzergah / Görev notu (örn: Kırıkkale Fabrika ziyareti)"
                value={resForm.route_note}
                onChange={(e) => setResForm({ ...resForm, route_note: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl text-sm transition"
              >
                Rezervasyonu Kaydet
              </button>
            </form>

            <div className="space-y-2.5">
              <h3 className="font-bold text-slate-700 text-sm px-1">
                {selectedDate} Tarihli Rezervasyonlar ve Boş Koltuklar
              </h3>
              {dayReservations.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-500 border border-slate-200">
                  Bu tarih için henüz rezervasyon yok. Tüm araçlarda 4 koltuk boş.
                </div>
              ) : (
                dayReservations.map((r) => {
                  const vehicle = vehicles.find((v) => v.id === r.vehicle_id);
                  const cap = Number(vehicle?.capacity) || 4;
                  const used = Number(r.seats_used) || 1;
                  const empty = Math.max(0, cap - used);
                  const startStr = (r.start_time || '').slice(11, 16);
                  const endStr = (r.end_time || '').slice(11, 16);

                  return (
                    <div
                      key={r.id}
                      className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900">
                              {vehicle?.plate || 'Araç'} ({vehicle?.model || ''})
                            </span>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                              {startStr} – {endStr}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-700 mt-1">{r.member_name}</p>
                          {r.route_note && (
                            <p className="text-xs text-slate-500 mt-0.5">{r.route_note}</p>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteReservation(r.id)}
                          className="text-slate-400 hover:text-rose-600 p-1"
                          title="Rezervasyonu Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-2.5 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {Array.from({ length: cap }).map((_, i) => (
                            <span
                              key={i}
                              className={`px-2 py-0.5 rounded text-xs font-bold ${
                                i < used
                                  ? 'bg-slate-800 text-white'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              {i < used ? `Koltuk ${i + 1}: Dolu` : `Koltuk ${i + 1}: Boş`}
                            </span>
                          ))}
                        </div>
                        {empty > 0 ? (
                          <button
                            onClick={() => handleJoinSeat(r)}
                            className="shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
                          >
                            + Boş Koltuğa Katıl ({empty})
                          </button>
                        ) : (
                          <span className="text-xs font-bold text-rose-600">Araç Dolu</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {activeTab === 'km' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddKmLog}
              className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3"
            >
              <h2 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Gauge className="w-4 h-4 text-indigo-600" />
                Seyahat Sonu Gidiş-Geliş KM Kaydı
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={kmForm.vehicle_id}
                  onChange={(e) => {
                    const v = vehicles.find((item) => item.id === e.target.value);
                    setKmForm({
                      ...kmForm,
                      vehicle_id: e.target.value,
                      start_km: String(v?.current_km || 0),
                    });
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} (Güncel: {v.current_km} km)
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Sürücü Ad Soyad"
                  value={kmForm.driver_name}
                  onChange={(e) => setKmForm({ ...kmForm, driver_name: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  placeholder="Çıkış KM"
                  value={kmForm.start_km}
                  onChange={(e) => setKmForm({ ...kmForm, start_km: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  placeholder="Dönüş KM"
                  value={kmForm.end_km}
                  onChange={(e) => setKmForm({ ...kmForm, end_km: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Güzergah açıklaması"
                value={kmForm.route_note}
                onChange={(e) => setKmForm({ ...kmForm, route_note: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full bg-indigo-600 text-white font-semibold py-2.5 rounded-xl text-sm"
              >
                KM Kaydını Tamamla
              </button>
            </form>

            <div className="space-y-2">
              {kmLogs.map((log) => {
                const v = vehicles.find((item) => item.id === log.vehicle_id);
                const dist = log.distance_km ?? log.end_km - log.start_km;
                return (
                  <div
                    key={log.id}
                    className="bg-white rounded-xl p-3.5 border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-sm text-slate-800">
                        {v?.plate || 'Araç'} • {log.driver_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {log.start_km} km → {log.end_km} km {log.route_note ? `(${log.route_note})` : ''}
                      </p>
                    </div>
                    <span className="font-bold text-sm text-indigo-600">+{dist} km</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'team' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddMember}
              className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3"
            >
              <h2 className="font-bold text-sm text-slate-800">Personel Ekle (Sınırsız Liste)</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Ad Soyad"
                  value={newMember.full_name}
                  onChange={(e) => setNewMember({ ...newMember, full_name: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Birim / Görev"
                  value={newMember.unit}
                  onChange={(e) => setNewMember({ ...newMember, unit: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 text-white font-semibold py-2 rounded-xl text-sm"
              >
                Kişiyi Listeye Ekle
              </button>
            </form>

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-2.5">
              <h3 className="font-bold text-sm text-slate-800">WhatsApp Listesinden Toplu Yapıştır</h3>
              <textarea
                rows={4}
                placeholder="Her satıra bir isim yapıştırın..."
                value={bulkMembers}
                onChange={(e) => setBulkMembers(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
              />
              <button
                onClick={handleBulkImport}
                className="w-full bg-slate-800 text-white font-semibold py-2 rounded-xl text-sm"
              >
                Toplu İçe Aktar ({members.length} Kayıtlı Kişi)
              </button>
            </div>

            <div className="bg-white rounded-2xl divide-y divide-slate-100 border border-slate-200">
              {members.map((m) => (
                <div key={m.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-medium text-slate-800">{m.full_name}</span>
                    <span className="text-xs text-slate-500 ml-2">({m.unit || 'Ekip'})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleUpdateMember(m.id, m.full_name, m.unit)}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 px-2 py-1 rounded"
                    >
                      Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMember(m.id)}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded"
                      title="Kişiyi Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'vehicles' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddVehicle}
              className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3"
            >
              <h2 className="font-bold text-sm text-slate-800">Yeni Şirket Aracı Ekle</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Plaka (06 ABC 123)"
                  value={newVehicle.plate}
                  onChange={(e) => setNewVehicle({ ...newVehicle, plate: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Marka / Model"
                  value={newVehicle.model}
                  onChange={(e) => setNewVehicle({ ...newVehicle, model: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  placeholder="Güncel KM"
                  value={newVehicle.current_km}
                  onChange={(e) => setNewVehicle({ ...newVehicle, current_km: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={newVehicle.capacity}
                  onChange={(e) => setNewVehicle({ ...newVehicle, capacity: Number(e.target.value) })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 text-white font-semibold py-2 rounded-xl text-sm"
              >
                Aracı Kaydet (Varsayılan 4 Kişilik)
              </button>
            </form>

            <div className="space-y-2.5">
              {vehicles.map((v) => (
                <div
                  key={v.id}
                  className="bg-white rounded-2xl p-4 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {v.plate} – {v.model}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Güncel KM: {v.current_km} km • Kapasite: {v.capacity || 4} Kişi
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                      {v.capacity || 4} Koltuk
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteVehicle(v.id)}
                      className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg"
                      title="Aracı Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 px-2 py-2 z-20">
        <div className="max-w-3xl mx-auto grid grid-cols-4 gap-1">
          {[
            { id: 'calendar', label: 'Takvim & Koltuk', icon: Calendar },
            { id: 'km', label: 'KM Takip', icon: Gauge },
            { id: 'team', label: `Ekip (${members.length})`, icon: Users },
            { id: 'vehicles', label: `Araçlar (${vehicles.length})`, icon: Car },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center py-1.5 rounded-xl text-xs font-semibold ${
                  active ? 'text-indigo-600 bg-indigo-50' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
