import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Car, Calendar, Users, Gauge, Plus, Trash2, AlertCircle, ShieldCheck, LogIn, LogOut, UserCheck, X, Download
} from 'lucide-react';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://gnkqhgwecckpnbmplfqi.supabase.co';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_s8kFm1IzkxT2qtz2lTA09g_a0DIYiEY';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

const DEFAULT_CAPACITY = 4;
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'Ankara90!';

const normalizeTr = (text = '') =>
  text
    .toString()
    .trim()
    .toLocaleLowerCase('tr')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/i̇/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');

const parseNamesList = (memberNameStr = '') =>
  String(memberNameStr)
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);

const hasDuplicateName = (memberNameStr = '', candidateName = '') => {
  const existingNorms = parseNamesList(memberNameStr).map((n) => normalizeTr(n));
  return existingNorms.includes(normalizeTr(candidateName));
};

const hasDuplicateInArray = (nameArr = []) => {
  const seen = new Set();
  for (const raw of nameArr) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const norm = normalizeTr(clean);
    if (seen.has(norm)) return clean;
    seen.add(norm);
  }
  return null;
};

const getMemberExpectedPassword = (fullName = '') => {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .map((p) => normalizeTr(p).replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);

  if (parts.length === 0) return '';

  const firstName = parts[0];
  if (firstName.length >= 5) {
    return firstName.slice(0, 5);
  }

  const remainingParts = parts.slice(1).join('');
  return (firstName + remainingParts).slice(0, 5);
};

const clockToMinutes = (clockStr = '') => {
  const match = clockStr.match(/(\d{2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
};

const extractDatePart = (isoOrDateStr = '') => {
  const match = String(isoOrDateStr).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
};

const extractClockPart = (isoOrClockStr = '') => {
  const tMatch = String(isoOrClockStr).match(/T(\d{2}:\d{2})/);
  if (tMatch) return tMatch[1];
  const spaceMatch = String(isoOrClockStr).match(/\s(\d{2}:\d{2})/);
  if (spaceMatch) return spaceMatch[1];
  const plainMatch = String(isoOrClockStr).match(/^(\d{2}:\d{2})/);
  return plainMatch ? plainMatch[1] : '';
};

const formatLocalDateIso = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getWeekdaysForDate = (dateIsoStr) => {
  const [y, m, d] = String(dateIsoStr || '').split('-').map(Number);
  const base = y && m && d ? new Date(y, m - 1, d) : new Date();
  const jsDay = base.getDay();
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diffToMonday);

  const labels = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum'];
  return labels.map((label, idx) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    const iso = formatLocalDateIso(dt);
    const shortDayMonth = `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}`;
    return { label, iso, shortDayMonth };
  });
};

const escapeCsvCell = (value) => {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
};

const downloadCsvFile = (filename, headers, rows) => {
  const csvLines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((row) => row.map(escapeCsvCell).join(';')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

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
  const [selectedDate, setSelectedDate] = useState(() => formatLocalDateIso(new Date()));
  const [toast, setToast] = useState(null);

  const [joinTargetRes, setJoinTargetRes] = useState(null);
  const [joinSelectedMember, setJoinSelectedMember] = useState('');

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportRange, setReportRange] = useState(() => {
    const today = formatLocalDateIso(new Date());
    return { startDate: today, endDate: today };
  });

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('filo_active_user') || 'null');
    } catch {
      return null;
    }
  });
  const [loginNameInput, setLoginNameInput] = useState('');
  const [loginPasswordInput, setLoginPasswordInput] = useState('');
  const [showLoginBox, setShowLoginBox] = useState(false);

  const [resForm, setResForm] = useState({
    vehicle_id: '',
    passenger_names: [''],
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
  const [newMember, setNewMember] = useState({ full_name: '', unit: '', role: 'member' });
  const [bulkMembers, setBulkMembers] = useState('');

  const isAdmin = currentUser?.role === 'admin';

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const weekdays = useMemo(() => getWeekdaysForDate(selectedDate), [selectedDate]);

  const openReportModal = () => {
    if (!isAdmin) {
      showToast('Rapor alma yetkisi yalnızca Admin kullanıcılarına açıktır.', 'error');
      return;
    }
    const weekStart = weekdays[0]?.iso || selectedDate;
    const weekEnd = weekdays[weekdays.length - 1]?.iso || selectedDate;
    setReportRange({ startDate: weekStart, endDate: weekEnd });
    setShowReportModal(true);
  };

  const handleConfirmReportRangeCsv = (e) => {
    e.preventDefault();
    if (!isAdmin) {
      showToast('Rapor alma yetkisi yalnızca Admin kullanıcılarına açıktır.', 'error');
      return;
    }

    const { startDate, endDate } = reportRange;
    if (!startDate || !endDate) {
      showToast('Lütfen başlangıç ve bitiş tarihlerini seçin.', 'error');
      return;
    }

    if (endDate < startDate) {
      showToast('Bitiş tarihi başlangıç tarihinden önce olamaz.', 'error');
      return;
    }

    const memberUnitMap = new Map(
      members.map((m) => [normalizeTr(m.full_name || ''), (m.unit || '').trim()])
    );
    const vehiclePlateMap = new Map(
      vehicles.map((v) => [String(v.id), (v.plate || '').trim()])
    );

    const reportRows = reservations
      .filter((r) => {
        const resDate = extractDatePart(r.start_time);
        return resDate >= startDate && resDate <= endDate;
      })
      .sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || '')))
      .map((r) => {
        const names = parseNamesList(r.member_name);
        const requesterName = names[0] || r.member_name || '';
        const unitName = memberUnitMap.get(normalizeTr(requesterName)) || '-';
        const vehiclePlate = vehiclePlateMap.get(String(r.vehicle_id)) || '-';
        const passengerCount = Number(r.seats_used) || names.length || 1;
        return [
          requesterName,
          unitName,
          vehiclePlate,
          extractDatePart(r.start_time),
          r.route_note || '-',
          passengerCount,
        ];
      });

    downloadCsvFile(
      `arac-kullanim-raporu-${startDate}-${endDate}.csv`,
      ['Aracı Alan Kişi', 'Bölüm', 'Araç Plakası', 'Tarih', 'Gittiği Yer', 'Gittiği Kişi Sayısı'],
      reportRows
    );
    setShowReportModal(false);
    showToast(`${startDate} – ${endDate} aralığı için ${reportRows.length} kayıtlı CSV raporu indirildi.`);
  };

  const syncUserState = (userObj) => {
    setCurrentUser(userObj);
    if (userObj) {
      localStorage.setItem('filo_active_user', JSON.stringify(userObj));
      setResForm((prev) => {
        const nextNames = [...(prev.passenger_names || [''])];
        if (!nextNames[0]) nextNames[0] = userObj.full_name;
        return { ...prev, passenger_names: nextNames };
      });
      setKmForm((prev) => ({ ...prev, driver_name: userObj.full_name }));
    } else {
      localStorage.removeItem('filo_active_user');
    }
  };

  const handleSeatCountChange = (nextSeatCount) => {
    const count = Math.max(1, Number(nextSeatCount) || 1);
    setResForm((prev) => {
      const currentArr = Array.isArray(prev.passenger_names) ? prev.passenger_names : [''];
      const resized = Array.from({ length: count }, (_, idx) => currentArr[idx] || '');
      return {
        ...prev,
        seats: count,
        passenger_names: resized,
      };
    });
  };

  const handlePassengerSlotChange = (slotIndex, selectedName) => {
    setResForm((prev) => {
      const updatedSlots = Array.from({ length: prev.seats || 1 }, (_, idx) =>
        idx === slotIndex ? selectedName : (prev.passenger_names?.[idx] || '')
      );
      return {
        ...prev,
        passenger_names: updatedSlots,
      };
    });
  };

  const handleLogin = (selectedFullName = '') => {
    const rawName = (selectedFullName || loginNameInput).trim();
    const enteredPass = loginPasswordInput.trim();

    if (!rawName) {
      showToast('Lütfen kullanıcı adınızı yazın veya listeden seçin.', 'error');
      return;
    }

    if (!enteredPass) {
      showToast('Lütfen giriş şifresini girin.', 'error');
      return;
    }

    const queryNorm = normalizeTr(rawName);
    const foundMember = members.find((m) => normalizeTr(m.full_name || '') === queryNorm);
    const resolvedName = foundMember ? foundMember.full_name : rawName;
    const resolvedRole = foundMember
      ? foundMember.role === 'admin'
        ? 'admin'
        : 'member'
      : enteredPass === ADMIN_PASSWORD
      ? 'admin'
      : 'member';

    if (resolvedRole === 'admin') {
      if (enteredPass !== ADMIN_PASSWORD) {
        showToast('Giriş şifresi hatalı.', 'error');
        return;
      }
    } else {
      const expectedMemberPass = getMemberExpectedPassword(resolvedName);
      if (normalizeTr(enteredPass) !== expectedMemberPass) {
        showToast('Giriş şifresi hatalı.', 'error');
        return;
      }
    }

    const activeObj = {
      id: foundMember ? foundMember.id : `u-${Date.now()}`,
      full_name: resolvedName,
      unit: foundMember?.unit || 'Ekip',
      role: resolvedRole,
    };

    syncUserState(activeObj);
    setLoginNameInput('');
    setLoginPasswordInput('');
    setShowLoginBox(false);
    showToast(
      `${activeObj.full_name} olarak giriş yapıldı (${resolvedRole === 'admin' ? 'Admin Yetkili' : 'Standart Kullanıcı'}).`
    );
  };

  const handleLogout = () => {
    syncUserState(null);
    setLoginPasswordInput('');
    showToast('Çıkış yapıldı.');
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
      const loadedMembers = mRes.data || [];

      setVehicles(loadedVehicles);
      setMembers(loadedMembers);
      setReservations(rRes.data || []);
      setKmLogs(kRes.data || []);
      setCloudMode(true);

      if (currentUser) {
        const matched = loadedMembers.find(
          (m) => normalizeTr(m.full_name || '') === normalizeTr(currentUser.full_name || '')
        );
        if (matched) {
          syncUserState({
            id: matched.id,
            full_name: matched.full_name,
            unit: matched.unit || 'Ekip',
            role: matched.role === 'admin' ? 'admin' : 'member',
          });
        }
      }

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
    return reservations.filter((r) => extractDatePart(r.start_time) === selectedDate);
  }, [reservations, selectedDate]);

  const hasTimeOverlap = (resItem, dateStr, startMin, endMin) => {
    if (resItem.vehicle_id !== resForm.vehicle_id) return false;
    if (extractDatePart(resItem.start_time) !== dateStr) return false;

    const rStartMin = clockToMinutes(extractClockPart(resItem.start_time));
    const rEndMin = clockToMinutes(extractClockPart(resItem.end_time));

    if (rStartMin === null || rEndMin === null) return true;
    return startMin < rEndMin && endMin > rStartMin;
  };

  const handleAddReservation = async (e) => {
    e.preventDefault();
    const requested = Number(resForm.seats) || 1;
    const slots = Array.from({ length: requested }, (_, idx) =>
      String(resForm.passenger_names?.[idx] || '').trim()
    );

    if (!resForm.vehicle_id) {
      showToast('Lütfen araç seçin.', 'error');
      return;
    }

    const emptySlotIndex = slots.findIndex((name) => !name);
    if (emptySlotIndex !== -1) {
      showToast(`Lütfen ${emptySlotIndex + 1}. yolcu için ekip listesinden isim seçin.`, 'error');
      return;
    }

    const dupName = hasDuplicateInArray(slots);
    if (dupName) {
      showToast(`${dupName} aynı rezervasyonda birden fazla kez seçilemez.`, 'error');
      return;
    }

    const startMin = clockToMinutes(resForm.start_clock);
    const endMin = clockToMinutes(resForm.end_clock);

    if (startMin === null || endMin === null || endMin <= startMin) {
      showToast('Bitiş saati başlangıçtan sonra olmalıdır.', 'error');
      return;
    }

    const overlapping = reservations.filter((r) =>
      hasTimeOverlap(r, selectedDate, startMin, endMin)
    );

    if (overlapping.length > 0) {
      showToast(
        'Bu araçta seçilen saat aralığıyla çakışan bir rezervasyon var. Boş koltuk varsa "+ Boş Koltuğa Katıl" kullanın.',
        'error'
      );
      return;
    }

    const vehicle = vehicles.find((v) => v.id === resForm.vehicle_id);
    const capacity = Number(vehicle?.capacity) || DEFAULT_CAPACITY;

    if (requested > capacity) {
      showToast(`Bu araçta en fazla ${capacity} koltuk seçilebilir.`, 'error');
      return;
    }

    const startIso = `${selectedDate}T${resForm.start_clock}:00`;
    const endIso = `${selectedDate}T${resForm.end_clock}:00`;
    const joinedPassengerNames = slots.join(', ');

    const payload = {
      vehicle_id: resForm.vehicle_id,
      member_name: joinedPassengerNames,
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
      setResForm((prev) => ({ ...prev, route_note: '', seats: 1, passenger_names: [''] }));
      showToast(`Rezervasyon kaydedildi (${capacity - requested} boş koltuk kaldı).`);
    } catch (err) {
      showToast('Kayıt hatası: ' + err.message, 'error');
    }
  };

  const openJoinModal = (res) => {
    const vehicle = vehicles.find((v) => v.id === res.vehicle_id);
    const capacity = Number(vehicle?.capacity) || DEFAULT_CAPACITY;
    const currentUsed = Number(res.seats_used) || 1;
    if (currentUsed >= capacity) {
      showToast('Bu seferde boş koltuk kalmadı.', 'error');
      return;
    }
    if (members.length === 0) {
      showToast('Önce Ekip sekmesinden personel ekleyin.', 'error');
      return;
    }
    const availableMember =
      members.find((m) => !hasDuplicateName(res.member_name, m.full_name))?.full_name || '';
    setJoinTargetRes(res);
    setJoinSelectedMember(availableMember);
  };

  const handleConfirmJoinSeat = async (e) => {
    e.preventDefault();
    if (!joinTargetRes) return;

    const vehicle = vehicles.find((v) => v.id === joinTargetRes.vehicle_id);
    const capacity = Number(vehicle?.capacity) || DEFAULT_CAPACITY;
    const currentUsed = Number(joinTargetRes.seats_used) || 1;

    if (currentUsed >= capacity) {
      showToast('Bu seferde boş koltuk kalmadı.', 'error');
      setJoinTargetRes(null);
      return;
    }

    const driverName = (joinSelectedMember || '').trim();
    if (!driverName) {
      showToast('Lütfen ekip listesinden bir kişi seçin.', 'error');
      return;
    }

    if (hasDuplicateName(joinTargetRes.member_name, driverName)) {
      showToast(`${driverName} bu rezervasyonda zaten kayıtlı; aynı isim birden fazla kez yazılamaz.`, 'error');
      return;
    }

    const newSeats = Math.min(capacity, currentUsed + 1);
    const updatedNames = parseNamesList(joinTargetRes.member_name).concat(driverName).join(', ');

    try {
      if (cloudMode) {
        let { error } = await supabase
          .from('reservations')
          .update({ member_name: updatedNames, seats_used: newSeats })
          .eq('id', joinTargetRes.id);

        if (error) {
          const retry = await supabase
            .from('reservations')
            .update({ member_name: updatedNames })
            .eq('id', joinTargetRes.id);
          if (retry.error) throw retry.error;
        }
      }
      const updated = reservations.map((item) =>
        item.id === joinTargetRes.id ? { ...item, member_name: updatedNames, seats_used: newSeats } : item
      );
      setReservations(updated);
      if (!cloudMode) localStorage.setItem('filo_reservations', JSON.stringify(updated));
      setJoinTargetRes(null);
      setJoinSelectedMember('');
      showToast(`${driverName} boş koltuğa eklendi (${capacity - newSeats} boş koltuk kaldı).`);
    } catch (err) {
      showToast('Koltuğa katılım güncellenemedi: ' + (err?.message || JSON.stringify(err)), 'error');
    }
  };

  const handleRemovePassenger = async (res, passengerNameToRemove) => {
    if (!isAdmin) {
      showToast('Yolcu silme yetkisi yalnızca Admin kullanıcılarına açıktır.', 'error');
      return;
    }

    const remainingNames = parseNamesList(res.member_name).filter(
      (name) => normalizeTr(name) !== normalizeTr(passengerNameToRemove)
    );

    if (remainingNames.length === 0) {
      await handleDeleteReservation(res.id);
      return;
    }

    const updatedNames = remainingNames.join(', ');
    const newSeats = Math.max(1, remainingNames.length);

    try {
      if (cloudMode) {
        let { error } = await supabase
          .from('reservations')
          .update({ member_name: updatedNames, seats_used: newSeats })
          .eq('id', res.id);

        if (error) {
          const retry = await supabase
            .from('reservations')
            .update({ member_name: updatedNames })
            .eq('id', res.id);
          if (retry.error) throw retry.error;
        }
      }
      const updated = reservations.map((item) =>
        item.id === res.id ? { ...item, member_name: updatedNames, seats_used: newSeats } : item
      );
      setReservations(updated);
      if (!cloudMode) localStorage.setItem('filo_reservations', JSON.stringify(updated));
      showToast(`${passengerNameToRemove} rezervasyondan çıkarıldı.`);
    } catch (err) {
      showToast('Yolcu silinemedi: ' + (err?.message || JSON.stringify(err)), 'error');
    }
  };

  const handleDeleteReservation = async (id) => {
    if (!isAdmin) {
      showToast('Rezervasyon silme yetkisi yalnızca Admin kullanıcılarına açıktır.', 'error');
      return;
    }
    try {
      if (cloudMode) {
        const { error } = await supabase.from('reservations').delete().eq('id', id);
        if (error) throw error;
      }
      const updated = reservations.filter((r) => r.id !== id);
      setReservations(updated);
      if (!cloudMode) localStorage.setItem('filo_reservations', JSON.stringify(updated));
      showToast('Rezervasyon silindi.');
    } catch (err) {
      showToast('Rezervasyon silinemedi: ' + err.message, 'error');
    }
  };

  const handleAddKmLog = async (e) => {
    e.preventDefault();
    const sKm = Number(kmForm.start_km);
    const eKm = Number(kmForm.end_km);
    const driverName = (kmForm.driver_name || currentUser?.full_name || '').trim();
    if (!kmForm.vehicle_id || !driverName || eKm <= sKm) {
      showToast('Sürücü adı girin ve dönüş KM değerini çıkış KM değerinden büyük yazın.', 'error');
      return;
    }

    const logItem = {
      vehicle_id: kmForm.vehicle_id,
      driver_name: driverName,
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
    const roleVal = newMember.role === 'admin' ? 'admin' : 'member';
    const item = {
      full_name: newMember.full_name.trim(),
      unit: newMember.unit.trim(),
      role: roleVal,
    };
    if (cloudMode) {
      let { data, error } = await supabase.from('team_members').insert([item]).select();
      if (error) {
        const { role, ...fallback } = item;
        const retry = await supabase.from('team_members').insert([fallback]).select();
        if (retry.error) {
          showToast('Kişi eklenemedi: ' + retry.error.message, 'error');
          return;
        }
        data = [{ ...retry.data[0], role: roleVal }];
      }
      if (data) setMembers((prev) => [...prev, data[0]]);
    } else {
      const updated = [...members, { ...item, id: `m-${Date.now()}` }];
      setMembers(updated);
      localStorage.setItem('filo_members', JSON.stringify(updated));
    }
    setNewMember({ full_name: '', unit: '', role: 'member' });
    showToast('Ekip üyesi eklendi.');
  };

  const handleBulkImport = async () => {
    const names = bulkMembers
      .split('\n')
      .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const rows = names.map((full_name) => ({ full_name, unit: 'Departman', role: 'member' }));
    if (cloudMode) {
      let { data, error } = await supabase.from('team_members').insert(rows).select();
      if (error) {
        const fallbackRows = names.map((full_name) => ({ full_name, unit: 'Departman' }));
        const retry = await supabase.from('team_members').insert(fallbackRows).select();
        if (!retry.error && retry.data) {
          data = retry.data.map((r) => ({ ...r, role: 'member' }));
        }
      }
      if (data) setMembers((prev) => [...prev, ...data]);
    } else {
      const updated = [...members, ...rows.map((r, i) => ({ ...r, id: `m-${Date.now()}-${i}` }))];
      setMembers(updated);
      localStorage.setItem('filo_members', JSON.stringify(updated));
    }
    setBulkMembers('');
    showToast(`${names.length} kişi listeye eklendi.`);
  };

  const handleUpdateMember = async (memberObj) => {
    const updatedName = window.prompt('Yeni Ad Soyad:', memberObj.full_name);
    if (updatedName === null || !updatedName.trim()) return;
    const updatedUnit = window.prompt('Yeni Birim / Görev:', memberObj.unit || '');
    if (updatedUnit === null) return;
    const roleChoice = window.prompt(
      'Yetki (admin veya member yazın):',
      memberObj.role === 'admin' ? 'admin' : 'member'
    );
    const cleanRole =
      roleChoice !== null && roleChoice.trim().toLowerCase() === 'admin' ? 'admin' : 'member';

    try {
      const cleanName = updatedName.trim();
      const cleanUnit = updatedUnit.trim();
      if (cloudMode) {
        const { error } = await supabase
          .from('team_members')
          .update({ full_name: cleanName, unit: cleanUnit, role: cleanRole })
          .eq('id', memberObj.id);
        if (error) {
          const retry = await supabase
            .from('team_members')
            .update({ full_name: cleanName, unit: cleanUnit })
            .eq('id', memberObj.id);
          if (retry.error) throw retry.error;
        }
      }
      const updated = members.map((m) =>
        m.id === memberObj.id
          ? { ...m, full_name: cleanName, unit: cleanUnit, role: cleanRole }
          : m
      );
      setMembers(updated);
      if (!cloudMode) localStorage.setItem('filo_members', JSON.stringify(updated));
      if (currentUser?.id === memberObj.id) {
        syncUserState({ ...currentUser, full_name: cleanName, unit: cleanUnit, role: cleanRole });
      }
      showToast('Ekip üyesi ve yetkisi güncellendi.');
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
      if (currentUser?.id === id) {
        syncUserState(null);
      }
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
        <div className="max-w-3xl mx-auto space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="bg-indigo-600 p-2 rounded-xl shrink-0">
                <Car className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-base leading-tight truncate">Departman Araç & Koltuk Takip</h1>
                <p className="text-xs text-slate-400 truncate">4 Kişilik Kapasite • Ortak Havuz</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={openReportModal}
                  className="inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Rapor Al (.CSV)</span>
                </button>
              )}
              <span
                className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${
                  cloudMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {cloudMode ? '● Canlı Bulut' : '● Yerel Mod'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 bg-slate-800/90 rounded-xl px-3 py-2 text-xs">
            {currentUser ? (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-semibold text-white">{currentUser.full_name}</span>
                  {isAdmin ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Admin
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">
                      Standart Kullanıcı
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white font-semibold shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Çıkış
                </button>
              </>
            ) : (
              <>
                <span className="text-slate-300">Kullanıcı girişi yapılmadı</span>
                <button
                  type="button"
                  onClick={() => setShowLoginBox((prev) => !prev)}
                  className="inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-2.5 py-1 rounded-lg shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Giriş Yap
                </button>
              </>
            )}
          </div>

          {!currentUser && showLoginBox && (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Ad Soyad"
                  value={loginNameInput}
                  onChange={(e) => setLoginNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLogin();
                    }
                  }}
                  className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white"
                />
                <input
                  type="password"
                  placeholder="Şifre"
                  value={loginPasswordInput}
                  onChange={(e) => setLoginPasswordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLogin();
                    }
                  }}
                  className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => handleLogin()}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
                >
                  Girişi Onayla
                </button>
              </div>
              {members.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[11px] text-slate-400">Hızlı seç:</span>
                  {members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLoginNameInput(m.full_name)}
                      className="text-[11px] bg-slate-700 hover:bg-slate-600 text-slate-100 px-2 py-0.5 rounded-md"
                    >
                      {m.full_name} {m.role === 'admin' ? '(Admin)' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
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

      {showReportModal && isAdmin && (
        <div className="fixed inset-0 bg-slate-950/60 z-30 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReportRangeCsv}
            className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Rapor Tarih Aralığı Seçin</h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Başlangıç Tarihi</label>
                <input
                  type="date"
                  value={reportRange.startDate}
                  onChange={(e) => setReportRange((prev) => ({ ...prev, startDate: e.target.value }))}
                  required
                  className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600">Bitiş Tarihi</label>
                <input
                  type="date"
                  value={reportRange.endDate}
                  min={reportRange.startDate}
                  onChange={(e) => setReportRange((prev) => ({ ...prev, endDate: e.target.value }))}
                  required
                  className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 rounded-xl text-xs"
              >
                İptal
              </button>
              <button
                type="submit"
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 rounded-xl text-xs"
              >
                .CSV İndir
              </button>
            </div>
          </form>
        </div>
      )}

      {joinTargetRes && (
        <div className="fixed inset-0 bg-slate-950/60 z-30 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmJoinSeat}
            className="bg-white rounded-2xl p-5 max-w-sm w-full shadow-xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Boş Koltuğa Yolcu Ekle</h3>
              <button
                type="button"
                onClick={() => setJoinTargetRes(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-600">Ekip Listesinden Kişi Seçin</label>
              <select
                value={joinSelectedMember}
                onChange={(e) => setJoinSelectedMember(e.target.value)}
                required
                className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="">Kişi seçiniz...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.full_name}>
                    {m.full_name} {m.unit ? `(${m.unit})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setJoinTargetRes(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 rounded-xl text-xs"
              >
                İptal
              </button>
              <button
                type="submit"
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2 rounded-xl text-xs"
              >
                Koltuğa Ekle
              </button>
            </div>
          </form>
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

            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-slate-800 text-sm">
                  Haftalık Araç Rezervasyon Durumu (Pazartesi – Cuma)
                </h2>
                <span className="text-[11px] text-slate-500">Güne tıklayarak seçin</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="text-left py-2 pr-2 font-bold">Araç</th>
                      {weekdays.map((wd) => {
                        const isSelected = wd.iso === selectedDate;
                        return (
                          <th key={wd.iso} className="text-center py-2 px-1.5 font-bold">
                            <button
                              type="button"
                              onClick={() => setSelectedDate(wd.iso)}
                              className={`w-full py-1 px-1.5 rounded-lg transition ${
                                isSelected
                                  ? 'bg-indigo-600 text-white'
                                  : 'hover:bg-slate-100 text-slate-700'
                              }`}
                            >
                              <div>{wd.label}</div>
                              <div className={`text-[10px] ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                                {wd.shortDayMonth}
                              </div>
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vehicles.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2.5 pr-2 font-bold text-slate-800 whitespace-nowrap">
                          <div>{v.plate}</div>
                          <div className="text-[11px] font-normal text-slate-500">{v.model}</div>
                        </td>
                        {weekdays.map((wd) => {
                          const count = reservations.filter(
                            (r) => r.vehicle_id === v.id && extractDatePart(r.start_time) === wd.iso
                          ).length;
                          const hasRes = count > 0;
                          return (
                            <td key={`${v.id}-${wd.iso}`} className="py-2.5 px-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => setSelectedDate(wd.iso)}
                                className={`inline-flex items-center justify-center px-2 py-1 rounded-md font-bold whitespace-nowrap ${
                                  hasRes
                                    ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {hasRes ? `Var (${count})` : 'Yok'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                  <label className="text-xs font-medium text-slate-600">Koltuk Sayısı (1–4)</label>
                  <select
                    value={resForm.seats}
                    onChange={(e) => handleSeatCountChange(Number(e.target.value))}
                    className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} Kişi ({4 - n} Boş)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Array.from({ length: Number(resForm.seats) || 1 }).map((_, slotIdx) => (
                  <div key={`slot-${slotIdx}`}>
                    <label className="text-xs font-medium text-slate-600">
                      {slotIdx + 1}. Yolcu (Ekip Listesinden Zorunlu)
                    </label>
                    <select
                      value={resForm.passenger_names?.[slotIdx] || ''}
                      onChange={(e) => handlePassengerSlotChange(slotIdx, e.target.value)}
                      required
                      className="w-full mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <option value="">{slotIdx + 1}. kişiyi seçin...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.full_name}>
                          {m.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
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
                  const startStr = extractClockPart(r.start_time) || (r.start_time || '').slice(11, 16);
                  const endStr = extractClockPart(r.end_time) || (r.end_time || '').slice(11, 16);
                  const passengerNames = parseNamesList(r.member_name);

                  return (
                    <div
                      key={r.id}
                      className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900">
                              {vehicle?.plate || 'Araç'} ({vehicle?.model || ''})
                            </span>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                              {startStr} – {endStr}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold text-slate-500">Yolcular:</span>
                            {passengerNames.map((person, pIdx) => (
                              <span
                                key={`${r.id}-p-${pIdx}`}
                                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200"
                              >
                                <span>{person}</span>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePassenger(r, person)}
                                    className="text-rose-600 hover:text-rose-800 font-bold ml-0.5"
                                    title={`${person} yolcusunu sil`}
                                  >
                                    ×
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                          {r.route_note && (
                            <p className="text-xs text-slate-500">{r.route_note}</p>
                          )}
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReservation(r.id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Rezervasyonu Sil (Admin)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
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
                            type="button"
                            onClick={() => openJoinModal(r)}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                <select
                  value={newMember.role}
                  onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="member">Standart Kullanıcı</option>
                  <option value="admin">Admin (Rezervasyon Silebilir)</option>
                </select>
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
                type="button"
                onClick={handleBulkImport}
                className="w-full bg-slate-800 text-white font-semibold py-2 rounded-xl text-sm"
              >
                Toplu İçe Aktar ({members.length} Kayıtlı Kişi)
              </button>
            </div>

            <div className="bg-white rounded-2xl divide-y divide-slate-100 border border-slate-200">
              {members.map((m) => (
                <div key={m.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-slate-800">{m.full_name}</span>
                    <span className="text-xs text-slate-500">({m.unit || 'Ekip'})</span>
                    {m.role === 'admin' && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        Admin
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleUpdateMember(m)}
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
