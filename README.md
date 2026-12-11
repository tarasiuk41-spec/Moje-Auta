# Moje Auta — Dziennik Serwisowy

Lokalna aplikacja PWA do prowadzenia dziennika serwisu samochodów, zapisywania numerów części i podsumowywania wydatków.

## Uruchomienie

1. Pobierz pliki repozytorium i rozpakuj je do jednego folderu.
2. W systemie Windows uruchom `Start.cmd`. Możesz też uruchomić `node server.mjs` z folderu aplikacji. Wymagany jest Node.js.
3. Otwórz [aplikację lokalną](http://127.0.0.1:8765/). Po przygotowaniu trybu offline aplikację można zainstalować z menu przeglądarki.

Dane garażu są zapisywane lokalnie w przeglądarce. W ustawieniach można wyeksportować kopię JSON i przenieść dane na inne urządzenie. Import pokazuje podgląd: można scalić bez nadpisywania albo osobno potwierdzić zastąpienie całego garażu.

Więcej informacji znajduje się w [instrukcji uruchomienia](START-TUTAJ.txt).

## Szybkie funkcje

- **Kokpit → Dodaj serwis**: jeden formularz z datą, przebiegiem, kosztem i opcjonalną częścią z półki. Olej podpowiada parametry z ostatniego serwisu auta.
- **Kokpit → Aktualizuj licznik → Zrób zdjęcie / Wybierz zdjęcie**: rozpoznawanie przebiegu ODO w przeglądarce; zdjęcie nie opuszcza urządzenia. Pierwsze uruchomienie odczytu pobiera silnik i model OCR. Odczyt trzeba sprawdzić i zapisać osobno. Tryb ręczny pozostaje dostępny.
- **Kokpit → Dodaj terminy do kalendarza**: pobiera plik ICS z terminami badania, OC/AC oraz ważności butli z dokumentu. Po imporcie sprawdź alarmy 30 i 7 dni wcześniej. Zmiana daty w garażu nie aktualizuje kalendarza automatycznie.
- **Ustawienia → Importuj kopię**: podgląd nowych danych i konfliktów. Do rozpoznania auta używany jest identyfikator z kopii lub jednoznaczny VIN. Przy konfliktach domyślnie pozostaje wersja lokalna.
