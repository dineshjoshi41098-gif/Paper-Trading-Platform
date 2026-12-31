import { User } from "../../../entities/auth/User";
import { UserRole } from "../../../enum/UserRole";
import { SessionUserJoinedRecord } from "../../../types/infrastructure/repositories/userRepository";

export interface IUserRepository {
  findById(id: number): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: User): Promise<User>;
  updatePasswordHash(userId: number, newHash: string): Promise<User>;
  countByRole(role: UserRole): Promise<number>;
}

export interface ISessionRepository {
  createSession(token: string, userId: number, expiresAt: Date): Promise<void>;
  findUserByToken(token: string): Promise<SessionUserJoinedRecord | null>;
  deleteByToken(token: string): Promise<void>;
}

