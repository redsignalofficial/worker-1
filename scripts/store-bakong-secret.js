require("dotenv").config();
const crypto = require("node:crypto");
const { Pool } = require("pg");

const { DATABASE_URL, SECRETS_ENCRYPTION_KEY, BAKONG_API_TOKEN } = process.env;
if (!DATABASE_URL || !SECRETS_ENCRYPTION_KEY || !BAKONG_API_TOKEN) {
  throw new Error("Set DATABASE_URL, SECRETS_ENCRYPTION_KEY, and BAKONG_API_TOKEN in your local environment before running this script.");
}
const key = Buffer.from(SECRETS_ENCRYPTION_KEY, "base64");
if (key.length !== 32) throw new Error("SECRETS_ENCRYPTION_KEY must be base64 for exactly 32 random bytes.");

(async () => {
  const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 1 });
  try {
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
    const ciphertext = Buffer.concat([cipher.update(BAKONG_API_TOKEN, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();
    await pool.query(
      `INSERT INTO rindev.secure_secrets(secret_name,ciphertext,nonce,auth_tag,key_version,updated_at)
       VALUES($1,$2,$3,$4,1,now())
       ON CONFLICT(secret_name) DO UPDATE SET ciphertext=EXCLUDED.ciphertext,nonce=EXCLUDED.nonce,auth_tag=EXCLUDED.auth_tag,key_version=EXCLUDED.key_version,updated_at=now()`,
      ["bakong_api_token", ciphertext.toString("base64"), nonce.toString("base64"), authTag.toString("base64")]
    );
    process.stdout.write("Bakong token encrypted and stored in Neon. Token was not printed.\n");
  } finally {
    await pool.end();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
