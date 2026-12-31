import Joi from "joi";

export const signupBodySchema = Joi.object({
  name: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().trim().min(4).max(120).required(),
  password: Joi.string().min(6).max(128).required(),
  visitor_id: Joi.string().allow(null, "").optional(),
});

export const loginBodySchema = Joi.object({
  email: Joi.string().trim().min(3).max(120).required(),
  password: Joi.string().min(1).max(128).required(),
  visitor_id: Joi.string().allow(null, "").optional(),
});

export const demoLoginBodySchema = Joi.object({
  visitor_id: Joi.string().allow(null, "").optional(),
});

export const changePasswordBodySchema = Joi.object({
  current_password: Joi.string().min(1).required(),
  new_password: Joi.string().min(6).max(128).required(),
});

