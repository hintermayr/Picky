# 4 Warum C auf kleinen Maschinen regiert

\epigraph{„C ist tragbare Assemblersprache --- und das ist ein Kompliment.“}{--- ein Embedded-Veteran}

Es ist eine der erstaunlichsten Tatsachen der Informatik: Eine Sprache, entworfen
1972 für einen Minicomputer von der Größe eines Kühlschranks, ist ein halbes
Jahrhundert später noch immer die erste Wahl, um einen Chip zu programmieren, der
kleiner ist als der Daumennagel ihres Erfinders. Während ringsum Sprachen kamen
und gingen --- Pascal, Perl, Ruby, Dutzende mehr ---, blieb C das Werkzeug der
eingebetteten Welt. Nicht aus Trägheit, wie Kritiker gern behaupten, sondern aus
guten, handfesten Gründen. Diesen Gründen wollen wir in diesem Kapitel nachgehen,
denn wer versteht, *warum* C hier regiert, programmiert mit ihm klüger.

## Die Rechnung der kleinen Maschine

Erinnern Sie sich an die Zahlen aus dem letzten Kapitel. Ein kleiner PIC hat
vielleicht 256 Byte RAM und 2 Kilobyte Flash. Das ist kein Tippfehler. Zum
Vergleich: Dieser Satz, als Text, belegt mehr Speicher, als manchem PIC an RAM
zur Verfügung steht. In einer solchen Welt ist jede Sprache, die „im Hintergrund“
großzügig Speicher verteilt, von vornherein disqualifiziert.

Moderne Hochsprachen leben von Bequemlichkeit, und Bequemlichkeit kostet. Ein
*Garbage Collector*, der vergessenen Speicher einsammelt, braucht Platz und läuft
zu unvorhersehbaren Zeiten --- auf einem Chip, der einen Motor im Mikrosekundentakt
steuern soll, ist eine unvorhersehbare Denkpause lebensgefährlich. Eine
*Laufzeitumgebung*, die Objekte, Ausnahmen und dynamische Typen verwaltet, wiegt
oft mehr als der gesamte Speicher eines PIC. All das sind großartige
Errungenschaften --- auf einer Maschine, die Megabyte übrig hat. Auf unserer
Maschine sind sie undenkbar.

C dagegen verlangt nichts dergleichen. Es hat keine verborgene Laufzeit, keinen
Einsammler, keine Buchhaltung hinter Ihrem Rücken. Was Sie schreiben, ist (fast)
alles, was läuft. Ein C-Programm für einen PIC kann *ganz ohne Betriebssystem*
auskommen; es *ist* das einzige Programm auf der Maschine, von der ersten bis zur
letzten Instruktion. Diese Genügsamkeit ist der erste und wichtigste Grund für
Cs Herrschaft im Kleinen.

\begin{hinweis}[Was „bare metal“ bedeutet]
Firmware auf einem PIC läuft \emph{bare metal} --- auf dem nackten Metall, ohne
Betriebssystem darunter. Es gibt keinen Kernel, der Speicher verwaltet, keine
Shell, keine Prozesse. Ihr \texttt{main()} ist der Herr im Haus. Das ist eine
ungeheure Macht und eine ebensolche Verantwortung: Niemand fängt Ihre Fehler ab.
C ist für genau diese Welt gebaut --- es setzt kein System unter sich voraus.
\end{hinweis}

## C lügt nicht über die Kosten

Im Prolog fiel der Satz: *C lügt nicht über die Kosten.* Jetzt können wir ihn
einlösen. In C gibt es eine ungewöhnlich enge, fast durchsichtige Beziehung
zwischen dem, was Sie schreiben, und dem, was die Maschine tut. Schreiben Sie
`a + b`, so addiert die Maschine zwei Zahlen --- ein, vielleicht zwei
Instruktionen. Schreiben Sie `array[i]`, so rechnet sie eine Adresse aus und liest
eine Speicherzelle. Es gibt keine verborgenen Methodenaufrufe, keine
Benachrichtigungen an einen Beobachter, keine heimliche Speicherreservierung. Was
dasteht, geschieht --- und nur das.

Diese Durchsichtigkeit hat einen Namen: C ist eine *systemnahe* Sprache. Sie
sitzt gerade so weit über dem Assembler, dass man nicht mehr für jeden
Prozessortyp neu schreiben muss, aber so nah an ihm, dass man jederzeit ahnt,
welche Maschinenbefehle entstehen. Ein erfahrener Entwickler liest ein Stück C
und *sieht* ungefähr das Assembler-Resultat vor sich. Genau diese Vorhersagbarkeit
braucht man, wenn ein Timing auf die Mikrosekunde stimmen muss oder wenn in 256
Byte RAM kein einziges überflüssig sein darf.

Betrachten wir ein winziges Beispiel. Diese Funktion setzt ein einzelnes Bit in
einem Register:

```c
void led_an(void)
{
    LATB |= (1 << 0);     /* Bit 0 von LATB setzen, Rest unberührt */
}
```

Ein PIC-Compiler übersetzt das oft in eine *einzige* Maschineninstruktion ---
einen „bit set“-Befehl, den die CPU in einem Takt ausführt. Eine Zeile C, ein
Takt Silizium. Enger kann die Beziehung zwischen Absicht und Ausführung kaum
sein. Wir werden in Kapitel 9 genau zusehen, wie aus C solche Instruktionen
werden; hier genügt die Erkenntnis, dass es überhaupt so nah beieinander liegt.

\begin{hinweis}[Null-Kosten als Versprechen]
C folgt, wo es nur geht, dem Grundsatz: Was du nicht benutzt, kostet dich nichts.
Es gibt keine Funktion, die im Hintergrund mitläuft und Rechenzeit frisst, nur
weil sie existiert. Jede Instruktion, die ausgeführt wird, haben \emph{Sie}
veranlasst. Auf einer Maschine, die mit jedem Takt und jedem Byte haushalten
muss, ist dieses Versprechen Gold wert.
\end{hinweis}

## Nähe zur Hardware: Bits, Bytes und Register

Der dritte Grund ist womöglich der entscheidende: C wurde geschaffen, um *über
Hardware zu sprechen*, und es hat dafür die passenden Worte. Im letzten Kapitel
haben wir gesehen, dass Programmieren eines Mikrocontrollers heißt, Zahlen in
Register zu schreiben. C bringt dafür genau die Werkzeuge mit, die man braucht:

- **Bitoperationen.** Mit `|`, `&`, `^`, `~`, `<<` und `>>` setzt, löscht, kippt
  und verschiebt man einzelne Bits --- die Grundhandgriffe jeder Registerarbeit.
- **Feste Breiten.** Mit Typen wie `uint8_t` oder `uint16_t` sagt man exakt, wie
  breit eine Zahl ist --- unverzichtbar, wenn ein Register genau acht Bit hat.
- **Zeiger auf Adressen.** Ein C-Zeiger kann auf eine *bestimmte Speicheradresse*
  deuten --- etwa auf die Adresse eines Registers. Damit lässt sich Hardware
  ansprechen, als wäre sie eine ganz gewöhnliche Variable.
- **`volatile`.** Ein Schlüsselwort, das dem Compiler sagt: „Diese Zelle kann sich
  jederzeit von außen ändern --- lies sie wirklich jedes Mal.“ Ohne `volatile`
  gäbe es keine verlässliche Registerarbeit; wir widmen ihm ein eigenes Kapitel.

Keine dieser Fähigkeiten ist Zufall. C ist für die Systemprogrammierung
entworfen, und die kleine Maschine ist Systemprogrammierung in Reinkultur. Wo
andere Sprachen die Hardware hinter Abstraktionen verstecken, reicht C sie Ihnen
offen auf der Hand. Das kann unbequem sein --- aber es ist genau das, was die
Registerwelt verlangt.

\begin{werkstatt}[Dieselbe Idee, drei Schreibweisen]
Ein Bit in einem Register zu setzen, kann man in C auf mehrere Arten ausdrücken.
Alle drei tun dasselbe; betrachten Sie, wie C Ihnen die Wahl lässt, wie nah an
der Hardware Sie schreiben wollen:

\begin{verbatim}
LATB = LATB | 0x01;     /* explizit: Oder-Verknüpfung, Zuweisung  */
LATB |= 0x01;           /* kürzer: zusammengezogene Zuweisung      */
LATBbits.LATB0 = 1;     /* lesbar: benanntes Bit über ein struct   */
\end{verbatim}

Die dritte Form nutzt ein Bitfeld-\texttt{struct}, das die Hersteller-Header
bereitstellen --- lesbar, aber an die Familie gebunden. Die erste und zweite sind
roh und überall gleich. Keine ist „richtiger“ als die andere; C überlässt Ihnen
die Entscheidung zwischen Lesbarkeit und Rohheit. Genau diese Freiheit macht die
Sprache zum Werkzeug und nicht zum Vormund.
\end{werkstatt}

## Portabilität: einmal denken, viele Chips

Es gibt einen vierten Grund, und er ist der heimliche Held dieses ganzen Buches.
Assembler ist an einen Prozessortyp gefesselt; ein Programm für den PIC16 ist für
den PIC32 wertloser Text. C dagegen ist *portabel*: Dieselbe Logik --- eine
Schleife, eine Zustandsmaschine, ein Entprellalgorithmus --- lässt sich mit
minimalen Anpassungen über ganze Familien hinweg verwenden.

„Minimale Anpassungen“ ist dabei das ehrliche Wort, nicht „keine“. Die Register
heißen anders, die Breiten unterscheiden sich, die Compiler haben Eigenheiten.
Aber der *Kern* --- Ihre Idee, Ihr Algorithmus --- bleibt. Und genau an dieser
Nahtstelle setzt die *Hardware-Abstraktionsschicht* an, die Picky-HAL, die uns
durch das Buch begleitet. Sie schreibt die familienspezifischen Register einmal
auf und bietet darüber einheitliche Funktionen an, sodass

```c
HAL_PIN_OUTPUT(B, 0);
HAL_PIN_TOGGLE(B, 0);
```

auf einem PIC16, einem dsPIC und einem PIC32 denselben Sinn hat --- obwohl darunter
drei verschiedene Register beschrieben werden. C macht diese Abstraktion erst
möglich: Seine Mischung aus Hardware-Nähe (um die Register zu bedienen) und
Portabilität (um darüber eine einheitliche Fassade zu legen) ist genau die
Eigenschaft, die eine HAL braucht. In einer Hochsprache wäre die Fassade leicht,
aber die Register unerreichbar; in Assembler wären die Register erreichbar, aber
die Fassade unmöglich. C steht genau in der Mitte.

## Warum C --- und nicht C++ oder C#?

Hier hakt der neugierige Leser ein: *Es gibt doch modernere Sprachen aus derselben
Familie --- C++ und C\#. Warum nicht die?* Die Frage ist berechtigt, denn beide tragen
das C im Namen. Doch der Schein trügt, und die Antwort erzählt viel über das Wesen der
kleinen Maschine.

**C\# scheidet schnell aus.** Es wurde für eine völlig andere Welt entworfen: für die
.NET-Laufzeit, die mit einem *Garbage Collector*, einem Just-in-Time-Compiler und einer
üppigen Klassenbibliothek daherkommt. C\#-Code läuft nicht direkt auf der CPU, sondern
auf einer virtuellen Maschine, die erst einmal selbst Megabytes an Speicher und einen
ausgewachsenen Prozessor verlangt. Auf einem Chip mit 256 Byte RAM ist das so
undenkbar wie ein Konzertflügel in einer Streichholzschachtel. C\# ist eine
hervorragende Sprache --- für Server, Desktop-Programme und Telefone, nicht für den
PIC.

**C++ liegt viel näher.** Es übersetzt wie C direkt in Maschinencode, braucht keine
Laufzeit-VM und folgt demselben Grundsatz „Was du nicht benutzt, kostet dich nichts“.
Tatsächlich wird C++ auf den größeren Mikrocontrollern durchaus verwendet, und man kann
sehr sparsame Firmware darin schreiben. Warum dann nicht gleich C++?

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\footnotesize, node distance=4mm,
  lvl/.style={draw, line width=0.8pt, rounded corners=2pt, minimum width=30mm,
              minimum height=9mm, align=center},
  cs/.style={lvl, draw=pickyGray, fill=pickyGray!12},
  cpp/.style={lvl, draw=pickyAccent, fill=codeBg},
  cc/.style={lvl, draw=pickyAccentD, fill=pickyAccent!14},
  lbl/.style={pickyGray, font=\sffamily\scriptsize}]
  \node[cs]  (cs)  {C\#\\{\scriptsize + .NET-Laufzeit, GC, JIT}};
  \node[cpp] (cpp) [below=of cs] {C++\\{\scriptsize Klassen, Templates, RAII}};
  \node[cc]  (cc)  [below=of cpp] {C\\{\scriptsize nackt, durchsichtig, klein}};
  \node[lbl, right=6mm of cs]  {am weitesten von der Maschine};
  \node[lbl, right=6mm of cc]  {am nächsten an der Maschine};
  \draw[-{Stealth[length=2mm]}, pickyGray] (cs.east) ++(0,-16mm) -- ++(0,-14mm)
        node[midway, right, lbl]{weniger Verborgenes};
\end{tikzpicture}
\caption{Drei Verwandte, drei Abstände zur Hardware: Je tiefer, desto durchsichtiger wird, was die Maschine wirklich tut.}
\end{figure}

Der Grund ist kein technischer Bann, sondern eine Abwägung, und sie hat drei Teile.

- **Durchsichtigkeit.** C++ bringt mächtige Bequemlichkeiten mit --- Konstruktoren und
  Destruktoren, Operatorüberladung, Templates, Ausnahmen, virtuelle Methoden. Jede
  davon kann im Verborgenen Code erzeugen: Ein harmlos aussehendes `obj = other;` ruft
  vielleicht einen Kopierkonstruktor auf, eine Zeile verbirgt einen Aufruf über eine
  *vtable*. Genau diese Durchsichtigkeit, die C so wertvoll macht --- „was dasteht,
  geschieht, und nur das“ --- weicht in C++ auf. Auf einer Maschine, wo jedes Byte und
  jeder Takt zählt, ist das ein echter Verlust.
- **Gewicht und Werkzeuge.** Manche C++-Merkmale ziehen Laufzeit-Unterstützung nach
  sich: Ausnahmen (`try`/`catch`) und Laufzeit-Typinformation (RTTI) kosten
  Programmspeicher und werden auf kleinen Zielen darum meist ganz abgeschaltet. Dann
  aber schreibt man ein beschnittenes C++, dem gerade die Teile fehlen, für die man es
  gewählt hätte. Zudem ist der C-Compiler für jede noch so winzige PIC-Variante
  verfügbar und ausgereift; ein vollwertiger C++-Compiler nicht überall.
- **Einfachheit als Tugend.** Firmware lebt Jahrzehnte und wird von vielen Händen
  gepflegt. C ist klein genug, dass ein Mensch die *ganze* Sprache im Kopf behalten
  kann. C++ ist um ein Vielfaches größer; sein Sprachumfang allein ist ein eigenes
  Studium. Wo Zuverlässigkeit über Jahre zählt, ist eine Sprache, die wenig verbirgt
  und wenig überrascht, oft die klügere Wahl --- nicht trotz, sondern *wegen* ihrer
  Schlichtheit.

\begin{hinweis}[Nicht „schlechter“, sondern „woanders zu Hause“]
Das ist kein Urteil über den Wert von C++ oder C\#. Beide sind großartige Sprachen in
ihrem Revier --- C\# auf Servern und Desktops, C++ überall dort, wo große, komplexe
Programme von Abstraktion \emph{profitieren}, von Spiele-Engines bis zu Browsern, und
durchaus auf dickeren Mikrocontrollern. Der Punkt ist ein anderer: Auf der
\emph{kleinsten} Maschine zählt Durchsichtigkeit mehr als Komfort, und dort gewinnt das
schlichteste Werkzeug. Wer die kleine Maschine beherrscht, versteht hinterher auch die
großen Sprachen besser --- denn er weiß nun, was sie ihm abnehmen.
\end{hinweis}

Es gibt, der Vollständigkeit halber, jüngere Herausforderer --- Rust etwa, das
Hardware-Nähe mit strengen Sicherheitsgarantien verbindet und im Embedded-Bereich
wächst. Doch für die PIC-Welt, mit ihren tausend Varianten und ihren über Jahrzehnte
gereiften C-Compilern, bleibt C bis heute die Lingua franca. Darum ist es die Sprache
dieses Buches --- nicht aus Nostalgie, sondern weil sie für diese Maschine die richtige
ist.

## Der Preis der Macht

Es wäre unredlich, dieses Kapitel zu schließen, ohne den Preis zu nennen. Cs
Stärken sind zugleich seine Gefahren. Weil die Sprache Ihnen alles erlaubt,
erlaubt sie Ihnen auch alles Falsche. Ein Zeiger, der ins Leere deutet,
überschreibt stillschweigend fremden Speicher. Ein Feldindex, der über den Rand
läuft, liest Müll oder richtet Schaden an. Eine vergessene `volatile`-Angabe lässt
den Compiler einen Registerzugriff „wegoptimieren“, und das Programm verhält sich
unerklärlich. C fängt diese Fehler nicht ab; es setzt voraus, dass Sie wissen, was
Sie tun.

Das klingt bedrohlich, und es ist es auch --- aber es ist beherrschbar. Die
Kunst der defensiven Firmware, der wir ein ganzes späteres Kapitel widmen, besteht
genau darin, diese Schärfe zu zähmen, ohne die Macht aufzugeben. Gute
PIC-Entwickler sind nicht die, die nie einen Fehler machen, sondern die, die
wissen, *wo* C beißt, und ihre Finger entsprechend führen.

\begin{hinweis}[Die Abmachung mit C]
C behandelt Sie wie einen Erwachsenen. Es nimmt an, dass Sie wissen, was ein Byte
ist, wo Ihr Speicher endet und warum ein Register sich von selbst ändern kann. Im
Gegenzug verschweigt es Ihnen nichts und steht Ihnen nie im Weg. Diese Abmachung
ist der Kern der eingebetteten Programmierung --- und der Grund, warum dieses Buch
so viel Mühe darauf verwendet, Ihnen die Maschine wirklich zu zeigen.
\end{hinweis}

Damit haben wir das Fundament gelegt. Wir kennen die Sprache und ihre Herkunft
(Kapitel 2), wir kennen die Maschine (Kapitel 3), und wir wissen nun, warum
gerade diese Sprache auf dieser Maschine regiert. Es bleibt eine letzte Frage des
ersten Teils, bevor wir die Hände schmutzig machen: *Welche* Maschinen gibt es
eigentlich? Im nächsten Kapitel breiten wir die ganze PIC-Dynastie vor Ihnen aus
--- vom Acht-Bein-Winzling bis zum 32-Bit-Boliden --- und zeichnen die Landkarte,
auf der sich der Rest des Buches bewegt.
