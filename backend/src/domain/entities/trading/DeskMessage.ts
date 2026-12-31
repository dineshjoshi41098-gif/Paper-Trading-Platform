import { DeskMessageSender } from "../../enum/DeskMessageSender";
import { DeskMessageRecord } from "../../types/infrastructure/repositories/analyticsRepository";

export interface DeskMessageData {
  id: number;
  userId: number;
  sender: DeskMessageSender;
  title: string;
  body: string;
  createdAtIst: string;
  isRead: boolean;
  createdAt: Date;
}

export interface CreateDeskMessageProps {
  userId: number;
  sender: DeskMessageSender;
  title: string;
  body: string;
  createdAtIst: string;
  isRead: boolean;
}

export class DeskMessage {
  private readonly _id: number;
  private readonly _userId: number;
  private readonly _sender: DeskMessageSender;
  private readonly _title: string;
  private readonly _body: string;
  private readonly _createdAtIst: string;
  private readonly _isRead: boolean;
  private readonly _createdAt: Date;

  constructor(data: DeskMessageData) {
    this._id = data.id;
    this._userId = data.userId;
    this._sender = data.sender;
    this._title = data.title;
    this._body = data.body;
    this._createdAtIst = data.createdAtIst;
    this._isRead = data.isRead;
    this._createdAt = data.createdAt;
    this.validate();
  }

  static create(props: CreateDeskMessageProps): DeskMessage {
    return new DeskMessage({
      id: 0,
      ...props,
      createdAt: new Date(),
    });
  }

  static fromDto(record: DeskMessageRecord): DeskMessage {
    const sender =
      record.sender.toUpperCase() === DeskMessageSender.TRADER
        ? DeskMessageSender.TRADER
        : DeskMessageSender.DESK;
    return new DeskMessage({
      id: record.id,
      userId: record.user_id,
      sender,
      title: record.title,
      body: record.body,
      createdAtIst: record.created_at_ist,
      isRead: record.is_read,
      createdAt: new Date(record.created_at),
    });
  }

  private validate(): void {
    if (!this._body.trim()) {
      throw new Error("Message body is required");
    }
  }

  get id(): number {
    return this._id;
  }
  get userId(): number {
    return this._userId;
  }
  get sender(): DeskMessageSender {
    return this._sender;
  }
  get title(): string {
    return this._title;
  }
  get body(): string {
    return this._body;
  }
  get createdAtIst(): string {
    return this._createdAtIst;
  }
  get isRead(): boolean {
    return this._isRead;
  }
  get createdAt(): Date {
    return this._createdAt;
  }
}

