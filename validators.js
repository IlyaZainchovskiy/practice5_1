const Joi = require('joi');

const venueSchema = Joi.object({
  address: Joi.string().trim().min(1).required(),
  city: Joi.string().trim().min(1).required(),
});

const paginationQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

const listEventsQuerySchema = paginationQuerySchema.keys({
  date: Joi.string().pattern(/^\d{4}-\d{2}$/).optional(),
  category: Joi.string().trim().optional(),
});

const createEventSchema = Joi.object({
  title: Joi.string().trim().min(1).max(200).required(),
  description: Joi.string().trim().min(1).required(),
  venue: venueSchema.required(),
  startsAt: Joi.date().iso().required(),
  endsAt: Joi.date().iso().greater(Joi.ref('startsAt')).required(),
  category: Joi.string().trim().min(1).required(),
  totalTickets: Joi.number().integer().min(1).required(),
  price: Joi.number().min(0).required(),
});

const updateEventSchema = Joi.object({
  title: Joi.string().trim().min(1).max(200),
  description: Joi.string().trim().min(1),
  venue: venueSchema,
  startsAt: Joi.date().iso(),
  endsAt: Joi.date().iso(),
  category: Joi.string().trim().min(1),
  totalTickets: Joi.number().integer().min(1),
  price: Joi.number().min(0),
})
  .min(1)
  .custom((value, helpers) => {
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt) {
      return helpers.error('any.invalid', { message: 'endsAt must be after startsAt' });
    }
    return value;
  });

const eventIdParamSchema = Joi.object({
  id: Joi.string().uuid().required(),
});

const purchaseTicketSchema = Joi.object({
  quantity: Joi.number().integer().min(1).default(1),
});

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const target =
      source === 'query' ? req.query : source === 'params' ? req.params : req.body;

    const { error, value } = schema.validate(target, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      const message = error.details.map((d) => d.message).join('; ');
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message },
      });
    }

    if (source === 'query') req.query = value;
    else if (source === 'params') req.params = value;
    else req.body = value;

    next();
  };
}

module.exports = {
  validate,
  listEventsQuerySchema,
  createEventSchema,
  updateEventSchema,
  eventIdParamSchema,
  purchaseTicketSchema,
  paginationQuerySchema,
};
