# Modern C++ Best Practices

> Compiled from: LearnCpp.com · StudyPlan.dev (Intro, Pro C++, CMake) · CMakeless documentation · C++ Core Guidelines (Stroustrup & Sutter) · Google C++ Style Guide · Herb Sutter & Andrei Alexandrescu _C++ Coding Standards_ · cppreference.com

---

## Table of Contents

1. [Language Standard & Compiler Setup](#1-language-standard--compiler-setup)
2. [Code Style, Naming & Formatting](#2-code-style-naming--formatting)
3. [Variables, Types & Initialization](#3-variables-types--initialization)
4. [Memory Management](#4-memory-management)
5. [Functions & Interfaces](#5-functions--interfaces)
6. [Classes & Object-Oriented Design](#6-classes--object-oriented-design)
7. [Error Handling & Exceptions](#7-error-handling--exceptions)
8. [Templates & Generic Programming](#8-templates--generic-programming)
9. [Concurrency & Parallelism](#9-concurrency--parallelism)
10. [Performance & Optimization](#10-performance--optimization)
11. [Project Structure & Build System (CMakeless)](#11-project-structure--build-system-cmakeless)
12. [Testing](#12-testing)
13. [Tooling & Static Analysis](#13-tooling--static-analysis)
14. [Deployment & CI/CD](#14-deployment--cicd)
15. [Maintenance & Documentation](#15-maintenance--documentation)

---

## 1. Language Standard & Compiler Setup

- Target **C++17 at minimum**; prefer C++20 or C++23 for new projects to unlock concepts, ranges, modules, coroutines, and `std::format`.
- Set the language standard once, in the project description: `Project("myapp", cpp_std=20)` in `cmakelessfile.py`. Every target then requires it, so nothing falls back silently to an older standard; a single target can differ with `target.cpp_std = 17`.
- **Avoid non-standard compiler extensions** to keep code portable across GCC, Clang, and MSVC: `warnings="strict"` adds `-pedantic` (GCC/Clang) and `/permissive-` (MSVC), which report them.
- Enable the **highest practical warning level**: `warnings="strict"` gives `-Wall -Wextra -Wconversion -Wsign-conversion -pedantic` (GCC/Clang) or `/W4 /permissive-` (MSVC), and `warnings="max"` adds `-Wshadow`, `-Wold-style-cast`, `-Wnull-dereference`, and their MSVC counterparts. Downloaded dependencies are exempt, so only your own code is held to it.
- **Treat warnings as errors** (`project.warnings_as_errors = True`) so warning debt never accumulates; if a warning must be suppressed, document it explicitly with `[[gsl::suppress(...)]]`.
- Maintain a **separate debug build** (`Preset("debug", optimize="none")`) and a **release build** (`Preset("release", optimize="release", lto=True)`) , never ship debug binaries.
- Know and check **which language standard your compiler is actually using** before relying on new features: `cmakeless doctor` lists the compiler it found, and `cmakeless build -v` shows the real command lines.
- Ensure your compiler supports the features you use; consult cppreference.com "Compiler support" tables when targeting older toolchains.

---

## 2. Code Style, Naming & Formatting

- Always use (m\_) prefix for private member variables.
- Do not uses mdash (--) in the code or documentation or comments.
- Use snake_case for variable and function names and PascalCase for class and struct names.
- Always use std::print or std::println and std::format for output and formatting.
- All Variables, Constants, Free Functions, Member Functions, Member Variables and other symbols must be at least 3 characters long.
- Use a **consistent, team-agreed naming convention** and enforce it with clang-tidy's `readability-identifier-naming` check in a committed `.clang-tidy`; leave layout to `cmakeless format`, which needs no configuration file and respects your `.clang-format` when there is one.
- Prefer **clear, descriptive names** over abbreviations , code is read far more often than it is written.
- Give **every entity (variable, function, class, namespace, module) one well-defined responsibility** and name it accordingly.
- Use `snake_case` for variables and functions, `PascalCase` for types and classes, `SCREAMING_SNAKE_CASE` for macros and compile-time constants (or `constexpr` values instead of macros entirely).
- Keep **functions short and flat**: a function that fits on one screen is easier to read, test, and reason about; nested code blocks are usually a sign of insufficient decomposition.
- Avoid **magic literals** (`42`, `3.14159`) in code; replace them with named `constexpr` values or symbolic expressions such as `width * aspectRatio`.
- Declare variables **as close to their point of first use as possible** , this minimises scope, reduces accidental re-use, and makes intent obvious.
- Never leave **unused variables, parameters, or includes** in committed code; they signal incomplete refactoring and waste reader attention.
- Prefer **`#pragma once`** (universally supported) or `#ifndef`/`#define` header guards; never omit them.
- Limit **header file responsibilities** to declarations and inline/template definitions only; keep definitions in `.cpp` files to reduce compilation coupling.

---

## 3. Variables, Types & Initialization

- **Always initialise variables** at the point of declaration , uninitialised variables are among the most common sources of undefined behaviour in C and C++.
- Prefer **brace (uniform) initialisation** `T x{value}` over `T x = value` or `T x(value)` because it prevents narrowing conversions and is consistently applicable.
- Use **`auto`** when the type is obvious from the right-hand side, long/verbose, or irrelevant to the reader; but spell the type out explicitly when it aids comprehension.
- Prefer **`const` by default** for all values that do not need to change , immutable values are easier to reason about and enable compiler optimisations.
- Use **`constexpr`** instead of `const` for values that are known at compile time; `constexpr` is evaluated at compile time and participates in template arguments.
- Prefer **`constexpr` functions** over macros for compile-time computations.
- Avoid **`using namespace std;`** in header files and minimise its use in source files; always qualify standard library names explicitly in headers.
- Use **strongly-typed enumerations** (`enum class`) rather than plain `enum` to avoid implicit integer conversions and name-space pollution.
- Prefer **`std::string_view`** over `const std::string&` for read-only string parameters to avoid unnecessary allocations.
- Never use **C-style casts** (`(T)x`); use `static_cast`, `reinterpret_cast`, `const_cast`, or `dynamic_cast` explicitly so intent is auditable.
- Do not mix **signed and unsigned integer arithmetic**; if you need unsigned arithmetic (e.g., bit manipulation), be deliberate and explicit.
- Avoid **overflow and underflow**: check arithmetic bounds where the inputs are untrusted; consider `<numeric>` utilities or safe integer libraries.

---

## 4. Memory Management

- Follow the **RAII (Resource Acquisition Is Initialisation) idiom**: tie every resource (memory, file handle, mutex, socket) to an object's lifetime so that destructors release it automatically.
- **Prefer stack allocation over heap allocation** whenever the size and lifetime of an object are known; stack allocation is faster and has automatic cleanup.
- Use **`std::unique_ptr`** for exclusive ownership of dynamically allocated objects; it has zero overhead over a raw pointer and encodes ownership in the type system.
- Use **`std::shared_ptr`** only when true shared ownership is required; shared ownership has reference-counting overhead and can hide lifetime design flaws.
- Use **`std::weak_ptr`** to break reference cycles in `shared_ptr` graphs; a `weak_ptr` does not affect the reference count.
- Always create smart pointers with **`std::make_unique<T>()`** or **`std::make_shared<T>()`** , never call `new` directly, as it can leak in the presence of exceptions.
- **Never `delete` a raw pointer manually** in application code; if a raw pointer appears, it should be non-owning (an observer) and its documentation must say so.
- Follow the **Rule of Zero**: if you design a class whose members are all RAII types, you need not declare a destructor, copy constructor, or copy/move assignment operator , the compiler-generated defaults are correct.
- Follow the **Rule of Five** when you do own a raw resource: declare the destructor, copy constructor, copy assignment, move constructor, and move assignment operator together.
- Use **move semantics** (`std::move`, `&&`) when transferring ownership of large objects to avoid unnecessary deep copies; never use `std::move` on a `const` object.
- Prefer **standard library containers** (`std::vector`, `std::map`, `std::unordered_map`, etc.) over manual dynamic arrays , they are RAII-compliant and use allocators correctly.
- **Never allocate more than one resource in a single statement**; split multi-resource allocations across separate lines to keep exception safety.
- Detect memory errors and leaks during development with `cmakeless check`, which runs the tests under **AddressSanitizer** by default and under Valgrind with `Quality(memcheck=True)` (Linux); treat every report as a defect.
- Never use Raw pointers and C-style arrays unless dealing with legacy code or specific performance requirements.
- Never use `new` and `delete` directly in application code; use smart pointers or other RAII mechanisms instead.

---

## 5. Functions & Interfaces

- Alwayse use trailing return types for functions and methods declarations and definitions.
- Design **functions to perform one logical operation**; a function that "does two things" should probably be two functions.
- Prefer **passing by `const` reference** (`const T&`) for non-trivial types you don't need to modify; pass by value for types you will copy or move from.
- Return **values by value** and rely on Named Return Value Optimisation (NRVO) / Return Value Optimisation (RVO) rather than output parameters where possible.
- Use **`[[nodiscard]]`** on functions whose return values must not be silently discarded (e.g., error codes, smart pointers, `expected<T, E>`).
- Mark functions that **cannot throw** as `noexcept`; this enables optimisations and is part of the function's contract.
- Prefer **default function arguments** sparingly; too many defaults hide what a caller is actually providing , consider overloads or a builder pattern instead.
- Avoid **output parameters** (pointer/reference arguments used only to return values); prefer returning a `struct`, `std::pair`, or `std::tuple` instead.
- Use **lambda expressions** for short, local callbacks; capture only what is needed and avoid capturing `[=]` when the captured set is large.
- Prefer **`std::function`** for type-erased callbacks only when necessary; for performance-sensitive code, prefer templates with concepts constraints instead.
- Validate **function preconditions** with `assert()` in debug builds or `[[expects]]` contracts (C++26); document them in comments if not expressible in code.
- Never return a **reference or pointer to a local variable** , it is undefined behaviour; return by value or by smart pointer.

---

## 6. Classes & Object-Oriented Design

- Make **class invariants explicit**: the constructor should establish the invariant and every public method should preserve it.
- Prefer **concrete value types** over class hierarchies when polymorphism is not needed; value types compose better, are easier to test, and avoid virtual dispatch overhead.
- Declare **destructors of base classes `virtual`** to ensure correct destruction through a base pointer; or declare them `protected` and non-virtual to forbid deletion through the base.
- Mark overriding functions with **`override`** (and `final` where appropriate) so the compiler catches silent shadowing bugs when a base class signature changes.
- Declare **single-argument constructors `explicit`** unless implicit conversion is intentional and documented.
- Keep class members **private by default**; expose only what is needed through a minimal, stable public interface.
- Use **`struct`** for plain data aggregates with no invariants and all-public members; use `class` when invariants must be enforced.
- Prefer **composition over inheritance** for code reuse; use inheritance only to model true "is-a" relationships or to implement interfaces.
- Prefer **pure abstract interfaces** (all pure virtual functions, no data members) over deep concrete hierarchies.
- Do not call **virtual functions from constructors or destructors** , derived overrides are not yet in effect during base construction.
- Avoid **implicit type conversions** through operator overloads or constructors unless they are natural and well-understood by callers.
- Use **`[[nodiscard]]`** on getter-like member functions to prevent callers from accidentally ignoring the returned state.

---

## 7. Error Handling & Exceptions

- **Use exceptions for error handling** unless you are writing hard-real-time code or a codebase that prohibits exceptions; do not return error codes from constructors.
- Follow a consistent **exception-safety guarantee**: either basic (no resource leaks), strong (operation either succeeds completely or rolls back), or no-throw.
- **Catch exceptions by `const` reference** (`catch (const std::exception& e)`), never by value, to avoid object slicing.
- Throw **specific exception types** derived from `std::exception`; catching `...` at a top-level boundary is acceptable to log and terminate cleanly.
- Never use **exceptions for normal control flow** (e.g., signalling end-of-collection); they are for exceptional, error conditions only.
- Consider **`std::expected<T, E>`** (C++23) or a library-equivalent for functions where failure is a predictable outcome and performance matters.
- Use **`static_assert`** for compile-time invariants that should never be false; they document assumptions and fail loudly at compile time instead of silently at runtime.
- Use **`assert()`** in debug builds to catch programming mistakes (broken invariants, null preconditions); never `assert()` on user input.
- Provide **meaningful error messages** in exceptions and assertions; the message should explain _what_ was expected vs. _what_ was observed.
- On error paths, ensure all acquired resources are released , RAII handles this automatically; be extra careful in C-interop code.

---

## 8. Templates & Generic Programming

- Use **templates to write type-safe, reusable abstractions** without runtime overhead; prefer templates over `void*` or type erasure when possible.
- **Constrain templates with C++20 concepts** (`requires` clauses or concept-names in place of `typename`) to produce comprehensible error messages and express intent clearly.
- Prefer **`if constexpr`** over specialisation or `std::enable_if` for compile-time branching inside a template body; it is more readable and avoids SFINAE complexity.
- Use **variadic templates** and **fold expressions** rather than recursive template specialisations for parameter packs.
- Avoid **template bloat**: if a template uses a parameter only for a subset of its functionality, factor out the non-generic part into a non-template function.
- Place **template definitions in header files** (or in an included `.tpp` / `.inl` file) because the full definition must be visible to every translation unit that instantiates it.
- Prefer **`auto` return types** and **trailing return types** to improve readability in complex template signatures.
- Use **type traits** (`<type_traits>`) and **concepts** to guard against misuse at compile time rather than at runtime.
- Move **computation from runtime to compile time** with `constexpr` and template metaprogramming wherever it is beneficial and readable.

---

## 9. Concurrency & Parallelism

- **Assume your code will run as part of a multi-threaded program** , avoid global mutable state, prefer const or thread-local data.
- Protect shared mutable state with **`std::mutex`** (or `std::shared_mutex` for read-heavy workloads); never access shared data without synchronisation.
- Prefer **`std::jthread`** (C++20) over `std::thread`; it joins automatically on destruction, preventing the accidental termination caused by a detached or un-joined thread.
- **Never `detach()` a thread** unless you have a clear, safe shutdown mechanism; detached threads holding pointers to local data lead to undefined behaviour.
- Use **`std::atomic<T>`** for single-variable lock-free operations; do not use raw `volatile` for inter-thread communication.
- **Never call unknown code while holding a lock** (e.g., callbacks, virtual functions on external objects) , it can cause deadlocks.
- Minimise the **time spent holding a lock**: acquire late, release early, and avoid blocking I/O inside a critical section.
- Prefer **higher-level concurrency abstractions** (`std::async`, `std::packaged_task`, parallel algorithms via `<execution>`) over raw thread management.
- Use **`std::condition_variable`** with a predicate lambda to avoid spurious wake-ups: `cv.wait(lock, []{ return ready; })`.
- Pass **small, trivially copyable data between threads by value** to avoid data races; use `std::shared_ptr` when threads must share heap-allocated data.
- Consider **lock-free design** or immutable data structures when contention profiling shows mutex overhead is significant.
- Test threaded code under **ThreadSanitizer**: `Quality(threads=True)` makes `cmakeless check` run the suite a second time to find data races (GCC and Clang, on Linux and macOS).

---

## 10. Performance & Optimization

- **Profile before optimising**: measure with a real profiler to find the actual bottleneck; premature optimisation is the root of much evil. `cmakeless perf myapp -- args` builds with optimisation and debug symbols, then runs whichever of samply, perf, or Callgrind is installed; VTune and Instruments work on the same binary.
- Avoid **"gratuitous pessimisation"**: simple patterns like passing large objects by value, unnecessary copies in loops, or `new`/`delete` in hot paths are correctible without sacrificing readability.
- Prefer **`std::vector`** over other containers for contiguous, cache-friendly memory layout; prefer algorithms that iterate sequentially.
- Access **memory predictably and sequentially**; random access patterns cause cache misses that dominate runtime in modern architectures.
- Prefer **value semantics and local variables** over heap allocation in hot loops; stack memory is always in cache.
- Use **`reserve()`** on vectors and similar containers when you know the approximate size in advance to avoid repeated reallocations.
- Use **move semantics** to avoid deep copies of expensive-to-copy objects like strings, vectors, and maps.
- Rely on the **static type system** for performance: strong types enable compiler optimisations that are impossible with `void*` or type-erased interfaces.
- Use **`constexpr`** and compile-time computation to move work from runtime to compile time wherever correct and readable.
- Prefer **standard library algorithms** (`std::sort`, `std::find_if`, `std::transform`, etc.) over hand-written loops , they are well-optimised and convey intent clearly.
- Enable and use **link-time optimisation** (`Preset("release", optimize="release", lto=True)`) and **profile-guided optimisation** (`cmakeless pgo --train "<command>"`, GCC and Clang) in release builds for production software.
- Measure the **actual binary size and startup time** for embedded or mobile targets, not just runtime throughput.

---

## 11. Project Structure & Build System (CMakeless)

Use **[CMakeless](https://github.com/bbalouki/cmakeless)** (1.3 or newer) to drive the project. You describe it in one Python file, `cmakelessfile.py`; CMakeless writes the CMake, and runs CMake, the compiler, the tests, and every checker for you. CMake stays underneath, so IDEs and other CMake projects keep working.

```python
from cmakeless import Preset, Project, Quality

project = Project(
    "myapp",
    version="1.0.0",
    cpp_std=20,
    warnings="strict",
    quality=Quality(),
)
project.warnings_as_errors = True

core = project.add_library("core", sources=["src/core/*.cpp"], public_headers="include/")
core.depends("fmt/10.2.1")

app = project.add_executable("myapp", sources=["src/main.cpp"])
app.link(core)

tests = project.add_test("core_tests", sources=["tests/*.cpp"])
tests.link(core)

project.add_preset(Preset("debug", optimize="none"))
project.add_preset(Preset("release", optimize="release", lto=True))

project.install(app)
project.package(formats=["zip"])
project.build()
```

- Start with **`cmakeless doctor`**: it lists the tools you have, the ones you are missing, what each unlocks, and the command that installs it.
- Create new projects with **`cmakeless init --template app`** (or `library`, `game`, `embedded`, `python-ext`, `low-latency`) so layout, tests, checks, and CI are in place from the first commit.
- Make **`cmakelessfile.py` the single source of truth**. Never edit the generated `CMakeLists.txt` or `CMakePresets.json`: the next build overwrites them.
- Organise a project as a **tree of targets** (`add_executable`, `add_library`, `add_test`), each owning its sources, dependencies, and options; avoid settings that leak across the whole project.
- **Link with intent**: `app.link(core)` keeps a dependency private, and `core.link(math_lib, public=True)` is only for a library whose types appear in your own public headers.
- Declare public headers with **`public_headers="include/"`** and internal ones with `include_dirs()`, so consumers never see what they should not use.
- Declare third-party dependencies by **name and version**: `core.depends("fmt/10.2.1")` uses a compatible system package or downloads a pinned, hashed source. Set `project.package_manager = "vcpkg"` or `"conan"` to use one of those instead, and never commit vendored source trees by hand.
- **Commit `cmakeless.lock`** so every machine and CI job resolves the same dependencies; refresh it deliberately with `cmakeless lock`.
- Never hardcode **absolute paths**: write every path relative to `cmakelessfile.py`.
- Keep build artefacts out of the source tree: CMakeless always builds under **`build/`**, so ignore that directory in Git and delete it with `cmakeless clean`.
- Share configurations as **presets** (`project.add_preset(...)`, then `cmakeless build --preset release`) so all team members and IDEs use identical flags.
- Rely on the **`compile_commands.json`** that every build exports for clangd, clang-tidy, and other tools.
- Design libraries to be **installable and consumable as packages**: `project.install(lib, headers=True)` and `project.export(cmake=True, pkg_config=True)` let any CMake project find them with `find_package()`.
- Treat **raw CMake as a last resort**: `project.raw_cmake_file("cmake/extra.cmake")` covers what CMakeless has no option for, and `cmakeless explain <target>` shows the CMake a target produces.
- Convert an existing CMake project with **`cmakeless import --check`**, which writes a `cmakelessfile.py` and compares its build with the original.
- Use a **consistent directory layout**: `src/`, `include/`, `tests/`, and `docs/` next to `cmakelessfile.py`, with `cmake/` only for toolchain files and raw CMake.

---

## 12. Testing

- Write **unit tests for every non-trivial function and class**; tests are the executable specification of your design.
- Use an established testing framework: **GoogleTest** (gtest/gmock, the default), Catch2, or doctest. `project.add_test(..., framework="catch2")` downloads it, links it, and registers every test case.
- Make testing one command: **`cmakeless test`** builds everything and runs the suite through CTest; narrow it with `--filter`, and find flaky tests with `--repeat`.
- Write tests **before or alongside implementation** (test-driven development) to drive good interface design; testable code is almost always better-structured code.
- Test **edge cases, boundary conditions, and error paths** as thoroughly as the happy path; bugs concentrate at boundaries.
- Keep unit tests **fast and independent**: each test must be able to run in isolation, in any order, without relying on external state (files, network, global singletons).
- Use **mocks and dependency injection** (gmock, hand-rolled fakes) to isolate units under test from their dependencies.
- Measure **code coverage** with `cmakeless coverage` and enforce a floor with `Quality(min_coverage=80)` (GCC and Clang); aim for high coverage in business-critical code, but do not treat 100% coverage as a goal in itself.
- Run tests under **AddressSanitizer** and **UndefinedBehaviourSanitizer** to catch memory errors and UB that unit logic does not expose; `Quality()` turns both on in `cmakeless check` wherever the compiler supports them.
- Use **fuzz testing** for parsers, decoders, and any function that handles untrusted input: declare it with `project.add_fuzz_target(...)`, run it with `cmakeless fuzz <target> --time 60`, or run every target in the gate with `Quality(fuzz_seconds=30)`.
- Treat **test code with the same quality standards as production code**: keep it readable, avoid duplication, refactor it when the API changes.
- Run the full test suite **before every merge** to main; broken main branches are expensive.

---

## 13. Tooling & Static Analysis

- Put every check behind **one command, `cmakeless check`**, and switch checks on in the project file rather than in scripts. `Quality()` covers clang-format, clang-tidy, cppcheck, and the tests under AddressSanitizer and UndefinedBehaviourSanitizer; `Quality.strict()` turns everything on:

| Setting                             | What `cmakeless check` does                                  |
| ----------------------------------- | ------------------------------------------------------------ |
| `format=True` (default)             | Requires clang-format's layout                               |
| `tidy=True` (default)               | Runs clang-tidy with a curated, bug-finding rule set         |
| `cppcheck=True` (default)           | Runs a second, independent static analyser                   |
| `sanitize=["address", "undefined"]` | Runs the tests under these sanitizers (default)              |
| `threads=True`                      | Runs the tests again under ThreadSanitizer                   |
| `memcheck=True`                     | Runs the tests again under Valgrind                          |
| `fuzz_seconds=30`                   | Runs every fuzz target for that long                         |
| `min_coverage=80`                   | Fails when line coverage is lower                            |
| `spelling=True`                     | Finds misspelled words                                       |
| `docs=True`                         | Fails on Doxygen warnings                                    |

- Run **`cmakeless check --fix`** to apply the safe repairs first, and **`cmakeless hook`** once per clone to run the fast checks before each commit.
- Run **`cmakeless check --strict`** in CI, where a check that could not run because its tool is missing is a failure rather than a skip.
- Choose stricter **clang-tidy** rules with `Quality(tidy=Rules.core_guidelines())`, or commit a `.clang-tidy` when you need individual checks such as `readability-identifier-naming` or `modernize-use-trailing-return-type`.
- Treat **static analysis defects with the same urgency as failing tests**. Fix the code, or justify a narrow `// NOLINT(check-name)`; publish findings to code scanning with `cmakeless lint --report sarif -o lint.sarif`. PVS-Studio, Coverity, and SonarQube can be added on top.
- Use **Dr. Memory** for deeper memory analysis on Windows, where Valgrind does not run.
- Use a **debugger actively** (GDB, LLDB, Visual Studio Debugger) rather than adding `std::cout` statements for debugging; step through logic, inspect memory, set watchpoints.
- Configure your **IDE or editor** (CLion, VS Code + clangd, Visual Studio) with LSP/clangd support for real-time error highlighting, code navigation, and refactoring; the `compile_commands.json` that CMakeless exports gives it the exact include paths and flags.
- Periodically run **`include-what-you-use` (IWYU)** to remove unnecessary `#include` directives that increase compilation time: `project.lint(iwyu=True)`. Use `cmakeless profile` to see which headers and steps cost the most.
- Install **`ccache`** or **`sccache`** to cache compiled objects, dramatically reducing incremental and CI rebuild times; CMakeless uses whichever is on `PATH` without configuration.
- Keep all tooling versions **pinned and reproducible** in CI: use a Docker image, Nix shell, or `.tool-versions` file to prevent "works on my machine" failures.

---

## 14. Deployment & CI/CD

- Use **version control** (Git) for all code, `cmakelessfile.py`, `cmakeless.lock`, and configuration; commit frequently after tests pass.
- Never keep files **checked out for long periods**; prefer short-lived feature branches and frequent integration to avoid painful merges.
- Ensure that **checked-in code never breaks the build**: require CI to pass (`cmakeless test` and `cmakeless check --strict`) before merging any branch into main.
- Implement a **fully automated, one-command build**: `cmakeless package --preset release` should produce a deployable artefact with no manual steps.
- Use **GitHub Actions, GitLab CI, or equivalent** to run build, test, and analysis jobs on every push and pull request across all supported platforms (Linux, macOS, Windows); `cmakeless init` writes a GitHub Actions workflow that does this.
- Build and test against **multiple compilers** (GCC, Clang, MSVC) in CI to catch portability regressions early, and use `cmakeless matrix` to build and test every preset in one run.
- Declare **packages in the project file**: `project.package(formats=["zip", "deb"])` followed by `cmakeless package` produces platform-native installers (`deb`, `rpm`, `wix`, `dmg`) or archives through CPack.
- Tag releases in version control and **produce versioned artefacts** automatically from CI on tag push; never ship builds made on a developer's local machine.
- Keep **debug symbols separate** from release binaries (e.g., `.pdb` on Windows, split DWARF on Linux); store them for post-mortem crash analysis.
- Use **reproducible builds**: pin toolchain versions, commit `cmakeless.lock`, and build with `profile=Profile.reproducible()` so the same source always produces the same binary; `cmakeless verify` builds twice and compares the results.
- Monitor deployed applications with **crash reporters** (Sentry, Breakpad, Crashpad) and collect stack traces to identify and prioritise field defects.
- **Harden release binaries** with `profile=Profile.hardened()` (stack protection, control-flow integrity, position-independent code), and combine profiles with `|`.
- Apply the **principle of least privilege** in deployment: executables should not run with more operating-system permissions than they need.

---

## 15. Maintenance & Documentation

- **Write code to be read by a human**, not just compiled by a machine; optimise for the next developer who will maintain your code, who may be you in six months.
- Document the **"why"**, not the **"what"**: if code says `x += 2`, a comment that says `// add 2` is noise; a comment that says `// account for the null terminator` is invaluable.
- Always use **Doxygen-style comments** (`///`) for documentation and usual comments (`//`) for implementation details.
- Generate HTML documentation with **`cmakeless docs`** as part of CI so it stays current; no `Doxyfile` is needed, `Quality(docs=True)` fails `cmakeless check` on Doxygen warnings, and `project.docs(require_documentation=True)` adds a warning for every undocumented public declaration.
- Keep the **public API surface as small as possible**: every public symbol is a commitment you must maintain; hide implementation details in anonymous namespaces or `detail::` sub-namespaces.
- Refactor mercilessly: **remove dead code**, extract repeated logic, rename misleading identifiers, and split oversized files when the codebase grows beyond easy comprehension.
- Follow the **Boy Scout Rule**: leave every file you touch slightly cleaner than you found it , fix a warning, add a missing test, or improve a confusing name.
- **Review all code** before merging: more eyes catch more bugs, spread knowledge, and maintain consistent style; automated checks (CI, lint, format) are prerequisites, not substitutes, for human review.
- Use **`[[deprecated("reason")]]`** to mark APIs that should not be used in new code; give a migration path in the deprecation message.
- Track **technical debt explicitly** (issues, TODO comments with ticket numbers) rather than leaving it invisible; allocate time to pay it down regularly.
- Keep **dependencies up to date**: outdated libraries accumulate security vulnerabilities and API drift; raise the version in `depends()`, refresh the lockfile with `cmakeless lock`, and review where each pin came from with `cmakeless audit`.
- Maintain a **`CHANGELOG.md`** that records breaking changes, new features, and bug fixes per release; make it easy for users of your library to understand what changed.
- Write a **`CONTRIBUTING.md`** that documents how to build, test, format, and submit changes so that new contributors are productive quickly; with CMakeless that is `cmakeless doctor`, `cmakeless test`, and `cmakeless check --fix`.

---

_Sources: [LearnCpp.com](https://www.learncpp.com) · [StudyPlan.dev , Intro to C++](https://www.studyplan.dev/intro-to-programming) · [StudyPlan.dev , Pro C++](https://www.studyplan.dev/pro-cpp) · [StudyPlan.dev , CMake](https://www.studyplan.dev/cmake) · [CMakeless documentation](https://bbalouki.github.io/cmakeless/) · [cppreference.com](https://cppreference.com) · [C++ Core Guidelines](https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines) · [Google C++ Style Guide](https://google.github.io/styleguide/cppguide.html) · [Herb Sutter & Andrei Alexandrescu , C++ Coding Standards (101 Rules)](https://micro-os-plus.github.io/develop/sutter-101/) · [isocpp.org , Coding Standards FAQ](https://isocpp.org/wiki/faq/coding-standards)_
