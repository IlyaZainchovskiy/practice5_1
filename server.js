const crypto = require('crypto');
const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');

const {
  validate,
  listEventsQuerySchema,
  createEventSchema,
  updateEventSchema,
  eventIdParamSchema,
  purchaseTicketSchema,
  paginationQuerySchema,
} = require('./validators');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(express.json());

const openApiDocument = YAML.load(path.join(__dirname, 'openapi.yaml'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.get('/openapi.yaml', (_req, res) => {
  res.sendFile(path.join(__dirname, 'openapi.yaml'));
});

// --- Mock users (Bearer tokens) ---
const USERS = {
  'user-token': { id: 'user-1', role: 'user', name: 'Alice' },
  'organizer-token': { id: 'org-1', role: 'organizer', name: 'Bob Organizer' },
};

// --- In-memory store ---
let events = [
  {
    id: 'a1111111-1111-4111-8111-111111111111',
    title: 'Spring Jazz Night',
    description: 'An evening of live jazz in the city center.',
    venue: { address: '1 Khreshchatyk St', city: 'Kyiv' },
    startsAt: '2025-03-15T19:00:00.000Z',
    endsAt: '2025-03-15T22:00:00.000Z',
    category: 'concert',
    totalTickets: 200,
    availableTickets: 150,
    price: 45.5,
    organizerId: 'org-1',
  },
  {
    id: 'b2222222-2222-4222-8222-222222222222',
    title: 'Tech Meetup March',
    description: 'Talks about Node.js and cloud architecture.',
    venue: { address: '10 IT Park Ave', city: 'Lviv' },
    startsAt: '2025-03-22T18:00:00.000Z',
    endsAt: '2025-03-22T21:00:00.000Z',
    category: 'meetup',
    totalTickets: 80,
    availableTickets: 80,
    price: 0,
    organizerId: 'org-1',
  },
  {
    id: 'c3333333-3333-4333-8333-333333333333',
    title: 'Rock Festival',
    description: 'Outdoor rock festival with multiple bands.',
    venue: { address: 'Stadium Rd 5', city: 'Odesa' },
    startsAt: '2025-04-10T16:00:00.000Z',
    endsAt: '2025-04-10T23:59:00.000Z',
    category: 'concert',
    totalTickets: 5000,
    availableTickets: 4200,
    price: 120,
    organizerId: 'org-1',
  },
];

let tickets = [
  {
    id: 'd4444444-4444-4444-8444-444444444444',
    eventId: 'a1111111-1111-4111-8111-111111111111',
    userId: 'user-1',
    quantity: 2,
    purchasedAt: '2025-02-01T10:00:00.000Z',
    totalPrice: 91,
  },
];

// --- Helpers ---
function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function paginate(items, page, limit) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit) || 1);
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * limit;
  const data = items.slice(offset, offset + limit);
  return {
    data,
    meta: { total, page: safePage, limit, totalPages },
  };
}

function findEvent(id) {
  return events.find((e) => e.id === id);
}

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Authentication required');
  }
  const token = header.slice(7).trim();
  const user = USERS[token];
  if (!user) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Invalid or expired token');
  }
  req.user = user;
  next();
}

function requireOrganizer(req, res, next) {
  if (req.user.role !== 'organizer') {
    return sendError(res, 403, 'FORBIDDEN', 'Organizer access required');
  }
  next();
}

// --- Routes: Events ---

app.get('/events', validate(listEventsQuerySchema, 'query'), (req, res) => {
  const { page, limit, date, category } = req.query;

  let filtered = [...events];

  if (date) {
    filtered = filtered.filter((e) => e.startsAt.startsWith(date));
  }
  if (category) {
    filtered = filtered.filter(
      (e) => e.category.toLowerCase() === category.toLowerCase()
    );
  }

  res.json(paginate(filtered, page, limit));
});

app.post('/events', validate(createEventSchema), (req, res) => {
  const body = req.body;
  const event = {
    id: crypto.randomUUID(),
    ...body,
    availableTickets: body.totalTickets,
    organizerId: 'org-1',
  };
  events.push(event);
  res.status(201).json({ data: event });
});

app.get('/events/:id', validate(eventIdParamSchema, 'params'), (req, res) => {
  const event = findEvent(req.params.id);
  if (!event) {
    return sendError(res, 404, 'NOT_FOUND', 'Event not found');
  }
  res.json({ data: event });
});

app.put(
  '/events/:id',
  validate(eventIdParamSchema, 'params'),
  validate(updateEventSchema),
  (req, res) => {
    const index = events.findIndex((e) => e.id === req.params.id);
    if (index === -1) {
      return sendError(res, 404, 'NOT_FOUND', 'Event not found');
    }

    const current = events[index];
    const updates = req.body;

    if (updates.startsAt && updates.endsAt && updates.endsAt <= updates.startsAt) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'endsAt must be after startsAt');
    }

    const merged = { ...current, ...updates };
    const startsAt = new Date(merged.startsAt);
    const endsAt = new Date(merged.endsAt);
    if (endsAt <= startsAt) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'endsAt must be after startsAt');
    }

    if (updates.totalTickets !== undefined) {
      const sold = current.totalTickets - current.availableTickets;
      if (updates.totalTickets < sold) {
        return sendError(
          res,
          400,
          'VALIDATION_ERROR',
          `totalTickets cannot be less than sold tickets (${sold})`
        );
      }
      merged.availableTickets = updates.totalTickets - sold;
    }

    events[index] = merged;
    res.json({ data: merged });
  }
);

app.delete('/events/:id', validate(eventIdParamSchema, 'params'), (req, res) => {
  const index = events.findIndex((e) => e.id === req.params.id);
  if (index === -1) {
    return sendError(res, 404, 'NOT_FOUND', 'Event not found');
  }
  events.splice(index, 1);
  tickets = tickets.filter((t) => t.eventId !== req.params.id);
  res.status(204).send();
});

// --- Routes: Tickets ---

app.post(
  '/events/:id/tickets',
  authenticate,
  validate(eventIdParamSchema, 'params'),
  validate(purchaseTicketSchema),
  (req, res) => {
    const event = findEvent(req.params.id);
    if (!event) {
      return sendError(res, 404, 'NOT_FOUND', 'Event not found');
    }

    const { quantity } = req.body;
    if (event.availableTickets < quantity) {
      return sendError(res, 409, 'CONFLICT', 'Not enough tickets available');
    }

    event.availableTickets -= quantity;
    const ticket = {
      id: crypto.randomUUID(),
      eventId: event.id,
      userId: req.user.id,
      quantity,
      purchasedAt: new Date().toISOString(),
      totalPrice: Number((event.price * quantity).toFixed(2)),
    };
    tickets.push(ticket);
    res.status(201).json({ data: ticket });
  }
);

app.get(
  '/events/:id/tickets',
  authenticate,
  requireOrganizer,
  validate(eventIdParamSchema, 'params'),
  validate(paginationQuerySchema, 'query'),
  (req, res) => {
    const event = findEvent(req.params.id);
    if (!event) {
      return sendError(res, 404, 'NOT_FOUND', 'Event not found');
    }

    const eventTickets = tickets.filter((t) => t.eventId === req.params.id);
    const { page, limit } = req.query;
    res.json(paginate(eventTickets, page, limit));
  }
);

app.get(
  '/users/me/tickets',
  authenticate,
  validate(paginationQuerySchema, 'query'),
  (req, res) => {
    const myTickets = tickets.filter((t) => t.userId === req.user.id);
    const { page, limit } = req.query;
    res.json(paginate(myTickets, page, limit));
  }
);

// --- 404 handler ---
app.use((_req, res) => {
  sendError(res, 404, 'NOT_FOUND', 'Route not found');
});

app.listen(PORT, () => {
  console.log(`Event Booking API running at http://localhost:${PORT}`);
  console.log(`Swagger UI: http://localhost:${PORT}/api-docs`);
});
