# AHP Support Advisor

Program do wyboru supporta w League of Legends. Użytkownik podaje skład drużyn, porównuje ważność czterech kryteriów, a program oblicza wagi, spójność macierzy i ranking kandydatów.

## Uruchomienie aplikacji

Wymagane: Node.js 20+ i MongoDB.

1. Zainstaluj pakiety: `npm install`.
2. Skopiuj `.env.example` do `.env` i wpisz URI do swojej bazy MongoDB.
3. W MongoSH uruchom `nosql/create-collections.mongodb.js`.
4. Wstaw dane postaci: `npm run seed`.
5. Uruchom serwer: `npm start` i otwórz `http://localhost:3000`.

Nie dodawaj `.env` do repozytorium. Plik `.env.example` zawiera wyłącznie lokalny przykładowy URI.

## Pliki projektu

- `server.js` uruchamia serwer aplikacji i obsługuje połączenie z MongoDB.
- `src/ahp.js` zawiera obliczenia AHP używane przez aplikację.
- `public/` zawiera interfejs.
- `nosql/create-collections.mongodb.js` tworzy wymagane kolekcje i indeksy.
- `scripts/seed.js` dodaje do bazy przykładowe dane aplikacji.
