# Projekt inwentaryzacji sprzętu

Prosta aplikacja do ewidencji sprzętu.

## Specyfikacja

- Frontend: React + Vite
- Backend: Node.js + Express, MySQL

## Adres railway

https://inwentaryzacja-frontend.up.railway.app

## Uruchomienie krok po kroku

Instrukcja jest dla Windows. Wykonaj kroki po kolei i wybierz jeden wariant bazy danych:

- **A: Windows + XAMPP**
- **B: Windows + Docker**

Warianty różnią się tylko krokami 3 i 4 oraz sposobem uruchamiania bazy.

### Wymagania

- Git,
- Node.js w wersji 20.19 lub nowszej z linii 20 albo 22.12 i nowszy (npm instaluje się razem z Node.js),
- **A:** XAMPP albo **B:** Docker Desktop (z WSL 2, patrz niżej).

Komendy wpisuj w PowerShellu. Wersję Node.js sprawdzisz komendą `node -v`.

### 1. Pobierz projekt

```powershell
git clone -b staging https://github.com/L4ve/projekt-inwentaryzcja.git
cd projekt-inwentaryzcja
```

Wszystkie kolejne komendy uruchamiaj w tym folderze (głównym folderze projektu).

### 2. Zainstaluj zależności

```powershell
npm install --prefix backend/server
npm install --prefix frontend
```

### 3. Utwórz plik `.env`

```powershell
Copy-Item backend/server/.env.example backend/server/.env
```

Potem, zależnie od wariantu:

- **A (XAMPP):** otwórz plik w Notatniku:

  ```powershell
  notepad backend/server/.env
  ```

  W XAMPP użytkownik `root` domyślnie nie ma hasła. Zmień linię z hasłem tak, żeby po znaku `=` nic nie było, i zapisz plik:

  ```text
  DB_PASSWORD=
  ```

  Jeśli masz ustawione własne hasło do MySQL, wpisz je w tym miejscu.

- **B (Docker):** niczego nie zmieniaj. Wartości z przykładu pasują do bazy z Dockera.

| Zmienna | Znaczenie |
| --- | --- |
| `DB_HOST`, `DB_PORT` | Adres i port serwera MySQL |
| `DB_NAME` | Nazwa bazy. Plik SQL tworzy bazę `inwentarz` |
| `DB_USER`, `DB_PASSWORD` | Dane logowania do MySQL |
| `FRONTEND_ORIGIN` | Adres frontendu, któremu backend pozwala się łączyć |

Pliku `.env` nie dodawaj do repozytorium.

### 4. Przygotuj bazę danych

Wykonaj **tylko swój wariant**.

#### A. Windows + XAMPP

Importujesz dwa pliki, w tej kolejności:

1. `backend/inventory_db.sql`: tabele i dane słownikowe,
2. `backend/example_data.sql`: przykładowy sprzęt i konta testowe. Bez tego pliku lista jest pusta i nie ma kont do logowania. Służy tylko do pracy lokalnej.

> **Uwaga:** import `inventory_db.sql` usuwa istniejącą bazę `inwentarz` razem z danymi i tworzy ją od nowa. Wykonuje się go przy pierwszej instalacji. Powtórz go tylko wtedy, gdy chcesz przywrócić dane początkowe albo zmienił się schemat bazy. `example_data.sql` importuj tylko raz po każdym imporcie `inventory_db.sql`.

1. Otwórz **XAMPP Control Panel**.
2. Kliknij **Start** przy **Apache** i przy **MySQL**.
3. Przy MySQL kliknij **Admin**. Otworzy się phpMyAdmin.
4. Na stronie głównej phpMyAdmin wejdź w zakładkę **Import**. Nie wybieraj wcześniej żadnej bazy.
5. Wybierz plik `backend/inventory_db.sql` z folderu projektu i kliknij **Import** (w niektórych wersjach **Wykonaj**).
6. Po udanym imporcie na liście po lewej pojawi się baza `inwentarz`. Jeśli jej nie widzisz, odśwież stronę.
7. Wróć na stronę główną phpMyAdmin i w ten sam sposób zaimportuj `backend/example_data.sql`.

Zamiast phpMyAdmin możesz użyć terminala. W głównym folderze projektu, przy uruchomionym MySQL, wpisz:

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root < backend\inventory_db.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root < backend\example_data.sql"
```

Jeśli `root` ma hasło, dopisz `-p` po `-u root`. Jeśli XAMPP jest zainstalowany w innym folderze, popraw ścieżkę.

#### B. Windows + Docker

Docker Desktop na Windows zwykle korzysta z WSL 2 (Windows Subsystem for Linux). Jeśli Docker Desktop zgłasza brak WSL albo prosi o jego aktualizację, otwórz PowerShell **jako administrator** i zainstaluj WSL:

```powershell
wsl --install
```

Jeśli WSL jest już zainstalowany, zaktualizuj go:

```powershell
wsl --update
```

Po instalacji uruchom komputer ponownie. Jeśli Docker nadal nie startuje i zgłasza problem z wirtualizacją, trzeba ją włączyć w ustawieniach BIOS/UEFI komputera.

1. Uruchom **Docker Desktop** i poczekaj, aż będzie gotowy.
2. Jeśli masz też XAMPP, zatrzymaj w nim MySQL (**Stop**). Oba używają portu `3306`.
3. W głównym folderze projektu wpisz:

```powershell
npm run db:up
```

Komenda uruchamia MySQL z pliku [`docker-compose.yml`](./docker-compose.yml) i czeka, aż baza będzie gotowa. Przy pierwszym utworzeniu wolumenu Docker sam wykona [`backend/inventory_db.sql`](./backend/inventory_db.sql) (tabele i dane słownikowe), a potem [`backend/example_data.sql`](./backend/example_data.sql) (przykładowy sprzęt i konta testowe). Dane są przechowywane w wolumenie i nie są importowane ponownie przy zwykłym restarcie.

### 5. Uruchom backend

W głównym folderze projektu:

```powershell
npm run dev:backend
```

Gdy zobaczysz `API działa na porcie 4000`, backend działa. **Nie zamykaj tego terminala.** Możesz sprawdzić go w przeglądarce pod adresem http://localhost:4000/api/status.

Backend nie przeładowuje się sam. Po zmianie jego kodu zatrzymaj go (`Ctrl+C`) i uruchom ponownie.

### 6. Uruchom frontend

Otwórz **drugi terminal**, przejdź do głównego folderu projektu i wpisz:

```powershell
npm run dev:frontend
```

Otwórz adres wyświetlony przez Vite, zwykle http://localhost:5173. Powinna pojawić się lista sprzętu.

Jeśli Vite poda inny port niż `5173` (bo ten jest zajęty), logowanie i pobieranie danych nie zadziałają. Zatrzymaj program zajmujący port `5173` i uruchom frontend ponownie. Możesz też wpisać nowy adres w `FRONTEND_ORIGIN` i zrestartować backend.

### 7. Zaloguj się

Lista sprzętu jest widoczna bez logowania. Do wprowadzania zmian kliknij **Panel logowania**. Plik `backend/example_data.sql` tworzy konta testowe:

| Email | Rola |
| --- | --- |
| `admin@example.com` | `admin` |
| `manager@example.com` | `manager` |
| `user@example.com` | `user` (nie może się logować) |

Hasło do kont testowych jest podane w komentarzu na początku pliku [`backend/example_data.sql`](./backend/example_data.sql). Te konta służą **tylko do pracy lokalnej**. Na serwerze dostępnym z internetu nie importuj tego pliku i załóż własne konto admina z nowym hasłem. Jeśli konta testowe już tam są, po założeniu własnego konta usuń je.

### Kolejne uruchomienia

1. Uruchom bazę. **A:** w XAMPP Control Panel kliknij **Start** przy MySQL. **B:** uruchom Docker Desktop i wpisz `npm run db:up`.
2. W pierwszym terminalu: `npm run dev:backend`.
3. W drugim terminalu: `npm run dev:frontend`.

Po pobraniu nowych zmian (`git pull`) wykonaj ponownie krok 2, jeśli zmieniły się zależności.

Backend zatrzymasz skrótem `Ctrl+C`, tak samo frontend. Bazę z Dockera zatrzymuje `npm run db:down` (dane zostają).

### Przywracanie bazy z Dockera

Poniższa komenda **usuwa wszystkie dane** z bazy w Dockerze i tworzy ją od nowa:

```powershell
npm run db:reset
```

Ta komenda nie czeka na gotowość bazy. Przed uruchomieniem backendu wykonaj jeszcze `npm run db:up`.

### Najczęstsze problemy

| Komunikat lub objaw | Co zrobić |
| --- | --- |
| `running scripts is disabled on this system` | PowerShell blokuje `npm`. Wpisuj `npm.cmd` zamiast `npm` albo użyj Wiersza polecenia (cmd). W cmd zamiast `Copy-Item` użyj `copy backend\server\.env.example backend\server\.env` |
| `docker` nie jest rozpoznawany jako polecenie | Zainstaluj Docker Desktop i otwórz nowy terminal albo użyj wariantu A |
| MySQL w XAMPP nie startuje lub Docker zgłasza zajęty port `3306` | Port zajmuje inny serwer MySQL. Zatrzymaj go |
| `Access denied for user` | Popraw `DB_USER` i `DB_PASSWORD` w `backend/server/.env` |
| `ECONNREFUSED` | Baza nie działa albo `DB_HOST` lub `DB_PORT` są błędne |
| `Unknown database` | **A:** zaimportuj bazę (krok 4) |
| `EADDRINUSE` | Port jest zajęty, zwykle przez wcześniej uruchomiony backend. Zamknij jego terminal |
| Lista sprzętu jest pusta i nie ma kont testowych | Brakuje przykładowych danych. **A:** zaimportuj `backend/example_data.sql`. **B:** użyj `npm run db:reset` (usuwa dane) |
| Nie działa logowanie, w bazie brakuje tabeli lub kolumny | Masz starą wersję bazy. **A:** zaimportuj od nowa oba pliki z kroku 4. **B:** użyj `npm run db:reset`. Obie metody usuwają dane |

### Zmiana adresów i portów

Backend domyślnie działa na porcie `4000`. Możesz to zmienić zmienną `PORT` w `backend/server/.env`. Wtedy trzeba też podać frontendowi nowy adres: utwórz plik `frontend/.env.local` z wpisem `VITE_API_URL=http://localhost:NOWY_PORT`. Po zmianie zrestartuj backend i frontend.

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

Rola użytkownika jest zapisana w tabeli `user` (`role_id`). Plik `backend/example_data.sql` dodaje 3 konta testowe: `admin@example.com`, `manager@example.com` i `user@example.com`, wszystkie z hasłem `haslo123`. Służą tylko do lokalnego rozwoju – na produkcji tego pliku nie importuj i załóż własne konto admina. Zobacz też [krok 7](#7-zaloguj-się).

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
