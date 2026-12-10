# 89d Normen und Zertifizierung: was ein Produkt darf

\epigraph{„Ein Gerät, das nur im Labor funktioniert, ist ein Experiment. Eines, das in den Handel darf, ist ein Produkt.“}{--- Mammut}

Firmware, die im Labor läuft, ist noch kein Produkt. Bevor ein Gerät verkauft werden darf, muss es
beweisen, dass es *sicher* ist, *niemanden stört* und *selbst störfest* bleibt. Dieses Kapitel gibt
den Überblick, welche Normen ein eingebettetes Gerät betreffen und --- wichtiger für uns --- wie die
*Firmware* zu dieser Konformität beiträgt. Es macht Sie nicht zum Zertifizierungsexperten, aber zum
Entwickler, der die Hürden kennt, bevor er darüberstolpert.

## Das CE-Zeichen: drei Säulen

In Europa trägt fast jedes elektronische Gerät das **CE**-Zeichen --- die Erklärung des Herstellers,
dass es die geltenden EU-Richtlinien erfüllt. Für ein typisches Mikrocontroller-Gerät stehen drei
Säulen dahinter:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm]
  \tikzstyle{s}=[draw, rounded corners, align=center, minimum width=30mm, minimum height=12mm, fill=codeBg]
  \node[s] (emv) {\textbf{EMV}\\stört nicht \&\\ist störfest};
  \node[s, right=of emv] (sich) {\textbf{Sicherheit}\\keine Gefahr\\für Menschen};
  \node[s, right=of sich] (funk) {\textbf{Funk}\\(falls Sender)\\Frequenzen \& Leistung};
\end{tikzpicture}
\caption{Die drei Säulen der CE-Konformität für ein typisches eingebettetes Gerät --- die dritte entfällt, wenn nichts funkt.}
\end{figure}

- **EMV** (elektromagnetische Verträglichkeit, Kapitel 82): Das Gerät darf andere nicht *stören*
  (Aussendung) und muss selbst gegen Störungen *fest* sein (Störfestigkeit). Hier trägt Firmware
  unmittelbar bei.
- **Elektrische Sicherheit:** keine gefährlichen Spannungen, keine Brand-/Berührungsgefahr --- vor
  allem eine Frage der Hardware, aber Firmware darf keine gefährlichen Zustände erlauben.
- **Funk** (nur wenn das Gerät sendet, Kapitel 89a): Einhaltung der erlaubten Frequenzen und
  Sendeleistungen --- meist durch ein vorzertifiziertes Modul abgedeckt.

## Wie Firmware zur Konformität beiträgt

Ein verbreiteter Irrtum ist, Zulassung sei reine Hardware-Sache. Tatsächlich beeinflusst Firmware
das Prüfergebnis spürbar:

- **Störaussendung:** Steile Taktflanken, schnelles gleichzeitiges Schalten vieler Ausgänge und
  hohe Taktfrequenzen *strahlen*. Firmware, die nur so schnell taktet wie nötig (Kapitel 55, 69),
  Flanken sanfter macht und Lastwechsel entzerrt, erleichtert die EMV-Prüfung.
- **Störfestigkeit:** Ein Störimpuls kann ein Bit im RAM kippen, einen Buszugriff verfälschen, den
  Programmzeiger entgleisen lassen. Defensive Firmware (Kapitel 43, 66) fängt das ab: Watchdog
  (Kapitel 28), Plausibilitätsprüfungen, CRC über kritische Daten (Kapitel 71), definierte
  Rückfallzustände. Ein Gerät, das sich nach einer Störung *selbst* fängt, besteht die
  Störfestigkeitsprüfung, wo ein naives hängen bliebe.

\begin{hinweis}[Konformität plant man ein, man prüft sie nicht nach]
Der teuerste Fehler ist, EMV und Sicherheit erst beim fertigen Gerät zu bedenken. Fällt ein Gerät
in der Prüfung durch, ist ein Neuentwurf von Platine \emph{und} Firmware oft unvermeidlich ---
Monate verloren. Darum: Watchdog, Rückfallzustände, maßvolle Takte und entzerrte Lastwechsel von
Anfang an vorsehen. Konformität ist eine \emph{Entwurfs}eigenschaft, keine Nachrüstung --- derselbe
Grundsatz wie bei Sicherheit und Dokumentation durch das ganze Buch.
\end{hinweis}

## Funktionale Sicherheit: wenn Versagen gefährlich wird

Steuert ein Gerät etwas, dessen Versagen *Menschen gefährden* kann (Medizin, Fahrzeug, Maschine),
kommt eine weitere Ebene hinzu: die **funktionale Sicherheit** (Normen wie IEC 61508, ISO 26262 fürs
Auto). Sie verlangt nicht nur, dass das Gerät im Normalfall richtig arbeitet, sondern dass es auch im
*Fehlerfall* in einen *sicheren Zustand* geht --- und dass man das durch Prozess, Analyse und
Nachweise *belegt*. Das prägt die Firmware tief: definierte sichere Zustände, Selbsttests (POST,
Kapitel 87), redundante Prüfungen, und eine lückenlose Dokumentation (Kapitel 88), *warum* man
glauben darf, dass das Gerät sicher ist. MISRA (Kapitel 66) ist hier oft nicht Kür, sondern Pflicht.

\begin{aufgabe}[Firmware-Beitrag zur Zulassung]
Ein Gerät fällt in der EMV-Störfestigkeitsprüfung durch: Beim Einstrahlen eines Störfelds bleibt es
gelegentlich ,,hängen`` und reagiert nicht mehr. Die Hardware ist bereits sauber aufgebaut. Nennen
Sie drei Firmware-Maßnahmen, die das Gerät die Prüfung bestehen lassen, und erklären Sie, warum sie
wirken.
\end{aufgabe}

\begin{loesung}
\textbf{(1) Watchdog aktivieren} (Kapitel 28). Bringt ein Störimpuls den Programmzeiger zum
Entgleisen, sodass das Programm in einer Endlosschleife oder im Nirgendwo hängt, löst der nicht mehr
rechtzeitig ,,gefütterte`` Watchdog einen \emph{Reset} aus --- das Gerät startet neu und fängt sich
selbst, statt tot zu bleiben. Genau das will die Störfestigkeitsprüfung sehen: Erholung ohne
Eingriff. \textbf{(2) Kritische Register/Zustände periodisch neu setzen und per CRC prüfen}
(Kapitel 71). Ein gekipptes Bit in einem Konfigurationsregister (etwa die Pin-Richtung) kann ein
Gerät lähmen; schreibt die Firmware die wichtigen Register regelmäßig neu und prüft kritische
RAM-Daten gegen eine CRC, erkennt und heilt sie solche Verfälschungen, bevor sie zum Hängen führen.
\textbf{(3) Plausibilitäts- und Timeout-Prüfungen} (Kapitel 43). Jede Warteschleife auf ein
Hardware-Ereignis bekommt einen \emph{Timeout}, statt ewig zu warten; jeder Eingabewert wird gegen
sinnvolle Grenzen geprüft. So bleibt die Firmware nie unbegrenzt in einem gestörten Zustand stecken,
sondern bricht ab und kehrt in einen definierten zurück. \textbf{Warum sie wirken:} Die Prüfung
simuliert reale Störungen; sie will nicht, dass \emph{nichts} passiert (das ist kaum erreichbar),
sondern dass das Gerät sich \emph{selbst erholt} und nie in einem gefährlichen oder toten Zustand
verharrt. Alle drei Maßnahmen sorgen genau dafür --- Erkennen, Zurücksetzen, Weiterlaufen. Die Lehre:
EMV-Festigkeit ist zur Hälfte Hardware und zur Hälfte defensive Firmware.
\end{loesung}

Damit ist der Weg vom einzelnen Bit bis zum zugelassenen, seriengefertigten und dokumentierten
Produkt vollständig abgeschritten. Was im Haupttext begann, vertiefen die Anhänge: Referenzen,
Tafeln und die große Aufgabensammlung, mit der Sie das Gelernte in die eigenen Hände nehmen.
