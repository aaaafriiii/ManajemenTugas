# Laporan White-Box Testing & Unit Testing — Module 4

**Mata Kuliah:** Penjaminan Kualitas Perangkat Lunak (PKPL)  
**Modul:** Module 4 — White-Box Testing and Unit Testing  
**Proyek:** TaskMate — Manajemen Tugas Web (`React + TypeScript + Vite + Supabase`)  
**Repository GitHub:** `https://github.com/aaaafriiii/ManajemenTugas`

---

## 1. Ringkasan Fitur & Unit yang Diuji

Pada Lab Session Modul 4, pengujian White-Box dan Unit Testing difokuskan pada dua modul inti yang bersifat modular dan memiliki alur percabangan logika yang jelas:

1. **`src/utils/formatters.ts`** — Utilitas pemformatan tanggal Indonesia, perhitungan sisa hari deadline (`getDaysRemaining`), serta pemetaan badge prioritas dan status tugas (`getPriorityBadge`, `getStatusBadge`).
2. **`src/lib/api.ts`** — Layer API CRUD untuk entitas `tasks`, `courses`, `notifications`, dan `profiles` yang berkomunikasi dengan Supabase client (`src/lib/supabase.ts`).

---

## 2. Analisis White-Box Testing Manual (Statement, Branch, & Basis Path)

### Target Analisis: `getDaysRemaining(dateStr)` (`src/utils/formatters.ts` baris 13–34)

```ts
export const getDaysRemaining = (dateStr: string) => {
  if (!dateStr) return { text: '', urgent: false, expired: false }; // S1, S2

  const today = new Date();                                           // S3
  today.setHours(0, 0, 0, 0);

  const target = new Date(dateStr);                                   // S4
  target.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - today.getTime();                // S5
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {                                                 // S6
    return { text: `Lewat ${Math.abs(diffDays)} hari`, urgent: true, expired: true }; // S7
  } else if (diffDays === 0) {                                        // S8
    return { text: 'Hari ini', urgent: true, expired: false };        // S9
  } else if (diffDays === 1) {                                        // S10
    return { text: 'Besok', urgent: true, expired: false };           // S11
  } else {
    return { text: `${diffDays} hari lagi`, urgent: diffDays <= 3, expired: false }; // S12
  }
};
```

### A. Cyclomatic Complexity (`V(G)`)
- Titik keputusan (*decision points*): `if (!dateStr)`, `if (diffDays < 0)`, `else if (diffDays === 0)`, `else if (diffDays === 1)`, dan ekspresi kondisi `diffDays <= 3` = **5 decision points**.
- Rumus: `V(G) = Decision Points + 1 = 5 + 1 = 6` jalur independen minimum.

### B. Identifikasi Branch
| ID Branch | Kondisi | Arah | Deskripsi |
| :--- | :--- | :--- | :--- |
| `B1` | `!dateStr` | True | Input tanggal kosong, langsung return default |
| `B2` | `!dateStr` | False | Input tanggal terisi, lanjut hitung selisih hari |
| `B3` | `diffDays < 0` | True | Deadline sudah terlewat (`expired: true`) |
| `B4` | `diffDays < 0` | False | Deadline belum lewat |
| `B5` | `diffDays === 0` | True | Deadline tepat hari ini (`Hari ini`) |
| `B6` | `diffDays === 0` | False | Deadline bukan hari ini |
| `B7` | `diffDays === 1` | True | Deadline besok (`Besok`) |
| `B8` | `diffDays === 1` | False | Deadline lebih dari 1 hari lagi |
| `B9` | `diffDays <= 3` | True | Sisa waktu 2–3 hari (`urgent: true`) |
| `B10` | `diffDays <= 3` | False | Sisa waktu > 3 hari (`urgent: false`) |

### C. Desain Test Case Manual (`today` = `2026-10-01`)
| Test Case | Input (`dateStr`) | Expected Output | Statement Tercakup | Branch Tercakup |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | `""` | `{ text: '', urgent: false, expired: false }` | S1, S2 | B1 |
| TC-02 | `"2026-09-28"` | `{ text: 'Lewat 3 hari', urgent: true, expired: true }` | S1, S3–S6, S7 | B2, B3 |
| TC-03 | `"2026-10-01"` | `{ text: 'Hari ini', urgent: true, expired: false }` | S1, S3–S6, S8, S9 | B2, B4, B5 |
| TC-04 | `"2026-10-02"` | `{ text: 'Besok', urgent: true, expired: false }` | S1, S3–S6, S8, S10, S11 | B2, B4, B6, B7 |
| TC-05 | `"2026-10-04"` | `{ text: '3 hari lagi', urgent: true, expired: false }` | S1, S3–S6, S8, S10, S12 | B2, B4, B6, B8, B9 |
| TC-06 | `"2026-10-10"` | `{ text: '9 hari lagi', urgent: false, expired: false }` | S1, S3–S6, S8, S10, S12 | B2, B4, B6, B8, B10 |

- **Statement Coverage Manual:** `12 / 12 × 100% = 100%`
- **Branch Coverage Manual:** `10 / 10 × 100% = 100%`

---

## 3. Implementasi Unit Testing (Vitest + Pola AAA)

Framework testing yang digunakan adalah **Vitest** (`vitest` + `@vitest/coverage-v8`) karena sesuai dengan stack **Vite + TypeScript** pada proyek ini.

File unit test berada di:
- `tests/formatters.test.ts` (10 test cases)
- `tests/api.test.ts` (10 test cases)

Seluruh test case disusun mengikuti pola **Arrange–Act–Assert (AAA)** serta mencakup **skenario positif** dan **skenario negatif** (input kosong, `isSupabaseConfigured = false`, database error, nilai kolom `null`, dsb.).

### Perintah Eksekusi
```bash
npm test              # Menjalankan seluruh unit test
npm run test:coverage # Menjalankan unit test beserta laporan code coverage V8
```

---

## 4. Implementasi Test Double dan Alasan Pemilihannya

Pada pengujian unit ini diimplementasikan beberapa jenis **Test Double** untuk mengisolasi unit yang diuji dari dependensi eksternal (waktu sistem, database Supabase, dan logger):

1. **Fake (`FakeSupabaseStore` di `tests/api.test.ts` dan `vi.useFakeTimers()` di `tests/formatters.test.ts`)**
   - **Implementasi:** `FakeSupabaseStore` mensimulasikan tabel database (`tasks`, `courses`, `notifications`, `profiles`) di dalam memori lengkap dengan operasi `insert`, `select`, `update`, dan `delete`. `vi.useFakeTimers()` mengontrol waktu sistem (`2026-10-01`) untuk `getDaysRemaining`.
   - **Alasan Pemilihan:** Fungsi CRUD di `src/lib/api.ts` bergantung pada PostgreSQL/Supabase yang membutuhkan koneksi internet dan kredensial `.env`. Dengan Fake in-memory, alur CRUD dan pemetaan data tetap dapat diuji secara fungsional, cepat, dan deterministik tanpa menyentuh database produksi.

2. **Stub (`failingBuilder` dan `nullDataBuilder` di `tests/api.test.ts`)**
   - **Implementasi:** Query builder Supabase di-stub agar selalu mengembalikan respons tetap `{ data: null, error: { message: 'Database connection failed' } }` atau `{ data: null, error: null }`.
   - **Alasan Pemilihan:** Simulasi kegagalan koneksi atau error database sangat sulit direproduksi secara konsisten pada database asli. Stub memungkinkan pengujian skenario negatif (*error handling*) secara terprediksi.

3. **Mock (`updateMock`, `eqMock`, `singleMock` di `tests/api.test.ts`)**
   - **Implementasi:** Menggunakan `vi.fn()` pada rantai query `.update().eq().select().single()` untuk memverifikasi bahwa `updateTask` mengirim payload berformat `snake_case` (`updated_at`, `status`, `progress`) dan memfilter berdasarkan `eq('id', 't1')`.
   - **Alasan Pemilihan:** Selain memeriksa nilai kembalian, kita perlu memastikan kontrak komunikasi antara layer `api.ts` dan Supabase client berjalan dengan parameter dan kolom tabel yang tepat.

4. **Spy (`vi.spyOn(console, 'error')` di `tests/api.test.ts` dan `vi.spyOn(Date.prototype, 'toLocaleDateString')` di `tests/formatters.test.ts`)**
   - **Implementasi:** Memantau jumlah pemanggilan `console.error` saat error terjadi (`toHaveBeenCalledTimes(13)`) serta memantau pemanggilan `toLocaleDateString('id-ID', ...)` pada `formatDateID`.
   - **Alasan Pemilihan:** Spy memungkinkan pengamatan interaksi pemanggilan fungsi dan argumennya tanpa mengubah perilaku asli fungsi yang dipantau.

---

## 5. Hasil Eksekusi & Laporan Code Coverage

Hasil eksekusi `npm run test:coverage`:

- **Test Files:** `2 passed (2)` (`tests/formatters.test.ts`, `tests/api.test.ts`)
- **Total Tests:** `20 passed (20)`

| File | % Statements | % Branch | % Functions | % Lines |
| :--- | :---: | :---: | :---: | :---: |
| `src/lib/api.ts` | **100%** (118/118) | **100%** (114/114) | **100%** (16/16) | **100%** (94/94) |
| `src/utils/formatters.ts` | **100%** (31/31) | **100%** (16/16) | **100%** (4/4) | **100%** (29/29) |
| **Total** | **100%** (149/149) | **100%** (130/130) | **100%** (20/20) | **100%** (123/123) |

---

## 6. Bukti Git, GitHub Commit, dan GitHub Issues (Checklist Pengumpulan)

Sesuai ketentuan Modul 4 (halaman 32–37), langkah Git & GitHub yang perlu dilakukan untuk pengumpulan:

1. **Buat branch `testing`** (sesuai bagian 4.9 modul):
   ```bash
   git checkout -b testing
   ```
2. **Commit seluruh file unit testing dalam satu dedicated commit**:
   ```bash
   git add package.json package-lock.json .gitignore vitest.config.ts tests/ docs/WHITE_BOX_TESTING_REPORT.md
   git commit -m "test: implement Unit Testing and Test Doubles for Module 4"
   ```
3. **Push branch `testing` ke GitHub**:
   ```bash
   git push -u origin testing
   ```
4. **Buat GitHub Issue** di repository `https://github.com/aaaafriiii/ManajemenTugas/issues` untuk melacak aktivitas White-Box Testing & Unit Testing, lalu tautkan commit dari branch `testing` pada Issue tersebut.
5. **Isi tautan bukti di bawah ini sebelum submit laporan:**
   - **GitHub Commit URL:** `https://github.com/aaaafriiii/ManajemenTugas/commit/<COMMIT_HASH>`
   - **GitHub Issue URL:** `https://github.com/aaaafriiii/ManajemenTugas/issues/<ISSUE_NUMBER>`
