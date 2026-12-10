// Query tabel magma_token (satu baris, id = 1). token_enc selalu terenkripsi (crypto.helper).
const TABLE = "magma_token";
const ROW_ID = 1;

const readTokenState = (db) => db(TABLE).where({ id: ROW_ID }).first();

const upsert = (db, columns) =>
  db(TABLE).insert({ id: ROW_ID, ...columns }).onConflict("id").merge(Object.keys(columns));

const saveToken = (db, { tokenEnc, expiredAt, obtainedAt }) =>
  upsert(db, { token_enc: tokenEnc, expired_at: expiredAt, obtained_at: obtainedAt });

// Hapus token HANYA bila yang tersimpan masih token yang ditolak: token baru hasil
// login ulang tidak ikut terhapus oleh 401 yang datang terlambat.
const clearTokenIfMatches = (db, tokenEnc) =>
  db(TABLE).where({ id: ROW_ID, token_enc: tokenEnc }).update({ token_enc: null, expired_at: null, obtained_at: null });

const setLoginBlockedUntil = (db, date) => upsert(db, { login_blocked_until: date });

module.exports = { readTokenState, saveToken, clearTokenIfMatches, setLoginBlockedUntil };
