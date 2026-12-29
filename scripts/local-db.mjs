// PostgreSQL lokal tanpa Docker. Data disimpan di .local-db/ (tidak masuk git).
//   npm run db:local   menyalakan server dan membuat database jika belum ada
//   npm run db:stop    mematikan server
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const databaseDir = resolve(".local-db");
const port = Number(process.env.LOCAL_DB_PORT ?? 5433);
const databases = ["projectam", "projectam_test"];

const platform = process.platform === "win32" ? "windows" : process.platform;
const { pg_ctl } = await import(`@embedded-postgres/${platform}-${process.arch}`);

// pg_ctl dipakai karena postgres.exe menolak jalan dari terminal administrator,
// sedangkan pg_ctl menurunkan hak aksesnya sendiri.
function control(...args) {
  return spawnSync(pg_ctl, [...args, "-D", databaseDir], { stdio: "ignore" }).status;
}

if (process.argv[2] === "stop") {
  console.log(control("stop", "-m", "fast") === 0 ? "PostgreSQL berhenti." : "PostgreSQL tidak sedang berjalan.");
  process.exit(0);
}

const { default: EmbeddedPostgres } = await import("embedded-postgres");
const pg = new EmbeddedPostgres({
  databaseDir,
  user: "postgres",
  password: "postgres",
  port,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
});

if (!existsSync(resolve(databaseDir, "PG_VERSION"))) await pg.initialise();

const log = resolve(databaseDir, "server.log");
if (control("status") !== 0 && control("start", "-w", "-l", log, "-o", `-p ${port}`) !== 0) {
  console.error(`PostgreSQL gagal dijalankan. Lihat ${log}`);
  process.exit(1);
}

const client = pg.getPgClient();
await client.connect();
const { rows } = await client.query("SELECT datname FROM pg_database");
for (const name of databases) {
  if (!rows.some((row) => row.datname === name)) await client.query(`CREATE DATABASE "${name}"`);
}
await client.end();

console.log(`PostgreSQL siap di postgresql://postgres:postgres@localhost:${port}/projectam`);
