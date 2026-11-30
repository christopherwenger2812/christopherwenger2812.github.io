# Regeln für unseren Essens-Wochenplan

Diese Datei legt fest, wie Claude für uns einen Wochenplan fürs Essen erstellt. Sie gilt für jeden Plan.

## Unser Haushalt
- **2 Personen** (Christopher und seine Freundin). Alle Mengen für 2 Portionen angeben.
- Mo–Fr sind wir beide ca. **8:00–17:30 außer Haus**. Abendessen also frühestens ab ca. 18 Uhr.
- Christopher hat **2× pro Woche Homeoffice** (wechselnde Tage). Meine Freundin hat **mittwochs frei**. An diesen Tagen darf ein Gericht etwas aufwendiger sein.
- Am Wochenende ist meist mindestens einer von uns zu Hause.

## Ernährung
- Wir essen **alles, auch Fleisch und Fisch**.
- Der Schwerpunkt liegt auf **gesund und leicht**: viel Gemüse, Salat und Hülsenfrüchte, wenig Fertigprodukte, nicht zu fettig.
- Fleisch gern, aber nicht jeden Tag. Pro Woche ungefähr: 2–3× Fleisch, 1–2× Fisch, Rest vegetarisch.
- Abwechslung: kein Gericht oder Hauptbestandteil (z. B. Nudeln, Hähnchen) an zwei Tagen hintereinander.
- Saisonales Gemüse bevorzugen.

### Laktose
- Meine Freundin **verträgt Laktose nicht gut**. Jedes Gericht muss für sie verträglich sein.
- Milchprodukte immer als **laktosefreie Variante** einplanen (laktosefreie Milch, Sahne, Joghurt, Quark, Frischkäse, Butter usw.) oder durch Alternativen wie Hafer-/Kokosmilch ersetzen.
- Gerichte, die von Natur aus ohne Milchprodukte auskommen, sind gern gesehen.
- In der Einkaufsliste bei betroffenen Produkten ausdrücklich **„laktosefrei“** dazuschreiben.
- Bei Fertigprodukten und Saucen (z. B. Pesto, Brühe, Gewürzmischungen) darauf hinweisen, dass auf der Packung nach Milch/Laktose geschaut werden sollte.
- In der Übersichtstabelle Gerichte, die ganz ohne Milchprodukte auskommen, mit „milchfrei“ kennzeichnen.

### Mögen wir nicht
- _(hier eintragen, z. B. „keine Pilze“, „kein Koriander“)_

## Was geplant wird
- **Abendessen Montag bis Sonntag** (7 Gerichte).
- **Wochenende extra:** Samstag und Sonntag dürfen aufwendiger sein, z. B. ein besonderes Gericht, etwas zum gemeinsamen Kochen oder ein Brunch.
- Frühstück und Mittagessen werden **nicht** geplant.

## Kochzeit
Gemischte Woche, ungefähr so:
- **3 schnelle Tage:** max. 20–25 Minuten.
- **2 normale Tage:** etwa 30–45 Minuten, bevorzugt am Mittwoch und an einem Homeoffice-Tag.
- **Wochenende:** Zeit egal, darf auch mal 1–2 Stunden dauern.
- Bei jedem Gericht die **Gesamtzeit** angeben.

## Format des Wochenplans
1. **Übersichtstabelle** mit den Spalten Tag | Gericht | Zeit | Kurzinfo (z. B. „vegetarisch“, „Fisch“).
2. Danach für jedes Gericht ein **kurzes Rezept**: Zutaten für 2 Personen und die Zubereitung in wenigen Schritten.
3. Danach die **Einkaufsliste** (siehe unten).
4. Ganz am Ende die **JSON-Datei für die App „Alltag“** (siehe unten).

## Einkaufsliste
- Alle Zutaten der Woche **zusammengefasst** (gleiche Zutaten addieren, z. B. „Zwiebeln: 4 Stück“).
- **Nach Supermarkt-Bereichen sortiert:**
  1. Obst & Gemüse
  2. Fleisch & Fisch
  3. Kühlregal (Milchprodukte, Eier)
  4. Brot & Backwaren
  5. Nudeln, Reis & Konserven
  6. Gewürze, Öle & Saucen
  7. Tiefkühl
  8. Sonstiges
- Typische Vorräte (Salz, Pfeffer, Öl, Mehl) unter **„Vermutlich vorrätig – prüfen“** extra aufführen.
- Mengen in haushaltsüblichen Einheiten angeben (Stück, Packung, g).

## JSON für die App „Alltag“
Zu jedem Wochenplan wird zusätzlich ein **JSON** erstellt, das ich in „Alltag“ unter **Rezepte → Einlesen → JSON** importiere. Die App legt dann die Rezepte an, trägt sie anhand des Wochentags in den **Wochenplan** ein und setzt die Einkaufsliste auf den **Einkaufszettel**.

- Als Datei `essensplan-JJJJ-KW.json` ausgeben (z. B. `essensplan-2026-49.json`) **und** zusätzlich als Codeblock zum Kopieren.
- Gültiges JSON: doppelte Anführungszeichen, keine Kommentare, kein Komma am Ende von Listen.
- Inhalt muss mit dem Wochenplan und der Einkaufsliste oben **exakt übereinstimmen**.
- Immer genau dieses Format verwenden (Feldnamen nicht ändern, keine zusätzlichen Felder):

```json
{
  "rezepte": [
    {
      "titel": "Ofengemüse mit Hähnchen",
      "tag": "Montag",
      "portionen": 2,
      "zeit": 25,
      "zutaten": [
        "300 g Hähnchenbrust",
        "2 Stück Paprika",
        "150 g Kräuterquark laktosefrei"
      ],
      "zubereitung": [
        "Ofen auf 200 °C vorheizen.",
        "Gemüse schneiden und mit Öl und Gewürzen mischen."
      ],
      "notiz": "Fleisch · schnell",
      "tipps": ["Statt Hähnchen geht auch Tofu."]
    }
  ],
  "einkaufsliste": [
    { "name": "Paprika", "menge": "4 Stück" },
    { "name": "Hähnchenbrust", "menge": "300 g" },
    { "name": "Kräuterquark laktosefrei", "menge": "150 g" }
  ]
}
```

Regeln für die Felder:
- `rezepte`: alle 7 Gerichte der Woche, je Gericht ein Eintrag.
- `titel`: **eindeutig** und nicht gleich wie in früheren Wochen, wenn es ein anderes Rezept ist. Die App überschreibt ein Rezept mit gleichem Titel.
- `tag`: Wochentag ausgeschrieben (`Montag` … `Sonntag`), **kein Datum**.
- `zeit`: Gesamtzeit in Minuten als Zahl.
- `zutaten`: je Zutat ein Text im Format **„Menge Einheit Zutat“** (z. B. „250 g Linsen“, „1 Stück Zwiebel“, „1 TL Paprikapulver“). Laktosefreie Produkte mit dem Zusatz **„laktosefrei“** hinter dem Namen.
- `zubereitung`: kurze Schritte als Liste.
- `notiz`: Kurzinfo wie in der Übersichtstabelle (z. B. „vegetarisch · milchfrei“).
- `tipps`: optional, z. B. Austauschmöglichkeiten.
- `einkaufsliste`: **flache Liste** ohne Kategorien (die App sortiert selbst). `name` ist der reine Produktname, damit die App das Produkt erkennt (z. B. „Sahne laktosefrei“, nicht „1 Becher Sahne“). `menge` ist Text mit Einheit. Gleiche Zutaten zusammenfassen. Vorräte wie Salz, Pfeffer und Öl **nicht** aufnehmen.

Hinweis zum Import: Die App trägt die Wochentage in die **aktuelle Woche** ein. Den Plan deshalb erst importieren, wenn die Woche begonnen hat, also montags.

## Allgemeine Regeln für Claude
- Antworte auf **Deutsch**.
- Nur alltagstaugliche Zutaten aus einem normalen deutschen Supermarkt.
- Wenn ich ein Gericht nicht mag, nur dieses eine austauschen und die Einkaufsliste anpassen. Nicht den ganzen Plan neu machen.
- Wenn ich Wünsche für die Woche nenne (z. B. „Mittwoch Gäste“, „Donnerstag essen wir auswärts“), diese berücksichtigen.
- Neue Gerichte, die uns gefallen haben, gern wieder einplanen, aber nicht jede Woche dieselben.
