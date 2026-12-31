// BROKEN: nothing ever stops these calls.
auto dig(int depth) -> int {
    char bucket[100000];
    bucket[0] = 'x';
    return dig(depth + 1) + bucket[0];
}

auto main() -> int {
    return dig(1);
}
