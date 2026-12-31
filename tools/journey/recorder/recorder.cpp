/// @file
/// Runs a program one instruction at a time and writes down what really happened:
/// registers, stack, heap, output and how it ended.
///
/// Usage: recorder <program.exe> <source file name> <recording.json> <output.txt>

#define NOMINMAX
#include <windows.h>
// dbghelp.h needs the types above, so this order must stay.
#include <dbghelp.h>

#include <algorithm>
#include <array>
#include <cstdint>
#include <cstdio>
#include <filesystem>
#include <format>
#include <map>
#include <print>
#include <set>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

namespace {

using Address = std::uint64_t;

constexpr std::size_t MAX_STEPS{6000};
constexpr std::size_t MAX_HIDDEN_STEPS{3'000'000};
constexpr DWORD MAX_WAIT_MS{8000};
constexpr ULONGLONG MAX_TOTAL_MS{45'000};
constexpr std::size_t MAX_STACK_BYTES{16'384};
constexpr std::size_t MAX_BLOCK_BYTES{4096};
constexpr std::size_t MAX_PIECE_BYTES{64};
constexpr std::size_t MAX_TYPES{1500};
constexpr SIZE_T MAX_PROCESS_BYTES{SIZE_T{512} << 20};
constexpr DWORD TRAP_FLAG{0x100};
constexpr DWORD CPP_EXCEPTION{0xE06D7363};
constexpr std::uint8_t BREAK_OPCODE{0xCC};

// Values of the SymTagEnum in the debug format.
constexpr ULONG TAG_FUNCTION{5};
constexpr ULONG TAG_DATA{7};
constexpr ULONG TAG_PUBLIC{10};
constexpr ULONG TAG_UDT{11};
constexpr ULONG TAG_ENUM{12};
constexpr ULONG TAG_POINTER{14};
constexpr ULONG TAG_ARRAY{15};
constexpr ULONG TAG_BASE{16};
constexpr ULONG TAG_BASE_CLASS{18};
constexpr ULONG TAG_METHOD_TABLE{25};
constexpr std::size_t MAX_METHODS{16};

// Numbers that the debug format uses for the two registers that lead to variables.
constexpr ULONG REGISTER_RBP{334};
constexpr ULONG REGISTER_RSP{335};

constexpr auto REGISTER_NAMES{std::to_array<std::string_view>(
    {"rax", "rcx", "rdx", "rbx", "rsp", "rbp", "rsi", "rdi", "r8", "r9", "r10", "r11", "r12",
     "r13", "r14", "r15", "xmm0", "xmm1", "xmm2", "xmm3", "flags"}
)};
using Registers = std::array<std::uint64_t, REGISTER_NAMES.size()>;

struct Variable {
    std::string name{};
    ULONG type{};
    ULONG reg{};
    std::int64_t offset{};
    bool is_parameter{};
    auto operator<=>(const Variable&) const = default;
};

struct Function {
    std::string name{};
    Address low{};
    Address high{};
    ULONG result{};
    std::vector<std::pair<Address, DWORD>> lines{};
    std::vector<Variable> variables{};
    std::map<Address, std::vector<std::size_t>> visible_by_address{};
};

struct Global {
    std::string name{};
    ULONG type{};
    Address address{};
    std::size_t size{};
};

struct MethodTable {
    std::string name{};
    Address address{};
    std::vector<Address> methods{};
};

struct Block {
    std::size_t size{};
    std::vector<std::uint8_t> last{};
};

[[nodiscard]] auto to_utf8(const wchar_t* wide) -> std::string {
    const int length{WideCharToMultiByte(CP_UTF8, 0, wide, -1, nullptr, 0, nullptr, nullptr)};
    if (length <= 1) {
        return {};
    }
    std::string text(static_cast<std::size_t>(length), '\0');
    WideCharToMultiByte(CP_UTF8, 0, wide, -1, text.data(), length, nullptr, nullptr);
    text.pop_back();
    return text;
}

[[nodiscard]] auto json_text(std::string_view text) -> std::string {
    std::string out{"\""};
    for (const char letter : text) {
        const auto code{static_cast<unsigned char>(letter)};
        if (letter == '"' || letter == '\\') {
            out += '\\';
            out += letter;
        } else if (code < 0x20 || code > 0x7E) {
            out += std::format("\\u{:04x}", static_cast<unsigned>(code));
        } else {
            out += letter;
        }
    }
    return out + '"';
}

class Recorder {
   public:
    Recorder(std::string program, std::string source, std::filesystem::path output)
        : m_program{std::move(program)},
          m_source{std::move(source)},
          m_output{std::move(output)} {}

    [[nodiscard]] auto run() -> bool {
        if (!start()) {
            return false;
        }
        const ULONGLONG begin{GetTickCount64()};
        DEBUG_EVENT event{};
        bool running{true};
        while (running) {
            if (!WaitForDebugEvent(&event, MAX_WAIT_MS) ||
                GetTickCount64() - begin > MAX_TOTAL_MS) {
                finish("time", 0, 0);
                TerminateProcess(m_process.hProcess, 1);
                break;
            }
            DWORD answer{DBG_CONTINUE};
            switch (event.dwDebugEventCode) {
                case CREATE_PROCESS_DEBUG_EVENT:
                    m_base = address_of(event.u.CreateProcessInfo.lpBaseOfImage);
                    load_symbols(event.u.CreateProcessInfo.hFile);
                    CloseHandle(event.u.CreateProcessInfo.hFile);
                    break;
                case LOAD_DLL_DEBUG_EVENT:
                    CloseHandle(event.u.LoadDll.hFile);
                    break;
                case EXCEPTION_DEBUG_EVENT:
                    answer = on_exception(event);
                    break;
                case EXIT_PROCESS_DEBUG_EVENT:
                    if (m_end.empty()) {
                        finish("exit", event.u.ExitProcess.dwExitCode, 0);
                    }
                    running = false;
                    break;
                default:
                    break;
            }
            ContinueDebugEvent(event.dwProcessId, event.dwThreadId, answer);
        }
        SymCleanup(m_process.hProcess);
        CloseHandle(m_process.hThread);
        CloseHandle(m_process.hProcess);
        return m_main != nullptr;
    }

    auto write(const std::filesystem::path& path) const -> void {
        std::FILE* file{nullptr};
        if (fopen_s(&file, path.string().c_str(), "wb") != 0 || file == nullptr) {
            return;
        }
        std::print(file, "{{\"functions\":[");
        for (std::size_t idx{0}; idx < m_functions.size(); ++idx) {
            const Function& fun{m_functions[idx]};
            std::print(
                file, "{}{{\"name\":{},\"lo\":{},\"hi\":{},\"ret\":{},\"lines\":[", idx ? "," : "",
                json_text(fun.name), fun.low, fun.high, fun.result
            );
            for (std::size_t pos{0}; pos < fun.lines.size(); ++pos) {
                std::print(
                    file, "{}[{},{}]", pos ? "," : "", fun.lines[pos].first, fun.lines[pos].second
                );
            }
            std::print(file, "],\"vars\":[");
            for (std::size_t pos{0}; pos < fun.variables.size(); ++pos) {
                const Variable& var{fun.variables[pos]};
                std::print(
                    file, "{}{{\"name\":{},\"type\":{},\"reg\":{},\"off\":{},\"param\":{}}}",
                    pos ? "," : "", json_text(var.name), var.type, var.reg, var.offset,
                    var.is_parameter
                );
            }
            std::print(file, "],\"scope\":[");
            bool first{true};
            for (const auto& [where, seen] : fun.visible_by_address) {
                std::print(file, "{}[{},[", std::exchange(first, false) ? "" : ",", where);
                for (std::size_t pos{0}; pos < seen.size(); ++pos) {
                    std::print(file, "{}{}", pos ? "," : "", seen[pos]);
                }
                std::print(file, "]]");
            }
            std::print(file, "]}}");
        }
        std::print(file, "],\"globals\":[");
        for (std::size_t idx{0}; idx < m_globals.size(); ++idx) {
            const Global& item{m_globals[idx]};
            std::print(
                file, "{}{{\"name\":{},\"type\":{},\"addr\":{},\"size\":{}}}", idx ? "," : "",
                json_text(item.name), item.type, item.address, item.size
            );
        }
        std::print(file, "],\"tables\":[");
        for (std::size_t idx{0}; idx < m_tables.size(); ++idx) {
            const MethodTable& table{m_tables[idx]};
            std::print(
                file, "{}{{\"name\":{},\"addr\":{},\"methods\":[", idx ? "," : "",
                json_text(table.name), table.address
            );
            for (std::size_t pos{0}; pos < table.methods.size(); ++pos) {
                std::print(file, "{}{}", pos ? "," : "", table.methods[pos]);
            }
            std::print(file, "]}}");
        }
        std::print(file, "],\"types\":{{");
        bool first{true};
        for (const auto& [number, text] : m_types) {
            std::print(file, "{}\"{}\":{}", std::exchange(first, false) ? "" : ",", number, text);
        }
        std::print(file, "}},\"top\":{},\"steps\":[", m_stack_top);
        for (std::size_t idx{0}; idx < m_steps.size(); ++idx) {
            std::print(file, "{}{}", idx ? ",\n" : "", m_steps[idx]);
        }
        std::print(file, "],\"end\":{}}}", m_end);
        std::fclose(file);
    }

   private:
    [[nodiscard]] static auto address_of(const void* pointer) -> Address {
        return static_cast<Address>(reinterpret_cast<std::uintptr_t>(pointer));
    }

    [[nodiscard]] static auto pointer_to(Address address) -> void* {
        return reinterpret_cast<void*>(static_cast<std::uintptr_t>(address));
    }

    [[nodiscard]] auto start() -> bool {
        // Windows fills the heap with test patterns for debugged programs unless told not to.
        SetEnvironmentVariableA("_NO_DEBUG_HEAP", "1");
        SECURITY_ATTRIBUTES inherit{sizeof(SECURITY_ATTRIBUTES), nullptr, TRUE};
        const HANDLE out{CreateFileW(
            m_output.c_str(), GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE, &inherit,
            CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr
        )};
        const HANDLE nothing{
            CreateFileA("NUL", GENERIC_READ, 0, &inherit, OPEN_EXISTING, 0, nullptr)
        };
        STARTUPINFOA info{};
        info.cb = sizeof(info);
        info.dwFlags = STARTF_USESTDHANDLES;
        info.hStdInput = nothing;
        info.hStdOutput = out;
        info.hStdError = out;
        const bool started{
            CreateProcessA(
                m_program.c_str(), nullptr, nullptr, nullptr, TRUE,
                DEBUG_ONLY_THIS_PROCESS | CREATE_NO_WINDOW, nullptr, nullptr, &info, &m_process
            ) != 0
        };
        CloseHandle(out);
        CloseHandle(nothing);
        if (!started) {
            return false;
        }
        const HANDLE job{CreateJobObjectA(nullptr, nullptr)};
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION limits{};
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE |
                                                  JOB_OBJECT_LIMIT_PROCESS_MEMORY |
                                                  JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
        limits.BasicLimitInformation.ActiveProcessLimit = 1;
        limits.ProcessMemoryLimit = MAX_PROCESS_BYTES;
        SetInformationJobObject(
            job, JobObjectExtendedLimitInformation, &limits, sizeof(limits)
        );
        // The handle stays open on purpose: closing it would end the program.
        AssignProcessToJobObject(job, m_process.hProcess);
        return true;
    }

    auto load_symbols(HANDLE file) -> void {
        SymSetOptions(SYMOPT_LOAD_LINES | SYMOPT_UNDNAME | SYMOPT_FAIL_CRITICAL_ERRORS);
        // An explicit path keeps the library from asking a symbol server on the network.
        const std::string folder{std::filesystem::path{m_program}.parent_path().string()};
        SymInitialize(m_process.hProcess, folder.empty() ? "." : folder.c_str(), FALSE);
        SymLoadModuleEx(
            m_process.hProcess, file, m_program.c_str(), nullptr, m_base, 0, nullptr, 0
        );
        IMAGEHLP_MODULE64 module{};
        module.SizeOfStruct = sizeof(module);
        SymGetModuleInfo64(m_process.hProcess, m_base, &module);
        m_image_end = m_base + module.ImageSize;
        SymEnumSymbols(m_process.hProcess, m_base, "*", &Recorder::on_symbol, this);
        std::ranges::sort(m_functions, {}, &Function::low);
        for (Function& fun : m_functions) {
            read_lines(fun);
            collect_type(fun.result);
            read_variables(fun);
        }
        for (Function& fun : m_functions) {
            if (fun.name == "main") {
                m_main = &fun;
            }
        }
    }

    [[nodiscard]] auto line_at(Address address) const -> DWORD {
        IMAGEHLP_LINE64 line{};
        line.SizeOfStruct = sizeof(line);
        DWORD shift{0};
        if (!SymGetLineFromAddr64(m_process.hProcess, address, &shift, &line)) {
            return 0;
        }
        const std::string_view name{line.FileName};
        const bool is_own{
            name.ends_with(m_source) &&
            (name.size() == m_source.size() ||
             std::string_view{"\\/"}.contains(name[name.size() - m_source.size() - 1]))
        };
        return is_own ? line.LineNumber : 0;
    }

    static auto CALLBACK on_symbol(PSYMBOL_INFO info, ULONG /*size*/, PVOID self) -> BOOL {
        auto& rec{*static_cast<Recorder*>(self)};
        const std::string name{info->Name, info->NameLen};
        if (info->Tag == TAG_FUNCTION && rec.line_at(info->Address) != 0) {
            const bool known{std::ranges::any_of(rec.m_functions, [&](const Function& fun) {
                return fun.low == info->Address;
            })};
            if (!known) {
                rec.m_functions.push_back(
                    {.name = name,
                     .low = info->Address,
                     .high = info->Address + info->Size,
                     .result = rec.type_info<DWORD>(info->TypeIndex, TI_GET_TYPEID)}
                );
            }
        } else if (const auto mark{name.find("::`vftable'")};
                   info->Tag == TAG_PUBLIC && mark != std::string::npos) {
            std::string owner{name.substr(0, mark)};
            constexpr std::string_view PREFIX{"const "};
            if (owner.starts_with(PREFIX)) {
                owner.erase(0, PREFIX.size());
            }
            rec.m_tables.push_back({.name = owner, .address = info->Address});
        } else if (info->Tag == TAG_DATA && !name.contains("::") && !name.starts_with("_") &&
                   !name.starts_with("`") && !name.starts_with("?")) {
            ULONG64 length{0};
            SymGetTypeInfo(
                rec.m_process.hProcess, rec.m_base, info->TypeIndex, TI_GET_LENGTH, &length
            );
            rec.m_data.push_back(
                {.name = name,
                 .type = info->TypeIndex,
                 .address = info->Address,
                 .size = static_cast<std::size_t>(length)}
            );
        }
        return TRUE;
    }

    auto read_lines(Function& fun) -> void {
        DWORD last{0};
        IMAGEHLP_LINE64 line{};
        line.SizeOfStruct = sizeof(line);
        for (Address where{fun.low}; where < fun.high; ++where) {
            DWORD shift{0};
            if (SymGetLineFromAddr64(m_process.hProcess, where, &shift, &line) && shift == 0) {
                const DWORD number{line_at(where)};
                if (number != last || fun.lines.size() == 1) {
                    fun.lines.emplace_back(where, number);
                    last = number;
                }
            }
        }
    }

    struct Scope {
        Recorder* owner{};
        Function* fun{};
        std::vector<std::size_t> seen{};
    };

    static auto CALLBACK on_local(PSYMBOL_INFO info, ULONG /*size*/, PVOID raw) -> BOOL {
        auto& scope{*static_cast<Scope*>(raw)};
        const bool is_relative{(info->Flags & (SYMFLAG_REGREL | SYMFLAG_FRAMEREL)) != 0};
        if (info->Tag != TAG_DATA || !is_relative) {
            return TRUE;
        }
        const Variable var{
            .name = std::string{info->Name, info->NameLen},
            .type = info->TypeIndex,
            .reg = info->Register,
            .offset = static_cast<std::int64_t>(info->Address),
            .is_parameter = (info->Flags & SYMFLAG_PARAMETER) != 0
        };
        scope.owner->collect_type(var.type);
        auto& all{scope.fun->variables};
        const auto found{std::ranges::find(all, var)};
        scope.seen.push_back(static_cast<std::size_t>(found - all.begin()));
        if (found == all.end()) {
            all.push_back(var);
        }
        return TRUE;
    }

    auto read_variables(Function& fun) -> void {
        for (const auto& [where, number] : fun.lines) {
            IMAGEHLP_STACK_FRAME frame{};
            frame.InstructionOffset = where;
            SymSetContext(m_process.hProcess, &frame, nullptr);
            Scope scope{.owner = this, .fun = &fun};
            SymEnumSymbols(m_process.hProcess, 0, "*", &Recorder::on_local, &scope);
            fun.visible_by_address[where] = std::move(scope.seen);
        }
    }

    template <typename Value>
    [[nodiscard]] auto type_info(ULONG type, IMAGEHLP_SYMBOL_TYPE_INFO what) const -> Value {
        Value value{};
        SymGetTypeInfo(m_process.hProcess, m_base, type, what, &value);
        return value;
    }

    [[nodiscard]] auto type_name(ULONG type) const -> std::string {
        WCHAR* wide{nullptr};
        if (!SymGetTypeInfo(m_process.hProcess, m_base, type, TI_GET_SYMNAME, &wide) || !wide) {
            return {};
        }
        std::string name{to_utf8(wide)};
        LocalFree(wide);
        return name;
    }

    auto collect_type(ULONG type) -> void {
        if (type == 0 || m_types.contains(type) || m_types.size() >= MAX_TYPES) {
            return;
        }
        const auto tag{type_info<DWORD>(type, TI_GET_SYMTAG)};
        const auto size{type_info<ULONG64>(type, TI_GET_LENGTH)};
        std::string text{std::format("{{\"tag\":{},\"size\":{}", tag, size)};
        // Reserve the entry first: a type can contain a pointer to itself.
        m_types[type] = "{}";
        if (tag == TAG_BASE) {
            text += std::format(",\"base\":{}", type_info<DWORD>(type, TI_GET_BASETYPE));
        } else if (tag == TAG_POINTER || tag == TAG_ARRAY || tag == TAG_ENUM) {
            const auto target{type_info<DWORD>(type, TI_GET_TYPEID)};
            text += std::format(",\"of\":{}", target);
            if (tag == TAG_ARRAY) {
                text += std::format(",\"count\":{}", type_info<DWORD>(type, TI_GET_COUNT));
            }
            if (tag == TAG_ENUM) {
                text += ",\"name\":" + json_text(type_name(type));
            }
            collect_type(target);
        } else if (tag == TAG_UDT) {
            text += ",\"name\":" + json_text(type_name(type)) + ",\"members\":[" + members(type) + "]";
        }
        m_types[type] = text + "}";
    }

    [[nodiscard]] auto members(ULONG type) -> std::string {
        const auto count{type_info<DWORD>(type, TI_GET_CHILDRENCOUNT)};
        if (count == 0) {
            return {};
        }
        std::vector<ULONG> storage(count + 2 + sizeof(TI_FINDCHILDREN_PARAMS) / sizeof(ULONG));
        auto* const params{reinterpret_cast<TI_FINDCHILDREN_PARAMS*>(storage.data())};
        params->Count = count;
        if (!SymGetTypeInfo(m_process.hProcess, m_base, type, TI_FINDCHILDREN, params)) {
            return {};
        }
        std::string text{};
        for (DWORD idx{0}; idx < count; ++idx) {
            const ULONG child{params->ChildId[idx]};
            const auto tag{type_info<DWORD>(child, TI_GET_SYMTAG)};
            DWORD offset{0};
            const bool is_member{
                (tag == TAG_DATA || tag == TAG_BASE_CLASS) &&
                SymGetTypeInfo(m_process.hProcess, m_base, child, TI_GET_OFFSET, &offset) != 0
            };
            if (tag == TAG_METHOD_TABLE) {
                text += std::format(
                    "{}{{\"name\":\"\",\"off\":0,\"type\":0,\"table\":true}}", text.empty() ? "" : ","
                );
                continue;
            }
            // Static members have no offset and are not part of the object.
            if (!is_member) {
                continue;
            }
            const auto target{type_info<DWORD>(child, TI_GET_TYPEID)};
            collect_type(target);
            text += std::format(
                "{}{{\"name\":{},\"off\":{},\"type\":{},\"parent\":{}}}", text.empty() ? "" : ",",
                json_text(tag == TAG_DATA ? type_name(child) : ""), offset, target,
                tag == TAG_BASE_CLASS
            );
        }
        return text;
    }

    [[nodiscard]] auto read(Address from, std::size_t size) const -> std::vector<std::uint8_t> {
        std::vector<std::uint8_t> bytes(size);
        SIZE_T done{0};
        if (!ReadProcessMemory(
                m_process.hProcess, pointer_to(from), bytes.data(), size, &done
            )) {
            return {};
        }
        return bytes;
    }

    auto patch(Address where, std::uint8_t value) -> void {
        DWORD old{0};
        void* const target{pointer_to(where)};
        VirtualProtectEx(m_process.hProcess, target, 1, PAGE_EXECUTE_READWRITE, &old);
        WriteProcessMemory(m_process.hProcess, target, &value, 1, nullptr);
        FlushInstructionCache(m_process.hProcess, target, 1);
    }

    auto stop_at(Address where) -> void {
        const auto bytes{read(where, 1)};
        if (bytes.empty()) {
            return;
        }
        m_break = where;
        m_saved = bytes.front();
        patch(where, BREAK_OPCODE);
    }

    [[nodiscard]] auto find_function(Address where) const -> const Function* {
        const auto after{std::ranges::upper_bound(m_functions, where, {}, &Function::low)};
        if (after == m_functions.begin()) {
            return nullptr;
        }
        const Function& fun{*std::prev(after)};
        return where < fun.high ? &fun : nullptr;
    }

    [[nodiscard]] auto on_exception(const DEBUG_EVENT& event) -> DWORD {
        const EXCEPTION_RECORD& record{event.u.Exception.ExceptionRecord};
        const DWORD code{record.ExceptionCode};
        if (event.dwThreadId != m_process.dwThreadId) {
            return code == EXCEPTION_BREAKPOINT ? DBG_CONTINUE : DBG_EXCEPTION_NOT_HANDLED;
        }
        alignas(16) CONTEXT context{};
        context.ContextFlags = CONTEXT_ALL;
        GetThreadContext(m_process.hThread, &context);
        if (code == EXCEPTION_BREAKPOINT) {
            if (!m_started) {
                m_started = true;
                if (m_main != nullptr) {
                    find_heap_functions();
                    pick_globals();
                    read_method_tables();
                    stop_at(m_main->low);
                }
                return DBG_CONTINUE;
            }
            if (address_of(record.ExceptionAddress) == m_break) {
                patch(m_break, m_saved);
                context.Rip = m_break;
                m_break = 0;
                on_step(context);
                return DBG_CONTINUE;
            }
        }
        if (code == EXCEPTION_SINGLE_STEP) {
            on_step(context);
            return DBG_CONTINUE;
        }
        if (code == CPP_EXCEPTION && m_end.empty() && !m_steps.empty()) {
            finish("throw", code, 0);
            return DBG_EXCEPTION_NOT_HANDLED;
        }
        const bool is_fatal{
            code == EXCEPTION_ACCESS_VIOLATION || code == EXCEPTION_INT_DIVIDE_BY_ZERO ||
            code == EXCEPTION_STACK_OVERFLOW || code == EXCEPTION_ILLEGAL_INSTRUCTION ||
            code == EXCEPTION_BREAKPOINT || event.u.Exception.dwFirstChance == 0
        };
        if (is_fatal && m_end.empty() && !m_steps.empty()) {
            const bool has_target{
                code == EXCEPTION_ACCESS_VIOLATION && record.NumberParameters >= 2
            };
            finish("crash", code, has_target ? record.ExceptionInformation[1] : 0);
            TerminateProcess(m_process.hProcess, code);
        }
        return DBG_EXCEPTION_NOT_HANDLED;
    }

    auto on_step(CONTEXT& context) -> void {
        if (!m_end.empty() || m_done) {
            context.EFlags &= ~TRAP_FLAG;
            SetThreadContext(m_process.hThread, &context);
            return;
        }
        if (m_pending_size != 0 && context.Rip == m_pending_return) {
            if (context.Rax != 0) {
                m_blocks[context.Rax] = {.size = std::exchange(m_pending_size, 0)};
                m_events += std::format(
                    "{}[\"new\",{},{}]", m_events.empty() ? "" : ",", context.Rax,
                    m_blocks[context.Rax].size
                );
            }
            m_pending_size = 0;
        }
        const bool is_inside{context.Rip >= m_base && context.Rip < m_image_end};
        if (!is_inside) {
            leave_module(context);
            return;
        }
        if (m_stack_top == 0) {
            m_stack_top = context.Rsp + sizeof(Address);
            const auto bytes{read(context.Rsp, sizeof(Address))};
            for (std::size_t idx{0}; idx < bytes.size(); ++idx) {
                m_main_return |= Address{bytes[idx]} << (8 * idx);
            }
        }
        if (find_function(context.Rip) != nullptr || context.Rip == m_main_return) {
            record_step(context);
        } else {
            if (m_hidden == 0) {
                m_library = name_at(context.Rip);
            }
            ++m_hidden;
            ++m_all_hidden;
        }
        if (context.Rip == m_main_return) {
            m_done = true;
            context.EFlags &= ~TRAP_FLAG;
        } else if (m_steps.size() >= MAX_STEPS || m_all_hidden >= MAX_HIDDEN_STEPS) {
            finish("limit", 0, 0);
            TerminateProcess(m_process.hProcess, 1);
            return;
        } else {
            context.EFlags |= TRAP_FLAG;
        }
        SetThreadContext(m_process.hThread, &context);
    }

    // System code is run at full speed: only the way back is of interest.
    auto leave_module(CONTEXT& context) -> void {
        const auto bytes{read(context.Rsp, sizeof(Address))};
        Address back{0};
        for (std::size_t idx{0}; idx < bytes.size(); ++idx) {
            back |= Address{bytes[idx]} << (8 * idx);
        }
        if (m_allocators.contains(context.Rip)) {
            m_pending_size = m_allocators.at(context.Rip) ? context.Rcx * context.Rdx : context.Rcx;
            m_pending_return = back;
        } else if (context.Rip == m_free && m_blocks.contains(context.Rcx)) {
            m_events += std::format("{}[\"free\",{}]", m_events.empty() ? "" : ",", context.Rcx);
        }
        context.EFlags &= ~TRAP_FLAG;
        SetThreadContext(m_process.hThread, &context);
        stop_at(back);
    }

    auto find_heap_functions() -> void {
        // System libraries sit at the same address in every process of one session.
        const HMODULE runtime{LoadLibraryA("ucrtbase.dll")};
        if (runtime == nullptr) {
            return;
        }
        const auto find{[&](const char* name) {
            return address_of(reinterpret_cast<const void*>(GetProcAddress(runtime, name)));
        }};
        m_allocators[find("malloc")] = false;
        m_allocators[find("calloc")] = true;
        m_free = find("free");
    }

    // The list of symbols has no file names, so the names in the source decide.
    auto pick_globals() -> void {
        std::set<std::string> names{};
        std::FILE* file{nullptr};
        const auto path{std::filesystem::path{m_program}.parent_path() / m_source};
        if (fopen_s(&file, path.string().c_str(), "rb") != 0 || file == nullptr) {
            return;
        }
        std::string word{};
        for (int letter{std::fgetc(file)}; letter != EOF; letter = std::fgetc(file)) {
            if (std::isalnum(letter) != 0 || letter == '_') {
                word += static_cast<char>(letter);
            } else if (!word.empty()) {
                names.insert(std::exchange(word, {}));
            }
        }
        std::fclose(file);
        for (const Global& item : m_data) {
            if (names.contains(item.name) && item.size != 0 && item.size <= MAX_BLOCK_BYTES) {
                m_globals.push_back(item);
                m_global_bytes.emplace_back();
                collect_type(item.type);
            }
        }
    }

    // Tables of the libraries point to functions that are not in the lesson, so they drop out.
    auto read_method_tables() -> void {
        for (MethodTable& table : m_tables) {
            const auto bytes{read(table.address, MAX_METHODS * sizeof(Address))};
            for (std::size_t pos{0}; pos + sizeof(Address) <= bytes.size();
                 pos += sizeof(Address)) {
                Address method{0};
                for (std::size_t idx{0}; idx < sizeof(Address); ++idx) {
                    method |= Address{bytes[pos + idx]} << (8 * idx);
                }
                if (find_function(method) == nullptr) {
                    break;
                }
                table.methods.push_back(method);
            }
        }
        std::erase_if(m_tables, [](const MethodTable& table) { return table.methods.empty(); });
    }

    auto add_changes(
        std::string& text, Address from, const std::vector<std::uint8_t>& now,
        const std::vector<std::uint8_t>& before, std::size_t shift
    ) const -> void {
        std::size_t idx{0};
        while (idx < now.size()) {
            const auto differs{[&](std::size_t pos) {
                return pos < shift || pos - shift >= before.size() ||
                       before[pos - shift] != now[pos];
            }};
            if (!differs(idx)) {
                ++idx;
                continue;
            }
            text += std::format("{}[{},\"", text.empty() ? "" : ",", from + idx);
            for (; idx < now.size() && differs(idx); ++idx) {
                text += std::format("{:02x}", now[idx]);
            }
            text += "\"]";
        }
    }

    [[nodiscard]] auto name_at(Address where) const -> std::string {
        alignas(SYMBOL_INFO) std::array<char, sizeof(SYMBOL_INFO) + MAX_SYM_NAME> storage{};
        auto* const info{reinterpret_cast<SYMBOL_INFO*>(storage.data())};
        info->SizeOfStruct = sizeof(SYMBOL_INFO);
        info->MaxNameLen = MAX_SYM_NAME;
        DWORD64 shift{0};
        if (!SymFromAddr(m_process.hProcess, where, &shift, info)) {
            return {};
        }
        return {info->Name, info->NameLen};
    }

    // A very deep stack is not copied whole: only the start of each variable in use.
    auto read_deep_variables(const CONTEXT& context, Address low, std::string& changes) -> void {
        const Function* const function{find_function(context.Rip)};
        if (function == nullptr || context.Rsp >= low) {
            return;
        }
        auto visible{function->visible_by_address.upper_bound(context.Rip)};
        if (visible == function->visible_by_address.begin()) {
            return;
        }
        for (const std::size_t idx : std::prev(visible)->second) {
            const Variable& item{function->variables[idx]};
            if (item.reg != REGISTER_RSP && item.reg != REGISTER_RBP) {
                continue;
            }
            const Address base{item.reg == REGISTER_RSP ? context.Rsp : context.Rbp};
            const Address where{base + static_cast<Address>(item.offset)};
            if (where >= low) {
                continue;
            }
            auto bytes{read(where, MAX_PIECE_BYTES)};
            auto& last{m_pieces[where]};
            add_changes(changes, where, bytes, last, 0);
            last = std::move(bytes);
        }
    }

    auto record_step(const CONTEXT& context) -> void {
        const Registers now{
            context.Rax, context.Rcx, context.Rdx, context.Rbx, context.Rsp, context.Rbp,
            context.Rsi, context.Rdi, context.R8, context.R9, context.R10, context.R11,
            context.R12, context.R13, context.R14, context.R15, context.Xmm0.Low,
            context.Xmm1.Low, context.Xmm2.Low, context.Xmm3.Low, context.EFlags & 0xCD5U
        };
        std::string text{std::format("{{\"a\":{}", context.Rip)};
        std::string regs{};
        for (std::size_t idx{0}; idx < now.size(); ++idx) {
            if (m_steps.empty() || now[idx] != m_registers[idx]) {
                regs += std::format(
                    "{}\"{}\":\"{:x}\"", regs.empty() ? "" : ",", REGISTER_NAMES[idx], now[idx]
                );
            }
        }
        m_registers = now;
        std::string changes{};
        const Address low{std::max(context.Rsp, m_stack_top - MAX_STACK_BYTES)};
        if (low < m_stack_top) {
            auto stack{read(low, static_cast<std::size_t>(m_stack_top - low))};
            // Both pictures end at the same address, so a deeper stack starts earlier.
            if (stack.size() >= m_stack.size()) {
                add_changes(changes, low, stack, m_stack, stack.size() - m_stack.size());
                m_stack = std::move(stack);
            } else {
                const std::vector<std::uint8_t> part(
                    m_stack.end() - static_cast<std::ptrdiff_t>(stack.size()), m_stack.end()
                );
                add_changes(changes, low, stack, part, 0);
                m_stack = std::move(stack);
            }
        }
        read_deep_variables(context, low, changes);
        for (auto& [where, block] : m_blocks) {
            auto bytes{read(where, std::min(block.size, MAX_BLOCK_BYTES))};
            add_changes(changes, where, bytes, block.last, 0);
            block.last = std::move(bytes);
        }
        for (std::size_t idx{0}; idx < m_globals.size(); ++idx) {
            auto bytes{read(m_globals[idx].address, m_globals[idx].size)};
            add_changes(changes, m_globals[idx].address, bytes, m_global_bytes[idx], 0);
            m_global_bytes[idx] = std::move(bytes);
        }
        if (!regs.empty()) {
            text += ",\"r\":{" + regs + "}";
        }
        if (!changes.empty()) {
            text += ",\"m\":[" + changes + "]";
        }
        if (!m_events.empty()) {
            text += ",\"e\":[" + std::exchange(m_events, {}) + "]";
        }
        if (m_hidden != 0) {
            text += std::format(
                ",\"h\":{},\"n\":{}", std::exchange(m_hidden, 0), json_text(m_library)
            );
        }
        std::error_code error{};
        const auto written{std::filesystem::file_size(m_output, error)};
        if (!error && written != m_written) {
            text += std::format(",\"o\":{}", written);
            m_written = written;
        }
        m_steps.push_back(text + "}");
    }

    auto finish(std::string_view kind, DWORD code, Address target) -> void {
        m_end = std::format(
            "{{\"kind\":\"{}\",\"code\":{},\"target\":\"{:x}\"}}", kind, code, target
        );
    }

    std::string m_program{};
    std::string m_source{};
    std::filesystem::path m_output{};
    PROCESS_INFORMATION m_process{};
    Address m_base{};
    Address m_image_end{};
    std::vector<Function> m_functions{};
    const Function* m_main{nullptr};
    std::vector<MethodTable> m_tables{};
    std::vector<Global> m_data{};
    std::vector<Global> m_globals{};
    std::vector<std::vector<std::uint8_t>> m_global_bytes{};
    std::map<ULONG, std::string> m_types{};
    std::map<Address, bool> m_allocators{};
    Address m_free{};
    std::size_t m_pending_size{};
    Address m_pending_return{};
    std::map<Address, Block> m_blocks{};
    std::vector<std::uint8_t> m_stack{};
    std::map<Address, std::vector<std::uint8_t>> m_pieces{};
    Address m_stack_top{};
    Address m_main_return{};
    Registers m_registers{};
    std::vector<std::string> m_steps{};
    std::string m_events{};
    std::string m_end{};
    std::string m_library{};
    std::size_t m_hidden{};
    std::size_t m_all_hidden{};
    std::uintmax_t m_written{};
    Address m_break{};
    std::uint8_t m_saved{};
    bool m_started{false};
    bool m_done{false};
};

}  // namespace

auto main(int argc, char** argv) -> int {
    constexpr int ARGUMENT_COUNT{5};
    if (argc != ARGUMENT_COUNT) {
        std::println(stderr, "usage: recorder program.exe source.cpp recording.json output.txt");
        return 2;
    }
    try {
        Recorder recorder{argv[1], argv[2], argv[4]};
        if (!recorder.run()) {
            std::println(stderr, "The program did not start, or it has no main.");
            return 1;
        }
        recorder.write(argv[3]);
    } catch (const std::exception& error) {
        std::println(stderr, "recorder: {}", error.what());
        return 1;
    }
    return 0;
}
