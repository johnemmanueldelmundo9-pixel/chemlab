---
title: "ChemLab Heat & Calorimetry — Presentation Script & Slide-by-Slide Guide"
subtitle: "Primary Feature Deep Dive: from q = mcΔT to verified thermodynamic results"
author: John Emmanuel Del Mundo
project: ChemLab
repository: https://github.com/johnemmanueldelmundo9-pixel/chemlab
live_site: https://chemlab-smoky.vercel.app
date: 2026-12-01
audience: "Chemistry for Engineers class / Engr. Rolando Sarmiento III"
format: speaker-ready script with slide cues, spoken lines, and timing
source_of_truth: "Projects/chemlab — live source, git history, and history/ logs"
---

# ChemLab — Heat & Calorimetry Calculator

## Presentation Script & Slide-by-Slide Guide

This script is written to be read aloud. Every section carries three things: the exact visual on screen, the word-for-word speaker lines, and the target time. The chemistry, file paths, code excerpts, and constants below were taken from the actual `Projects/chemlab/` codebase on 2026-12-01.

---

## ACT 1 — Hook & Introduction

### [SLIDE TITLE & VISUAL CUE]
**Slide 1 — "Heat is the invisible currency of chemistry."**
On screen: a clean cream-ledger slide (`#FAF8F2`, navy `#16324F`, teal `#1B5E63`) with one large equation, `q = m c ΔT`, and a simple beaker-with-thermometer SVG. No bullets. Lower-right: `ChemLab · Heat & Calorimetry`.

### [SPEAKER SCRIPT]
"[PAUSE — let the equation sit for two seconds.]

"Every time a reaction warms a beaker, a metal cools in water, or ice melts in your hand, energy is moving. We cannot see heat itself — we see its consequences: a temperature rise, a phase change, a number on a thermometer.

"Chemistry becomes powerful the moment we can put a number on that transfer. That is what thermal energy transfer gives us: a way to count the invisible.

"[POINT TO SCREEN — the equation.]

"This is ChemLab — a free, static, zero-dependency chemistry laboratory built for Engineering Chemistry. It runs in the browser, needs no installation, and works on a phone. It has four modules, forty-seven activities, ten simulations, and ten calculators.

"Today I want to focus on one feature: the **Heat & Calorimetry calculator**. It is the flagship because it does something a textbook cannot — it lets you change any number, watch the calculation rebuild itself, and see the reasoning written out like an exam answer.

"[PAUSE.] Let's begin with why this was needed."

### [TIME ESTIMATE]
0:00–1:00 (60 seconds)

---

## ACT 2 — Purpose & Problem Solved

### [SLIDE TITLE & VISUAL CUE]
**Slide 2 — "The five mistakes every calorimetry problem invites."**
On screen: a two-column layout. Left column, five labelled pain points:
1. `± q` — sign confusion (system vs surroundings)
2. `ΔT = Tf − Ti` — wrong order, wrong sign
3. `J / kJ / cal`, `g / kg`, `°C / K` — unit mismatches
4. `q_lost + q_gained = 0` — multi-substance equilibrium
5. "I got the number but not the method"
Right column: the ChemLab answer — a compact four-tab workbench screenshot cue: `Heat (q = mcΔT & q = CΔT)`, `Calorimetry (q_rxn = −q_soln)`, `First Law & PV Work`, `Water Heating Curve`.

### [SPEAKER SCRIPT]
"[POINT TO LEFT COLUMN.]

"Ask a class to solve a calorimetry problem and the arithmetic is rarely the hard part. The hard parts are these five.

"First: the sign of q. Is heat positive or negative? It depends on whether you are describing the system or the surroundings. Students flip it constantly.

"Second: delta T. Is it final minus initial, or initial minus final? One swap and the whole answer changes sign.

"Third: units. Specific heat is in joules per gram per degree Celsius, but the answer may be requested in kilojoules. Mass may be given in kilograms while the formula wants grams. Temperature may be in kelvin while the thermometer reads Celsius.

"Fourth: two bodies. A hot metal in cooler water is not one equation — it is a balance: heat lost plus heat gained equals zero, and both objects end at the same final temperature.

"And fifth — the quiet one. Even when the number is right, the student often cannot reproduce the method on the next problem.

"[POINT TO RIGHT COLUMN.]

"ChemLab attacks all five at once. The heat workbench has four tabs — heat, calorimetry, work, and the heating curve. Every output is delivered as a written worksheet: **Given → Required → Formula → Solution — step by step → Final answer → How to Write This on Paper**. The answer is last, deliberately. You have to walk the route before you see the destination.

"The calculator is not an answer machine. It is a method machine."

### [TIME ESTIMATE]
1:00–2:15 (75 seconds)

---

## ACT 3 — Design Evolution: From First Prototype to Today

### [SLIDE TITLE & VISUAL CUE]
**Slide 3 — "Old pictures of the designs, up to today."**
On screen: a four-frame filmstrip, oldest to newest, each frame labelled with its exact source path:

1. **Legacy SaaS shell (8–12 Nov 2026)** — no saved UI screenshot exists. Visual cue: screenshot the legacy token file `C:\chemlab\what changes\src\styles\tokens.css` (mirror: `c:\OpenMe\Efforts\ChemLab\repo\src\styles\tokens.css`) or open `C:\Vault\Final\Projects\chemlab\history\2026-11-11 Design critique.md:37–53`. Caption: "Critique 6.0/10 — hues failed AA, FAB overlapped content, hero 791 px."
2. **Indicator Glass Phase 1 (24 Nov)** — `C:\Users\USER\AppData\Local\Temp\opencode\ph1-home-light-1440.png` and `ph1-home-dark-1440.png` (also `ph1-hub-light-1440.png`, `ph1-lesson-light-1440.png`, and 390 px variants). Caption: "Teal hero, 41 activities, light + dark."
3. **Pre-worksheet heat tool (24 Nov)** — `C:\Users\USER\AppData\Local\Temp\opencode\ph3-sim-light-1440.png`. It shows the heat-flow simulation with `q = 100 × 4.18 × 20 = 8360 J` and nine separate calculator links. Caption: "Heat was one widget among many."
4. **Worksheet and current ledger (26–30 Nov)** — `C:\Users\USER\AppData\Local\Temp\opencode\shots\calc-1-1440.png` (worksheet pattern on Basic Concepts), `C:\Vault\Final\Projects\chemlab\history\ppt-output\png\slide-07.png` ("The worksheet is the pedagogy"), and the live screen `#/module/thermo-equilibrium?item=calc-1`. Caption: "One workbench. Four tabs. Written answer last."

Note for the presenter: the v0 wireframe screenshots named in `history\2026-11-20 Experimental UI v0.md:38` (`v0-home-1440.png`, `v0-home-390.png`, `v0-home-320.png`, `v0-hub-1440.png`, `v0-lesson-1440.png`) are **not on disk**. For that stage, screenshot `C:\Users\USER\Documents\Default Project\chemlab-experimental\DESIGN_BRIEF.md:11–34` or read the log at `history\2026-11-20 Experimental UI v0.md:22–29`.

### [SPEAKER SCRIPT]
"[POINT TO FRAME ONE.]

"The first design was a familiar dashboard: oklch tokens, light and dark mode, a moving atom on the home page. In November the review scored it six out of ten. Module hues failed contrast, the chat button covered content, and the reader broke the left axis. Those defects are recorded in `2026-11-11 Design critique.md` and fixed in `2026-11-11 Contrast and FAB fix.md`.

"[POINT TO FRAME TWO.]

"Then came Indicator Glass — Bench White and Petrol, teal accents, real tabs. These captures, `ph1-home-light-1440.png` and `ph1-home-dark-1440.png`, show that stage. It was cleaner, but heat was still one small calculator among nine links.

"[POINT TO FRAME THREE.]

"Here is `ph3-sim-light-1440.png` from 24 November. The heat idea was a simulation with sliders — `q = 100 × 4.18 × 20 = 8360 J` — and the calculators sat separately. Useful, but fragmented: a student had to know which tool to open.

"[POINT TO FRAME FOUR.]

"The design pivot was the worksheet. By late November the team had a single written-solution layout — Given, Required, Formula, Steps, Final answer, Exam tip — first proven on the Basic Concepts calculators in `shots\calc-1-1440.png`, and drawn as a design principle in `slide-07.png`. Heat, calorimetry, work and the heating curve were then consolidated into one workbench.

"[POINT TO THE LIVE SCREEN.]

"Today, `#/module/thermo-equilibrium?item=calc-1` opens all four in one place. The palette is the cream laboratory ledger from `reskin.css`, loaded last so one link can roll it back. The git record proves the restraint: from the first snapshot `54779d4` to HEAD `9906af5`, `reskin.css` gained 77 lines and lost zero. Later commits — `308a779`, `5c0688a`, and `9906af5` — added mobile fit, deduplicated calculators, merged the thermo lab, and fixed sub/sup rendering without rewriting the base stylesheet.

"[PAUSE.]

"Every iteration had the same goal: less hunting, more reading, and a layout that looks like the paper the student will write on."

### [TIME ESTIMATE]
2:15–3:30 (75 seconds)

---

## ACT 4 — Deep Dive: The Star Segment

### [SLIDE TITLE & VISUAL CUE]
**Slide 4 — "One calculator, four ways into thermodynamics."**
On screen: the live Heat & Calorimetry workbench at `#/module/thermo-equilibrium?item=calc-1`, with the four tabs visible and the **"175 g Al, 22 → 88 °C"** preset selected on the first tab. The worksheet is scrolled to show Given / Formula / Steps / Final answer.

### [SPEAKER SCRIPT]
"[ACTION — open `#/module/thermo-equilibrium?item=calc-1`.]

"Here is the workbench. Four tabs, each covering a different thermal idea. Let's start with the one everyone meets first: heat.

"[POINT TO THE 'q = m c ΔT & q = C ΔT' TAB.]

"**Tab one — Heat.** The equation selector offers `q = m c ΔT` or `q = C ΔT`. The fields are mass m, specific heat c, initial and final temperature, or delta T directly. Here is the key design decision: **you can leave any one box empty**. If you blank q, it solves for heat. Blank mass, it solves for mass. Blank c, it solves for specific heat. Blank delta T — or give the two temperatures and leave delta T empty — and it computes `Tf − Ti` for you.

"[ACTION — click the preset '175 g Al, 22 → 88 °C'.]

"Let's run a real class example: 175 grams of aluminium cooled from twenty-two to eighty-eight degrees. Specific heat of aluminium is 0.900 joules per gram per degree Celsius from the built-in table. Delta T is sixty-six degrees. The worksheet writes: q equals 175 times 0.900 times 66 — about 10,395 joules, or 10.4 kilojoules. Notice it shows the substitution before the answer.

"[POINT TO SECOND TAB.]

"**Tab two — Calorimetry.** This is constant-pressure, coffee-cup calorimetry. The model applies `q_rxn = −(q_soln + q_cal)`. The solution absorbs `m c ΔT`; the calorimeter absorbs `C_cal ΔT`; the reaction is the negative of their sum. If you also give the moles of reactant, it divides by moles and converts to kilojoules per mole.

"Try the preset: 100 grams of solution warming from 22.0 to 28.5 degrees. The solution gains about 2,720 joules; the reaction therefore released about 2,720 joules. Sign convention handled for you — and explained, not hidden.

"Switch the mode selector to **Thermal equilibrium: two-body heat exchange** and the calculator solves `m₁c₁(Tf − T₁) + m₂c₂(Tf − T₂) = 0`. Give it a hot object and a cool object; it finds the shared final temperature. The worked test case in our suite produces 48 degrees Celsius from 100 grams at 22 degrees and 50 grams at 100 degrees.

"[POINT TO THIRD TAB.]

"**Tab three — First Law & PV Work.** Pressure-volume work is `w = −PΔV` in litre-atmospheres, converted to joules with 101.3 joules per litre-atmosphere, and then `ΔU = q + w`. Compress a gas from eight to 3.5 litres at 1.20 atmospheres and you get about 547 joules of work on the gas.

"[POINT TO FOURTH TAB.]

"**Tab four — Water Heating Curve.** This one handles the part students often forget: latent heat. It walks through up to five segments — warm the ice, melt at zero degrees using 334 joules per gram, warm the liquid, boil at 100 degrees using 2,260 joules per gram, and warm the steam. It uses 2.09, 4.184, and 2.01 joules per gram per degree Celsius for ice, liquid, and steam. Heating ten grams of ice at minus ten to steam at 110 gives about 30.5 kilojoules. If you go the other way, the sign flips and the tool says heat is released.

"[PAUSE.]

"So: any unknown, both sign conventions, both unit systems, two-body equilibrium, and phase changes — in one workbench, with the written method every time."

### [TIME ESTIMATE]
3:30–6:00 (150 seconds)

---

## ACT 5 — Under the Hood: The Actual Code

### [SLIDE TITLE & VISUAL CUE]
**Slide 5 — "Raw input → verified result."**
On screen: three clean, annotated code snippets, each with its real path and line numbers:
- `src/lib/solverWidgets.js:100–109` — `form()` input handling and live re-run
- `src/lib/chemistry/thermo.js:57–66` — `solveHeat()`
- `src/lib/chemistry/thermo.js:68–82` — `mixing()` and `calorimeter()`

Below them, a fourth short block: `src/lib/solverWidgets.js:53–63` — the shared `worksheet()` renderer.

### [SPEAKER SCRIPT]
"[POINT TO THE FIRST SNIPPET — `form()`.]

"Let's open the hood. The first function is the input handler. It reads every field as raw text, strips commas so '4,184' is accepted, trims whitespace, and treats a blank box as null. It converts to a number; if the number is not finite, it marks the input as NaN. Then it calls the calculator's `run` function inside a try-catch. If anything throws, the user sees 'Check the numbers and try again' — never a blank panel or a crashed page. And because input and change events both call `go`, the worksheet updates as you type.

"[POINT TO THE SECOND SNIPPET — `solveHeat()`.]

"Here is the core solver. Notice the first line: it counts how many of q, m, c, and delta T are missing. Exactly one must be missing — that is the unknown. Zero missing means nothing to solve; two or more means the problem is underdetermined. Then each branch is a simple algebraic rearrangement, with a zero-division guard: if c times delta T is zero, you cannot solve for mass, and the function says so.

"This is the whole philosophy: validate the shape of the question before doing the maths.

"[POINT TO THE THIRD SNIPPET — `mixing()` and `calorimeter()`.]

"For two-body equilibrium, `mixing()` implements the weighted average: final temperature equals `m₁c₁T₁ + m₂c₂T₂` over `m₁c₁ + m₂c₂`. It can also work backwards for the unknown specific heat, and it rejects the degenerate case where the final temperature equals the second object's starting temperature, because that would divide by zero.

"For coffee-cup calorimetry, `calorimeter()` computes the heat gained by the solution and the calorimeter, then takes the negative sum as the reaction heat. That single minus sign is the sign convention students struggle with — here it is applied consistently and explained in the steps.

"[POINT TO THE WORKSHEET SNIPPET.]

"Finally, every calculator calls the same `worksheet()` renderer. It writes Given, Required, Formula, Solution — step by step, Final answer, and a collapsible exam tip. One layout, used across heat, enthalpy, free energy, equilibrium, and electrochemistry. That consistency is deliberate: once a student learns to read one worksheet, they can read all ten calculators.

"[PAUSE.]

"Under the hood, then: pure functions, explicit validation, shared rendering, and no dependency on the interface. That is why the same maths can be tested directly — and it is, in `tests/chemistry.test.mjs`."

### [TIME ESTIMATE]
6:00–8:30 (150 seconds)

---

## ACT 6 — Conclusion, Key Takeaways & Q&A Transition

### [SLIDE TITLE & VISUAL CUE]
**Slide 6 — "Accuracy, design, engineering — one ledger."**
On screen: three short horizontal bands:
- `CHEMISTRY: q = mcΔT · q_sys + q_surr = 0 · q = mΔH`
- `DESIGN: paper ledger → four tabs → written worksheet`
- `ENGINEERING: pure maths → validation → tested routes`
Footer: live URL + repository + "Questions?"

### [SPEAKER SCRIPT]
"Let's close.

"[POINT TO FIRST BAND.]

"**Chemistry.** The calculator respects the physics: heat capacity, sign conventions, two-body equilibrium, latent heat, and the first law. The constants are the ones in the lecture — 4.184 for water, 334 and 2,260 for fusion and vaporisation, 101.3 for litre-atmospheres to joules.

"[POINT TO SECOND BAND.]

"**Design.** The interface evolved from a flat experiment page into a four-tab workbench on a paper ledger, with one consistent written-answer layout. Every change was made to reduce the distance between a student's exam paper and the screen.

"[POINT TO THIRD BAND.]

"**Engineering.** The maths is pure, DOM-free, directly testable. Inputs are validated. Errors are readable. The UI is lifecycle-safe and works on a phone.

"[PAUSE.]

"ChemLab's Heat & Calorimetry calculator is not the biggest feature in the app. It is the clearest statement of what the whole app is for: make the method visible.

"Try it — chemlab-smoky.vercel.app. The source is on GitHub under johnemmanueldelmundo9-pixel/chemlab.

"With that, I'd like to open the floor to questions."

### [TIME ESTIMATE]
8:30–9:15 (45 seconds)

---

## Anticipated Q&A — Crisp Prepared Answers

### Q1. "Does it only accept the lecture presets?"
"No. The preset buttons are class examples for speed. Every field is editable, and in the Heat tab you can leave any one of q, m, c, or ΔT empty to solve for it — or type two temperatures and let the tool compute ΔT. The calorimetry tab accepts your own masses, temperatures, calorimeter constant and moles; the work tab accepts any pressure and volumes; the curve tab accepts any mass and start/end temperature. The presets teach; the inputs assess."

### Q2. "What happens if I enter invalid numbers — will it crash?"
"No. `form()` catches thrown errors and shows 'Check the numbers and try again'. The solvers return explicit error objects for impossible cases: two unknowns, division by zero, non-finite input, or a final temperature equal to a starting temperature. The page keeps working and tells you what to fix."

### Q3. "Why show the working instead of just giving the answer?"
"Because the exam rewards the method. The worksheet mirrors how you write the solution: Given, Required, Formula, Step-by-step substitution, Boxed answer, then an exam tip. Seeing the substitution repeatedly is how the pattern sticks. The final answer is placed last on purpose."

---

## Source Index for This Script

| Claim | Source |
|---|---|
| Four heat-workbench tabs, preset labels | `src/lib/solverWidgets.js:501–511`, `123–127`, `168–171`, `217–220`, `243` |
| `solveHeat`, `heatCapacityQ`, guards | `src/lib/chemistry/thermo.js:57–66`, `25–33` |
| `mixing`, `calorimeter`, sign convention | `src/lib/chemistry/thermo.js:68–82` |
| Latent heat, five segments, constants | `src/lib/chemistry/thermo.js:84–99` |
| Input handling, validation, sig figs | `src/lib/solverWidgets.js:100–110`, `15–18`, `136–163` |
| Worksheet layout | `src/lib/solverWidgets.js:53–63`; `reskin.css:1243–1270` |
| Tool title and intro | `src/data/solvers.js:189`; `src/data/content.js:275` |
| Tested values (10.4 kJ, 48 °C, 30.5 kJ, 547 J) | `tests/chemistry.test.mjs:1139–1148`, `1207–1213` |
| Git history and design evolution | `history/` logs; see Act 3 citations |
