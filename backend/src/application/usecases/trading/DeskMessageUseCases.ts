import { DeskMessage } from "../../../domain/entities/trading/DeskMessage";
import { DeskMessageSender } from "../../../domain/enum/DeskMessageSender";
import { IDeskMessageRepository } from "../../../domain/interfaces/infrastructure/repositories/analyticsRepository";
import { DESK_MESSAGES_LIMIT } from "../../../shared/constants/platformRates";
import { formatIstTimestamp } from "../../../shared/utils/time";
import { PostDeskMessageRequest, UserScopedRequest } from "../../Dto/trading/TradingDtos";
import { DeskMessageDtoOutput, OrderMapper } from "../../mappers/trading/OrderMapper";

export class GetMessagesUseCase {
  constructor(private readonly deskMessageRepo: IDeskMessageRepository) {}

  async execute(req: UserScopedRequest): Promise<{ messages: DeskMessageDtoOutput[] }> {
    const rows = await this.deskMessageRepo.findRecentByUser(req.userId, DESK_MESSAGES_LIMIT);
    await this.deskMessageRepo.markAllReadByUser(req.userId);
    return { messages: rows.map(OrderMapper.toDeskMessageDto) };
  }
}

export class PostMessageUseCase {
  constructor(private readonly deskMessageRepo: IDeskMessageRepository) {}

  async execute(req: PostDeskMessageRequest): Promise<{ ok: boolean }> {
    const ts = formatIstTimestamp(new Date());
    await this.deskMessageRepo.create(
      DeskMessage.create({
        userId: req.userId,
        sender: DeskMessageSender.TRADER,
        title: "Message from trader",
        body: req.body.trim(),
        createdAtIst: ts,
        isRead: true,
      })
    );
    await this.deskMessageRepo.create(
      DeskMessage.create({
        userId: req.userId,
        sender: DeskMessageSender.DESK,
        title: "Received",
        body: "Thanks! Your note has been logged for the TradeDesk team.",
        createdAtIst: ts,
        isRead: false,
      })
    );
    return { ok: true };
  }
}

