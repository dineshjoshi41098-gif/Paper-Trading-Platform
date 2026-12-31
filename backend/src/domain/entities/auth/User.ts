import { UserRole } from "../../enum/UserRole";
import { UserRecord } from "../../types/infrastructure/repositories/userRepository";

export interface UserData {
  id: number;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  createdAtIst: string;
  createdAt: Date;
}

export interface CreateUserProps {
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  createdAtIst: string;
}

export class User {
  private readonly _id: number;
  private readonly _email: string;
  private readonly _name: string;
  private readonly _passwordHash: string;
  private readonly _role: UserRole;
  private readonly _createdAtIst: string;
  private readonly _createdAt: Date;

  constructor(data: UserData) {
    this._id = data.id;
    this._email = data.email;
    this._name = data.name;
    this._passwordHash = data.passwordHash;
    this._role = data.role;
    this._createdAtIst = data.createdAtIst;
    this._createdAt = data.createdAt;
    this.validate();
  }

  static create(props: CreateUserProps): User {
    return new User({
      id: 0,
      email: props.email.trim().toLowerCase(),
      name: props.name.trim(),
      passwordHash: props.passwordHash,
      role: props.role,
      createdAtIst: props.createdAtIst,
      createdAt: new Date(),
    });
  }

  static fromDto(record: UserRecord): User {
    const roleUpper = record.role.toUpperCase();
    const role = roleUpper === UserRole.ADMIN ? UserRole.ADMIN : UserRole.TRADER;
    return new User({
      id: record.id,
      email: record.email,
      name: record.name,
      passwordHash: record.password_hash,
      role,
      createdAtIst: record.created_at_ist,
      createdAt: new Date(record.created_at),
    });
  }

  private toData(): UserData {
    return {
      id: this._id,
      email: this._email,
      name: this._name,
      passwordHash: this._passwordHash,
      role: this._role,
      createdAtIst: this._createdAtIst,
      createdAt: this._createdAt,
    };
  }

  withPasswordHash(newHash: string): User {
    return new User({
      ...this.toData(),
      passwordHash: newHash,
    });
  }

  private validate(): void {
    if (!this._email.includes("@")) {
      throw new Error("User email is invalid");
    }
    if (!this._name.trim()) {
      throw new Error("User name is required");
    }
    if (!this._passwordHash) {
      throw new Error("Password hash is required");
    }
  }

  get id(): number {
    return this._id;
  }
  get email(): string {
    return this._email;
  }
  get name(): string {
    return this._name;
  }
  get passwordHash(): string {
    return this._passwordHash;
  }
  get role(): UserRole {
    return this._role;
  }
  get createdAtIst(): string {
    return this._createdAtIst;
  }
  get createdAt(): Date {
    return this._createdAt;
  }
}

