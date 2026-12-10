\part{Drei Projekte von Anfang bis Ende}

# 89e Projekt 1: Ein Datenlogger mit SD-Karte

\epigraph{„Ein Projekt ist der Prüfstein des Gelernten: Hier zeigt sich, ob die Einzelteile ein Ganzes ergeben.“}{--- Mammut}

Die vorangegangenen Teile haben jedes Werkzeug einzeln geschliffen. Nun setzen wir sie zusammen ---
in drei vollständigen Projekten, vom ersten Anforderungssatz bis zum getesteten Gerät. Das erste
ist ein *Temperatur-Datenlogger*: Er misst periodisch, schreibt die Werte mit Zeitstempel auf eine
SD-Karte und läuft monatelang. Wir gehen ihn so durch, wie man ein echtes Projekt angeht --- nicht
mit dem Code zuerst, sondern mit den *Anforderungen*.

## Schritt 1: Anforderungen klären

Bevor eine Zeile Code entsteht, schreibt man auf, was das Gerät können *muss* --- knapp und prüfbar:

- Misst alle 60\,s die Temperatur (Bereich $-20$ bis $+80$\,°C, Auflösung 0{,}5\,°C).
- Schreibt jeden Messwert mit Zeitstempel als Textzeile in eine CSV-Datei auf SD-Karte.
- Läuft mindestens 30 Tage aus einer Batterie.
- Übersteht einen Stromausfall ohne Datenverlust der bereits geschriebenen Werte.

Jede dieser Zeilen zieht eine technische Folge nach sich --- das ist der Sinn des Aufschreibens.

## Schritt 2: Die Bausteine wählen

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=8mm]
  \tikzstyle{bx}=[draw, rounded corners, align=center, minimum width=20mm, minimum height=9mm, fill=codeBg]
  \node[bx] (sensor) {Temp-Sensor\\(I\textsuperscript{2}C)};
  \node[bx, right=14mm of sensor] (pic) {PIC\\+ RTC};
  \node[bx, right=14mm of pic] (sd) {SD-Karte\\(SPI, FAT)};
  \draw[->, pickyGray] (sensor) -- node[above, font=\scriptsize]{I\textsuperscript{2}C} (pic);
  \draw[->, pickyGray] (pic) -- node[above, font=\scriptsize]{SPI} (sd);
  \node[pickyGray, font=\scriptsize, align=center] at (pic.south) [below=1mm] {misst, zeitstempelt,\\schreibt, schläft};
\end{tikzpicture}
\caption{Die Architektur des Datenloggers: I\textsuperscript{2}C-Sensor hinein, SPI-SD-Karte hinaus, dazwischen der PIC mit Echtzeituhr.}
\end{figure}

Aus den Anforderungen folgt die Wahl: ein I²C-Temperatursensor (Kapitel 58), eine SD-Karte über SPI
mit FatFs (Kapitel 85), eine Echtzeituhr für den Zeitstempel (Kapitel 77) und --- wegen der 30 Tage
Batterie --- ein Takt- und Schlafkonzept (Kapitel 55). Der rote Faden der 30-Tage-Anforderung zieht
sich bis in die Stromrechnung.

## Schritt 3: Das Zeit- und Schlafkonzept

Dauerhaft wach zöge der PIC zu viel Strom. Die Lösung ist ein *Weck-Mess-Schlaf*-Zyklus: Die
Echtzeituhr (oder ein Weckalarm-Timer) weckt den PIC einmal pro Minute; er misst, schreibt, legt
sich wieder schlafen. 59 von 60 Sekunden schläft das Gerät im tiefsten Sparmodus.

```c
/* Hauptzyklus des Loggers (vereinfacht) */
for (;;) {
    rtc_wecke_in_60s();            /* Alarm für die nächste Minute setzen */
    float t = sensor_lies_temp();  /* I2C-Messung */
    uint32_t zeit = rtc_zeit();    /* Zeitstempel von der RTC */
    sd_schreibe_zeile(zeit, t);    /* als CSV-Zeile anhängen + flush */
    schlafe_bis_alarm();           /* tiefer Schlaf bis zum RTC-Weckruf */
}
```

Die eine Schleife bildet die ganze Logik ab: wecken, messen, stempeln, schreiben, schlafen. Alles
Schwierige steckt in den vier Funktionen, und jede davon haben wir in einem eigenen Kapitel gebaut.

\begin{hinweis}[Schreiben heißt auch flushen]
SD-Karten über FatFs puffern geschriebene Daten, bis ein Block voll ist --- fällt der Strom vorher,
sind die letzten Zeilen \emph{weg}. Die Anforderung ,,übersteht Stromausfall`` zwingt uns, nach
jeder geschriebenen Zeile ein \texttt{f\_sync()} (Flush) zu rufen, das den Puffer wirklich auf die
Karte zwingt. Das kostet etwas Zeit und Schreibzyklen, erfüllt aber die Anforderung. Man sieht: Eine
einzige Anforderungszeile (,,ohne Datenverlust``) bestimmt eine konkrete Codezeile. Genau deshalb
schreibt man Anforderungen \emph{zuerst} auf.
\end{hinweis}

## Schritt 4: Testen, bevor man vertraut

Ein Logger, der still Falsches schreibt, ist schlimmer als keiner. Darum prüft man vor dem Einsatz:
die Messwerte gegen ein Referenzthermometer (Kalibrierung, Kapitel 83); das Zeitverhalten (schreibt
er wirklich alle 60\,s?); den Stromverbrauch im Schlaf (hält die Batterie 30 Tage?); und den
Stromausfall-Fall (Karte mittendrin ziehen --- sind alle bis dahin geschriebenen Zeilen heil?). Jede
Anforderung bekommt ihren Test.

\begin{aufgabe}[Die Batterie reicht nicht]
Im Test hält die Batterie nur 8 statt 30 Tage. Messung: Der PIC zieht im ,,Schlaf`` fast so viel
Strom wie wach. Nennen Sie die zwei wahrscheinlichsten Firmware-Ursachen und je eine Prüfung.
\end{aufgabe}

\begin{loesung}
\textbf{Ursache 1: Das Gerät schläft gar nicht richtig.} Vielleicht ruft der Code den Schlafbefehl
nie (eine Warteschleife ,,davor`` blockiert) oder der gewählte Schlafmodus ist der falsche (ein
,,idle``, in dem der Takt weiterläuft, statt des tiefen Schlafs). \emph{Prüfung:} den Stromverbrauch
mit dem Amperemeter im Schlafzustand messen und mit dem Datenblattwert des tiefsten Schlafmodus
vergleichen; mit dem Oszilloskop/Debugger prüfen, ob die CPU wirklich anhält (Kapitel 89b, 55).
\textbf{Ursache 2: Ein Verbraucher bleibt an.} Sensor, SD-Karte oder ein Pull-up ziehen im Schlaf
weiter Strom, weil die Firmware sie vor dem Schlafen nicht abschaltet / in den Ruhezustand versetzt,
oder ein als Eingang ,,schwebender`` Pin zieht Querstrom. \emph{Prüfung:} die Versorgung der
Peripherie einzeln trennen und messen, welcher Baustein den Strom zieht; im Code sicherstellen, dass
vor \texttt{schlafe\_bis\_alarm()} der Sensor in den Standby geht, die SD-Karte deaktiviert und alle
Pins definiert (kein schwebender Eingang) sind. Die Lehre: ,,Schlaf`` ist nicht automatisch sparsam
--- er ist nur so sparsam, wie die Firmware \emph{alles} Unnötige vorher abschaltet (Kapitel 55). Die
30-Tage-Anforderung ist am Ende eine Summe vieler kleiner Ströme, und jeder zählt.
\end{loesung}

Der Datenlogger zeigt das Zusammenspiel von Sensor, Speicher, Zeit und Sparsamkeit. Das nächste
Projekt stellt die Echtzeit in den Mittelpunkt: eine geregelte Motorsteuerung.
