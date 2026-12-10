# Anhang H: Formeln und Umrechnungen für den Alltag

Dieser Anhang sammelt die Rechnungen, die in der Firmware-Praxis immer wiederkehren --- Takt und
Zeit, Baudraten, ADC und Spannung, Timer, Strom und Energie. Jede Formel ist im angegebenen Kapitel
hergeleitet; hier stehen sie griffbereit zum Nachschlagen.

## Takt und Zeit

Jede Zeit im Programm hängt an der Taktfrequenz $F_{\mathrm{CPU}}$ (Kapitel 20, 69):

$$T_{\mathrm{Takt}} = \frac{1}{F_{\mathrm{CPU}}}, \qquad F_{\mathrm{CPU}} = \frac{1}{T_{\mathrm{Takt}}}$$

Bei $F_{\mathrm{CPU}} = 8\,\mathrm{MHz}$ dauert ein Takt $0{,}125\,\mu\mathrm{s}$. Bei vielen PICs ist
der Befehlszyklus $F_{\mathrm{CPU}}/4$. Faustzahlen:

```
  1 MHz  -> 1 us pro Takt        16 MHz -> 62,5 ns
  8 MHz  -> 125 ns               48 MHz -> ~20,8 ns
```

## Baudrate (UART)

Der Teilerwert für eine Wunsch-Baudrate (einfacher Modus, Kapitel 56):

$$\mathrm{BRG} = \frac{F_{\mathrm{CPU}}}{16 \cdot \mathrm{baud}} - 1$$

Die *reale* Baudrate aus dem (ganzzahlig gerundeten) BRG und der *Fehler*:

$$\mathrm{baud}_{\mathrm{real}} = \frac{F_{\mathrm{CPU}}}{16 \cdot (\mathrm{BRG}+1)}, \qquad
\mathrm{Fehler} = \frac{\mathrm{baud}_{\mathrm{real}} - \mathrm{baud}}{\mathrm{baud}}$$

Der Betrag des Fehlers sollte unter etwa 2\,\% bleiben (Kapitel 56). Krumme Quarze wie
$3{,}6864\,\mathrm{MHz}$ treffen gängige Baudraten mit null Fehler.

## ADC und Spannung

Ein ADC mit $n$ Bit und Referenzspannung $U_{\mathrm{ref}}$ (Kapitel 24, 80):

$$1\,\mathrm{LSB} = \frac{U_{\mathrm{ref}}}{2^n}, \qquad
U = \mathrm{roh} \cdot \frac{U_{\mathrm{ref}}}{2^n}, \qquad
\mathrm{roh} = U \cdot \frac{2^n}{U_{\mathrm{ref}}}$$

Beispiel: $n = 10$, $U_{\mathrm{ref}} = 5\,\mathrm{V}$ ergibt $1\,\mathrm{LSB} = 5/1024 \approx
4{,}88\,\mathrm{mV}$. Mitteln von $N$ Messungen senkt das zufällige Rauschen um $\sqrt{N}$
(Oversampling, Kapitel 80).

## Timer

Für ein Zeitintervall $t$ bei Timer-Eingangstakt $f_{\mathrm{t}}$ und Vorteiler $p$ (Kapitel 21):

$$\mathrm{Schritte} = \frac{f_{\mathrm{t}}}{p} \cdot t, \qquad
\mathrm{Nachladewert} = 2^{b} - \mathrm{Schritte}$$

wobei $b$ die Bitbreite des Timers ist (z.\,B.\ 16). Passen die Schritte nicht in $2^b$, wählt man
einen größeren Vorteiler $p$ --- auf Kosten der Feinauflösung.

## Spannungsteiler und Vorwiderstand

Ein Spannungsteiler aus $R_1$ (oben) und $R_2$ (unten, Kapitel 81):

$$U_{\mathrm{aus}} = U_{\mathrm{ein}} \cdot \frac{R_2}{R_1 + R_2}$$

Der Vorwiderstand einer LED mit Flussspannung $U_{\mathrm{LED}}$ und Wunschstrom $I$ (Kapitel 86):

$$R = \frac{U_{\mathrm{Versorgung}} - U_{\mathrm{LED}}}{I}$$

Beispiel: $(5 - 2)\,\mathrm{V} / 0{,}01\,\mathrm{A} = 300\,\Omega$ für 10\,mA.

## PWM

Tastverhältnis (*duty cycle*) und mittlere Spannung eines PWM-Signals (Kapitel 25):

$$\mathrm{Duty} = \frac{t_{\mathrm{an}}}{T_{\mathrm{Periode}}}, \qquad
U_{\mathrm{mittel}} = \mathrm{Duty} \cdot U_{\mathrm{Versorgung}}$$

## RC-Glied: Zeitkonstante und Einschwingen

Ein Widerstand $R$ mit einem Kondensator $C$ bildet ein *RC-Glied* --- die Grundlage jedes
Tiefpassfilters (gefiltertes PWM, Kapitel 25) und jeder Entprell-Verzögerung. Die *Zeitkonstante*:

$$\tau = R \cdot C$$

Nach $\tau$ ist der Kondensator auf rund 63\,\% des Endwerts geladen, nach $5\tau$ praktisch
vollständig ($> 99\,\%$). Die Spannung beim Laden über der Zeit:

$$U(t) = U_{\mathrm{end}} \cdot \left(1 - e^{-t/\tau}\right)$$

Beispiel: $R = 10\,\mathrm{k}\Omega$, $C = 1\,\mu\mathrm{F}$ ergibt
$\tau = 10^4 \cdot 10^{-6} = 0{,}01\,\mathrm{s} = 10\,\mathrm{ms}$; nach rund 50\,ms ($5\tau$) ist der
Wert stabil. Für ein gefiltertes PWM wählt man $\tau$ deutlich *größer* als die PWM-Periode, damit die
Welligkeit klein bleibt --- aber nicht so groß, dass das Signal träge wird (ein Abwägen, Kapitel 25).

## Grenzfrequenz des Tiefpasses

Die $-3$-dB-Grenzfrequenz eines RC-Tiefpasses --- oberhalb davon dämpft er (Kapitel 81):

$$f_{\mathrm{g}} = \frac{1}{2\pi R C}$$

Mit $R = 10\,\mathrm{k}\Omega$, $C = 1\,\mu\mathrm{F}$: $f_{\mathrm{g}} = 1/(2\pi \cdot 10^4 \cdot
10^{-6}) \approx 16\,\mathrm{Hz}$. Signalanteile darüber werden zunehmend geglättet --- so dimensioniert
man ein Filter gegen Rauschen oder für ein PWM-geglättetes Analogsignal.

## Strom und Energie (Batterielaufzeit)

Durchschnittsstrom aus Wach- und Schlafphasen (Kapitel 55, 89g):

$$I_{\varnothing} = I_{\mathrm{wach}} \cdot \frac{t_{\mathrm{wach}}}{T} + I_{\mathrm{schlaf}} \cdot
\frac{T - t_{\mathrm{wach}}}{T}$$

Laufzeit aus Batteriekapazität $Q$ (in mAh) und Durchschnittsstrom:

$$t_{\mathrm{Laufzeit}} = \frac{Q}{I_{\varnothing}}$$

Beispiel: $Q = 220\,\mathrm{mAh}$, $I_{\varnothing} = 8{,}2\,\mu\mathrm{A}$ ergibt
$220\,000\,\mu\mathrm{Ah} / 8{,}2\,\mu\mathrm{A} \approx 26\,800\,\mathrm{h} \approx 3\,\mathrm{Jahre}$.
Immer mit Reserve rechnen --- die reale Zelle gibt weniger her als das Datenblatt (Kapitel 89g).

\begin{hinweis}[Einheiten konsequent führen]
Der häufigste Rechenfehler in der Firmware ist kein falscher Term, sondern eine verrutschte
\emph{Einheit} --- Millisekunden gegen Sekunden, Mikroampere gegen Milliampere, Hertz gegen
Kilohertz. Führen Sie die Einheiten durch die ganze Rechnung mit und kürzen Sie sie wie Zahlen; wenn
am Ende die erwartete Einheit herauskommt (Volt, Sekunden, Ohm), stimmt meist auch der Term. Eine
Rechnung, deren Einheiten nicht aufgehen, ist \emph{immer} falsch, egal wie plausibel die Zahl
aussieht.
\end{hinweis}
