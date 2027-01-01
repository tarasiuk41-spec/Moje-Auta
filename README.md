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

## Sprawy tygodnia i zdjęcie faktury

- Po zapisaniu przebiegu (ręcznie albo ze zdjęcia) kokpit przelicza progi oleju i LPG. Prognoza wynika z porównywalnych, niedawnych odczytów i jest oddzielona od rzeczywistych dat. Po 30 dniach bez odczytu aplikacja prosi o aktualizację zamiast zgadywać.
- **Kokpit → Dodaj serwis → Uzupełnij ze zdjęcia faktury**. Przeglądarka podpowiada datę, nazwę typowej usługi oraz kwotę do zapłaty w PLN. Sugestie zatwierdza się osobno; wpis zapisuje się przyciskiem „Zapisz”. Zdjęcie nie jest wysyłane ani zachowywane.
- **Ustawienia → Sprawy tygodnia → Połącz powiadomienia**. Zatwierdź dostęp w otwartym oknie i włącz alert na urządzeniu. Pojawia się w poniedziałek o 08:00 czasu polskiego, tylko gdy plan zawiera sprawy do sprawdzenia. Plan obejmuje terminy w ciągu 30 dni, próg do 500 km na podstawie świeżego odczytu oraz prośbę o nowy przebieg zamiast zgadywania. Po zmianie danych plan aktualizuje się przy otwartej aplikacji. Serwer otrzymuje tylko wybrane poniedziałki i liczbę spraw, bez faktur, nazw samochodów, dokumentów, numerów rejestracyjnych i przebiegów. Alternatywnie można pobrać plik kalendarza; jest to kopia planu, nie synchronizacja na żywo.

## Tankowania LPG i PB

Każde tankowanie ma rodzaj paliwa, datę, przebieg całkowity ODO, litry, opcjonalny koszt oraz oznaczenie pełnego baku lub pominiętego tankowania. Możesz użyć istniejącego lokalnego OCR licznika. LPG i PB są liczone osobno od pełnego do pełnego baku, z uwzględnieniem częściowych tankowań. Dystans to całkowity przebieg pojazdu; nie sumujemy nakładających się dystansów LPG i PB. Koszty tankowań są liczone raz, razem z wydatkami serwisowymi. Dane i zdjęcia pozostają lokalne; zdjęcia służą wyłącznie do odczytu. Kopia JSON i CSV zawierają tankowania. Starsze kopie bez tankowań pozostają prawidłowe.

## Kopia i test odtworzenia

W Ustawieniach lub w przypomnieniu Kokpitu wybierz **Eksportuj kopię**. Zapisz JSON poza aplikacją. Następnie wybierz **Sprawdź kopię** i wskaż zapisany plik. Test waliduje i odtwarza dane w odizolowanej pamięci, pokazuje liczbę aut, serwisów, tankowań, części i odczytów; nie nadpisuje garażu. Na urządzeniu zapamiętywana jest tylko data i lokalny skrót SHA-256, nie dodatkowy plik danych. Po zmianie danych lub po siedmiu dniach od testu Kokpit przypomina o nowej kopii. Samo przygotowanie eksportu nie dowodzi zapisania pliku; za wykonanie kopii odpowiada użytkownik. Import pozostaje odrębną operacją z podglądem scalenia oraz osobnym potwierdzeniem zastąpienia. Wszystko działa lokalnie i offline, bez wysyłania danych.
