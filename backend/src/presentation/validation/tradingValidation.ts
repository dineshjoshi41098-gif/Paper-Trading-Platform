import Joi from "joi";

import { OptionType } from "../../domain/enum/OptionType";
import { OrderSide } from "../../domain/enum/OrderSide";
import { OrderType } from "../../domain/enum/OrderType";
import { ProductMode } from "../../domain/enum/ProductMode";
import { UnderlyingSymbol } from "../../domain/enum/UnderlyingSymbol";
import {
  MAX_BASKET_LEGS,
  MAX_ORDER_LOTS,
  MIN_ORDER_LOTS,
} from "../../shared/constants/platformRates";

export const createStrategyBodySchema = Joi.object({
  name: Joi.string().trim().min(2).max(60).required(),
  product_mode: Joi.string()
    .uppercase()
    .valid(...Object.values(ProductMode))
    .default(ProductMode.POSITIONAL),
});

const orderItemSchema = Joi.object({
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
  lots: Joi.number().integer().min(MIN_ORDER_LOTS).max(MAX_ORDER_LOTS).required(),
  order_type: Joi.string()
    .uppercase()
    .valid(...Object.values(OrderType))
    .default(OrderType.MARKET),
  limit_price: Joi.number().allow(null).optional(),
  rest_until_filled: Joi.boolean().default(true),
  sl_price: Joi.number().allow(null).optional(),
  target_price: Joi.number().allow(null).optional(),
});

export const placeBasketBodySchema = Joi.object({
  legs: Joi.array().items(orderItemSchema).min(1).max(MAX_BASKET_LEGS).required(),
});

export const squareOffBodySchema = Joi.object({
  strategy_id: Joi.number().integer().required(),
  symbol: Joi.string().allow(null, "").optional(),
});

export const deskMessageBodySchema = Joi.object({
  body: Joi.string().trim().min(1).max(1000).required(),
});

export const trackEventBodySchema = Joi.object({
  visitor_id: Joi.string().trim().min(4).max(80).required(),
  event_name: Joi.string().trim().min(2).max(60).required(),
  page: Joi.string().trim().max(60).default("app"),
  meta: Joi.object().unknown(true).default({}),
});

