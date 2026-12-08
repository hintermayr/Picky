# ===========================================================================
#  Picky-Buch — Build
#
#  make            PDF bauen (fehlende Diagramme werden als Platzhalter gesetzt)
#  make diagrams   PlantUML-Diagramme rendern (ruft Java/plantuml.jar auf)
#  make            danach erneut: PDF mit echten Diagrammen
#  make clean      Zwischenprodukte löschen
#
#  Voraussetzungen: pandoc, xelatex (TeX Live), Java (für Diagramme).
#  Für PlantUML-Diagramme, die Graphviz brauchen (component/deployment),
#  zusätzlich `dot` (Paket graphviz) installieren; Sequenz-/Zustands-/
#  Aktivitätsdiagramme laufen über die eingebaute Smetana-Engine ohne Graphviz.
# ===========================================================================

PANDOC      ?= pandoc
JAVA        ?= java
PLANTUML    ?= tools/plantuml.jar

OUT         ?= picky-buch.pdf
METADATA     = metadata.yaml
PREAMBLE     = preamble.tex
FILTER       = filters/figfallback.lua

# Kapitel in lexikalischer Reihenfolge; Dateien mit führendem _ sind Proben.
CHAPTERS     = $(sort $(wildcard chapters/[0-9]*.md))

# Diagramme
PUML_SRC     = $(wildcard diagrams/*.puml)
PUML_PNG     = $(patsubst diagrams/%.puml,diagrams/out/%.png,$(PUML_SRC))

PANDOC_OPTS  = --from=markdown+tex_math_dollars+raw_tex \
               --pdf-engine=xelatex \
               --listings \
               -H $(PREAMBLE) \
               --lua-filter=$(FILTER) \
               --toc --number-sections \
               --top-level-division=chapter

.PHONY: all pdf diagrams clean distclean count

all: pdf

pdf: $(OUT)

$(OUT): $(METADATA) $(CHAPTERS) $(PREAMBLE) $(FILTER)
	$(PANDOC) $(METADATA) $(CHAPTERS) $(PANDOC_OPTS) -o $(OUT)

# --- Diagramme rendern (PNG, 200 dpi) ---
diagrams: $(PUML_PNG)

diagrams/out/%.png: diagrams/%.puml | diagrams/out
	$(JAVA) -jar $(PLANTUML) -tpng -Sdpi=200 -o out $<

diagrams/out:
	mkdir -p diagrams/out

count:
	@echo "Kapitel: $(words $(CHAPTERS))"
	@wc -w $(CHAPTERS) 2>/dev/null | tail -1 | awk '{printf "Wörter gesamt: %s (~%d Normseiten à 300 W.)\n",$$1,$$1/300}'

clean:
	rm -f $(OUT)

distclean: clean
	rm -f diagrams/out/*.png
