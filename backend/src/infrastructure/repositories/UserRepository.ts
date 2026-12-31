import { User } from "../../domain/entities/auth/User";
import { UserRole } from "../../domain/enum/UserRole";
import { IDatabaseService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import {
  ISessionRepository,
  IUserRepository,
} from "../../domain/interfaces/infrastructure/repositories/userRepository";
import {
  SessionUserJoinedRecord,
  UserRecord,
} from "../../domain/types/infrastructure/repositories/userRepository";

export class UserRepository implements IUserRepository {
  constructor(private readonly db: IDatabaseService) {}

  async findById(id: number): Promise<User | null> {
    const rows = await this.db.select<UserRecord>(
      "FIND_USER_BY_ID",
      "SELECT * FROM users WHERE id = $1 LIMIT 1",
      [id]
    );
    return rows.length > 0 ? User.fromDto(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.db.select<UserRecord>(
      "FIND_USER_BY_EMAIL",
      "SELECT * FROM users WHERE email = $1 LIMIT 1",
      [email]
    );
    return rows.length > 0 ? User.fromDto(rows[0]) : null;
  }

  async create(user: User): Promise<User> {
    const rows = await this.db.insert<UserRecord>(
      "CREATE_USER",
      `
      INSERT INTO users (email, name, password_hash, role, created_at_ist)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
      `,
      [user.email, user.name, user.passwordHash, user.role, user.createdAtIst]
    );
    if (rows.length === 0) {
      throw new Error("Failed to insert user record");
    }
    return User.fromDto(rows[0]);
  }

  async updatePasswordHash(userId: number, newHash: string): Promise<User> {
    const rows = await this.db.update<UserRecord>(
      "UPDATE_USER_PASSWORD",
      `
      UPDATE users
      SET password_hash = $1
      WHERE id = $2
      RETURNING *
      `,
      [newHash, userId]
    );
    if (rows.length === 0) {
      throw new Error("User not found while updating password");
    }
    return User.fromDto(rows[0]);
  }

  async countByRole(role: UserRole): Promise<number> {
    const rows = await this.db.select<{ c: string }>(
      "COUNT_USERS_BY_ROLE",
      "SELECT COUNT(*) AS c FROM users WHERE UPPER(role) = $1",
      [role]
    );
    return Number(rows[0]?.c ?? 0);
  }
}

export class SessionRepository implements ISessionRepository {
  constructor(private readonly db: IDatabaseService) {}

  async createSession(token: string, userId: number, expiresAt: Date): Promise<void> {
    await this.db.insert<{ token: string }>(
      "CREATE_SESSION",
      `
      INSERT INTO sessions (token, user_id, expires_at)
      VALUES ($1, $2, $3)
      RETURNING token
      `,
      [token, userId, expiresAt]
    );
  }

  async findUserByToken(token: string): Promise<SessionUserJoinedRecord | null> {
    const rows = await this.db.select<SessionUserJoinedRecord>(
      "FIND_SESSION_USER_BY_TOKEN",
      `
      SELECT s.token, u.id AS user_id, u.email, u.name, u.role, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = $1
        AND s.expires_at > NOW()
      LIMIT 1
      `,
      [token]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async deleteByToken(token: string): Promise<void> {
    await this.db.execute(
      "DELETE_SESSION_BY_TOKEN",
      "DELETE FROM sessions WHERE token = $1",
      [token]
    );
  }
}

