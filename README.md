# Event Booking API

RESTful API для бронювання подій та квитків на Node.js + Express з OpenAPI 3.0, Swagger UI та валідацією через Joi.

## Вимоги

- Node.js 18+

## Встановлення та запуск

```bash
npm install
npm start
```

Сервер запуститься на `http://localhost:4000`.

- **Swagger UI:** [http://localhost:4000/api-docs](http://localhost:4000/api-docs)
- **OpenAPI YAML:** [http://localhost:4000/openapi.yaml](http://localhost:4000/openapi.yaml)

## Авторизація

Захищені ендпоінти вимагають заголовок `Authorization: Bearer <token>`.

| Токен | Роль | Опис |
|-------|------|------|
| `user-token` | user | Звичайний користувач (купівля квитків, мої квитки) |
| `organizer-token` | organizer | Організатор (перегляд квитків події) |

## Формат відповідей

**Список:**
```json
{
  "data": [],
  "meta": { "total": 100, "page": 1, "limit": 20, "totalPages": 5 }
}
```

**Один ресурс:**
```json
{ "data": { "id": "...", "...": "..." } }
```

**Помилка:**
```json
{ "error": { "code": "NOT_FOUND", "message": "Event not found" } }
```

---

## cURL-приклади

### 1. GET /events — список подій (з пагінацією)

```bash
curl -s "http://localhost:4000/events?page=1&limit=10"
```

### 2. GET /events — фільтрація за датою та категорією

```bash
curl -s "http://localhost:4000/events?date=2025-03&category=concert&page=1&limit=20"
```

### 3. POST /events — створити подію

```bash
curl -s -X POST "http://localhost:4000/events" \
  -H "Content-Type: application/json" \
  -d "{\"title\":\"New Concert\",\"description\":\"Live show\",\"venue\":{\"address\":\"5 Main St\",\"city\":\"Kyiv\"},\"startsAt\":\"2025-03-20T18:00:00.000Z\",\"endsAt\":\"2025-03-20T21:00:00.000Z\",\"category\":\"concert\",\"totalTickets\":100,\"price\":35}"
```

### 4. GET /events/:id — деталі події

```bash
curl -s "http://localhost:4000/events/a1111111-1111-4111-8111-111111111111"
```

### 5. PUT /events/:id — оновити подію

```bash
curl -s -X PUT "http://localhost:4000/events/a1111111-1111-4111-8111-111111111111" \
  -H "Content-Type: application/json" \
  -d "{\"title\":\"Spring Jazz Night (Updated)\",\"price\":50}"
```

### 6. DELETE /events/:id — видалити подію

```bash
curl -s -X DELETE "http://localhost:4000/events/c3333333-3333-4333-8333-333333333333" -w "\nHTTP %{http_code}\n"
```

Очікуваний статус: **204 No Content**.

### 7. POST /events/:id/tickets — купити квиток

```bash
curl -s -X POST "http://localhost:4000/events/a1111111-1111-4111-8111-111111111111/tickets" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer user-token" \
  -d "{\"quantity\": 1}"
```

### 8. GET /events/:id/tickets — квитки події (організатор)

```bash
curl -s "http://localhost:4000/events/a1111111-1111-4111-8111-111111111111/tickets?page=1&limit=20" \
  -H "Authorization: Bearer organizer-token"
```

### 9. GET /users/me/tickets — мої квитки

```bash
curl -s "http://localhost:4000/users/me/tickets?page=1&limit=20" \
  -H "Authorization: Bearer user-token"
```

---

## HTTP статус-коди

| Код | Операція |
|-----|----------|
| 200 | Успішне читання / оновлення |
| 201 | Створено (подія, квиток) |
| 204 | Видалено (подія) |
| 400 | Помилка валідації |
| 401 | Не авторизовано |
| 403 | Недостатньо прав (не організатор) |
| 404 | Ресурс не знайдено |
| 409 | Недостатньо квитків |

## Структура проєкту

```
practice5_1/
├── openapi.yaml      # OpenAPI 3.0 специфікація
├── server.js         # Express-сервер, маршрути, мок-дані
├── validators.js     # Joi-схеми та middleware валідації
├── package.json
└── README.md
```
