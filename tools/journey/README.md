# The interactive pages

These are the sources of the pages in `docs/`:

| Page | What it shows | Sources |
| --- | --- | --- |
| `index.html` | Start page | `start/` |
| `code-to-cpu.html` | One value, from the source file to a transistor | `journey/` |
| `program-lab.html` | Recorded programs, line by line, and your own code | `lab/`, `recorder/` |
| `pattern-lab.html` | From a real problem to the pattern that solves it | `patterns/`, `src/dsa/patterns.cpp` |
| `speed-lab.html` | Caches and branch prediction, with measurements | `speed/` |
| `memory-layout.html` | How text, numbers, pictures, sound and video lie in memory | `memory/`, `src/memory/` |
| `computer-cutaway.html` | A desktop computer in 3D | `cutaway/computer.json` |

Do not edit the pages in `docs/` by hand. Edit the sources, then build.

## Build the pages

You need [Node.js](https://nodejs.org) 22 or newer, and nothing else.

```sh
node tools/journey/build.mjs          # all pages
node tools/journey/build.mjs lab      # or journey, patterns, speed, memory, start
```

The program listings in `memory-layout.html` are read from `src/memory/`, and those in
`pattern-lab.html` from `src/dsa/patterns.cpp`. Build the pages again after you change one of
those files.

`computer-cutaway.html` is not part of this build. It was made with the
[Illustrate](https://github.com/bbalouki/illustrate) skill from `cutaway/computer.json`.

## Record your own programs

You need Windows, [LLVM](https://llvm.org) and Node.js.

```sh
node tools/journey/serve.mjs
```

Open the address that it prints, choose "Change program", then "Your own code".

The helper compiles and runs whatever you type, with your own rights, so only run code
that you trust. It listens to this computer only, and refuses requests from other
websites. Set `PORT` to use another port, and `LLVM_BIN` if LLVM is not in
`C:/Program Files/LLVM/bin`.

A recording stops after 6,000 steps in your own code. Library code is stepped over, and
only the first thread is followed. Exceptions end the recording.

## Make the data again

All of these need Windows and LLVM. Build the pages afterwards.

```sh
node tools/journey/lab/record-all.mjs          # every lesson, or name the ones you want
node tools/journey/journey/extract.mjs         # the twelve programs of the journey
node tools/journey/speed/measure.mjs           # the timings, about a minute
```

To add a lesson, put `name.cpp` into `lab/programs/`, describe it in `lab/lessons.js`,
record it and build.

## Add a pattern

1. Write the slow version in `patterns/slow.cpp`. The clever one belongs in `src/dsa/patterns.cpp`.
2. Add a block to the file of its group: `patterns/rows.js`, `links.js`, `choices.js` or `streams.js`.
   It follows both programs step by step, draws a step, and hands all of it to `addLesson`, together
   with the story: the problem, the clues, other uses, the history with sources, and when it fails.
3. Add the pattern to the guide and to the quiz in `patterns/guide.js`. The first six patterns are in
   `steps.js`, `lessons.js` and `draw.js`, next to the parts that all patterns share.
4. Name the functions in `patterns/listing.mjs`, add cases to `tests/patterns.test.mjs`, and build.

The test compiles both programs and compares their answers with the steps on the page.

## Test

```sh
node --test "tools/journey/tests/*.test.mjs"
```

Tests that need Clang are skipped where it is missing.

## Put it online

`docs/` is ready for GitHub Pages: in the settings of the repository, choose Pages, then
"Deploy from a branch", `main` and `/docs`. Everything works there except recording new
programs, which needs the helper on your own computer. Saved recordings can be opened.
