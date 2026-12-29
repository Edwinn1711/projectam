# Projectam

[![CI](https://github.com/Edwinn1711/projectam/actions/workflows/ci.yml/badge.svg)](https://github.com/Edwinn1711/projectam/actions/workflows/ci.yml)

Aplikasi manajemen project dan task untuk tim. Satu codebase Next.js (App Router, TypeScript) dengan PostgreSQL, Prisma, dan Better Auth.

![Board project dengan panel detail task](docs/screenshots/board.png)

**Isi**

1. [Gambaran umum](#1-gambaran-umum)
2. [Fitur](#2-fitur)
3. [Teknologi](#3-teknologi)
4. [Arsitektur](#4-arsitektur)
5. [Instalasi](#5-instalasi)
6. [Konfigurasi `.env`](#6-konfigurasi-env)
7. [Menyiapkan PostgreSQL](#7-menyiapkan-postgresql)
8. [Migration](#8-migration)
9. [Seeder](#9-seeder)
10. [Menjalankan aplikasi](#10-menjalankan-aplikasi)
11. [Akun demo](#11-akun-demo)
12. [Role dan hak akses](#12-role-dan-hak-akses)
13. [Aturan bisnis](#13-aturan-bisnis)
14. [Dokumentasi API](#14-dokumentasi-api)
15. [ERD](#15-erd)
16. [Tangkapan layar](#16-tangkapan-layar)
17. [Keamanan](#17-keamanan)
18. [Batasan yang diketahui](#18-batasan-yang-diketahui)
19. [Test](#19-test)

## 1. Gambaran umum

Member membuat project, mengajak anggota lewat email, membagi task, lalu memindahkan task dari To Do ke In Progress ke Done. Admin melihat semua project dan mengelola user.

Tiga hal yang menjadi dasar rancangannya:

- **Izin diperiksa di server, di satu tempat.** Halaman dan API memanggil service yang sama, dan setiap service memeriksa izin sebelum menyentuh data.
- **Database ikut menjaga aturan.** Assignee yang bukan anggota project ditolak oleh foreign key, bukan hanya oleh kode.
- **Status tidak bisa dilompati.** Server menolak perpindahan yang tidak berurutan, termasuk jika dua orang memindahkan task yang sama pada saat bersamaan.

## 2. Fitur

| Bagian | Isi |
|---|---|
| Login dan register | Email dan password, Google, GitHub, tombol akun demo. Kartu di papan ikut bergerak saat formulir diisi, dan papannya bisa dicoba dengan aturan status yang sama dengan aplikasi |
| Dashboard | Buat project, statistik, board task terbaru, task saya, tenggat terdekat, aktivitas |
| Project | Tampilan board, tabel, kalender, file, dan anggota. Pengaturan dan pengalihan owner |
| Task | Geser kartu dengan mouse, sentuhan, atau keyboard. Panel detail dengan tab Details, Messages, Members |
| Pencarian | Cari project dan task sekaligus dari top bar. Filter status, assignee, prioritas, project, dan tenggat tersimpan di URL |
| Kolaborasi | Komentar task, notifikasi, riwayat perubahan |
| Lampiran | PDF, PNG, JPG, DOCX, maksimal 2 MB per file |
| Admin | Cari user, lihat detail, ubah role, hapus user |
| Tampilan | Mode terang dan gelap, sidebar bisa diringkas, menu laci di ponsel |

Menu **Goals** membandingkan persentase task selesai dengan waktu yang sudah terpakai. **Personal Projects** berisi project yang anggotanya hanya satu orang, dan **Official Projects** yang anggotanya lebih dari satu.

## 3. Teknologi

| Kebutuhan | Pilihan |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Database | PostgreSQL 18, Prisma 7 |
| Autentikasi | Better Auth, bcrypt |
| Validasi dan form | Zod, React Hook Form |
| Tampilan | Tailwind CSS 4, shadcn/ui, Lucide, Sonner |
| Interaksi | dnd-kit (geser kartu), TanStack Table, date-fns |
| Test | Vitest, Playwright |

**Better Auth, bukan Auth.js.** Soal membolehkan keduanya. Di Better Auth, login password dan OAuth sama-sama memakai sesi yang tersimpan di database. Login password bawaan Auth.js memakai JWT, sehingga perubahan role dan penghapusan user tidak langsung berlaku.

## 4. Arsitektur

```mermaid
flowchart LR
  subgraph Browser
    View["Halaman"]
    Form["Form, board, panel<br/>(Client Component)"]
  end
  subgraph Next["Server Next.js"]
    Proxy["proxy.ts<br/>ada cookie sesi?"]
    Page["Server Component<br/>requireUser()"]
    Route["Route Handler<br/>withUser(), Zod"]
    Auth["Better Auth<br/>/api/auth/*"]
    Service["Service<br/>aturan bisnis"]
    Permission["permissions.ts<br/>siapa boleh apa"]
  end
  Provider["Google, GitHub"]
  DB[("PostgreSQL")]
  Disk[("Folder lampiran<br/>di luar public/")]

  View --> Proxy --> Page --> Service
  Form -->|"fetch /api/*"| Route --> Service
  Form --> Auth
  Auth <--> Provider
  Auth -->|"Prisma"| DB
  Service --> Permission -->|"Prisma"| DB
  Service -->|"Prisma"| DB
  Service --> Disk
```

Alur satu request:

1. **Frontend.** Halaman dirender di server dari data service. Form memvalidasi input dengan skema Zod, lalu memanggil API.
2. **Autentikasi.** `withUser()` di API dan `requireUser()` di halaman membaca sesi dan role dari database pada setiap request.
3. **Validasi.** Route Handler memvalidasi ulang input dengan skema Zod yang sama. Hasil validasi di browser tidak dipercaya.
4. **Otorisasi.** Service memanggil `permissions.ts` sebelum membaca atau mengubah data.
5. **ORM dan database.** Service memakai Prisma. Perubahan data, riwayat, dan notifikasinya disimpan dalam satu transaksi. Foreign key dan `CHECK` menjadi penjaga terakhir.

| Lapisan | Lokasi | Tugas |
|---|---|---|
| Proxy | `src/proxy.ts` | Memasang CSP, dan mengalihkan ke `/login` jika tidak ada cookie. Pengalihannya untuk kenyamanan, bukan pengaman |
| Halaman | `src/app/(app)`, `src/app/(auth)` | Merender data dari service |
| Komponen | `src/components` | Board, panel, form, navigasi |
| Endpoint | `src/app/api` | Menerjemahkan HTTP menjadi panggilan service |
| Pembungkus endpoint | `src/server/http.ts` | Cek origin, sesi, batas permintaan, dan format error |
| Service | `src/server/services` | Aturan bisnis dan transaksi |
| Izin | `src/server/permissions.ts` | Satu-satunya tempat aturan akses ditulis |
| File | `src/server/files.ts`, `storage.ts` | Pemeriksaan isi file dan penyimpanan |
| Aturan bersama | `src/lib` | Skema Zod, urutan status, dan tanggal, dipakai browser dan server |

### Contoh: memindahkan status task

```mermaid
sequenceDiagram
  actor U as Anggota
  participant B as Board
  participant R as PATCH /api/tasks/:id/status
  participant S as changeTaskStatus
  participant D as PostgreSQL
  U->>B: Geser kartu ke kolom lain
  alt Bukan langkah berikutnya
    B-->>U: Kartu kembali, pesan error
  else Langkah berikutnya
    B->>R: { status: "IN_PROGRESS" }
    R->>D: Baca sesi dan role
    R->>S: user, taskId, status
    S->>D: Cari task di project yang boleh dilihat user
    Note over S: Bukan anggota 404, tidak berurutan 409
    S->>D: UPDATE ... WHERE id = ? AND status = 'TODO'
    Note over S,D: 0 baris berarti orang lain lebih dulu, 409
    S->>D: INSERT riwayat dan notifikasi (transaksi yang sama)
    S-->>B: 200, atau error lalu kartu kembali
  end
```

## 5. Instalasi

Kebutuhan: Node.js 22.12 atau lebih baru, dan npm.

```bash
npm install
```

```bash
cp .env.example .env
```

Di PowerShell, perintah kedua adalah `Copy-Item .env.example .env`. Lanjutkan ke bagian 6 sampai 10 secara berurutan.

## 6. Konfigurasi `.env`

Isi `BETTER_AUTH_SECRET` dengan hasil perintah ini:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

| Variabel | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | Ya | Koneksi PostgreSQL |
| `BETTER_AUTH_SECRET` | Ya | Penandatangan cookie sesi, minimal 32 karakter |
| `BETTER_AUTH_URL` | Ya | Alamat aplikasi, misalnya `http://localhost:3000` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Untuk login Google | Lihat di bawah |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Untuk login GitHub | Lihat di bawah |
| `DEMO_LOGIN` | Tidak | `"true"` menampilkan tombol masuk sebagai Admin atau Member demo di halaman login. Kosongkan jika aplikasi dipakai sungguhan |
| `UPLOAD_DIR` | Tidak | Folder lampiran, bawaannya `./storage/uploads` |
| `TEST_DATABASE_URL` | Untuk test | Database terpisah. **Isinya dihapus saat test** |

**Google.** Di [Google Cloud Console](https://console.cloud.google.com/apis/credentials), buat OAuth client ID bertipe *Web application* dengan *Authorized redirect URI* `http://localhost:3000/api/auth/callback/google`.

**GitHub.** Di [Developer settings](https://github.com/settings/developers), buat OAuth App dengan *Authorization callback URL* `http://localhost:3000/api/auth/callback/github`.

Jalankan ulang aplikasi setelah mengisi `.env`. Selama belum diisi, tombol provider itu tampil nonaktif dan login email tetap berfungsi.

## 7. Menyiapkan PostgreSQL

Pilih satu. Nilai `DATABASE_URL` di `.env.example` sudah cocok untuk dua cara pertama.

**Tanpa Docker.** PostgreSQL 18 dari paket npm, datanya di `.local-db`. Matikan dengan `npm run db:stop`.

```bash
npm run db:local
```

**Dengan Docker.**

```bash
docker compose up -d
```

**PostgreSQL lain**, misalnya Neon atau Supabase: arahkan `DATABASE_URL` ke sana.

## 8. Migration

```bash
npm run db:migrate
```

File migration ada di `prisma/migrations`. Setelah mengubah `prisma/schema.prisma`, buat migration baru dengan `npm run db:migrate:dev`.

## 9. Seeder

```bash
npm run db:seed
```

Isinya 1 Admin, 2 Member, 2 project, dan 10 task yang tersebar di ketiga status, lengkap dengan komentar, lampiran, riwayat, dan notifikasi. Seeder aman dijalankan berulang: akun demo dipertahankan, dua project demo dibuat ulang, dan data lain tidak disentuh.

## 10. Menjalankan aplikasi

```bash
npm run dev
```

Buka <http://localhost:3000>. Untuk mode produksi:

```bash
npm run build
```

```bash
npm start
```

## 11. Akun demo

Di halaman login, klik **Admin** atau **Member** di bagian bawah formulir. Tombolnya tampil jika `DEMO_LOGIN="true"`, seperti di `.env.example`. Akun ketiga masuk lewat formulir.

Password semua akun: `Password123!`

| Email | Role | Yang terlihat |
|---|---|---|
| `admin@projectam.com` | Admin | Semua project, dan halaman Manage Users |
| `member1@projectam.com` | Member | Website Development (owner) |
| `member2@projectam.com` | Member | Mobile Application Development (owner), Website Development (anggota) |

## 12. Role dan hak akses

| Tindakan | Bukan anggota | Anggota | Owner | Admin |
|---|:-:|:-:|:-:|:-:|
| Melihat project, task, anggota, riwayat | 404 | Ya | Ya | Ya |
| Membuat, mengubah, memindahkan, menghapus task | 404 | Ya | Ya | Ya |
| Menulis komentar, mengunggah dan mengunduh lampiran task | 404 | Ya | Ya | Ya |
| Menghapus komentar dan lampiran | 404 | Milik sendiri | Ya | Ya |
| Mengunggah lampiran project | 404 | 403 | Ya | Ya |
| Menambah dan mengeluarkan anggota | 404 | 403 | Ya | Ya |
| Mengubah, mengalihkan, menghapus project | 404 | 403 | Ya | Ya |
| Melihat daftar user, mengubah role, menghapus user | 403 | 403 | 403 | Ya |

Semua user yang login boleh membuat project. Fungsi pemeriksaannya: `requireAuth`, `requireAdmin`, `requireProjectMember`, `requireProjectOwner`, `canManageProject`, `requireTaskAccess`, dan `requireAttachmentAccess`.

## 13. Aturan bisnis

- **Status** hanya maju satu langkah: To Do, In Progress, Done. Aturannya ditulis sekali di `src/lib/task-status.ts`.
- **Tenggat task** tidak boleh sebelum hari ini menurut Asia/Jakarta, di mana pun server berjalan. Task yang sudah lewat tenggat tetap bisa diedit selama tanggalnya tidak diubah.
- **Tenggat project** tidak boleh sebelum tanggal mulainya.
- **Anggota** ditambahkan lewat email akun yang sudah terdaftar. Jika satu email salah saat membuat project, project-nya tidak dibuat.
- **Mengeluarkan anggota** yang masih memegang task ditolak sampai task-nya dialihkan.
- **Owner** tidak bisa dikeluarkan. Ia bisa mengalihkan project ke anggota lain lebih dulu.
- **Lampiran** maksimal 5 per task dan 5 per project. Jika satu file ditolak saat membuat task, task-nya juga tidak dibuat.
- **Notifikasi** dikirim ke orang yang terkait, tidak ke pelakunya, dan tidak ke orang yang sudah dikeluarkan dari project.
- **Admin terakhir** tidak bisa diturunkan atau dihapus. Admin tidak bisa menghapus akunnya sendiri.
- **Menghapus user** ditolak selama ia masih memiliki project atau memegang task.

## 14. Dokumentasi API

Rincian lengkap ada di [`docs/openapi.yaml`](docs/openapi.yaml). Buka dengan [Swagger Editor](https://editor.swagger.io), atau impor ke Postman.

| Method | Endpoint | Akses | Kegunaan |
|---|---|---|---|
| POST | `/api/auth/register` | Publik | Daftar |
| POST | `/api/auth/sign-in/email` | Publik | Login email |
| POST | `/api/auth/sign-in/social` | Publik | Mulai login Google atau GitHub |
| GET | `/api/auth/get-session` | Publik | Sesi saat ini |
| POST | `/api/auth/sign-out` | Login | Keluar |
| GET, POST | `/api/projects` | Login | Daftar dan buat project |
| GET | `/api/projects/:projectId` | Anggota | Detail project |
| PATCH, DELETE | `/api/projects/:projectId` | Owner | Ubah, alihkan, hapus project |
| POST | `/api/projects/:projectId/attachments` | Owner | Unggah lampiran project |
| GET | `/api/projects/:projectId/members` | Anggota | Daftar anggota |
| POST | `/api/projects/:projectId/members` | Owner | Tambah anggota |
| DELETE | `/api/projects/:projectId/members/:userId` | Owner | Keluarkan anggota |
| GET, POST | `/api/projects/:projectId/tasks` | Anggota | Cari, filter, dan buat task |
| GET | `/api/tasks` | Login | Cari task di semua project yang boleh dilihat |
| GET, PATCH, DELETE | `/api/tasks/:taskId` | Anggota | Detail, ubah, hapus task |
| PATCH | `/api/tasks/:taskId/status` | Anggota | Majukan status |
| GET, POST | `/api/tasks/:taskId/comments` | Anggota | Baca dan tulis komentar |
| DELETE | `/api/comments/:commentId` | Penulis, owner | Hapus komentar |
| POST | `/api/tasks/:taskId/attachments` | Anggota | Unggah lampiran task |
| GET | `/api/attachments/:attachmentId/download` | Anggota | Unduh lampiran |
| DELETE | `/api/attachments/:attachmentId` | Pengunggah, owner | Hapus lampiran |
| GET, PATCH | `/api/notifications` | Login | Baca, tandai semua sudah dibaca |
| PATCH | `/api/notifications/:notificationId` | Login | Tandai satu sudah dibaca |
| GET | `/api/activities` | Login | Riwayat perubahan |
| GET | `/api/search` | Login | Cari project dan task |
| GET | `/api/admin/users` | Admin | Daftar user |
| GET, DELETE | `/api/admin/users/:userId` | Admin | Detail, hapus user |
| PATCH | `/api/admin/users/:userId/role` | Admin | Ubah role |

Admin boleh mengakses semua endpoint di atas.

Respons sukses berbentuk `{ "data": ... }`, dan `meta` ditambahkan jika hasilnya dibagi per halaman. Bentuk error endpoint Projectam selalu sama:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Due date cannot be earlier than today",
    "fields": { "dueDate": "Due date cannot be earlier than today" }
  }
}
```

| Status | Arti |
|---|---|
| 400 | Body bukan JSON atau form yang sah |
| 401 | Belum login |
| 403 | Tidak punya hak, atau request dari origin lain |
| 404 | Tidak ada, atau bukan anggota project-nya |
| 409 | Bertentangan dengan keadaan sekarang, misalnya status melompat |
| 413 | Body atau unggahan terlalu besar |
| 422 | Input tidak valid |
| 429 | Terlalu banyak permintaan |

Contoh dengan curl:

```bash
curl -c cookie.txt -H "Content-Type: application/json" \
  -d '{"email":"member1@projectam.com","password":"Password123!"}' \
  http://localhost:3000/api/auth/sign-in/email

curl -b cookie.txt "http://localhost:3000/api/projects/seed-website/tasks?status=TODO"
```

## 15. ERD

```mermaid
erDiagram
  users ||--o{ sessions : "login"
  users ||--o{ accounts : "cara login"
  users ||--o{ projects : "memiliki"
  users ||--o{ project_members : "ikut"
  users ||--o{ notifications : "menerima"
  projects ||--|{ project_members : "beranggotakan"
  projects ||--o{ tasks : "berisi"
  project_members ||--o{ tasks : "mengerjakan"
  users |o--o{ tasks : "membuat"
  tasks |o--o{ attachments : "punya"
  projects |o--o{ attachments : "punya"
  users |o--o{ attachments : "mengunggah"
  tasks ||--o{ task_comments : "dibahas di"
  users |o--o{ task_comments : "menulis"
  projects |o--o{ activity_logs : "riwayat"
  tasks |o--o{ activity_logs : "riwayat"
  users |o--o{ activity_logs : "melakukan"

  users {
    text id PK
    text name
    text email UK "huruf kecil"
    boolean email_verified
    text image
    enum role "MEMBER, ADMIN"
    timestamp created_at
    timestamp updated_at
  }
  sessions {
    text id PK
    text token UK
    text user_id FK
    timestamp expires_at
    text ip_address
    text user_agent
  }
  accounts {
    text id PK
    text provider_id UK "unik bersama account_id"
    text account_id UK
    text user_id FK
    text password "hash bcrypt"
  }
  verifications {
    text id PK
    text identifier
    text value
    timestamp expires_at
  }
  projects {
    text id PK
    varchar name
    varchar short_description
    varchar description
    enum priority "LOW, MEDIUM, HIGH"
    date start_date
    date due_date
    text owner_id FK
    timestamp created_at
    timestamp updated_at
  }
  project_members {
    text id PK
    text project_id FK,UK "unik bersama user_id"
    text user_id FK,UK
    timestamp joined_at
  }
  tasks {
    text id PK
    text project_id FK
    text assignee_id FK "bersama project_id"
    text created_by FK
    varchar title
    varchar description
    enum status "TODO, IN_PROGRESS, DONE"
    enum priority "LOW, MEDIUM, HIGH"
    date due_date
    timestamp created_at
    timestamp updated_at
  }
  attachments {
    text id PK
    text task_id FK "salah satu dari task_id"
    text project_id FK "atau project_id"
    text uploaded_by FK
    varchar original_name
    text stored_name UK
    text storage_path
    text mime_type
    int file_size "1 sampai 2097152"
    timestamp created_at
  }
  task_comments {
    text id PK
    text task_id FK
    text user_id FK
    varchar content
    timestamp created_at
  }
  activity_logs {
    text id PK
    text user_id FK
    text project_id FK
    text task_id FK
    enum action
    varchar description
    varchar old_value
    varchar new_value
    timestamp created_at
  }
  notifications {
    text id PK
    text user_id FK
    varchar title
    varchar message
    varchar link
    boolean is_read
    timestamp created_at
  }
```

`verifications` dipakai Better Auth untuk data sementara, misalnya state OAuth, sehingga tidak berelasi dengan tabel lain. Hash password ada di `accounts.password`, bukan di `users`, karena satu user bisa punya beberapa cara login.

Yang dijaga langsung oleh database:

- **Assignee pasti anggota project yang sama.** `tasks(project_id, assignee_id)` adalah foreign key gabungan ke `project_members(project_id, user_id)`.
- **Tidak ada keanggotaan ganda.** `project_members(project_id, user_id)` unik.
- **Owner tidak bisa hilang.** Menghapus user yang masih memiliki project ditolak (`ON DELETE RESTRICT`).
- **Tidak ada data yatim.** Menghapus project ikut menghapus anggota, task, komentar, dan lampirannya.
- **Riwayat tetap ada.** Referensi di `activity_logs` menjadi `NULL` jika project, task, atau pelakunya dihapus.
- **`CHECK`** untuk ukuran file, induk lampiran (task atau project, tidak keduanya), urutan tanggal project, teks yang tidak boleh kosong, dan email huruf kecil.

Index mengikuti query yang dipakai, misalnya `tasks(project_id, status)`, `tasks(assignee_id, due_date)`, dan `notifications(user_id, is_read, created_at)`.

## 16. Tangkapan layar

| | |
|---|---|
| Login ![Login](docs/screenshots/login.png) | Register ![Register](docs/screenshots/register.png) |
| Dashboard ![Dashboard](docs/screenshots/dashboard.png) | Board ![Board](docs/screenshots/board.png) |
| Mode gelap ![Mode gelap](docs/screenshots/board-dark.png) | Daftar task ![Daftar task](docs/screenshots/tasks.png) |
| Kalender ![Kalender](docs/screenshots/calendar.png) | Messages ![Messages](docs/screenshots/messages.png) |
| Goals ![Goals](docs/screenshots/goals.png) | Project ![Project](docs/screenshots/projects.png) |
| Activities ![Activities](docs/screenshots/activities.png) | Kelola user ![Kelola user](docs/screenshots/admin-users.png) |
| Ponsel ![Board di ponsel](docs/screenshots/phone-board.png) | Detail di ponsel ![Detail task di ponsel](docs/screenshots/phone-task.png) |

Gambar dibuat ulang dengan `node scripts/screenshots.mjs` saat aplikasi berjalan dengan data seeder.

## 17. Keamanan

- **Password** di-hash dengan bcrypt (cost 12). Password lebih dari 72 byte ditolak, karena bcrypt mengabaikan sisanya.
- **Sesi** disimpan di database dan dikirim lewat cookie `httpOnly`, `SameSite=Lax`, dan `Secure` di HTTPS. Sesi dan role dibaca ulang di setiap request, jadi perubahan role langsung berlaku.
- **Formulir password** memakai `method="post"`, jadi password tidak masuk ke URL walaupun dikirim sebelum JavaScript aktif.
- **Role** tidak bisa dikirim lewat register atau update profil.
- **IDOR.** Setiap pembacaan disaring dengan keanggotaan project. Data milik orang lain dijawab 404, sehingga keberadaannya tidak bocor.
- **CSRF** dicegah dengan `SameSite=Lax` dan pemeriksaan header `Origin` pada request yang mengubah data.
- **XSS.** React meng-escape semua teks. Sebagai lapisan kedua, Content Security Policy hanya menjalankan skrip yang membawa nonce dari request itu. Gaya inline tetap diizinkan, karena dipakai library tampilan.
- **SQL injection** dicegah karena semua query lewat Prisma dengan parameter.
- **File** dikenali dari isinya, bukan dari nama atau `Content-Type`. DOCX diperiksa sampai struktur ZIP-nya. File disimpan di luar `public/` dengan nama acak, dan selalu dikirim sebagai unduhan dengan `nosniff`. Lokasi penyimpanannya tidak pernah ada di respons API.
- **Penautan akun OAuth** ditolak jika email yang sama sudah terdaftar lewat password tetapi belum terverifikasi. Tanpa aturan ini, seseorang bisa mendaftarkan email korban lebih dulu, lalu ikut masuk ke akun yang sama setelah korban login dengan Google.
- **Pembatas permintaan.** Login dan register dibatasi per IP di mode produksi. Pembuatan data, unggahan, komentar, dan pencarian dibatasi per user. Menambah anggota dihitung per email, termasuk saat membuat project, supaya tidak bisa dipakai menebak email yang terdaftar.
- **Ukuran body.** JSON dibatasi 64 KB dan dihitung sambil dibaca. Unggahan ditolak dari `Content-Length` sebelum dibaca.
- **Open redirect.** Tujuan setelah login (`?next=`) hanya boleh halaman di aplikasi ini.
- **Error** yang tidak dikenal dijawab dengan pesan umum. Rinciannya hanya ada di log server.

## 18. Batasan yang diketahui

- **Tidak ada lupa password dan verifikasi email**, karena belum ada layanan pengirim email. Akibatnya, orang bisa mendaftar dengan email milik orang lain. Pastikan pemilik email memang sudah mendaftar sebelum menambahkannya ke project.
- **Komentar dan notifikasi tidak real-time.** Yang baru muncul setelah halaman dimuat ulang atau berpindah halaman.
- **Status tidak bisa mundur.** Soal hanya menyebut alur maju. Aturannya ada di `src/lib/task-status.ts`.
- **Lampiran disimpan di disk server.** Untuk hosting tanpa disk permanen seperti Vercel, ganti isi `src/server/storage.ts` dengan object storage.
- **Pembatas permintaan disimpan di memori**, jadi hanya tepat untuk satu server. Pembatas login membaca `X-Forwarded-For`, sehingga di produksi aplikasi perlu berada di belakang reverse proxy yang menimpa header itu.
- **Perubahan data memakai Route Handler, bukan Server Actions**, supaya bisa didokumentasikan dan diuji tanpa browser.

## 19. Test

Test memakai PostgreSQL sungguhan di `TEST_DATABASE_URL`, jadi foreign key, constraint, dan penguncian baris ikut teruji.

```bash
npm test
```

Test browser berjalan terhadap build produksi. Pasang Chromium sekali saja di awal:

```bash
npx playwright install chromium
```

```bash
npm run build
```

```bash
npm run test:e2e
```

GitHub Actions menjalankan lint, pemeriksaan tipe, dan kedua kelompok test di setiap push ke `main` dan setiap pull request. Alurnya ada di `.github/workflows/ci.yml`, dan databasenya dari `docker-compose.yml`.

Jangan jalankan `npm test` dan `npm run test:e2e` bersamaan, karena memakai database yang sama.

| Area | Yang diuji | File |
|---|---|---|
| Autentikasi | Register, email ganda, hash bcrypt, login, pengalihan ke Google dan GitHub, halaman terproteksi, pembatas percobaan | `tests/e2e/security.spec.ts`, `tests/unit` |
| Tampilan ponsel | Semua halaman tanpa geser mendatar, tabel tetap lengkap, filter yang dilipat, ukuran huruf isian di layar sentuh, dashboard dimulai dari statistik | `tests/e2e/app.spec.ts` |
| Halaman login | Kartu mengikuti formulir, aturan status di papan, umpan balik password, email ganda, tombol demo, tanpa animasi | `tests/e2e/auth-ui.spec.ts`, `tests/unit/auth.test.ts` |
| Otorisasi | Bukan anggota, anggota, owner, dan Admin di setiap service. Role berubah saat sesi berjalan | `tests/integration/access.test.ts`, `tests/e2e` |
| Task | Input sah dan tidak sah, assignee, tenggat, transisi status, dua perubahan bersamaan | `tests/integration/rules.test.ts` |
| Board | Geser kartu, lompatan ditolak, kartu kembali saat server menolak, keyboard | `tests/e2e/app.spec.ts` |
| Lampiran | PDF, PNG, JPG, DOCX, ekstensi palsu, lebih dari 2 MB, unduhan tanpa izin | `tests/unit`, `tests/integration`, `tests/e2e` |
| Admin | Ubah role, hapus user, Admin terakhir | `tests/integration`, `tests/e2e/app.spec.ts` |
| Tampilan | Semua halaman di layar 360 px tanpa geser mendatar dan tanpa error konsol | `tests/e2e/app.spec.ts` |

Test otomatis untuk login Google dan GitHub berjalan sampai pengalihan ke provider, dengan `state` dan callback yang benar. Login sampai masuk ke dashboard sudah dicoba manual dengan kredensial sungguhan untuk kedua provider.
