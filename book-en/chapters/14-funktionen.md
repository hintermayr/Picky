# 14 Functions: Order in a Cramped Space

\epigraph{“A good name is the best documentation.”}{--- Mammut}

As soon as a program grows beyond a few lines, it needs order. For that, C offers
the *function*: a named piece of code that you write once and call as often as you
like. On the microcontroller, a special responsibility is added to this general
usefulness, for function calls cost space on the stack --- and that, like everything
here, is scarce.

## The anatomy of a function

A function has a return type, a name, a parameter list, and a body:

```c
uint16_t quadrat(uint8_t x)      /* return type  name (parameter) */
{
    return (uint16_t)x * x;      /* body: does something, yields a result */
}
```

The call then looks like this: `uint16_t y = quadrat(12);`. Read the signature
carefully: `quadrat` takes a `uint8_t` and returns a `uint16_t` --- wider, because
the square of an 8-bit number can reach up to 65,025 and would otherwise overflow.
The cast `(uint16_t)x` makes sure the multiplication itself already computes in
16 bits. That is exactly the width-care from Chapter 11, now in the context of a
call.

If a function returns nothing, its return type is `void`. If it takes no
parameters, you write `void` in the parentheses too --- `int main(void)`. That is no
ornament: in C, empty parentheses mean something different (any parameters at all)
than `(void)` (expressly none).

## Why one breaks code into functions

Functions achieve three things, and each of them is worth gold on the
microcontroller:

- **Readability.** A call `entpralle_taste()` says *what* happens; the twenty lines
  behind it say *how*. Whoever wants to understand the flow reads the names;
  whoever needs the detail descends into it.
- **Reuse.** The same logic in three places? Written once as a function, called
  three times --- and a later bug to be fixed in only one place.
- **Testability.** A small, clearly bounded function can be thought through on its
  own, in your head or in the simulator. Large, tangled `main()` functions, by
  contrast, are the breeding ground for bugs.

The Picky HAL is built on exactly this principle: `hal_delay_ms`,
`HAL_PIN_OUTPUT`, `hal_uart_send` --- each function wraps a single move behind a
telling name and hides the family-specific registers beneath it.

\begin{hinweis}[Declare first, then use]
C reads a file from top to bottom. A function that appears further down must be
announced at the top as a \emph{prototype} --- a line like
\texttt{uint16\_t quadrat(uint8\_t x);} (with a semicolon, without a body). Such
prototypes are gathered in header files (\texttt{.h}), which you pull in with
\texttt{\#include}. That way every file knows which functions exist, even before
they are defined.
\end{hinweis}

## Parameters: values travel as a copy

When you hand a value to a function, it receives a *copy*. If the function changes
its parameter, the original at the caller stays untouched:

```c
void verdopple(uint8_t n)
{
    n = n * 2;        /* changes only the copy */
}
/* after verdopple(x), x is unchanged */
```

Often that is exactly right --- but sometimes you want a function to *really* change
the caller's value, or you want to avoid copying a large structure. Then you pass
not the value, but a *pointer* to it. Pointers are the subject of the next chapter;
here the maxim suffices: in C, values travel as a copy, unless you expressly hand
an address across.

## The stack: where functions live

Every function call needs a little memory for its local variables and the return
address. That memory lives on the *stack*: with every call it grows, with every
return it shrinks again. On a PC the stack is enormous and you never think about
it. On a PIC with perhaps 256 bytes of RAM it is tiny --- and that has
consequences:

\begin{hinweis}[Recursion: on small PICs, with care]
A function that calls itself (\emph{recursion}) stacks new memory with every level.
On the smallest PICs, whose stack is only a handful of levels deep, deep recursion
can blow the memory --- often without a clear error message, only with strange
behavior. In firmware, repetition is almost always solved with loops, not with
recursion. Large local arrays in functions are tricky for the same reason: they
too live on the scarce stack.
\end{hinweis}

This scarcity is no cause for fear, but for mindfulness. Small functions with few
local variables, no wild recursion, large buffers kept as `static` or global
rather than on the stack --- with these habits the stack stays within bounds, and
you reap all the benefits of the function without its dangers.

\begin{werkstatt}[From a lump to order]
Take the blink program from the prologue and break it, in your mind, into
functions:

\begin{enumerate}
  \item Which lines belong in a function \texttt{init()} that runs once?
  \item Which in a function \texttt{blinke()} that the main loop calls?
  \item What return type and what parameters would each have --- and why \texttt{void}?
  \item Which prototypes would have to stand at the top so that \texttt{main()} knows them?
\end{enumerate}

Tiny as the example is --- the exercise trains the eye for decomposition. Every
large firmware project is nothing other than many small, well-named functions,
joined together above a lean main loop.
\end{werkstatt}

With functions we have gained order. But in doing so we have deferred one topic,
and it is at once the most powerful and the most feared of the language: the
*pointer* --- that variable which holds not a value, but an address. Without it
there would be no register accesses, no efficient buffers, no HAL. The next chapter
is devoted to it.
