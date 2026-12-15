import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';
import {
  Award, CheckCircle2, ClipboardCheck, Download, Edit3, FileSpreadsheet,
  LogOut, Plus, Printer, Search, ShieldCheck, Trash2, UserPlus, Users, X,
  BarChart3, Layers, AlertCircle, Check
} from 'lucide-react';

const CRITERIA = [
  { id: 1, step: 'PLANLA', text: 'Problemin tanımında kullanılan 5N1K aracındaki soruların cevabı uygun mu?', max: 10 },
  { id: 2, step: 'PLANLA', text: 'Problem tanımı skeç ve görsellerle desteklenmiş mi?', max: 4 },
  { id: 3, step: 'PLANLA', text: 'Oluşan israf / kayıba yönelik güvenlik/maliyet/kalite hesaplamaları, tanımlarıyla birlikte doğru yazılmış mı?', max: 3 },
  { id: 4, step: 'PLANLA', text: 'Problemin tüm olası alt problemleri belirlenip probleme etkilerinin olup olmadığı sorulmuş mu?', max: 3 },
  { id: 5, step: 'PLANLA', text: 'Kök neden analizinde belirlenen nedenler neden analizi/balık kılçığı metotu ile doğrulanarak, nihai kök neden/nedenlere ulaşılmış mı?', max: 10 },
  { id: 6, step: 'PLANLA', text: 'Problemin çözümüne yönelik ölçülebilir, açıklanabilir, ulaşılabilir net bir hedef verilmiş mi?', max: 5 },
  { id: 7, step: 'PLANLA', text: 'Genel anlamda Planlama Adımı görsel takip edilebilirlik açısından uygun mu?', max: 5 },
  { id: 8, step: 'UYGULA', text: 'Kök neden/nedenler için belirlenen karşı önlemlerin nasıl uygulandığı açıklanmış mı?', max: 10 },
  { id: 9, step: 'UYGULA', text: 'Alınan karşı önlem/önlemler skeç ve görseller ile desteklenmiş mi?', max: 10 },
  { id: 10, step: 'UYGULA', text: 'Uygulama maliyeti hesaplanmış mı?', max: 5 },
  { id: 11, step: 'UYGULA', text: 'Uygulama Adımı görsel takip edilebilirlik açısından uygun mu?', max: 5 },
  { id: 12, step: 'KONTROL ET', text: 'Faaliyetlerin sonucu problemin gidişat grafik ile gösterilmiş mi?', max: 5 },
  { id: 13, step: 'KONTROL ET', text: 'Maliyet-Kazanım hesabı doğru bir şekilde yapılmış mı?', max: 5 },
  { id: 14, step: 'KONTROL ET', text: 'Genel anlamda kontrol adımı görsel takip edilebilirlik açısından uygun mu?', max: 5 },
  { id: 15, step: 'ÖNLEM AL', text: 'Problemin gelecek projelerde/ürünlerde çıkmamasını garanti edecek önlemler alınmış mı?', max: 5 },
  { id: 16, step: 'ÖNLEM AL', text: 'Uygulanan çözümler ve sürdürebilirlik faaliyetleri birlikte değerlendirildiğinde etkin mi?', max: 5 },
  { id: 17, step: 'ÖNLEM AL', text: 'Genel anlamda Önlem adımı görsel takip edilebilirlik açısından uygun mu?', max: 5 },
];

const PUKO_GROUPS = [
  { key: 'PLANLA', title: '1. ADIM: PLANLA (PLAN)', max: 40 },
  { key: 'UYGULA', title: '2. ADIM: UYGULA (DO)', max: 30 },
  { key: 'KONTROL ET', title: '3. ADIM: KONTROL ET (CHECK)', max: 15 },
  { key: 'ÖNLEM AL', title: '4. ADIM: ÖNLEM AL (ACT)', max: 15 },
];

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('kaizen_session');
    return saved ? JSON.parse(saved) : null;
  });
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('form');
  const [users, setUsers] = useState([]);
  const [evaluations, setEvaluations] = useState([]);

  // Değerlendirme Formu State
  const [kaizenNo, setKaizenNo] = useState('');
  const [kaizenLeader, setKaizenLeader] = useState('');
  const [department, setDepartment] = useState('');
  const [notes, setNotes] = useState('');
  const [scores, setScores] = useState(() => Object.fromEntries(CRITERIA.map(c => [c.id, 0])));
  const [savingForm, setSavingForm] = useState(false);
  const [formMsg, setFormMsg] = useState('');

  // Rapor & Sertifika State
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL'); // ALL | PASSED | FAILED
  const [certificateData, setCertificateData] = useState(null);

  // Admin Kullanıcı Yönetimi State
  const [newUser, setNewUser] = useState({ username: '', password: '', full_name: '', department: '', role: 'juri' });
  const [bulkText, setBulkText] = useState('');
  const [editingUser, setEditingUser] = useState(null);

  useEffect(() => {
    if (currentUser) fetchAllData();
  }, [currentUser]);

  const fetchAllData = async () => {
    setLoading(true);
    const [uRes, eRes] = await Promise.all([
      supabase.from('kaizen_users').select('*').order('created_at', { ascending: true }),
      supabase.from('kaizen_evaluations').select('*').order('created_at', { ascending: false })
    ]);
    if (uRes.data) setUsers(uRes.data);
    if (eRes.data) setEvaluations(eRes.data);
    setLoading(false);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);
    const { data, error } = await supabase
      .from('kaizen_users')
      .select('*')
      .eq('username', loginUser.trim())
      .eq('password', loginPass.trim())
      .single();

    setLoading(false);
    if (error || !data) {
      setLoginError('Kullanıcı adı veya şifre hatalı!');
      return;
    }
    setCurrentUser(data);
    localStorage.setItem('kaizen_session', JSON.stringify(data));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('kaizen_session');
    setLoginUser('');
    setLoginPass('');
  };

  const handleKaizenNoBlur = () => {
    const cleanNo = kaizenNo.trim().toUpperCase();
    if (!cleanNo) return;
    setKaizenNo(cleanNo);

    const existingAny = evaluations.find(e => e.kaizen_no === cleanNo);
    if (existingAny) {
      if (!kaizenLeader) setKaizenLeader(existingAny.kaizen_leader);
      if (!department) setDepartment(existingAny.department || '');
    }

    const myExisting = evaluations.find(
      e => e.kaizen_no === cleanNo && e.evaluator_username === currentUser.username
    );
    if (myExisting) {
      setScores(myExisting.scores);
      setNotes(myExisting.notes || '');
      setFormMsg('Bu Kaizen için daha önce girdiğiniz puanlar yüklendi. Güncelleyip kaydedebilirsiniz.');
    }
  };

  const totalScore = useMemo(
    () => Object.values(scores).reduce((acc, val) => acc + (Number(val) || 0), 0),
    [scores]
  );

  const handleSaveEvaluation = async (e) => {
    e.preventDefault();
    if (!kaizenNo.trim() || !kaizenLeader.trim()) {
      alert('Lütfen Kaizen No ve Kaizen Lideri alanlarını doldurun.');
      return;
    }

    setSavingForm(true);
    setFormMsg('');

    const payload = {
      kaizen_no: kaizenNo.trim().toUpperCase(),
      kaizen_leader: kaizenLeader.trim(),
      department: department.trim(),
      evaluator_username: currentUser.username,
      evaluator_name: currentUser.full_name,
      scores,
      total_score: totalScore,
      notes: notes.trim(),
      evaluated_at: new Date().toISOString().slice(0, 10)
    };

    const { error } = await supabase
      .from('kaizen_evaluations')
      .upsert(payload, { onConflict: 'kaizen_no,evaluator_username' });

    setSavingForm(false);
    if (error) {
      alert('Kayıt sırasında hata oluştu: ' + error.message);
      return;
    }

    setFormMsg(`${payload.kaizen_no} numaralı Kaizen değerlendirmeniz (${totalScore} puan) başarıyla kaydedildi.`);
    setKaizenNo('');
    setKaizenLeader('');
    setDepartment('');
    setNotes('');
    setScores(Object.fromEntries(CRITERIA.map(c => [c.id, 0])));
    fetchAllData();
  };

  const aggregatedKaizens = useMemo(() => {
    const map = {};
    evaluations.forEach(ev => {
      if (!map[ev.kaizen_no]) {
        map[ev.kaizen_no] = {
          kaizen_no: ev.kaizen_no,
          kaizen_leader: ev.kaizen_leader,
          department: ev.department || '-',
          records: []
        };
      }
      map[ev.kaizen_no].records.push(ev);
    });

    return Object.values(map)
      .map(item => {
        const sum = item.records.reduce((s, r) => s + Number(r.total_score), 0);
        const avg = +(sum / item.records.length).toFixed(2);
        return {
          ...item,
          count: item.records.length,
          sum,
          average: avg,
          passed: avg >= 75
        };
      })
      .filter(item => {
        const matchesText =
          item.kaizen_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.kaizen_leader.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.department.toLowerCase().includes(searchTerm.toLowerCase());
        if (!matchesText) return false;
        if (filterStatus === 'PASSED') return item.passed;
        if (filterStatus === 'FAILED') return !item.passed;
        return true;
      })
      .sort((a, b) => b.average - a.average);
  }, [evaluations, searchTerm, filterStatus]);

  const stats = useMemo(() => {
    const allMap = new Set(evaluations.map(e => e.kaizen_no));
    const passedCount = aggregatedKaizens.filter(k => k.passed).length;
    return {
      totalKaizens: allMap.size,
      totalEvalCount: evaluations.length,
      passedCount
    };
  }, [evaluations, aggregatedKaizens]);

  const exportCSV = () => {
    const headers = ['Kaizen No', 'Kaizen Lideri', 'Bölüm', 'Jüri Sayısı', 'Toplam Puan', 'Ortalama Puan', 'Sertifika Durumu', 'Jüri Detayları'];
    const rows = aggregatedKaizens.map(k => [
      k.kaizen_no,
      k.kaizen_leader,
      k.department,
      k.count,
      k.sum,
      k.average.toString().replace('.', ','),
      k.passed ? 'SERTİFİKA KAZANDI' : 'BARAJ ALTI (<75)',
      k.records.map(r => `${r.evaluator_name}: ${r.total_score}`).join(' | ')
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows].map(e => e.map(v => `"${v}"`).join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Kaizen_Ortalama_Raporu_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUser.username.trim() || !newUser.password.trim() || !newUser.full_name.trim()) return;
    const { error } = await supabase.from('kaizen_users').insert([{
      username: newUser.username.trim(),
      password: newUser.password.trim(),
      full_name: newUser.full_name.trim(),
      department: newUser.department.trim(),
      role: newUser.role
    }]);
    if (error) {
      alert('Kullanıcı eklenemedi: ' + error.message);
      return;
    }
    setNewUser({ username: '', password: '', full_name: '', department: '', role: 'juri' });
    fetchAllData();
  };

  const handleBulkImport = async () => {
    const lines = bulkText.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;

    const rows = lines.map(line => {
      const parts = line.split(/[;,\t]+/).map(p => p.trim());
      return {
        username: parts[0],
        password: parts[1] || '1234',
        full_name: parts[2] || parts[0],
        department: parts[3] || '',
        role: parts[4] === 'admin' ? 'admin' : 'juri'
      };
    }).filter(r => r.username);

    const { error } = await supabase.from('kaizen_users').upsert(rows, { onConflict: 'username' });
    if (error) {
      alert('Toplu yükleme hatası: ' + error.message);
      return;
    }
    setBulkText('');
    alert(`${rows.length} kullanıcı başarıyla eklendi/güncellendi.`);
    fetchAllData();
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    const { error } = await supabase
      .from('kaizen_users')
      .update({
        username: editingUser.username.trim(),
        password: editingUser.password.trim(),
        full_name: editingUser.full_name.trim(),
        department: editingUser.department.trim(),
        role: editingUser.role
      })
      .eq('id', editingUser.id);

    if (error) {
      alert('Güncelleme hatası: ' + error.message);
      return;
    }
    setEditingUser(null);
    fetchAllData();
  };

  const handleDeleteUser = async (id, username) => {
    if (username === currentUser.username) {
      alert('Kendi aktif admin hesabınızı silemezsiniz.');
      return;
    }
    if (!confirm(`${username} kullanıcısını silmek istediğinize emin misiniz?`)) return;
    await supabase.from('kaizen_users').delete().eq('id', id);
    fetchAllData();
  };

  const handleDeleteEvaluation = async (id) => {
    if (!confirm('Bu değerlendirme kaydını silmek istediğinize emin misiniz?')) return;
    await supabase.from('kaizen_evaluations').delete().eq('id', id);
    fetchAllData();
  };

  // GİRİŞ EKRANI
  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#002B45] font-sans">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          <div className="bg-[#002B45] px-8 pt-8 pb-6 text-center border-b-4 border-[#45B4AA]">
            <div className="w-16 h-16 rounded-2xl bg-[#45B4AA]/15 border border-[#45B4AA]/40 flex items-center justify-center mx-auto mb-4">
              <Award className="w-9 h-9 text-[#45B4AA]" />
            </div>
            <h1 className="text-xl font-bold text-white tracking-wide">KAİZEN DEĞERLENDİRME</h1>
            <p className="text-xs text-[#C4C7C8] mt-1">Kurumsal Jüri Puanlama & Sertifika Sistemi</p>
          </div>

          <form onSubmit={handleLogin} className="p-8 space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#002B45] mb-1.5">
                Kullanıcı Adı
              </label>
              <input
                type="text"
                required
                value={loginUser}
                onChange={e => setLoginUser(e.target.value)}
                placeholder="Kullanıcı adınızı girin"
                className="w-full border border-[#C4C7C8] rounded-lg px-3.5 py-2.5 text-sm text-[#002B45] focus:outline-none focus:border-[#45B4AA] focus:ring-2 focus:ring-[#45B4AA]/20 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#002B45] mb-1.5">
                Şifre
              </label>
              <input
                type="password"
                required
                value={loginPass}
                onChange={e => setLoginPass(e.target.value)}
                placeholder="••••••"
                className="w-full border border-[#C4C7C8] rounded-lg px-3.5 py-2.5 text-sm text-[#002B45] focus:outline-none focus:border-[#45B4AA] focus:ring-2 focus:ring-[#45B4AA]/20 transition"
              />
            </div>
            {loginError && (
              <div className="flex items-center gap-2 text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg text-xs font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#45B4AA] hover:bg-[#3a9d94] text-white font-bold text-sm shadow-md transition cursor-pointer"
            >
              {loading ? 'Giriş Yapılıyor...' : 'Sisteme Giriş Yap'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F4F6] font-sans text-[#002B45]">
      {/* KURUMSAL ÜST BAR */}
      <header className="bg-[#002B45] text-white shadow-lg print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-[#45B4AA]/20 border border-[#45B4AA]/40">
              <Award className="w-7 h-7 text-[#45B4AA]" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-wide text-white">KAİZEN DEĞERLENDİRME SİSTEMİ</h1>
              <p className="text-xs text-[#C4C7C8]">Sürekli İyileştirme Kurulu • 75 Puan Sertifika Barajı</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm font-bold text-white">{currentUser.full_name}</div>
              <div className="text-xs font-bold text-[#45B4AA]">
                {currentUser.role === 'admin' ? 'Sistem Yöneticisi (Admin)' : 'Değerlendirme Jürisi'}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition"
            >
              <LogOut className="w-4 h-4" /> Çıkış
            </button>
          </div>
        </div>

        {/* NAVİGASYON SEKMELERİ */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-2 border-t border-white/10 pt-2.5">
          <button
            onClick={() => setActiveTab('form')}
            className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-t-xl transition ${
              activeTab === 'form'
                ? 'bg-[#F1F4F6] text-[#002B45] shadow-sm'
                : 'text-[#C4C7C8] hover:text-white hover:bg-white/10'
            }`}
          >
            <ClipboardCheck className="w-4 h-4 text-[#45B4AA]" /> Kaizen Değerlendir
          </button>
          <button
            onClick={() => setActiveTab('report')}
            className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-t-xl transition ${
              activeTab === 'report'
                ? 'bg-[#F1F4F6] text-[#002B45] shadow-sm'
                : 'text-[#C4C7C8] hover:text-white hover:bg-white/10'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-[#45B4AA]" /> Ortalama & Sertifika Raporu ({aggregatedKaizens.length})
          </button>
          {currentUser.role === 'admin' && (
            <button
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-t-xl transition ${
                activeTab === 'users'
                  ? 'bg-[#F1F4F6] text-[#002B45] shadow-sm'
                  : 'text-[#C4C7C8] hover:text-white hover:bg-white/10'
              }`}
            >
              <Users className="w-4 h-4 text-[#45B4AA]" /> Kullanıcı & Şifre Yönetimi ({users.length})
            </button>
          )}
        </div>
      </header>

      {/* ANA İÇERİK */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 print:p-0">
        {/* 1. SEKME: KAİZEN DEĞERLENDİRME FORMU */}
        {activeTab === 'form' && (
          <form onSubmit={handleSaveEvaluation} className="space-y-6">
            {/* ÜST BİLGİ & SABİT PUAN KARTI */}
            <div className="bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 p-6 sticky top-2 z-20">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 mb-5 border-b border-gray-100">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#45B4AA]">PUKÖ Değerlendirme Formu</span>
                  <h2 className="text-lg font-bold text-[#002B45]">KAİZEN KİMLİK BİLGİLERİ</h2>
                </div>

                {/* CANLI PUAN GÖSTERGESİ */}
                <div className="flex items-center gap-4 bg-[#F1F4F6] px-5 py-3 rounded-xl border border-[#C4C7C8]/70">
                  <div>
                    <div className="text-[11px] font-bold text-gray-500">TOPLAM PUAN</div>
                    <div className="flex items-baseline gap-1">
                      <span className={`text-3xl font-bold ${totalScore >= 75 ? 'text-[#45B4AA]' : 'text-[#002B45]'}`}>
                        {totalScore}
                      </span>
                      <span className="text-sm font-bold text-gray-400">/ 100</span>
                    </div>
                  </div>
                  <div className="h-10 w-px bg-[#C4C7C8]"></div>
                  <div className="min-w-[160px]">
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span>Sertifika Barajı: 75p</span>
                      <span className={totalScore >= 75 ? 'text-[#45B4AA]' : 'text-gray-500'}>
                        {totalScore >= 75 ? 'GEÇTİ' : `${75 - totalScore}p kaldı`}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, totalScore)}%`,
                          backgroundColor: totalScore >= 75 ? '#45B4AA' : '#002B45'
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {formMsg && (
                <div className="mb-5 p-3.5 rounded-xl text-xs font-bold bg-[#45B4AA]/15 text-[#002B45] border border-[#45B4AA] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#45B4AA] shrink-0" />
                  <span>{formMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#002B45] mb-1">Kaizen No *</label>
                  <input
                    type="text"
                    required
                    value={kaizenNo}
                    onChange={e => setKaizenNo(e.target.value)}
                    onBlur={handleKaizenNoBlur}
                    placeholder="Örn: KZN-2026-01"
                    className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-sm uppercase font-bold text-[#002B45] focus:outline-none focus:border-[#45B4AA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#002B45] mb-1">Kaizen Lideri *</label>
                  <input
                    type="text"
                    required
                    value={kaizenLeader}
                    onChange={e => setKaizenLeader(e.target.value)}
                    placeholder="Ad Soyad"
                    className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-sm text-[#002B45] focus:outline-none focus:border-[#45B4AA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#002B45] mb-1">Bölüm / Fabrika</label>
                  <input
                    type="text"
                    value={department}
                    onChange={e => setDepartment(e.target.value)}
                    placeholder="Örn: Montaj Hattı"
                    className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-sm text-[#002B45] focus:outline-none focus:border-[#45B4AA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#002B45] mb-1">Değerlendiren Jüri</label>
                  <input
                    type="text"
                    disabled
                    value={currentUser.full_name}
                    className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-sm bg-gray-100 text-gray-600 font-bold"
                  />
                </div>
              </div>
            </div>

            {/* PUKÖ ADIMLARINA BÖLÜNMÜŞ 17 KRİTER */}
            {PUKO_GROUPS.map(group => {
              const groupCriteria = CRITERIA.filter(c => c.step === group.key);
              const groupSum = groupCriteria.reduce((acc, c) => acc + (Number(scores[c.id]) || 0), 0);

              return (
                <div key={group.key} className="bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 overflow-hidden">
                  <div className="bg-[#002B45] px-6 py-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-[#45B4AA]" />
                      <h3 className="text-sm font-bold text-white tracking-wide">{group.title}</h3>
                    </div>
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#45B4AA] text-white">
                      Adım Puanı: {groupSum} / {group.max}p
                    </span>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {groupCriteria.map(c => (
                      <div key={c.id} className="p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/80 transition">
                        <div className="flex items-start gap-3 flex-1">
                          <span className="w-7 h-7 rounded-lg bg-[#002B45]/10 text-[#002B45] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                            {c.id}
                          </span>
                          <div>
                            <p className="text-sm text-[#002B45] leading-snug">{c.text}</p>
                            <span className="inline-block mt-1 text-[11px] font-bold text-gray-400">
                              Maksimum: {c.max} Puan
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                          <button
                            type="button"
                            onClick={() => setScores(prev => ({ ...prev, [c.id]: 0 }))}
                            className={`px-3 py-1.5 text-xs rounded-lg font-bold border transition ${
                              scores[c.id] === 0
                                ? 'bg-[#002B45] text-white border-[#002B45]'
                                : 'bg-white text-gray-600 border-[#C4C7C8] hover:bg-gray-100'
                            }`}
                          >
                            0
                          </button>
                          <button
                            type="button"
                            onClick={() => setScores(prev => ({ ...prev, [c.id]: c.max / 2 }))}
                            className={`px-3 py-1.5 text-xs rounded-lg font-bold border transition ${
                              scores[c.id] === c.max / 2
                                ? 'bg-[#002B45] text-white border-[#002B45]'
                                : 'bg-white text-gray-600 border-[#C4C7C8] hover:bg-gray-100'
                            }`}
                          >
                            {c.max / 2}
                          </button>
                          <button
                            type="button"
                            onClick={() => setScores(prev => ({ ...prev, [c.id]: c.max }))}
                            className={`px-3 py-1.5 text-xs rounded-lg font-bold border transition ${
                              scores[c.id] === c.max
                                ? 'bg-[#45B4AA] text-white border-[#45B4AA]'
                                : 'bg-white text-gray-600 border-[#C4C7C8] hover:bg-gray-100'
                            }`}
                          >
                            {c.max}
                          </button>
                          <input
                            type="number"
                            min="0"
                            max={c.max}
                            step="0.5"
                            value={scores[c.id]}
                            onChange={e => {
                              const val = Math.min(c.max, Math.max(0, Number(e.target.value)));
                              setScores(prev => ({ ...prev, [c.id]: val }));
                            }}
                            className="w-16 border border-[#C4C7C8] rounded-lg px-2 py-1.5 text-center font-bold text-sm text-[#002B45] focus:outline-none focus:border-[#45B4AA]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* KAYDETME ALANI */}
            <div className="bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Jüri görüşü / iyileştirme önerisi (isteğe bağlı)..."
                className="flex-1 border border-[#C4C7C8] rounded-xl px-4 py-3 text-sm text-[#002B45] focus:outline-none focus:border-[#45B4AA]"
              />
              <button
                type="submit"
                disabled={savingForm}
                className="px-8 py-3.5 rounded-xl bg-[#45B4AA] hover:bg-[#3a9d94] text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" />
                {savingForm ? 'Kaydediliyor...' : `Değerlendirmeyi Kaydet (${totalScore} Puan)`}
              </button>
            </div>
          </form>
        )}

        {/* 2. SEKME: ORTALAMA & SERTİFİKA RAPORU */}
        {activeTab === 'report' && (
          <div className="space-y-6">
            {/* ÖZET İSTATİSTİK KARTLARI */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
              <div className="bg-white rounded-2xl p-5 border border-[#C4C7C8]/60 shadow-sm">
                <div className="text-xs font-bold text-gray-500">DEĞERLENDİRİLEN KAİZEN</div>
                <div className="text-3xl font-bold text-[#002B45] mt-1">{stats.totalKaizens}</div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-[#C4C7C8]/60 shadow-sm">
                <div className="text-xs font-bold text-gray-500">SERTİFİKA KAZANAN (≥75p)</div>
                <div className="text-3xl font-bold text-[#45B4AA] mt-1">{stats.passedCount}</div>
              </div>
              <div className="bg-white rounded-2xl p-5 border border-[#C4C7C8]/60 shadow-sm">
                <div className="text-xs font-bold text-gray-500">TOPLAM JÜRİ PUANLAMASI</div>
                <div className="text-3xl font-bold text-[#002B45] mt-1">{stats.totalEvalCount}</div>
              </div>
            </div>

            {/* ARAMA & FİLTRE ÇUBUĞU */}
            <div className="bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Kaizen No, Lider veya Bölüm ara..."
                  className="w-full pl-10 pr-4 py-2 border border-[#C4C7C8] rounded-xl text-sm focus:outline-none focus:border-[#45B4AA]"
                />
              </div>

              <div className="flex items-center gap-2">
                {['ALL', 'PASSED', 'FAILED'].map(st => (
                  <button
                    key={st}
                    onClick={() => setFilterStatus(st)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                      filterStatus === st
                        ? 'bg-[#002B45] text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {st === 'ALL' ? 'Tümü' : st === 'PASSED' ? 'Sertifikalılar' : 'Baraj Altı'}
                  </button>
                ))}

                <button
                  onClick={exportCSV}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#45B4AA] hover:bg-[#3a9d94] text-white text-xs font-bold shadow-sm transition"
                >
                  <Download className="w-4 h-4" /> Excel (CSV)
                </button>
              </div>
            </div>

            {/* SERTİFİKA ÖNİZLEME MODALI */}
            {certificateData && (
              <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 print:static print:bg-white print:p-0">
                <div className="bg-white rounded-2xl max-w-3xl w-full p-8 border-8 border-[#002B45] relative shadow-2xl print:shadow-none print:w-full">
                  <div className="flex justify-end gap-2 mb-4 print:hidden">
                    <button
                      onClick={() => window.print()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#45B4AA] text-white text-xs font-bold"
                    >
                      <Printer className="w-4 h-4" /> Yazdır / PDF Kaydet
                    </button>
                    <button
                      onClick={() => setCertificateData(null)}
                      className="p-2 rounded-lg bg-gray-200 hover:bg-gray-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="border-4 border-[#45B4AA] p-8 text-center space-y-5">
                    <Award className="w-16 h-16 mx-auto text-[#002B45]" />
                    <h2 className="text-3xl font-bold tracking-widest text-[#002B45]">
                      KAİZEN BAŞARI SERTİFİKASI
                    </h2>
                    <p className="text-sm text-gray-600 max-w-xl mx-auto leading-relaxed">
                      Sürekli iyileştirme faaliyetleri kapsamında gerçekleştirilen aşağıdaki Kaizen çalışması,
                      Değerlendirme Kurulu tarafından yapılan puanlama sonucunda <strong>75 puan</strong> barajını aşarak bu sertifikayı almaya hak kazanmıştır.
                    </p>
                    <div className="py-4 px-8 rounded-xl bg-[#F1F4F6] inline-block border border-[#C4C7C8]">
                      <div className="text-xs font-bold text-gray-500">KAİZEN LİDERİ</div>
                      <div className="text-2xl font-bold mt-1 text-[#002B45]">{certificateData.kaizen_leader}</div>
                      <div className="text-sm font-bold mt-2 text-[#45B4AA]">
                        Kaizen No: {certificateData.kaizen_no} • Bölüm: {certificateData.department}
                      </div>
                    </div>
                    <div className="text-lg font-bold text-[#002B45]">
                      Kurul Ortalama Puanı: {certificateData.average} / 100 ({certificateData.count} Jüri Değerlendirmesi)
                    </div>
                    <div className="pt-8 flex justify-around text-xs font-bold text-gray-600">
                      <div className="border-t border-gray-400 w-44 pt-2">Yalın Üretim Yöneticisi</div>
                      <div className="border-t border-gray-400 w-44 pt-2">Değerlendirme Kurulu</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* KAİZEN LİSTESİ */}
            <div className="space-y-4 print:hidden">
              {aggregatedKaizens.map(item => (
                <div
                  key={item.kaizen_no}
                  className={`bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 p-5 border-l-8 ${
                    item.passed ? 'border-l-[#45B4AA]' : 'border-l-[#C4C7C8]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-lg font-bold text-[#002B45]">{item.kaizen_no}</span>
                        <span className="text-xs px-2.5 py-1 rounded-lg bg-[#F1F4F6] font-bold text-[#002B45]">
                          {item.department}
                        </span>
                        {item.passed ? (
                          <span className="flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-[#45B4AA] text-white">
                            <CheckCircle2 className="w-3.5 h-3.5" /> SERTİFİKA KAZANDI
                          </span>
                        ) : (
                          <span className="text-xs font-bold px-3 py-1 rounded-full bg-gray-200 text-gray-700">
                            BARAJ ALTI (&lt;75)
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-600 mt-1.5">
                        Kaizen Lideri: <strong className="text-[#002B45]">{item.kaizen_leader}</strong> • Değerlendiren Jüri: <strong>{item.count} Kişi</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-5">
                      <div className="text-right">
                        <div className="text-xs text-gray-500">Toplam: {item.sum}p / {item.count}</div>
                        <div className={`text-2xl font-bold ${item.passed ? 'text-[#45B4AA]' : 'text-[#002B45]'}`}>
                          Ort: {item.average}
                        </div>
                      </div>

                      {item.passed && (
                        <button
                          onClick={() => setCertificateData(item)}
                          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#002B45] hover:bg-[#003d61] text-white text-xs font-bold shadow-sm transition"
                        >
                          <Award className="w-4 h-4 text-[#45B4AA]" /> Sertifika Oluştur
                        </button>
                      )}
                    </div>
                  </div>

                  {/* JÜRİ PUAN DETAYLARI */}
                  <div className="mt-4 pt-3.5 border-t border-gray-100 flex flex-wrap gap-2">
                    {item.records.map(rec => (
                      <div key={rec.id} className="flex items-center gap-2 text-xs bg-[#F1F4F6] border border-[#C4C7C8]/60 rounded-lg px-3 py-1.5">
                        <span className="font-bold text-gray-700">{rec.evaluator_name}:</span>
                        <span className="font-bold text-[#002B45]">{rec.total_score}p</span>
                        {rec.notes && <span className="text-gray-500 italic">({rec.notes})</span>}
                        {currentUser.role === 'admin' && (
                          <button onClick={() => handleDeleteEvaluation(rec.id)} className="text-red-500 hover:text-red-700 ml-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {aggregatedKaizens.length === 0 && (
                <div className="bg-white rounded-2xl p-10 text-center text-sm text-gray-500 border border-[#C4C7C8]/60">
                  Kriterlere uygun değerlendirme kaydı bulunamadı.
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. SEKME: KULLANICI & ŞİFRE YÖNETİMİ */}
        {activeTab === 'users' && currentUser.role === 'admin' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-6">
              <form onSubmit={handleAddUser} className="bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 p-5 space-y-3.5">
                <h3 className="font-bold text-sm flex items-center gap-2 text-[#002B45]">
                  <UserPlus className="w-4 h-4 text-[#45B4AA]" /> Yeni Jüri / Kullanıcı Ekle
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Kullanıcı Adı (Örn: ahmet.yilmaz)"
                  value={newUser.username}
                  onChange={e => setNewUser({ ...newUser, username: e.target.value })}
                  className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Şifre"
                  value={newUser.password}
                  onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                  className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Ad Soyad"
                  value={newUser.full_name}
                  onChange={e => setNewUser({ ...newUser, full_name: e.target.value })}
                  className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Bölüm / Birim"
                  value={newUser.department}
                  onChange={e => setNewUser({ ...newUser, department: e.target.value })}
                  className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-xs"
                />
                <select
                  value={newUser.role}
                  onChange={e => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full border border-[#C4C7C8] rounded-lg px-3 py-2 text-xs font-bold"
                >
                  <option value="juri">Değerlendirme Jürisi</option>
                  <option value="admin">Yönetici (Admin)</option>
                </select>
                <button type="submit" className="w-full py-2.5 rounded-lg bg-[#002B45] hover:bg-[#003d61] text-white text-xs font-bold transition">
                  Kullanıcıyı Kaydet
                </button>
              </form>

              <div className="bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 p-5 space-y-3">
                <h3 className="font-bold text-sm flex items-center gap-2 text-[#002B45]">
                  <Plus className="w-4 h-4 text-[#45B4AA]" /> Toplu Liste Yapıştır
                </h3>
                <p className="text-[11px] text-gray-500">
                  Her satıra: <strong>kullanici_adi, sifre, Ad Soyad, Bölüm</strong> yazın (Excel'den kopyalayıp yapıştırabilirsiniz).
                </p>
                <textarea
                  rows="5"
                  value={bulkText}
                  onChange={e => setBulkText(e.target.value)}
                  placeholder={"ali.kaya, 1234, Ali Kaya, Kalite\nayse.demir, 5678, Ayşe Demir, Üretim"}
                  className="w-full border border-[#C4C7C8] rounded-lg p-2.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleBulkImport}
                  className="w-full py-2.5 rounded-lg bg-[#45B4AA] hover:bg-[#3a9d94] text-white text-xs font-bold transition"
                >
                  Listeyi Toplu Yükle / Güncelle
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-[#C4C7C8]/60 overflow-hidden">
              <div className="p-4 bg-[#002B45] flex items-center justify-between">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#45B4AA]" /> Kayıtlı Kullanıcılar ve Şifreler
                </h3>
              </div>

              {editingUser && (
                <form onSubmit={handleUpdateUser} className="p-4 bg-[#45B4AA]/10 border-b border-[#45B4AA] grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
                  <input
                    type="text"
                    required
                    value={editingUser.username}
                    onChange={e => setEditingUser({ ...editingUser, username: e.target.value })}
                    className="border border-[#C4C7C8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="text"
                    required
                    value={editingUser.password}
                    onChange={e => setEditingUser({ ...editingUser, password: e.target.value })}
                    className="border border-[#C4C7C8] rounded-lg px-2.5 py-1.5 text-xs bg-white font-bold"
                  />
                  <input
                    type="text"
                    required
                    value={editingUser.full_name}
                    onChange={e => setEditingUser({ ...editingUser, full_name: e.target.value })}
                    className="border border-[#C4C7C8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  />
                  <select
                    value={editingUser.role}
                    onChange={e => setEditingUser({ ...editingUser, role: e.target.value })}
                    className="border border-[#C4C7C8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="juri">Jüri</option>
                    <option value="admin">Admin</option>
                  </select>
                  <div className="flex gap-1.5">
                    <button type="submit" className="flex-1 py-1.5 rounded-lg text-white text-xs font-bold bg-[#002B45]">Kaydet</button>
                    <button type="button" onClick={() => setEditingUser(null)} className="px-2.5 py-1.5 rounded-lg bg-gray-200 text-xs font-bold">İptal</button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F1F4F6] text-[#002B45] border-b border-[#C4C7C8]">
                      <th className="p-3.5">Kullanıcı Adı</th>
                      <th className="p-3.5">Şifre</th>
                      <th className="p-3.5">Ad Soyad</th>
                      <th className="p-3.5">Bölüm</th>
                      <th className="p-3.5">Yetki</th>
                      <th className="p-3.5 text-right">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {users.map(u => (
                      <tr key={u.id} className="hover:bg-gray-50">
                        <td className="p-3.5 font-bold text-[#002B45]">{u.username}</td>
                        <td className="p-3.5 font-mono font-bold text-[#45B4AA]">{u.password}</td>
                        <td className="p-3.5">{u.full_name}</td>
                        <td className="p-3.5 text-gray-500">{u.department || '-'}</td>
                        <td className="p-3.5">
                          <span className={`px-2.5 py-1 rounded-full font-bold ${u.role === 'admin' ? 'bg-[#002B45] text-white' : 'bg-gray-200 text-gray-700'}`}>
                            {u.role === 'admin' ? 'Admin' : 'Jüri'}
                          </span>
                        </td>
                        <td className="p-3.5 text-right space-x-3">
                          <button
                            onClick={() => setEditingUser(u)}
                            className="text-[#002B45] hover:text-[#45B4AA] inline-flex items-center gap-1 font-bold"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Düzenle
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u.id, u.username)}
                            className="text-red-600 hover:text-red-800 inline-flex items-center gap-1 font-bold"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Sil
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
