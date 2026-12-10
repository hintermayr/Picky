# 89o Renewing Firmware From Afar --- Safely

\epigraph{“An update that goes wrong turns a device into a paperweight. An update that is tampered with turns it into a weapon.”}{--- Mammut}

Devices in the field at some point need new firmware --- to fix a bug, to retrofit a function. If the
device stands at the customer's or even on a mast out in the field, this must happen *from
afar* (*over the air*, OTA, or over a line). That is the riskiest procedure of
all: if something goes wrong, the device is unreachably broken; if the procedure is tampered with,
foreign firmware suddenly runs. This final chapter brings together the threads of the whole book ---
bootloader, CRC, cryptography, safe states --- into a responsible update.

## Two dangers, two protective measures

A remote update must be armed against *two* fundamentally different dangers:

\begin{figure}[H]
\centering
\begin{tikzpicture}[font=\sffamily\scriptsize, node distance=6mm]
  \tikzstyle{g}=[draw, rounded corners, align=center, minimum width=34mm, minimum height=11mm, fill=codeBg]
  \node[g] (abbruch) {\textbf{Interruption}\\(power lost midway)};
  \node[g, right=14mm of abbruch] (angriff) {\textbf{Tampering}\\(foreign firmware)};
  \node[below=4mm of abbruch, align=center, font=\scriptsize, text=pickyAccentD] {→ A/B + fallback};
  \node[below=4mm of angriff, align=center, font=\scriptsize, text=pickyAccentD] {→ verify signature};
\end{tikzpicture}
\caption{The two dangers of every remote update and their remedies: against the interruption a fallback mechanism, against tampering the signature check.}
\end{figure}

**Danger 1 --- the interruption.** If, in the middle of writing, the power fails or the connection drops,
a *half* firmware stands in the memory. If the device starts with it, it is dead and unreachable
(*bricked*). **Danger 2 --- tampering.** If someone can inject their own firmware,
they take over the device completely. Both dangers each demand their own, non-negotiable
protective measure.

## Protection against the interruption: A/B and fallback

The proven solution is the *A/B method* (or *dual-bank*): the device has room for *two*
firmware images. The new firmware is written into the *inactive* bank, *while* the old one
keeps running. Only when the new image is *completely* written and its CRC *checked*
(Chapter 70, 71) does the device switch to the new bank at the next start. If something goes wrong during writing
, the *old* bank remains untouched and the device remains functional --- it simply falls
back on it.

\begin{hinweis}[The order rescues the device]
The A/B method only works with a \emph{strict order}: first write the inactive bank \emph{completely}
, then check its CRC over the \emph{written} memory, then check the signature
(see below), and \emph{very last} --- in a single, atomic step --- set the
“active bank” pointer. Any interruption \emph{before} this last step leaves the old bank
active; the device starts as before and the update is simply repeated. This is the same
“write → check → declare valid last” discipline as with the bootloader (Chapter 70) ---
here it decides over the life and death of the device.
\end{hinweis}

## Protection against tampering: signatures

Against injected firmware only *cryptography* helps. The manufacturer *signs* each
firmware image with a *secret* key; the device carries the matching *public*
key and *checks* the signature before switching. Only firmware that was signed with the real
manufacturer key is accepted --- an attacker without the secret key
cannot produce a valid image.

Important is the difference from the CRC: a *CRC* protects against *random* transmission errors, but
*not* against tampering --- an attacker simply computes the CRC of his forged firmware along with it
. A *signature* protects against tampering, because it requires the secret key. A
safe update needs *both*: CRC against chance, signature against intent (Chapter 71, 89d).

\begin{aufgabe}[Checking the update concept]
A colleague proposes: “We load the new firmware into the device over Modbus, thereby overwrite
directly the running firmware, and check a CRC at the end. That is enough.” Name the two
serious flaws of this proposal and how to fix them.
\end{aufgabe}

\begin{loesung}
\textbf{Flaw 1: It overwrites the running firmware directly.} If, in the middle of writing, the power
fails or the connection drops, the device's only firmware is half overwritten --- the device
is \emph{dead and unreachable}, without a way back. \emph{Fix:} the \textbf{A/B method} --- write the
new firmware into an \emph{inactive} bank while the old one runs, and switch to the new bank only after
a complete, checked transmission. On any interruption the old
bank stays active and the device lives. \textbf{Flaw 2: A CRC is \emph{no} protection against
tampering.} The CRC catches only \emph{random} transmission errors; an attacker who injects his own
firmware simply computes the matching CRC along with it --- the device would accept the foreign firmware as
“valid” and execute it, the attacker would have taken it over. \emph{Fix:} a
\textbf{cryptographic signature} --- the manufacturer signs the image with his secret
key, the device checks the signature with the public key and accepts only genuinely
signed firmware. \textbf{Together:} The device writes the new firmware into the inactive bank,
checks \emph{CRC} (transmitted error-free?) \emph{and signature} (from the real manufacturer?), and switches
only then. CRC against chance, signature against intent, A/B against the interruption --- only all three together
make a remote update responsible. The proposal “overwrite and CRC” would be a
double risk in the field: bricked devices \emph{and} an open door for attackers.
\end{loesung}

With that the arc that began with the first blinking LED closes: from a single
switched bit to a device that safely renews itself from afar. In between lay
the whole art of embedded C programming --- the language, the registers, the interfaces,
the families, the craft, the tools, the product. What remains is to do it. The appendices
accompany you in that as a reference work. Much joy in every firmware that you will write.

\begin{flushright}
--- Mammut
\end{flushright}
