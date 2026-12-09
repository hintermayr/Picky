# Das Buch — „Embedded C Programmierung mit PIC Microcontrollern — von Mammut"

Ein Kompendium (~800 Seiten im Ziel) über C auf PIC10/12/16/18, PIC24/dsPIC und
PIC32 — lesbar wie ein Roman, mit Beispielen, Werkstätten und Diagrammen. Gebaut
mit **pandoc → xelatex**, Diagramme mit **PlantUML** (PNG) und **TikZ** (nativ in
LaTeX). Fortschritt und Kapitelplan: siehe [`OUTLINE.md`](OUTLINE.md).

## Voraussetzungen

- **pandoc** (≥ 3.x)
- **TeX Live** mit `xelatex`, inkl. KOMA-Script, TikZ, `listings`, `tcolorbox`,
  `epigraph`, Schriften *TeX Gyre Pagella/Heros* und *Latin Modern Mono*
- **Java** (für die PlantUML-Diagramme); `tools/plantuml.jar` liegt im Projekt
- optional **Graphviz** (`dot`), falls Diagrammtypen genutzt werden, die es
  brauchen (component/deployment). Sequenz-/Zustands-/Aktivitäts-/Objekt-
  diagramme laufen über die eingebaute Smetana-Engine ohne Graphviz.

## Bauen

```bash
cd book

make diagrams     # PlantUML-Quellen in diagrams/*.puml -> diagrams/out/*.png
make              # PDF bauen -> picky-buch.pdf
```

Die Reihenfolge ist bequem, aber nicht zwingend: **`make` allein funktioniert
immer.** Fehlt ein gerendertes Diagramm, setzt ein pandoc-Lua-Filter
([`filters/figfallback.lua`](filters/figfallback.lua)) an seine Stelle einen
sauberen Platzhalter, statt den Build abzubrechen. Nach `make diagrams` erscheinen
beim nächsten `make` die echten Diagramme.

```bash
make count        # grobe Wort-/Seitenschätzung über alle Kapitel
make clean        # PDF entfernen
make distclean    # zusätzlich gerenderte Diagramme entfernen
```

## Aufbau

```
book/
  metadata.yaml        Titel, Autor, Schrift, Dokumentklasse (pandoc)
  preamble.tex         LaTeX-Preamble (Satz, Farben, listings, tcolorbox, tikz)
  Makefile             Build (Diagramme + PDF)
  filters/
    figfallback.lua    Platzhalter für noch nicht gerenderte Diagramme
  chapters/            NN-*.md  (lexikalische Reihenfolge = Buchreihenfolge)
  diagrams/            *.puml (PlantUML-Quellen) -> out/*.png
  tools/plantuml.jar   PlantUML-Renderer
```

## Konventionen für Kapitel

- Dateiname `NN-titel.md`; `NN` bestimmt die Reihenfolge. Dateien mit führendem
  `_` werden nicht gebaut (Proben).
- Jede Datei beginnt mit `# Kapitelüberschrift` (= LaTeX-Kapitel, da
  `--top-level-division=chapter`).
- Kapitel-Epigraph: `\epigraph{„Zitat``}{--- Quelle}` (rohes LaTeX ist erlaubt).
- **Diagramme als Markdown-Bild referenzieren**, damit der Fallback-Filter greift:
  `![Unterschrift](diagrams/out/name.png){width=90%}`. TikZ hingegen direkt als
  rohes LaTeX (`\begin{tikzpicture}...`), da ohne externe Datei.
- Code in ` ```c `-Blöcken; wird über `--listings` gesetzt.
- Kästen: `\begin{hinweis}[Titel]...\end{hinweis}` und
  `\begin{werkstatt}[Titel]...\end{werkstatt}`.
