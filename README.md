# Projekt inwentaryzacji sprzętu

Prosta aplikacja do ewidencji sprzętu.

## Specyfikacja

- Frontend: React + Vite
- Backend: Node.js + Express, MySQL

## Wymagania

- Node.js,
- npm,
- Docker Desktop.

## Adres railway

https://inwentaryzacja-frontend.up.railway.app

## Instalacja

Wymagany jest Node.js 20 lub nowszy, npm oraz Docker Desktop. Poniższa procedura działa na świeżo sklonowanym repozytorium:

```powershell
git clone -b 'nazwa branch' https://github.com/L4ve/projekt-inwentaryzcja.git
cd projekt-inwentaryzcja

npm install --prefix backend/server
npm install --prefix frontend
```

Po instalacji zależności utwórz lokalną konfigurację backendu:

```powershell
Copy-Item backend/server/.env.example backend/server/.env
```

## Konfiguracja bazy danych

1. Uruchom Docker Desktop.
2. Z katalogu głównego projektu uruchom bazę danych:

  ```powershell
  npm run db:up
  ```

  Skrypt uruchamia usługę MySQL z pliku [`docker-compose.yml`](./docker-compose.yml) i czeka na jej gotowość. Przy pierwszym utworzeniu wolumenu Docker wykona [`backend/inventory_db.sql`](./backend/inventory_db.sql) (tabele i dane słownikowe), a potem [`backend/example_data.sql`](./backend/example_data.sql) (przykładowy sprzęt i konta testowe). Dane są przechowywane w wolumenie i nie są importowane ponownie przy zwykłym restarcie.

  Aby całkowicie odtworzyć bazę razem z usunięciem danych, użyj:

  ```powershell
  npm run db:reset
  ```

  `FRONTEND_ORIGIN` jest adresem frontendu, któremu backend zezwala na połączenie. Nie dodawaj pliku `.env` do repozytorium ani nie umieszczaj w nim haseł w dokumentacji.

## Uruchomienie

### Baza danych

Z katalogu głównego projektu:

```powershell
npm run db:up
```

### Backend

W osobnym terminalu:

```powershell
cd backend/server
npm run dev
```

Można też uruchomić backend z katalogu głównego:

```powershell
npm run dev:backend
```

API będzie dostępne pod adresem:

```text
http://localhost:4000
```

Obecna konfiguracja serwera korzysta ze stałego portu `4000`.

### Frontend

W kolejnym terminalu:

```powershell
cd frontend
npm run dev
```

Można też uruchomić frontend z katalogu głównego:

```powershell
npm run dev:frontend
```

Vite wyświetli adres lokalny, zazwyczaj:

```text
http://localhost:5173
```

Adres API frontend bierze ze zmiennej `VITE_API_URL` (domyślnie `http://localhost:4000`).

## Struktura backendu

Kod w `backend/server/` jest podzielony tak, że jedna funkcjonalność to jeden plik:

```
backend/server/
├── index.js              # start serwera: middleware i podpięcie tras
├── config.js             # wczytanie .env, stałe (cookie, tryb produkcyjny)
├── db.js                 # połączenie z bazą (Sequelize)
├── models/               # po jednym pliku na tabelę
│   ├── Item.js, ItemStatus.js, Location.js
│   ├── User.js, UserRole.js, Session.js
│   └── index.js          # powiązania między modelami (belongsTo)
├── middleware/
│   └── auth.js           # requireAuth, onlyAdmin, adminOrManager, canLogIn
├── routes/               # po jednym pliku na grupę endpointów
│   ├── auth.js           # /api/auth (login, me, logout)
│   ├── users.js          # /api/admin (użytkownicy i role)
│   ├── items.js          # /api/items (CRUD sprzętu, szczegóły, przenoszenie)
│   └── locations.js      # /api/locations
└── utils/
    ├── validation.js      # walidacja e-maila, ID i danych sprzętu
    ├── validation.test.js # testy jednostkowe walidacji
    ├── session.js        # tworzenie sesji i obsługa ciasteczka
    └── loginLimit.js     # limit prób logowania
```

## Logowanie i role

Odczyt listy sprzętu jest publiczny i nie wymaga logowania. Logowanie (po adresie email i haśle) służy do zmian i jest dostępne tylko dla `admin` i `manager`. Konta zakłada wyłącznie `admin`, nie ma samodzielnej rejestracji. Uprawnienia zależą od roli użytkownika:

| Rola | `id` roli | Uprawnienia |
| --- | --- | --- |
| `manager` (moderator) | `2` | Podgląd listy sprzętu oraz przenoszenie sprzętu (zmiana lokalizacji) |
| `admin` | `1` | Wszystko: przenoszenie, dodawanie, edycja i usuwanie sprzętu oraz zarządzanie kontami i rolami |
| `user` | `3` | Rola nieużywana: odczyt jest publiczny, więc nie ma jej w wyborze w panelu. Konto z tą rolą nie może się zalogować (`403`) |

W aplikacji moderator przenosi sprzęt listą w kolumnie „Przenieś do”, a admin zmienia lokalizację w formularzu edycji. Admin dodaje sprzęt przyciskiem „Dodaj sprzęt”, edytuje go przyciskiem „Edytuj” i usuwa przyciskiem „Usuń” w tabeli (po potwierdzeniu), a konta użytkowników zakłada w zakładce „Zarządzanie Dostępem”. Tabelę można przeszukiwać, filtrować po statusie oraz roli przypisanego użytkownika i sortować (rosnąco) po numerze inwentarzowym, producencie lub modelu. Uprawnienia są sprawdzane po stronie backendu, więc osoba bez odpowiedniej roli dostaje błąd `403`, nawet gdy wywoła API bezpośrednio.

Rola użytkownika jest zapisana w tabeli `user` (`role_id`). Plik `backend/example_data.sql` dodaje 3 konta testowe: `admin@example.com`, `manager@example.com` i `user@example.com`, wszystkie z hasłem `haslo123`. Służą tylko do lokalnego rozwoju – na produkcji tego pliku nie importuj i załóż własne konto admina.

## Import i eksport CSV

Na stronie ewidencji przycisk **Eksportuj CSV** pobiera wszystkie sprzęty z listy, również te ukryte przez bieżące wyszukiwanie lub filtry. Eksport zawiera nagłówki i pola: `inventory_number`, `manufacturer`, `model`, `purchase_date`, `purchase_price`, `location_id`, `status_id` oraz `assigned_to`. Plik jest kodowany jako UTF-8 i używa średnika jako separatora.

Przycisk **Importuj CSV** jest dostępny dla administratora. Wybierz plik `.csv`; aplikacja sprawdza jego wiersze i dodaje je jako nowe pozycje. Import nie edytuje istniejących sprzętów. Wiersze są przetwarzane osobno: błędne pozycje (na przykład z powtórzonym numerem inwentarzowym lub nieistniejącym ID lokalizacji/użytkownika) są pomijane, a po zakończeniu wyświetla się liczba dodanych pozycji i błędy z numerami wierszy. Poprawne wiersze mogą zostać dodane nawet wtedy, gdy inne wiersze pliku zawierają błędy.

Wymagany jest nagłówek `inventory_number`; pozostałe kolumny są opcjonalne. Pusty `status_id` przyjmuje domyślną wartość `1`. `purchase_date` podawaj w formacie `RRRR-MM-DD`, `purchase_price` jako nieujemną liczbę, a `location_id` i `assigned_to` jako ID istniejącej lokalizacji i użytkownika. ID w pliku eksportu można wykorzystać jako wzór. Import akceptuje pliki rozdzielane średnikami lub przecinkami; przy średnikach cena może używać przecinka dziesiętnego.

Przykładowy plik:

```csv
inventory_number;manufacturer;model;purchase_date;purchase_price;location_id;status_id;assigned_to
DEMO-001;Dell;Latitude 5450;2024-02-14;3299,00;;1;
DEMO-002;Lenovo;ThinkPad E14;2023-09-20;2799,00;;1;
```

## Testy

Z katalogu głównego projektu uruchom:

```powershell
npm test
```

Testy backendu korzystają z wbudowanego runnera Node.js.

## API

Base URL:

```text
http://localhost:4000
```

### Status API

```http
GET /api/status
```

Dostęp: bez logowania. Odpowiedź:

```json
{
  "status": "ok",
  "message": "API działa"
}
```

Pozostałe endpointy, poza logowaniem, wymagają zalogowania. Bez sesji zwracają `401 Unauthorized`.

### Logowanie

```http
POST /api/auth/login
Content-Type: application/json
```

Przykładowe żądanie:

```json
{
  "email": "<adres-email>",
  "password": "<haslo>"
}
```

Poprawne logowanie ustawia ciasteczko sesji i zwraca użytkownika wraz z rolą:

```json
{
  "user": {
    "id": 1,
    "role": "admin"
  }
}
```

Możliwe błędy:

- `401 Unauthorized` — nieprawidłowy email lub hasło,
- `403 Forbidden` — konto ma rolę `user` i nie może się logować,
- `429 Too Many Requests` — zbyt wiele nieudanych prób logowania.

### Sprawdzenie sesji

```http
GET /api/auth/me
```

Dostęp: zalogowani. Zwraca użytkownika w takim samym formacie jak logowanie. Bez sesji zwraca `401 Unauthorized`.

### Wylogowanie

```http
POST /api/auth/logout
```

Kończy sesję i zwraca `204 No Content`.

### Pobranie wszystkich elementów

```http
GET /api/items
```

Dostęp: bez logowania.

### Pobranie elementów wraz ze szczegółami

```http
GET /api/items/details
```

Dostęp: bez logowania. Oprócz pól sprzętu (łącznie z `location_id`, `status_id` i `assigned_to`) zwraca obiekty `status`, `location` i `assignedUser` (lub `null`, gdy brak):

```json
[
  {
    "id": 1,
    "inventory_number": "INV-2024-001",
    "manufacturer": "Dell",
    "model": "Latitude 5540",
    "purchase_date": "2024-03-12",
    "purchase_price": "4899.00",
    "location_id": 1,
    "status_id": 1,
    "assigned_to": 3,
    "status": { "id": 1, "name": "active" },
    "location": { "id": 1, "building": "Budynek A", "room": "101" },
    "assignedUser": { "id": 3, "email": "<adres-email>", "role_id": 3, "UserRole": { "role": "user" } }
  }
]
```

### Pobranie lokalizacji

```http
GET /api/locations
```

Dostęp: bez logowania. Zwraca listę lokalizacji:

```json
[
  { "id": 1, "building": "Budynek A", "room": "101" }
]
```

### Pobranie elementu po ID

```http
GET /api/items/:id
```

Dostęp: bez logowania.

Jeśli element nie istnieje:

```json
{
  "error": "Item not found"
}
```

### Dodanie elementu

```http
POST /api/items
Content-Type: application/json
```

Dostęp: tylko `admin`.

Przykładowe żądanie:

```json
{
  "inventory_number": "INV-2026-003",
  "manufacturer": "Dell",
  "model": "Latitude 5540",
  "purchase_date": "2026-01-15",
  "purchase_price": 4899.00,
  "location_id": 1,
  "status_id": 1,
  "assigned_to": 3
}
```

`inventory_number` jest wymagany. Pozostałe pola są opcjonalne i domyślnie otrzymują wartość `null`; `status_id` domyślnie przyjmuje `1`.

Poprawne utworzenie elementu zwraca `201 Created` oraz zapisany rekord:

```json
{
  "id": 6,
  "inventory_number": "INV-2026-003",
  "manufacturer": "Dell",
  "model": "Latitude 5540",
  "purchase_date": "2026-01-15",
  "purchase_price": 4899,
  "location_id": 1,
  "status_id": 1,
  "assigned_to": 3
}
```

Możliwe błędy:

- `400 Bad Request` — brak lub nieprawidłowy numer inwentarzowy albo nieprawidłowa cena,
- `409 Conflict` — numer inwentarzowy już istnieje,
- `500 Internal Server Error` — błąd serwera lub bazy danych (także wtedy, gdy `status_id` lub `location_id` wskazuje nieistniejący rekord).

### Aktualizacja elementu

```http
PATCH /api/items/:id
Content-Type: application/json
```

Dostęp: tylko `admin`.

Endpoint wymaga pełnego zestawu pól (jak przy dodawaniu, w tym `inventory_number`). Częściowa aktualizacja nie jest obsługiwana i zwraca `400`.

Przykład:

```json
{
  "inventory_number": "INV-2026-003",
  "manufacturer": "Dell",
  "model": "Latitude 5540",
  "purchase_date": "2026-01-15",
  "purchase_price": 4500.00,
  "location_id": 2,
  "status_id": 1,
  "assigned_to": 3
}
```

Endpoint obsługuje pola:

```text
inventory_number
manufacturer
model
purchase_date
purchase_price
location_id
status_id
assigned_to
```

Odpowiedź zawiera komunikat i zaktualizowany rekord:

```json
{
  "message": "Item updated",
  "item": {
    "id": 6,
    "inventory_number": "INV-2026-003",
    "manufacturer": "Dell",
    "model": "Latitude 5540",
    "purchase_date": "2026-01-15",
    "purchase_price": 4500,
    "location_id": 2,
    "status_id": 1,
    "assigned_to": 3
  }
}
```

Możliwe błędy:

- `400 Bad Request` — nieprawidłowe dane, w tym brak numeru inwentarzowego,
- `404 Not Found` — element nie istnieje,
- `409 Conflict` — numer inwentarzowy już istnieje.

### Usunięcie elementu

```http
DELETE /api/items/:id
```

Dostęp: tylko `admin`.

Odpowiedź:

```json
{
  "message": "Item deleted"
}
```

### Przeniesienie elementu

```http
PATCH /api/items/:id/location
Content-Type: application/json
```

Dostęp: `admin` oraz `manager`.

Przykład:

```json
{
  "location_id": 2
}
```

Odpowiedź:

```json
{
  "message": "Item moved"
}
```

`location_id` musi wskazywać istniejącą lokalizację, w przeciwnym razie serwer zwróci `500`.

### Lista użytkowników

```http
GET /api/admin/users
```

Dostęp: tylko `admin`. Odpowiedź:

```json
[
  { "id": 1, "email": "<adres-email>", "roleId": 1, "role": "admin" }
]
```

### Lista ról

```http
GET /api/admin/roles
```

Dostęp: tylko `admin`. Zwraca role, które można przypisać użytkownikom (bez roli `user`):

```json
[
  { "id": 1, "role": "admin" },
  { "id": 2, "role": "manager" }
]
```

### Dodanie użytkownika

```http
POST /api/admin/users
Content-Type: application/json
```

**Nowa sekcja: Responsywność strony (RWD)**
markdown
## Responsywność strony (RWD)
```
Interfejs użytkownika został zaprojektowany w podejściu *Mobile-First* z użyciem nowoczesnych technik CSS (Grid, Flexbox oraz zapytania mediów – *Media Queries*). 
- **Urządzenia mobilne (smartfony, tablety):** Tabele danych przekształcają się w czytelne karty lub posiadają poziomy pasek przewijania, menu nawigacyjne dopasowuje się do mniejszych ekranów, a formularze i przyciski akcji są zoptymalizowane pod kątem sterowania dotykowego.
```

Dostęp: tylko `admin`. To jedyny sposób zakładania kont.

Przykładowe żądanie:

```json
{
  "email": "<adres-email>",
  "password": "<silne-haslo>",
  "roleId": 2
}
```

Usuwanie danych
```
POST /api/admin/db/reset
{
  "message": "Baza danych została zresetowana, a dane usunięte."
}
```

Hasło musi mieć od 12 do 128 znaków. Poprawne utworzenie zwraca `201 Created` oraz użytkownika:

```json
{
  "id": 4,
  "email": "<adres-email>",
  "roleId": 2,
  "role": "manager"
}
```

Możliwe błędy:

- `400 Bad Request` — nieprawidłowy email, hasło lub rola,
- `409 Conflict` — adres email jest już zajęty.

### Zmiana roli użytkownika

```http
PATCH /api/admin/users/:id
Content-Type: application/json
```

Dostęp: tylko `admin`.

Przykład:

```json
{
  "roleId": 3
}
```

Odpowiedź:

```json
{
  "message": "Rola została zmieniona."
}
```

Admin nie może odebrać sobie roli `admin`, a system musi mieć co najmniej jednego admina (w obu przypadkach `400 Bad Request`). Użytkownik, któremu zmieniono rolę na `user`, traci aktywną sesję.

### Usunięcie użytkownika

```http
DELETE /api/admin/users/:id
```

Dostęp: tylko `admin`. Poprawne usunięcie zwraca `204 No Content`. Admin nie może usunąć własnego konta ani ostatniego admina (`400 Bad Request`), a nieistniejący użytkownik daje `404 Not Found`.

## Model danych

Główna tabela `item` zawiera:

| Pole | Typ | Opis |
| --- | --- | --- |
| `id` | `INT` | Klucz główny |
| `inventory_number` | `VARCHAR(100)` | Unikalny numer inwentarzowy |
| `manufacturer` | `VARCHAR(100)` | Producent |
| `model` | `VARCHAR(100)` | Model |
| `purchase_date` | `DATE` | Data zakupu |
| `purchase_price` | `DECIMAL(10,2)` | Cena zakupu |
| `location_id` | `INT` | Odwołanie do `location` |
| `status_id` | `INT` | Odwołanie do `item_status` |
| `assigned_to` | `INT` | Odwołanie do `user` |

W bazie znajdują się również tabele:

- `user_role`,
- `user` (z unikalnym adresem `email`),
- `auth_session` (aktywne sesje logowania),
- `item_status`,
- `location`,
- `audit_action`,
- `audit_log`.

## Statusy HTTP

| Status | Znaczenie |
| --- | --- |
| `200` | Żądanie wykonane poprawnie |
| `201` | Rekord utworzony |
| `204` | Operacja wykonana, brak treści w odpowiedzi |
| `400` | Nieprawidłowe dane wejściowe |
| `401` | Wymagane logowanie |
| `403` | Brak uprawnień (rola nie pozwala na tę operację) |
| `404` | Element nie istnieje |
| `409` | Konflikt unikalnego numeru inwentarzowego |
| `429` | Zbyt wiele nieudanych prób logowania |
| `500` | Błąd serwera lub bazy danych |