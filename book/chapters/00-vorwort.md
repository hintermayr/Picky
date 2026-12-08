# Vorwort {.unnumbered}

\epigraph{„Ein Programm ist ein Brief, den ein Mensch an eine Maschine schreibt --- und den andere Menschen lesen müssen.“}{--- Mammut}

Es gibt zwei Arten, dieses Buch zu lesen. Die erste: Sie schlagen das Kapitel
auf, das Sie gerade brauchen, lesen die Register-Tabelle, kopieren den
Beispielcode und kehren an Ihre Werkbank zurück. Das ist in Ordnung. Dieses Buch
ist auch ein Nachschlagewerk, und es wird Ihnen auf diese Weise treu dienen.

Die zweite Art ist mir lieber. Lesen Sie es von vorne. Nicht, weil die Reihenfolge
ein Gesetz wäre, sondern weil dieses Buch eine Geschichte erzählt --- die
Geschichte einer Sprache, die in einem Hinterzimmer der Bell Labs geboren wurde,
um ein Betriebssystem zu schreiben, und die ein halbes Jahrhundert später in einem
Chip von der Größe eines Fingernagels eine Leuchtdiode blinken lässt. Zwischen
diesen beiden Punkten liegt alles, was Sie wissen müssen, um ein guter
Firmware-Entwickler zu werden. Und es liegt, wie jede gute Geschichte, nicht in
loser Reihung einzelner Fakten vor Ihnen, sondern als ein Weg, der von einem Ort
zum nächsten führt.

## Wer ist Mammut?

Mammut bin ich --- oder genauer: Mammut ist die Stimme, die Sie durch dieses Buch
führt. Ein alter Ingenieur, der zu viele Nächte mit einem Oszilloskop und einer
Tasse kalt gewordenen Kaffees verbracht hat, um noch zu glauben, dass
Mikrocontroller kompliziert *sein müssen*. Sie sind es nicht. Sie sind nur
geduldig: Sie tun exakt das, was in ihren Registern steht --- nicht mehr, nicht
weniger, und niemals das, was Sie gemeint haben. Die ganze Kunst besteht darin,
das zu meinen, was man schreibt.

Ich werde Sie siezen, denn wir kennen uns noch nicht gut genug fürs Du. Aber ich
verspreche Ihnen: Am Ende dieses Buches werden wir uns gut genug kennen.

## Was Sie mitbringen sollten

Wenig. Sie sollten einen Computer bedienen können und keine Angst vor einer
Kommandozeile haben. Erfahrung mit einer Programmiersprache --- irgendeiner ---
hilft, ist aber keine Bedingung; die Teile über C beginnen bei null. Löterfahrung
brauchen Sie nicht, denn wir werden fast alles zuerst im Simulator zum Leben
erwecken, bevor wir echtes Silizium anfassen.

## Was Sie am Ende können werden

Sie werden C nicht nur schreiben, sondern *verstehen*, warum es so aussieht, wie es
aussieht --- und was jede Zeile die Maschine tatsächlich kostet. Sie werden die
fünf großen PIC-Familien unterscheiden können, von den winzigen 8-Bit-Baseline-
Teilen bis zum 32-Bit-PIC32 mit seinem MIPS-Kern. Sie werden GPIO, Timer, UART,
ADC, PWM, SPI und I²C nicht als Buchstabensuppe sehen, sondern als alte Bekannte.
Und Sie werden Firmware schreiben, die nicht nur funktioniert, sondern die ein
anderer Mensch --- vielleicht Sie selbst in zwei Jahren --- noch lesen und
reparieren kann.

## Das Werkzeug: Picky

Die Beispiele dieses Buches bauen auf *Picky* auf, einer schlanken Entwicklungs-
umgebung für PIC-Mikrocontroller, die freie und offizielle Werkzeuge unter einem
Dach versammelt und eine portable Hardware-Abstraktion (die *HAL*) mitbringt.
Jedes Codebeispiel in diesem Buch lässt sich mit Picky übersetzen, simulieren und
auf echte Hardware bringen. Sie können aber jeder Zeile auch mit nacktem Compiler
und Texteditor folgen --- Picky nimmt Ihnen Arbeit ab, es versteckt nichts.

\begin{hinweis}[So lesen Sie den Code]
Codezeilen sind nummeriert und in einem farbigen Rahmen gesetzt. Wenn im Text von
einem Register wie \lstinline|TRISB| oder einer Funktion wie
\lstinline|hal_delay_ms()| die Rede ist, erscheint der Bezeichner in
Schreibmaschinenschrift. \textbf{Werkstatt}-Kästen laden Sie zu einer
eigenständigen Übung ein; \textbf{Hinweis}-Kästen fassen zusammen, woran man
später gern denkt --- oft, weil ich es einst vergessen habe.
\end{hinweis}

Blättern Sie um. Es ist Nacht in einem kleinen Labor, und gleich wird eine Leuchtdiode
zum ersten Mal aufleuchten.

*--- Mammut*
