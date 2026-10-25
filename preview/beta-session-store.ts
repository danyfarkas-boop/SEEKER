import type { Pool } from "pg";

export interface BetaSession {
  nonce: string;
  expires: number;
  epoch: string;
}

export interface BetaSessionStore {
  currentEpoch(): Promise<string>;
  isValid(session: BetaSession): Promise<boolean>;
  revoke(session: BetaSession): Promise<void>;
  assertReady(): Promise<void>;
}

const MAX_REVOKED_SESSIONS = 10_000;

export class PostgresBetaSessionStore implements BetaSessionStore {
  constructor(private readonly pool: Pool) {}

  async assertReady() {
    // Publish copies schema, not development rows. Seed this singleton as data,
    // without running schema mutations at application startup.
    await this.pool.query(
      "INSERT INTO beta_session_state (id, epoch) VALUES (1, 1) ON CONFLICT (id) DO NOTHING",
    );
    const result = await this.pool.query<{ epoch: string }>(
      "SELECT epoch::text AS epoch FROM beta_session_state WHERE id = 1",
    );
    if (!result.rows[0]) {
      throw new Error("Beta session database is missing its shared state row.");
    }
    await this.pool.query("SELECT count(*) FROM beta_session_revocations");
  }

  async currentEpoch() {
    const result = await this.pool.query<{ epoch: string }>(
      "SELECT epoch::text AS epoch FROM beta_session_state WHERE id = 1",
    );
    const epoch = result.rows[0]?.epoch;
    if (!epoch) throw new Error("Beta session database is missing its shared state row.");
    return epoch;
  }

  async isValid(session: BetaSession) {
    const result = await this.pool.query<{ valid: boolean }>(
      `SELECT state.epoch::text = $2
        AND NOT EXISTS (
          SELECT 1 FROM beta_session_revocations
          WHERE nonce = $1 AND epoch = state.epoch AND expires_at > $3
        ) AS valid
       FROM beta_session_state AS state
       WHERE state.id = 1`,
      [session.nonce, session.epoch, Date.now()],
    );
    return result.rows[0]?.valid === true;
  }

  async revoke(session: BetaSession) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const current = await client.query<{ epoch: string }>(
        "SELECT epoch::text AS epoch FROM beta_session_state WHERE id = 1 FOR UPDATE",
      );
      if (!current.rows[0]) throw new Error("Beta session database is missing its shared state row.");

      // Another instance may already have revoked this token or rotated the
      // shared epoch after reaching the bounded revocation limit.
      if (current.rows[0].epoch !== session.epoch) {
        await client.query("COMMIT");
        return;
      }

      await client.query(
        "DELETE FROM beta_session_revocations WHERE expires_at <= $1 OR epoch <> $2",
        [Date.now(), session.epoch],
      );
      const count = await client.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM beta_session_revocations",
      );
      if (Number(count.rows[0]?.count ?? 0) >= MAX_REVOKED_SESSIONS) {
        // Bump the shared epoch instead of dropping an active revocation. This
        // invalidates every outstanding cookie consistently on all instances.
        await client.query("UPDATE beta_session_state SET epoch = epoch + 1 WHERE id = 1");
        await client.query("DELETE FROM beta_session_revocations");
      } else {
        await client.query(
          `INSERT INTO beta_session_revocations (nonce, epoch, expires_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (nonce) DO NOTHING`,
          [session.nonce, session.epoch, session.expires],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
