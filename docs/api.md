# CargoLink API Specification (v1.0.0)

Base URL: `http://localhost:8000/api/v1`  
OpenAPI Documentation: `http://localhost:8000/docs`

---

## 1. Authentication & Security
- **Header Format**: `Authorization: Bearer <access_token>`
- **Token Lifespan**: Access tokens valid for 60 minutes; Refresh tokens valid for 7 days.
- **Password Standard**: Argon2id cryptographic hashing.

### Endpoints
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | No | Register new TRADER or PROVIDER account |
| `POST` | `/auth/login` | No | Authenticate user credentials and return tokens |
| `POST` | `/auth/refresh` | No | Refresh access token using valid refresh token |
| `GET` | `/auth/me` | Yes | Retrieve logged-in user profile |

---

## 2. Ports & Seaways
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/ports` | No | List all active seaports with UN/LOCODE and GPS coordinates |
| `GET` | `/ports/{code}` | No | Get seaport details by UN/LOCODE (e.g. `INNSA`, `SGSIN`) |
| `POST` | `/ports` | Admin | Register a new port |

---

## 3. Container Capacity Management
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/containers` | No | Filter containers by route, volume, weight, cutoff, and cargo compatibility |
| `GET` | `/containers/{id}` | No | Get single container details with real-time dynamic pricing |
| `POST` | `/containers` | Provider (Verified) | List a partially filled container |
| `GET` | `/containers/provider/mine`| Provider | Retrieve all containers listed by logged-in provider |

---

## 4. Search & Optimization Engine
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/matching/search` | No / Trader | Run optimization algorithm (`weighted_score`, `first_fit`, `best_fit`, `first_fit_decreasing`, `ortools_optimal`) and return ranked containers with score breakdown |

---

## 5. Bookings & Concurrency Holds
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/bookings/hold` | Trader | Place atomic 10-minute hold with row lock (`SELECT ... FOR UPDATE`) |
| `GET` | `/bookings/my` | Trader | List all bookings placed by logged-in trader |
| `GET` | `/bookings/{id}` | Authenticated | Retrieve booking status, pricing, and full milestone audit history |
| `POST` | `/bookings/{id}/confirm`| Authenticated | Confirm space reservation |
| `POST` | `/bookings/{id}/status` | Provider / Admin | Advance lifecycle milestone (`CARGO_RECEIVED`, `LOADED`, `IN_TRANSIT`, etc.) |
| `POST` | `/bookings/{id}/cancel` | Authenticated | Cancel booking and return capacity to container |

---

## 6. Payments (Razorpay Sandbox)
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/payments/create-order` | Authenticated | Generate a Razorpay sandbox order for held booking |
| `POST` | `/payments/verify` | Authenticated | Verify HMAC signature and confirm booking |
| `POST` | `/payments/webhook` | Webhook Secret | Idempotent webhook listener for server-to-server confirmation |

---

## 7. Real-Time Chat & History
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/chat/{booking_id}/messages` | Authenticated | Fetch conversation history for a booking |
| `POST` | `/chat/{booking_id}/messages` | Authenticated | Send message via REST API and dispatch to WebSocket room |

---

## 8. Provider KYC & Admin Management
| Method | Path | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/providers/me` | Provider | Get carrier profile and verification badge |
| `POST` | `/providers/me/documents` | Provider | Upload PDF/image license or insurance bond |
| `GET` | `/providers/me/documents` | Provider | List uploaded KYC verification files |
| `GET` | `/admin/providers/pending`| Admin | Review pending carrier applications |
| `POST` | `/admin/providers/{id}/verify`| Admin | Approve or reject provider with audit remarks |
| `GET` | `/admin/stats` | Admin | Real-time platform KPI dashboard |

---

## 9. WebSockets
- `ws://localhost:8000/ws/containers/{container_id}`
- `ws://localhost:8000/ws/bookings/{booking_id}`
- `ws://localhost:8000/ws/chat/{booking_id}?token=<jwt>`
