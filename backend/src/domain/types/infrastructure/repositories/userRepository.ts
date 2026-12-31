export interface UserRecord {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  role: string;
  created_at_ist: string;
  created_at: Date;
}

export interface SessionRecord {
  token: string;
  user_id: number;
  created_at: Date;
  expires_at: Date;
}

export interface SessionUserJoinedRecord {
  token: string;
  user_id: number;
  email: string;
  name: string;
  role: string;
  expires_at: Date;
}

