/// Runs a small program one instruction at a time and prints the registers and the
/// stack before each one, as one line of JSON per instruction.
#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#include <windows.h>

#include <array>
#include <cstddef>
#include <cstdint>
#include <print>
#include <string>

namespace {

constexpr std::uint64_t IMAGE_BASE{0x140000000};
constexpr std::uint64_t CODE_OFFSET{0x1000};
constexpr std::size_t STACK_BYTES{96};
constexpr std::uint64_t BYTES_BELOW{48};
constexpr DWORD TRAP_FLAG{0x100};
constexpr DWORD MAX_WAIT_MS{10'000};
constexpr int MAX_STEPS{80};
constexpr std::uint8_t BREAK_OPCODE{0xCC};

auto print_step(HANDLE process, std::uint64_t base, const CONTEXT& context) -> void {
    std::array<std::uint8_t, STACK_BYTES> stack{};
    SIZE_T count{0};
    ReadProcessMemory(
        process, reinterpret_cast<const void*>(context.Rsp - BYTES_BELOW), stack.data(),
        stack.size(), &count
    );
    std::string bytes{};
    for (const std::uint8_t value : stack) {
        bytes += std::format("{}{}", bytes.empty() ? "" : ",", value);
    }
    std::println(
        "{{\"rip\":\"{:x}\",\"rsp\":\"{:x}\",\"rax\":\"{:x}\",\"rcx\":\"{:x}\",\"xmm0\":\"{:x}\","
        "\"xmm1\":\"{:x}\",\"base\":\"{:x}\",\"mem\":[{}]}}",
        context.Rip - base + IMAGE_BASE, context.Rsp, context.Rax, context.Rcx, context.Xmm0.Low,
        context.Xmm1.Low, base, bytes
    );
}

auto write_byte(HANDLE process, std::uint64_t where, std::uint8_t value) -> void {
    auto* const target{reinterpret_cast<void*>(where)};
    DWORD old{0};
    VirtualProtectEx(process, target, 1, PAGE_EXECUTE_READWRITE, &old);
    WriteProcessMemory(process, target, &value, 1, nullptr);
    FlushInstructionCache(process, target, 1);
}

}  // namespace

auto main(int argc, char** argv) -> int {
    STARTUPINFOA startup{};
    startup.cb = sizeof(startup);
    PROCESS_INFORMATION info{};
    if (argc != 2 || CreateProcessA(
                         argv[1], nullptr, nullptr, nullptr, FALSE, DEBUG_ONLY_THIS_PROCESS,
                         nullptr, nullptr, &startup, &info
                     ) == 0) {
        return 2;
    }
    std::uint64_t base{0};
    std::uint8_t saved{0};
    bool is_started{false};
    int left{MAX_STEPS};
    DEBUG_EVENT event{};
    while (WaitForDebugEvent(&event, MAX_WAIT_MS) != 0) {
        DWORD answer{DBG_CONTINUE};
        if (event.dwDebugEventCode == EXIT_PROCESS_DEBUG_EVENT) {
            break;
        }
        if (event.dwDebugEventCode == CREATE_PROCESS_DEBUG_EVENT) {
            base = reinterpret_cast<std::uint64_t>(event.u.CreateProcessInfo.lpBaseOfImage);
        }
        if (event.dwDebugEventCode == EXCEPTION_DEBUG_EVENT) {
            const DWORD code{event.u.Exception.ExceptionRecord.ExceptionCode};
            const std::uint64_t entry{base + CODE_OFFSET};
            CONTEXT context{};
            context.ContextFlags = CONTEXT_ALL;
            GetThreadContext(info.hThread, &context);
            if (code == EXCEPTION_BREAKPOINT && !is_started) {
                is_started = true;
                ReadProcessMemory(
                    info.hProcess, reinterpret_cast<const void*>(entry), &saved, 1, nullptr
                );
                write_byte(info.hProcess, entry, BREAK_OPCODE);
            } else if (code == EXCEPTION_BREAKPOINT) {
                write_byte(info.hProcess, entry, saved);
                context.Rip = entry;
                print_step(info.hProcess, base, context);
                context.EFlags |= TRAP_FLAG;
                SetThreadContext(info.hThread, &context);
            } else if (code == EXCEPTION_SINGLE_STEP) {
                if (context.Rip >= entry && context.Rip < entry + CODE_OFFSET && left-- > 0) {
                    print_step(info.hProcess, base, context);
                    context.EFlags |= TRAP_FLAG;
                } else {
                    context.EFlags &= ~TRAP_FLAG;
                }
                SetThreadContext(info.hThread, &context);
            } else {
                answer = DBG_EXCEPTION_NOT_HANDLED;
            }
        }
        ContinueDebugEvent(event.dwProcessId, event.dwThreadId, answer);
    }
    return 0;
}
