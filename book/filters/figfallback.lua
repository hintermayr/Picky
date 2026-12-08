--[[
  figfallback.lua — pandoc-Lua-Filter.

  Zweck: Bilder, deren Datei (noch) nicht existiert, brechen den LaTeX-Build
  nicht ab. Statt \includegraphics einer fehlenden Datei wird ein sauberer
  Platzhalter gesetzt, der die Bildunterschrift und einen Hinweis zeigt.

  Damit baut das Buch auch dann, wenn die PlantUML-Diagramme noch nicht per
  `make diagrams` erzeugt wurden (das Rendern ruft Java/plantuml.jar auf).

  Betrifft nur lokale Pfade (keine URLs).
]]

local function file_exists(path)
  if path == nil or path == "" then return false end
  local f = io.open(path, "r")
  if f then f:close(); return true end
  return false
end

local function is_remote(src)
  return src:match("^https?://") ~= nil or src:match("^data:") ~= nil
end

-- LaTeX-Sonderzeichen in der Caption neutralisieren (Platzhaltertext).
local function tex_escape(s)
  return (s:gsub("([#%$%%&_{}])", "\\%1"):gsub("~", "\\textasciitilde{}"):gsub("%^", "\\textasciicircum{}"))
end

function Image(img)
  local src = img.src
  if is_remote(src) then return nil end
  if file_exists(src) then return nil end

  local caption = pandoc.utils.stringify(img.caption or {})
  if caption == "" then caption = "Diagramm" end

  local latex = table.concat({
    "\\begin{tcolorbox}[enhanced, colback=codeBg, colframe=ruleGray,",
    "  boxrule=0.6pt, sharp corners, left=10pt, right=10pt, top=12pt, bottom=12pt]",
    "\\begin{center}",
    "{\\sffamily\\bfseries\\color{pickyGray} [ Diagramm ] }\\\\[2pt]",
    "{\\sffamily\\small\\color{pickyInk} " .. tex_escape(caption) .. "}\\\\[4pt]",
    "{\\sffamily\\footnotesize\\color{pickyGray} wird durch \\texttt{make diagrams} erzeugt}",
    "\\end{center}",
    "\\end{tcolorbox}",
  }, "\n")

  return pandoc.RawInline("latex", latex)
end
