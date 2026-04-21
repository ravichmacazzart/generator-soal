import { useState, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Loader2, BookOpen, Settings, FileText, Download, CheckCircle2, Key, Info, X } from 'lucide-react';

export default function App() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [userApiKey, setUserApiKey] = useState('');
  const [showApiModal, setShowApiModal] = useState(false);

  useEffect(() => {
    const savedKey = localStorage.getItem('edu_gen_api_key');
    if (savedKey) {
      setUserApiKey(savedKey);
    }
  }, []);

  const saveApiKey = (key: string) => {
    setUserApiKey(key);
    localStorage.setItem('edu_gen_api_key', key);
    setShowApiModal(false);
  };

  const [formData, setFormData] = useState({
    tingkatan: 'SMA/MA',
    kurikulum: 'Kurikulum Merdeka',
    kelas: '10-12',
    mataPelajaran: 'Matematika',
    materi: '',
    bentukSoal: {
      pg: true,
      pgk: false,
      isian: false,
      uraian: false,
    },
    levelSoal: {
      lots: false,
      mots: true,
      hots: true,
    },
    jumlahSoal: 5,
    kisiKisi: '',
  });

  const handleCheckboxChange = (category: 'bentukSoal' | 'levelSoal', field: string) => {
    setFormData((prev) => ({
      ...prev,
      [category]: {
        ...prev[category as keyof typeof prev] as Record<string, boolean>,
        [field]: !(prev[category as keyof typeof prev] as Record<string, boolean>)[field],
      },
    }));
  };

  const generatePrompt = () => {
    const bentukSoalSelected = Object.entries(formData.bentukSoal)
      .filter(([_, value]) => value)
      .map(([key]) => {
        if (key === 'pg') return 'Pilihan Ganda (A-E)';
        if (key === 'pgk') return 'Pilihan Ganda Kompleks';
        if (key === 'isian') return 'Isian Singkat';
        if (key === 'uraian') return 'Uraian';
        return '';
      })
      .join(', ');

    const levelSoalSelected = Object.entries(formData.levelSoal)
      .filter(([_, value]) => value)
      .map(([key]) => key.toUpperCase())
      .join(', ');

    return `Buatkan soal ujian otomatis untuk kebutuhan pendidikan di Indonesia dengan parameter berikut:
1. Tingkatan sekolah: ${formData.tingkatan}
2. Kurikulum: ${formData.kurikulum}
3. Kelas: ${formData.kelas}
4. Mata pelajaran: ${formData.mataPelajaran}
5. Materi/topik pembelajaran: ${formData.materi}
6. Bentuk soal: ${bentukSoalSelected}
7. Level soal: ${levelSoalSelected}
8. Jumlah soal: ${formData.jumlahSoal}
9. Kisi-kisi soal (referensi): ${formData.kisiKisi || 'Buatkan otomatis'}

Fitur utama yang harus dihasilkan:
1. Menghasilkan soal sesuai parameter input.
2. Setiap soal (terutama HOTS dan MOTS) harus memiliki stimulus (teks, kasus, data, atau ilustrasi) berbasis ANBK atau TKA.
3. Bahasa soal harus formal, jelas, dan sesuai standar ujian nasional/AKM.
4. Soal harus bervariasi dan tidak repetitif.
5. Tingkat kesulitan harus sesuai dengan level yang dipilih.

Output yang dihasilkan harus mencakup:
1. Kisi-kisi soal dalam bentuk tabel dengan kolom: Nomor, Kompetensi/CP, Materi, Indikator soal, Level kognitif, Bentuk soal.
2. Soal lengkap sesuai jumlah yang diminta.
3. Untuk pilihan ganda: 5 opsi jawaban (A, B, C, D, E) WAJIB disusun ke bawah (vertikal). Agar tidak menyamping saat dirender, WAJIB gunakan format list markdown (tanda strip "-") untuk setiap opsi jawaban.
   Contoh Format Pilihan Ganda:
   1. Teks pertanyaan...
   - A. Opsi A
   - B. Opsi B
   - C. Opsi C
   - D. Opsi D
   - E. Opsi E
4. Kunci jawaban di bagian akhir.
5. Pembahasan singkat untuk setiap soal.

Ketentuan tambahan:
- Gunakan konteks Indonesia (nama, tempat, kasus).
- Untuk HOTS, sertakan analisis, studi kasus, atau data tabel/grafik.
- Hindari soal yang ambigu atau terlalu mudah.
- Gunakan format rapi dan siap cetak menggunakan Markdown.
- **LaTeX Readiness**: WAJIB gunakan format LaTeX (diapit dengan $$...$$ untuk blok atau $...$ untuk inline) untuk SEMUA penulisan rumus, pecahan (seperti \\frac), pangkat, atau simbol ilmiah. JANGAN PERNAH membiarkan kode LaTeX seperti \\frac{a}{b} berada di luar tanda $. Pastikan tidak ada karakter \\ atau {} yang tertinggal sebagai teks mentah.
- **Flexible Stimulus**: Secara otomatis buatkan teks bacaan (cerita, artikel, atau data tabel) sebagai stimulus sebelum masuk ke pertanyaan, khususnya jika mata pelajaran tersebut membutuhkannya (seperti Bahasa Inggris, Bahasa Indonesia, Ekonomi, Geografi, dll).

Format output HARUS dipisahkan menjadi 3 bagian dengan heading (H2):
## 1. KISI-KISI
(tabel kisi-kisi di sini)

## 2. SOAL
(daftar soal di sini)

## 3. KUNCI JAWABAN + PEMBAHASAN
(kunci jawaban dan pembahasan di sini)`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // API Key Logic
    const finalKey = userApiKey || process.env.GEMINI_API_KEY;
    
    if (!finalKey || finalKey === 'MY_GEMINI_API_KEY') {
      setError('API Key belum diatur. Klik ikon kunci di pojok kanan atas untuk memasukkan API Key Anda agar kuota tetap aman.');
      setShowApiModal(true);
      return;
    }

    setLoading(true);
    setError('');
    setResult('');

    try {
      const ai = new GoogleGenAI({ apiKey: finalKey });
      const prompt = generatePrompt();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: prompt,
        config: {
          temperature: 0.7,
        }
      });

      if (response.text) {
        setResult(response.text);
      } else {
        setError('Gagal menghasilkan soal. Silakan coba lagi.');
      }
    } catch (err: any) {
      console.error(err);
      if (err.message?.includes('API_KEY_INVALID')) {
        setError('API Key tidak valid. Silakan periksa kembali pengaturan API Key Anda.');
      } else {
        setError(err.message || 'Terjadi kesalahan saat menghubungi API Gemini.');
      }
    } finally {
      setLoading(false);
    }
  };

  const exportToWord = () => {
    const contentElement = document.getElementById('result-content');
    if (!contentElement) return;

    // Clone the element to manipulate it for Word export without affecting the UI
    const clone = contentElement.cloneNode(true) as HTMLElement;

    // Fix KaTeX for Word (Word natively supports MathML)
    // 1. Remove the visual HTML part of KaTeX which breaks in Word
    const katexHtml = clone.querySelectorAll('.katex-html');
    katexHtml.forEach(el => el.remove());
    
    // 2. CRITICAL: Remove <annotation> tags inside MathML. 
    // KaTeX puts raw LaTeX in <annotation> tags, which Word often mistakenly renders as raw text (e.g. \frac{a}{b})
    const annotations = clone.querySelectorAll('annotation');
    annotations.forEach(el => el.remove());

    // 3. Unhide the MathML part so Word can read it and convert to native equations
    const katexMathml = clone.querySelectorAll('.katex-mathml');
    katexMathml.forEach(el => {
      el.removeAttribute('class');
      (el as HTMLElement).style.display = 'inline';
    });

    // 4. Ensure block math (katex-display) is properly indented and doesn't overlap text
    const katexDisplay = clone.querySelectorAll('.katex-display');
    katexDisplay.forEach(el => {
      (el as HTMLElement).style.display = 'block';
      (el as HTMLElement).style.textAlign = 'center';
      (el as HTMLElement).style.margin = '16pt 0';
    });

    const content = clone.innerHTML;
    const preHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns:m='http://schemas.microsoft.com/office/2004/12/omml' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>Soal Ujian</title>
      <style>
        body { 
          font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif; 
          font-size: 11pt; 
          color: #374151;
          line-height: 1.6;
        }
        h1, h2, h3, h4, h5, h6 { color: #111827; font-weight: bold; }
        h2 { 
          font-size: 16pt; 
          margin-top: 24pt; 
          margin-bottom: 12pt; 
          padding-bottom: 6pt;
          border-bottom: 1pt solid #f3f4f6;
        }
        h3 { font-size: 13pt; margin-top: 16pt; margin-bottom: 8pt; }
        table { 
          border-collapse: collapse; 
          width: 100%; 
          margin-top: 12pt;
          margin-bottom: 12pt; 
        }
        th, td { 
          border: 1pt solid #e5e7eb; 
          padding: 8pt; 
          text-align: left; 
          vertical-align: top;
        }
        th { 
          background-color: #f9fafb; 
        }
        p { margin-bottom: 10pt; }
        ul, ol { margin-bottom: 10pt; padding-left: 20pt; }
        li { margin-bottom: 4pt; }
        strong { font-weight: bold; color: #111827; }
        
        /* Preserve some basic spacing for math */
        math { font-family: 'Cambria Math', serif; }
      </style>
    </head><body>`;
    const postHtml = "</body></html>";
    const html = preHtml + content + postHtml;

    const blob = new Blob(['\ufeff', html], {
      type: 'application/msword'
    });
    
    const url = URL.createObjectURL(blob);
    const filename = `Soal_${formData.mataPelajaran.replace(/\s+/g, '_')}_${formData.kelas}.doc`;
    
    const downloadLink = document.createElement("a");
    downloadLink.href = url;
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto">
      <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-blue-600" />
            EduGen AI
          </h1>
          <p className="text-gray-500 mt-2">Generator Soal Ujian Otomatis Standar Nasional (AKM/ANBK)</p>
        </div>
        
        <button 
          onClick={() => setShowApiModal(true)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${userApiKey ? 'bg-green-50 text-green-700 border border-green-100 hover:bg-green-100' : 'bg-orange-50 text-orange-700 border border-orange-100 hover:bg-orange-100'}`}
        >
          <Key className="w-4 h-4" />
          {userApiKey ? 'API Key Aktif' : 'Atur API Key'}
        </button>
      </header>

      {/* API Key Modal */}
      {showApiModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <Key className="w-5 h-5 text-blue-600" />
                Pengaturan API Key
              </h3>
              <button onClick={() => setShowApiModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <p className="text-gray-600 text-sm mb-4">
              Untuk menjaga kuota pengembang tetap aman, silakan gunakan API Key Gemini Anda sendiri. Key akan disimpan di browser Anda secara lokal.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gemini API Key</label>
                <div className="relative">
                  <input 
                    type="password" 
                    placeholder="Masukkan API Key Anda..."
                    className="w-full pl-3 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    value={userApiKey}
                    onChange={(e) => setUserApiKey(e.target.value)}
                  />
                  <Key className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
                </div>
              </div>

              <div className="bg-blue-50 p-3 rounded-lg flex gap-3">
                <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-700 leading-relaxed">
                  Belum punya API Key? Dapatkan secara gratis di <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="font-bold underline decoration-blue-300 hover:decoration-blue-600 transition-all">Google AI Studio</a>.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button 
                  onClick={() => saveApiKey(userApiKey)}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-colors"
                >
                  Simpan Perubahan
                </button>
                {localStorage.getItem('edu_gen_api_key') && (
                  <button 
                    onClick={() => {
                      localStorage.removeItem('edu_gen_api_key');
                      setUserApiKey('');
                      setShowApiModal(false);
                    }}
                    className="px-4 py-2.5 text-red-600 hover:bg-red-50 font-medium rounded-xl transition-colors"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Form Section */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-6 pb-4 border-b border-gray-100">
              <Settings className="w-5 h-5 text-gray-400" />
              <h2 className="text-lg font-semibold text-gray-800">Parameter Soal</h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tingkatan Sekolah</label>
                <select 
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  value={formData.tingkatan}
                  onChange={(e) => setFormData({...formData, tingkatan: e.target.value})}
                >
                  <option value="SD/MI">SD/MI</option>
                  <option value="SMP/MTS">SMP/MTS</option>
                  <option value="SMA/MA">SMA/MA</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kurikulum</label>
                  <select 
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    value={formData.kurikulum}
                    onChange={(e) => setFormData({...formData, kurikulum: e.target.value})}
                  >
                    <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
                    <option value="Kurikulum 2013">Kurikulum 2013</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kelas</label>
                  <select 
                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    value={formData.kelas}
                    onChange={(e) => setFormData({...formData, kelas: e.target.value})}
                  >
                    <option value="1-6">1-6 (SD)</option>
                    <option value="7-9">7-9 (SMP)</option>
                    <option value="10-12">10-12 (SMA)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mata Pelajaran</label>
                <select 
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  value={formData.mataPelajaran}
                  onChange={(e) => setFormData({...formData, mataPelajaran: e.target.value})}
                >
                  <option value="Matematika">Matematika</option>
                  <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                  <option value="Bahasa Inggris">Bahasa Inggris</option>
                  <option value="Ilmu Pengetahuan Alam (IPA)">Ilmu Pengetahuan Alam (IPA)</option>
                  <option value="Ilmu Pengetahuan Sosial (IPS)">Ilmu Pengetahuan Sosial (IPS)</option>
                  <option value="Pendidikan Pancasila">Pendidikan Pancasila</option>
                  <option value="Pendidikan Agama dan Budi Pekerti">Pendidikan Agama dan Budi Pekerti</option>
                  <option value="Al Qur'an Hadis">Al Qur'an Hadis</option>
                  <option value="Fikih">Fikih</option>
                  <option value="Sejarah Kebudayaan Islam">Sejarah Kebudayaan Islam</option>
                  <option value="Akidah Akhlak">Akidah Akhlak</option>
                  <option value="Bahasa Arab">Bahasa Arab</option>
                  <option value="PJOK">PJOK</option>
                  <option value="Seni Budaya">Seni Budaya</option>
                  <option value="Informatika">Informatika</option>
                  <option value="Biologi">Biologi</option>
                  <option value="Fisika">Fisika</option>
                  <option value="Kimia">Kimia</option>
                  <option value="Sejarah">Sejarah</option>
                  <option value="Geografi">Geografi</option>
                  <option value="Sosiologi">Sosiologi</option>
                  <option value="Ekonomi">Ekonomi</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Materi / Topik</label>
                <input 
                  type="text" 
                  required
                  placeholder="Contoh: Sistem Pernapasan Manusia"
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  value={formData.materi}
                  onChange={(e) => setFormData({...formData, materi: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Bentuk Soal</label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 p-2 border border-gray-100 rounded-md hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={formData.bentukSoal.pg} onChange={() => handleCheckboxChange('bentukSoal', 'pg')} className="rounded text-blue-600" />
                    <span className="text-sm text-gray-600">Pilihan Ganda</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 border border-gray-100 rounded-md hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={formData.bentukSoal.pgk} onChange={() => handleCheckboxChange('bentukSoal', 'pgk')} className="rounded text-blue-600" />
                    <span className="text-sm text-gray-600">PG Kompleks</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 border border-gray-100 rounded-md hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={formData.bentukSoal.isian} onChange={() => handleCheckboxChange('bentukSoal', 'isian')} className="rounded text-blue-600" />
                    <span className="text-sm text-gray-600">Isian Singkat</span>
                  </label>
                  <label className="flex items-center gap-2 p-2 border border-gray-100 rounded-md hover:bg-gray-50 cursor-pointer">
                    <input type="checkbox" checked={formData.bentukSoal.uraian} onChange={() => handleCheckboxChange('bentukSoal', 'uraian')} className="rounded text-blue-600" />
                    <span className="text-sm text-gray-600">Uraian</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Level Kognitif</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={formData.levelSoal.lots} onChange={() => handleCheckboxChange('levelSoal', 'lots')} className="rounded text-blue-600" />
                    <span className="text-sm text-gray-600">LOTS</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={formData.levelSoal.mots} onChange={() => handleCheckboxChange('levelSoal', 'mots')} className="rounded text-blue-600" />
                    <span className="text-sm text-gray-600">MOTS</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={formData.levelSoal.hots} onChange={() => handleCheckboxChange('levelSoal', 'hots')} className="rounded text-blue-600" />
                    <span className="text-sm text-gray-600 font-medium">HOTS</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Jumlah Soal</label>
                <input 
                  type="number" 
                  min="1"
                  max="50"
                  required
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  value={formData.jumlahSoal}
                  onChange={(e) => setFormData({...formData, jumlahSoal: parseInt(e.target.value) || 1})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kisi-kisi (Opsional)</label>
                <textarea 
                  rows={3}
                  placeholder="Kosongkan jika ingin digenerate otomatis oleh AI..."
                  className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"
                  value={formData.kisiKisi}
                  onChange={(e) => setFormData({...formData, kisiKisi: e.target.value})}
                />
              </div>

              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Menghasilkan Soal...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    Generate Soal
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Result Section */}
        <div className="lg:col-span-8">
          <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100 min-h-[800px]">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-400" />
                <h2 className="text-lg font-semibold text-gray-800">Hasil Generate</h2>
              </div>
              {result && (
                <button 
                  onClick={exportToWord}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Unduh Word
                </button>
              )}
            </div>

            {error && (
              <div className="p-4 bg-red-50 text-red-700 rounded-lg border border-red-100 mb-6">
                {error}
              </div>
            )}

            {!result && !loading && !error && (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 py-32">
                <BookOpen className="w-16 h-16 mb-4 opacity-20" />
                <p>Silakan isi parameter di samping dan klik Generate Soal</p>
              </div>
            )}

            {loading && (
              <div className="h-full flex flex-col items-center justify-center text-gray-400 py-32">
                <Loader2 className="w-12 h-12 mb-4 animate-spin text-blue-500" />
                <p className="text-gray-600 font-medium animate-pulse">AI sedang menyusun soal dan pembahasan...</p>
                <p className="text-sm mt-2">Proses ini mungkin memakan waktu beberapa detik.</p>
              </div>
            )}

            {result && !loading && (
              <div id="result-content" className="prose prose-blue max-w-none prose-headings:font-bold prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-6 prose-h2:pb-2 prose-h2:border-b prose-h2:border-gray-100 prose-table:w-full prose-th:bg-gray-50 prose-th:p-3 prose-td:p-3 prose-th:border prose-th:border-gray-200 prose-td:border prose-td:border-gray-200">
                <ReactMarkdown 
                  remarkPlugins={[remarkGfm, remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                >
                  {result}
                </ReactMarkdown>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
