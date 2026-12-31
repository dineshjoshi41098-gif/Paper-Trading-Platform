import Joi from "joi";

import { OptionType } from "../../domain/enum/OptionType";
import { OrderSide } from "../../domain/enum/OrderSide";
import { UnderlyingSymbol } from "../../domain/enum/UnderlyingSymbol";

const payoffLegSchema = Joi.object({
  underlying: Joi.string()
    .uppercase()
    .valid(...Object.values(UnderlyingSymbol))
    .default(UnderlyingSymbol.NIFTY),
  expiry: Joi.string().required(),
  strike: Joi.number().required(),
  option_type: Joi.string()
    .uppercase()
    .valid(...Object.values(OptionType))
    .required(),
  side: Joi.string()
    .uppercase()
    .valid(...Object.values(OrderSide))
    .required(),
  lots: Joi.number().integer().min(1).max(500).required(),
  entry_price: Joi.number().allow(null).optional(),
});

export const calculatePayoffBodySchema = Joi.object({
  underlying: Joi.string()
    .uppercase()
    .valid(...Object.values(UnderlyingSymbol))
    .default(UnderlyingSymbol.NIFTY),
  legs: Joi.array().items(payoffLegSchema).default([]),
  strategy_id: Joi.number().integer().allow(null).optional(),
  include_open_positions: Joi.boolean().default(true),
  target_spot: Joi.number().allow(null).optional(),
  days_forward: Joi.number().min(0).max(60).default(1.0),
  iv_shift_pct: Joi.number().min(-30).max(50).default(0.0),
});

export const practiceModeBodySchema = Joi.object({
  enabled: Joi.boolean().required(),
});

