import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';

export const validateRequest = (schema: {
  body?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
}) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors: string[] = [];

    if (schema.body) {
      const { error } = schema.body.validate(req.body);
      if (error) {
        errors.push(`Body: ${error.details[0]?.message}`);
      }
    }

    if (schema.query) {
      const { error } = schema.query.validate(req.query);
      if (error) {
        errors.push(`Query: ${error.details[0]?.message}`);
      }
    }

    if (schema.params) {
      const { error } = schema.params.validate(req.params);
      if (error) {
        errors.push(`Params: ${error.details[0]?.message}`);
      }
    }

    if (errors.length > 0) {
      res.status(400).json({ error: 'Validation failed', details: errors });
      return;
    }

    next();
  };
};

export const productSearchSchema = {
  query: Joi.object({
    q: Joi.string().min(2).max(100),
    category: Joi.string().uuid(),
    countries: Joi.string().pattern(/^[A-Z]{2}(,[A-Z]{2})*$/),
    min_price: Joi.number().min(0),
    max_price: Joi.number().min(0),
    brand: Joi.string().max(50),
    in_stock: Joi.boolean(),
    on_sale: Joi.boolean(),
    sort: Joi.string().valid('price', 'name', 'brand', 'distance'),
    order: Joi.string().valid('asc', 'desc').default('asc'),
    limit: Joi.number().min(1).max(100).default(20),
    offset: Joi.number().min(0).default(0),
  }),
};

export const priceAlertSchema = {
  body: Joi.object({
    product_id: Joi.string().uuid().required(),
    target_price: Joi.number().min(0).required(),
    currency: Joi.string().length(3).required(),
    country_codes: Joi.array().items(Joi.string().length(2)).min(1).required(),
  }),
};